/// <reference path="../pb_data/types.d.ts" />
// [Reparo 1767511203] Refaz a conversão base64→files (PS/OS) COM RASTRO EXECUTÁVEL.
// A 1767511202 rodou "applied" mas converteu 0 registros; os console.warn de
// migração não vão para nenhum stream legível, então a causa ficou invisível.
// Ataques às causas prováveis:
//  1. Itera TODOS os registros (não depende do filtro json `~ "data:"`, que pode
//     não casar em findRecordsByFilter server-side).
//  2. Fallback app.saveNoValidate quando app.save falha (validação do campo files).
//  3. Rastro por registro na coleção migration_logs (só superuser) → conferência
//     por leitura via db_query: {"collection":"migration_logs","filter":"run_key ~ 'legacy-attachments-1767511203'"}
// Idempotente: só converte file_data que começa com 'data:'; anexo já em files
// nunca duplica; registro com falha é PULADO, nada é apagado.
// NÃO edita/renomeia as migrações 1767511200/1767511202 (regra do projeto).

const RUN_KEY = 'legacy-attachments-1767511203'
const PAGE_SIZE = 50
const MAX_RECORDS = 20000
const MAX_LOGS = 400 // teto de linhas de log por coleção (evita inundar o banco)

function ensureLogsCollection(app) {
  let col = null
  try {
    col = app.findCollectionByNameOrId('migration_logs')
  } catch (_) {
    col = null
  }
  if (col) return col
  col = new Collection({
    name: 'migration_logs',
    type: 'base',
    // sem nenhuma regra (null) = acesso só de superuser; nada exposto ao app
    fields: [
      { name: 'run_key', type: 'text' },
      { name: 'collection_name', type: 'text' },
      { name: 'record_id', type: 'text' },
      { name: 'status', type: 'text' },
      { name: 'message', type: 'text' },
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
    ],
  })
  app.save(col)
  // CONFERÊNCIA por leitura (padrão 0.0.1119): não confiar no "applied"
  const check = app.findCollectionByNameOrId('migration_logs')
  if (!check || !check.fields.getByName('run_key')) {
    throw new Error('[1767511203] migration_logs nao persistiu (padrao applied-sem-efetivar)')
  }
  return check
}

function base64ToBytes(b64) {
  const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const B64_INDEX = {}
  for (let ci = 0; ci < 64; ci++) B64_INDEX[B64_CHARS.charAt(ci)] = ci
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
      (B64_INDEX[clean.charAt(i + 2)] << 6) |
      B64_INDEX[clean.charAt(i + 1)]
    if (isNaN(n)) throw new Error('base64 invalido')
    out.push((n >> 16) & 0xff, (n >> 8) & 0xff)
  } else if (rem === 1) {
    throw new Error('base64 invalido (tamanho mod 4 = 1)')
  }
  return out
}

