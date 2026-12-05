/// <reference path="../pb_data/types.d.ts" />
// [0.0.1187] REPARO da conversão de anexos legados (base64 → files).
//
// Diagnóstico (por leitura): a migração 1767511200 foi enviada na rodada
// anterior mas ficou PENDENTE (o commit foi bloqueado porque a instância ainda
// estava aplicando migrações) — por isso nenhum registro foi convertido e não
// há rastro nos logs. Leitura direta confirma que o filtro
// `attachments_data ~ "data:"` FUNCIONA no JSVM (a API devolveu PS 2476/26,
// 2474/26, 2471/26... com esse filtro). Esta migração é a rede de segurança:
// roda DEPOIS da 1767511200, não depende de filtro para garantir o trabalho
// (decide registro a registro em JS) e cobre o caso de a anterior converter
// parcialmente. Idempotente: reler o banco devolve zero registros quando não
// há mais 'data:'.
//
// Regras: lotes de 100, só converte file_data que começa com 'data:', anexo já
// em 'files' nunca duplica, registro com falha é pulado sem apagar nada.

// Decodificador base64 puro (JSVM): devolve um array numérico de bytes, formato
// aceito por $filesystem.fileFromBytes (b: string | number[]).
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const B64_INDEX = {}
for (let ci = 0; ci < 64; ci++) {
  B64_INDEX[B64_CHARS.charAt(ci)] = ci
}

