/// <reference path="../pb_data/types.d.ts" />
// [1767511204] Diagnóstico + conversão definitiva base64→files (PS/OS).
// A 1767511203 varreu tudo e converteu 0 sem marcar skip: suspeita de que
// record.get('attachments_data') no Goja chega em forma não contemplada
// (JSON bruto, objeto Goja, etc.), caindo no ramo list=[] em silêncio.
// Esta migração:
//  1. DIAGNOSTICA por registro: grava em migration_logs o tipo real do valor
//     bruto (typeof, string/array/outro, tamanho, primeiros ~80 caracteres).
//  2. TRATA TODAS as formas: string → JSON.parse; Array → direto; outro →
//     String(raw) → JSON.parse; se falhar, loga 'skip' com o tipo e continua.
//  3. CONVERTE como a 1767511203 (data-URL → bytes → $filesystem.fileFromBytes
//     → files, file_url = baseUrl + /api/files/..., file_data limpo), com
//     fallback app.saveNoValidate e CONFERÊNCIA POR LEITURA por registro.
//  4. RESUMO por coleção: scanned/convertedRecords/convertedFiles/skipped/
//     diagTypes (contagem por tipo encontrado).
// Idempotente: só converte file_data começando com 'data:'; anexo já em files
// nunca duplica; nada é apagado. Mapas de lookup: Object.create(null), nunca
// {} indexado por variável. NÃO edita as migrações 1767511200/1202/1203.

const RUN_KEY = 'legacy-attachments-1767511204'
const PAGE_SIZE = 50
const MAX_RECORDS = 20000
const MAX_LOGS = 400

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
    throw new Error('[1767511204] migration_logs nao persistiu (padrao applied-sem-efetivar)')
  }
  return check
}

function base64ToBytes(b64) {
  const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const B64_INDEX = Object.create(null)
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

// Normaliza TODAS as formas possíveis do valor bruto para uma lista JS.
// Devolve { list, shape, parseError }.
function normalizeAttachments(raw) {
  const shape = {}
  shape.typeof = typeof raw
  shape.isNull = raw === null
  shape.isArray = Object.prototype.toString.call(raw) === '[object Array]'

  // (b) Array direto
  if (shape.isArray) {
    shape.shapeName = 'array'
    return { list: raw, shape: shape.shapeName, parseError: '' }
  }
  // (a) string → JSON.parse
  if (typeof raw === 'string') {
    shape.shapeName = 'string'
    shape.length = raw.length
    if (raw.trim() === '') {
      return { list: [], shape: 'string-vazia', parseError: '' }
    }
    try {
      const parsed = JSON.parse(raw)
      if (Object.prototype.toString.call(parsed) === '[object Array]') {
        return { list: parsed, shape: 'string-json-array', parseError: '' }
      }
      // string JSON que não é array: trata como anexo único, se der objeto
      if (parsed && typeof parsed === 'object') {
        return { list: [parsed], shape: 'string-json-object', parseError: '' }
      }
      return { list: [], shape: 'string-json-escalar', parseError: '' }
    } catch (e) {
      return { list: [], shape: 'string-nao-parseavel', parseError: String(e) }
    }
  }
  // (c) qualquer outra forma: tenta String(raw) e depois JSON.parse
  shape.shapeName = 'outro'
  let s = ''
  try {
    s = String(raw)
  } catch (e) {
    return { list: [], shape: 'outro-String-falhou', parseError: String(e) }
  }
  shape.stringLength = s.length
  if (s.trim() === '') {
    return { list: [], shape: 'outro-vazio', parseError: '' }
  }
  try {
    const parsed = JSON.parse(s)
    if (Object.prototype.toString.call(parsed) === '[object Array]') {
      return { list: parsed, shape: 'outro-json-array', parseError: '' }
    }
    if (parsed && typeof parsed === 'object') {
      return { list: [parsed], shape: 'outro-json-object', parseError: '' }
    }
    return { list: [], shape: 'outro-json-escalar', parseError: '' }
  } catch (e) {
    return { list: [], shape: 'outro-nao-parseavel', parseError: String(e) }
  }
}

migrate(
  (app) => {
    let logsCol = null
    try {
      logsCol = ensureLogsCollection(app)
    } catch (eCol) {
      console.warn('[1767511204] Sem migration_logs: ' + eCol + ' — segue sem rastro.')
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
      const diagTypes = Object.create(null)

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

            // ---- DIAGNÓSTICO por registro (tipo real do valor bruto) ----
            const probe = normalizeAttachments(raw)
            diagTypes[probe.shape] = (diagTypes[probe.shape] || 0) + 1
            if (probe.shape !== 'string-vazia' && probe.shape !== 'outro-vazio') {
              let preview = ''
              try {
                preview = String(raw).slice(0, 80)
              } catch (_) {
                preview = '<indisponivel>'
              }
              const sizeInfo =
                probe.shape.indexOf('string') === 0
                  ? 'len=' + (probe.length != null ? probe.length : '?')
                  : ''
              addLog(
                collectionName,
                recordId,
                'diag',
                'typeof=' +
                  probe.typeof +
                  ' isArray=' +
                  probe.isArray +
                  ' shape=' +
                  probe.shape +
                  ' ' +
                  sizeInfo +
                  ' preview=' +
                  preview,
              )
            }

            const list = probe.list
            if (!probe.list || probe.list.length === 0) continue // sem anexos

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
              } else if (Object.prototype.toString.call(checkRaw) === '[object Array]') {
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
              } else {
                const reprobe = normalizeAttachments(checkRaw)
                for (const a of reprobe.list) {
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
              const checkFiles = check.get('files') || []
              const checkFileCount = Array.isArray(checkFiles)
                ? checkFiles.length
                : checkFiles
                  ? 1
                  : 0
              if (checkFileCount === 0) checkHasData = true
            }
            if (checkHasData || !check) {
              skippedRecords++
              addLog(
                collectionName,
                recordId,
                'error',
                'conferencia falhou apos save (data: ainda presente / files vazio)',
              )
              continue
            }
            convertedRecords++
            addLog(
              collectionName,
              recordId,
              'converted',
              'ok; files=' + (Array.isArray(check.get('files')) ? check.get('files').length : 1),
            )
          } catch (recErr) {
            skippedRecords++
            addLog(collectionName, recordId, 'error', 'excecao: ' + recErr)
          }
        }
        if (scanned > MAX_RECORDS) break
      }

      const diagSummaryParts = []
      for (const key in diagTypes) {
        if (Object.prototype.hasOwnProperty.call(diagTypes, key)) {
          diagSummaryParts.push(key + '=' + diagTypes[key])
        }
      }
      const summaryMsg =
        'scanned=' +
        scanned +
        ' convertedRecords=' +
        convertedRecords +
        ' convertedFiles=' +
        convertedFiles +
        ' skipped=' +
        skippedRecords +
        ' diagTypes[' +
        diagSummaryParts.join(' ') +
        ']'
      addLog(collectionName, '', 'summary', summaryMsg)
      console.log('[1767511204] ' + collectionName + ': ' + summaryMsg)
    }
  },
  (app) => {
    // down: no-op — NÃO restaura base64; os arquivos permanecem no campo files.
    // (migration_logs fica: é o rastro da conferência por leitura.)
  },
)