migrate(
  (app) => {
    let logsCol = null
    try {
      logsCol = ensureLogsCollection(app)
    } catch (eCol) {
      console.warn('[1767511203] Sem migration_logs: ' + eCol + ' — segue sem rastro.')
    }

    let logCount = 0
    function addLog(collectionName, recordId, status, message) {
      if (!logsCol || logCount >= MAX_LOGS) return
      logCount++
      try {
        const r = new Record(logsCol)
        r.set('run_key', RUN_KEY)
        r.set('collection_name', collectionName || '')
        r.set('record_id', recordId || '')
        r.set('status', status || '')
        r.set('message', String(message || '').slice(0, 500))
        app.save(r)
      } catch (_) {
        // log nunca derruba a migração
      }
    }

    let baseUrl = ''
    try {
      baseUrl = String(app.settings().meta.appUrl || '').replace(/\/+$/, '')
    } catch (_) {
      baseUrl = ''
    }
    addLog('', '', 'info', 'baseUrl=' + baseUrl)

    const targets = ['service_proposals', 'service_orders']

    for (const collectionName of targets) {
      let collection = null
      try {
        collection = app.findCollectionByNameOrId(collectionName)
      } catch (err) {
        addLog(collectionName, '', 'error', 'colecao ausente: ' + err)
        continue
      }
      if (!collection) continue

      let convertedRecords = 0
      let convertedFiles = 0
      let skippedRecords = 0
      let scanned = 0

      let offset = 0
      let rounds = 0
      while (offset < MAX_RECORDS && rounds < 1000) {
        rounds++
        let records = []
        try {
          records = app.findRecordsByFilter(
            collectionName,
            'id != ""',
            '-created,id',
            PAGE_SIZE,
            offset,
          )
        } catch (errSort) {
          // fallback sem sort composto
          try {
            records = app.findRecordsByFilter(collectionName, 'id != ""', '', PAGE_SIZE, offset)
          } catch (err2) {
            addLog(collectionName, '', 'error', 'findRecordsByFilter falhou: ' + err2)
            break
          }
        }
        if (!records || records.length === 0) break
        offset += records.length

        for (const record of records) {
          scanned++
          if (scanned > MAX_RECORDS) break
          const recordId = String(record.get('id') || '')
          try {
            const raw = record.get('attachments_data')
            let list = []
            if (typeof raw === 'string' && raw.trim() !== '') {
              try {
                list = JSON.parse(raw)
              } catch (eParse) {
                addLog(
                  collectionName,
                  recordId,
                  'skip',
                  'attachments_data nao-parseavel: ' + eParse,
                )
                continue
              }
            } else if (Array.isArray(raw)) {
              list = raw
            }
            if (!Array.isArray(list) || list.length === 0) continue // sem anexos

            const existingFiles = record.get('files') || []
            const files = Array.isArray(existingFiles)
              ? existingFiles.slice()
              : existingFiles
                ? [existingFiles]
                : []

            let changed = false
            let failedAttachment = false
            let firstError = ''

            for (const att of list) {
              if (!att || typeof att !== 'object') continue
              const fd = att.file_data
              if (typeof fd !== 'string' || fd.indexOf('data:') !== 0) continue

              const commaIdx = fd.indexOf(',')
              if (commaIdx < 0) {
                failedAttachment = true
                firstError = firstError || 'data-URL sem virgula'
                break
              }
              const meta = fd.slice(0, commaIdx)
              const b64 = fd.slice(commaIdx + 1)
              const mimeMatch = meta.match(/data:([^;]+)/)
              const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'

              let bytes = null
              let eB64 = null
              try {
                bytes = base64ToBytes(b64)
              } catch (e) {
                eB64 = e
              }
              if (!bytes || bytes.length === 0) {
                failedAttachment = true
                firstError = firstError || 'base64 invalido/vazio: ' + eB64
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
              } catch (eFile) {
                file = null
                firstError = firstError || 'fileFromBytes: ' + eFile
              }
              if (!file) {
                failedAttachment = true
                break
              }

              let alreadyThere = false
              for (const existing of files) {
                try {
                  const existingName = String(existing && existing.name ? existing.name : existing)
                  if (existingName === fname) {
                    alreadyThere = true
                    break
                  }
                } catch (_) {
                  // noop
                }
              }
              if (!alreadyThere) files.push(file)

              try {
                att.file_url =
                  baseUrl +
                  '/api/files/' +
                  collection.id +
                  '/' +
                  recordId +
                  '/' +
                  encodeURIComponent(fname)
              } catch (_) {
                att.file_url = ''
              }
              att.file_data = ''
              convertedFiles++
              changed = true
            }

            if (!changed) {
              if (failedAttachment) {
                skippedRecords++
                addLog(
                  collectionName,
                  recordId,
                  'skip',
                  firstError || 'anexo sem conteudo conversivel',
                )
              }
              continue
            }

            record.set('files', files)
            record.set('attachments_data', JSON.stringify(list))

            let saveErr = null
            try {
              app.save(record)
            } catch (eSave) {
              saveErr = eSave
            }
            if (saveErr) {
              try {
                if (typeof app.saveNoValidate === 'function') {
                  app.saveNoValidate(record)
                  addLog(
                    collectionName,
                    recordId,
                    'saved-novalidate',
                    'save falhou, saveNoValidate ok: ' + saveErr,
                  )
                } else {
                  throw saveErr
                }
              } catch (eNoValidate) {
                skippedRecords++
                addLog(
                  collectionName,
                  recordId,
                  'error',
                  'save E saveNoValidate falharam: ' + eNoValidate,
                )
                continue
              }
            }

            // CONFERÊNCIA por leitura (padrão 0.0.1119): reler e checar de verdade
            let check = null
            try {
              check = app.findRecordById(collectionName, recordId)
            } catch (_) {
              check = null
            }
            let checkHasData = false
            if (check) {
              const checkRaw = check.get('attachments_data')
              if (typeof checkRaw === 'string') {
                checkHasData = checkRaw.indexOf('data:') !== -1
              } else if (Array.isArray(checkRaw)) {
                for (const a of checkRaw) {
                  if (
                    a &&
                    typeof a === 'object' &&
                    typeof a.file_data === 'string' &&
                    a.file_data.indexOf('data:') === 0
                  ) {
                    checkHasData = true
                    break
                  }
                }
              }
            }
            if (checkHasData || !check) {
              skippedRecords++
              addLog(
                collectionName,
                recordId,
                'error',
                'conferencia falhou apos save (data: ainda presente)',
              )
              continue
            }
            convertedRecords++
            addLog(collectionName, recordId, 'converted', 'ok')
          } catch (recErr) {
            skippedRecords++
            addLog(collectionName, recordId, 'error', 'excecao: ' + recErr)
          }
        }
        if (scanned > MAX_RECORDS) break
      }

      addLog(
        collectionName,
        '',
        'summary',
        'scanned=' +
          scanned +
          ' convertedRecords=' +
          convertedRecords +
          ' convertedFiles=' +
          convertedFiles +
          ' skipped=' +
          skippedRecords,
      )
      console.log(
        '[1767511203] ' +
          collectionName +
          ': scanned=' +
          scanned +
          ' convertedRecords=' +
          convertedRecords +
          ' convertedFiles=' +
          convertedFiles +
          ' skipped=' +
          skippedRecords,
      )
    }
  },
  (app) => {
    // down: no-op — NÃO restaura base64; os arquivos permanecem no campo files.
    // (migration_logs fica: é o rastro da conferência por leitura.)
  },
)