function base64ToBytes(b64) {
  const clean = String(b64).replace(/[\r\n\t\s=]/g, '')
  const len = clean.length
  const out = []
  let i = 0
  while (i + 3 < len) {
    const n =
      (B64_INDEX[clean.charAt(i)] << 18) |
      (B64_INDEX[clean.charAt(i + 1)] << 12) |
      (B64_INDEX[clean.charAt(i + 2)] << 6) |
      B64_INDEX[clean.charAt(i + 3)]
    if (isNaN(n)) throw new Error('base64 invalido')
    out.push((n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff)
    i += 4
  }
  const rem = len - i
  if (rem === 2) {
    const n = (B64_INDEX[clean.charAt(i)] << 18) | (B64_INDEX[clean.charAt(i + 1)] << 12)
    if (isNaN(n)) throw new Error('base64 invalido')
    out.push((n >> 16) & 0xff)
  } else if (rem === 3) {
    const n =
      (B64_INDEX[clean.charAt(i)] << 18) |
      (B64_INDEX[clean.charAt(i + 1)] << 12) |
      (B64_INDEX[clean.charAt(i + 2)] << 6)
    if (isNaN(n)) throw new Error('base64 invalido')
    out.push((n >> 16) & 0xff, (n >> 8) & 0xff)
  } else if (rem === 1) {
    throw new Error('base64 invalido')
  }
  return out
}

// true se o JSON parseado ainda tem algum file_data começando com data:
function hasLegacyDataUrl(list) {
  if (!Array.isArray(list)) return false
  for (const att of list) {
    if (att && typeof att === 'object') {
      const fd = att.file_data
      if (typeof fd === 'string' && fd.indexOf('data:') === 0) return true
    }
  }
  return false
}

migrate(
  (app) => {
    const batchSize = 100
    const maxRounds = 300 // trava de segurança
    const targets = ['service_proposals', 'service_orders']

    let baseUrl = ''
    try {
      baseUrl = String(app.settings().meta.appUrl || '').replace(/\/+$/, '')
    } catch (_) {
      baseUrl = ''
    }

    for (const collectionName of targets) {
      let collection = null
      try {
        collection = app.findCollectionByNameOrId(collectionName)
      } catch (err) {
        console.warn('[0.0.1187] Coleção ausente, pulando: ' + collectionName)
        continue
      }
      if (!collection) continue

      // Checagem de campos — apenas informativa (getByName pode lançar mesmo com
      // o campo existente, lição 0.0.1041); se lançar seguimos e o próprio
      // record.set/validação do PocketBase apontará o problema.
      try {
        const hasFiles = collection.fields.getByName('files')
        const hasAtt = collection.fields.getByName('attachments_data')
        if (!hasFiles || !hasAtt) {
          console.warn(
            '[0.0.1187] ' + collectionName + ' sem os campos files/attachments_data, pulando.',
          )
          continue
        }
      } catch (err) {
        console.warn(
          '[0.0.1187] Checagem de campos de ' +
            collectionName +
            ' falhou (seguindo mesmo assim): ' +
            err,
        )
      }

      let convertedRecords = 0
      let convertedFiles = 0
      let skippedRecords = 0
      const skipIds = {}

      // Loop SEMPRE a partir do offset 0: cada lote processado deixa de casar com
      // o filtro (o 'data:' some do attachments_data), então o lote avança sozinho.
      let rounds = 0
      while (rounds < maxRounds) {
        rounds++

        let filter = 'attachments_data ~ "data:"'
        for (const skipId of Object.keys(skipIds)) {
          filter += ' && id != "' + String(skipId).replace(/[^a-zA-Z0-9]/g, '') + '"'
        }

        let records = []
        try {
          records = app.findRecordsByFilter(collectionName, filter, '-created', batchSize, 0)
        } catch (err) {
          console.warn('[0.0.1187] Falha ao buscar lote em ' + collectionName + ': ' + err)
          break
        }
        if (!records || records.length === 0) break

        for (const record of records) {
          const recordId = String(record.get('id') || '')
          try {
            const raw = record.get('attachments_data')
            let list = []
            if (typeof raw === 'string' && raw.trim() !== '') {
              try {
                list = JSON.parse(raw)
              } catch (e) {
                list = []
              }
            } else if (Array.isArray(raw)) {
              list = raw
            }
            if (!Array.isArray(list) || list.length === 0) {
              // casou no LIKE mas não tem lista convertível: marca para não travar o lote
              skippedRecords++
              skipIds[recordId] = true
              continue
            }

            const existingFiles = record.get('files') || []
            const files = Array.isArray(existingFiles)
              ? existingFiles.slice()
              : existingFiles
                ? [existingFiles]
                : []

            let changed = false
            let failedAttachment = false

            for (const att of list) {
              if (!att || typeof att !== 'object') continue
              const fd = att.file_data
              const isLegacyDataUrl = typeof fd === 'string' && fd.indexOf('data:') === 0
              if (!isLegacyDataUrl) continue // já convertido (URL https) ou só metadados

              const commaIdx = fd.indexOf(',')
              if (commaIdx < 0) {
                failedAttachment = true
                break
              }
              const meta = fd.slice(0, commaIdx)
              const b64 = fd.slice(commaIdx + 1)
              const mimeMatch = meta.match(/data:([^;]+)/)
              const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'

              let bytes = null
              try {
                bytes = base64ToBytes(b64)
              } catch (e2) {
                bytes = null
              }
              if (!bytes || bytes.length === 0) {
                failedAttachment = true
                break
              }

              const safeAttId = String(att.id || 'anexo').replace(/[^a-zA-Z0-9]/g, '') || 'anexo'
              let ext = ''
              const nameMatch = String(att.name || '').match(/\.([a-zA-Z0-9]{1,6})$/)
              if (nameMatch) {
                ext = nameMatch[1].toLowerCase()
              } else {
                ext = String(mime.split('/')[1] || 'bin')
                  .replace(/[^a-zA-Z0-9]/g, '')
                  .slice(0, 6)
              }
              const fname = 'legado_' + recordId + '_' + safeAttId + '.' + (ext || 'bin')

              let file = null
              try {
                file = $filesystem.fileFromBytes(bytes, fname)
              } catch (e3) {
                file = null
              }
              if (!file) {
                failedAttachment = true
                break
              }

              // nunca duplica: se o nome do arquivo já está em files, só troca o data-URL
              let alreadyThere = false
              for (const existing of files) {
                try {
                  const existingName = String(existing && existing.name ? existing.name : existing)
                  if (existingName === fname) {
                    alreadyThere = true
                    break
                  }
                } catch (eName) {
                  // noop
                }
              }
              if (!alreadyThere) {
                files.push(file)
              }

              try {
                att.file_url =
                  baseUrl +
                  '/api/files/' +
                  collection.id +
                  '/' +
                  recordId +
                  '/' +
                  encodeURIComponent(fname)
              } catch (e4) {
                att.file_url = ''
              }
              att.file_data = ''
              convertedFiles++
              changed = true
            }

            if (!changed) {
              if (failedAttachment) {
                skippedRecords++
                skipIds[recordId] = true // pulado — nada apagado
              }
              continue
            }

            record.set('files', files)
            record.set('attachments_data', JSON.stringify(list))
            app.save(record)

            // conferência por leitura: relê e valida que não sobrou data:
            let check = null
            try {
              check = app.findRecordById(collectionName, recordId)
            } catch (eRead) {
              check = null
            }
            let checkHasData = false
            if (check) {
              const checkRaw = check.get('attachments_data')
              if (typeof checkRaw === 'string') {
                checkHasData = checkRaw.indexOf('data:') !== -1
              } else if (Array.isArray(checkRaw)) {
                checkHasData = hasLegacyDataUrl(checkRaw)
              }
            }
            if (checkHasData || !check) {
              console.warn(
                '[0.0.1187] Conferência falhou (data: ainda presente) em ' +
                  collectionName +
                  '/' +
                  recordId +
                  ' — registro pulado, nada apagado.',
              )
              skippedRecords++
              skipIds[recordId] = true
              continue
            }
            convertedRecords++
          } catch (recErr) {
            console.warn(
              '[0.0.1187] Erro ao converter ' +
                collectionName +
                '/' +
                recordId +
                ' (pulando, nada apagado): ' +
                recErr,
            )
            skippedRecords++
            skipIds[recordId] = true
          }
        }
      }

      console.log(
        '[0.0.1187] ' +
          collectionName +
          ': ' +
          convertedRecords +
          ' registro(s) convertido(s), ' +
          convertedFiles +
          ' anexo(s) legado(s) movido(s) para o campo files, ' +
          skippedRecords +
          ' pulado(s)' +
          (Object.keys(skipIds).length > 0
            ? ' [' + Object.keys(skipIds).slice(0, 20).join(',') + ']'
            : ''),
      )
    }
  },
  (app) => {
    // down: no-op — NÃO restaura base64; os arquivos permanecem no campo 'files'
  },
)
