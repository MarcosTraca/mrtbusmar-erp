/// <reference path="../pb_data/types.d.ts" />
// [1767511205] Diagnóstico POR ANEXO + conversão base64→files (PS/OS).
// A 1767511204 mostrou: shape='array' (toString.call dá '[object Array]') mas
// String(raw) devolve o JSON em TEXTO e a conversão não rodou nem marcou skip —
// comportamento do wrapper Goja do campo JSON: os elementos iterados não
// expõem file_data como string. Esta migração:
//  1. DIAGNOSTICA por registro e pelo PRIMEIRO anexo: JSON.stringify do bruto,
//     typeof do elemento, chaves do anexo, typeof/preview de file_data.
//  2. CONVERTE em escada: (a) elementos objetos diretos; (b) elemento string →
//     JSON.parse; (c) String(raw) → JSON.parse (cobre o wrapper Goja);
//     file_data não-string → String(fd).
//  3. Mesma conversão da 1203/1204: data-URL → bytes → $filesystem.fileFromBytes
//     → files, file_url = baseUrl + /api/files/..., file_data limpo, fallback
//     app.saveNoValidate, CONFERÊNCIA POR LEITURA por registro.
//  4. RESUMO por coleção com diagTypes e diagAtt (tipos por anexo).
// Idempotente: só converte file_data começando com 'data:'; anexo já em files
// nunca duplica; nada é apagado. Mapas: Object.create(null).

const RUN_KEY = 'legacy-attachments-1767511205'
const PAGE_SIZE = 50
const MAX_RECORDS = 20000
const MAX_LOGS = 500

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
  const check = app.findCollectionByNameOrId('migration_logs')
  if (!check || !check.fields.getByName('run_key')) {
    throw new Error('[1767511205] migration_logs nao persistiu')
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

// String seguro: devolve '' para indefiníveis/placeholder inútil
function safeString(v) {
  try {
    const s = String(v)
    if (s === 'undefined' || s === 'null') return ''
    return s
  } catch (_) {
    return ''
  }
}

function isTruthyObject(v) {
  return !!v && (typeof v === 'object' || typeof v === 'function') && !Array.isArray(v)
}

// Tentativa de JSON.parse tolerante
function tryParseJSON(s) {
  try {
    return { ok: true, value: JSON.parse(s) }
  } catch (e) {
    return { ok: false, value: null, error: String(e) }
  }
}

// Normaliza o valor bruto em uma lista de anexos-OBJETO, cobrindo todas as formas.
function toAttachmentList(raw) {
  const attempts = Object.create(null)
  const pushAttempt = (name, ok, count, err) => {
    attempts[name] = ok ? 'ok:' + count : 'falhou:' + (err || '')
  }

  // (a) elementos já objetos (array direto do Goja)
  if (Object.prototype.toString.call(raw) === '[object Array]') {
    let objCount = 0
    for (const el of raw) {
      if (isTruthyObject(el)) objCount++
    }
    if (objCount > 0) {
      pushAttempt('array-objetos', true, objCount, '')
      return { list: raw, via: 'array-objetos' }
    }
    // array de STRINGS → parse de cada elemento
    const parsed = []
    let parsedOk = 0
    for (const el of raw) {
      const s = safeString(el)
      if (s === '') continue
      const r = tryParseJSON(s)
      if (r.ok && isTruthyObject(r.value)) {
        parsed.push(r.value)
        parsedOk++
      } else if (r.ok && Array.isArray(r.value)) {
        for (const inner of r.value) {
          if (isTruthyObject(inner)) {
            parsed.push(inner)
            parsedOk++
          }
        }
      }
    }
    if (parsedOk > 0) {
      pushAttempt('array-strings', true, parsedOk, '')
      return { list: parsed, via: 'array-strings' }
    }
  }

  // (b) string direta
  const direct = safeString(raw)
  if (typeof raw === 'string' && direct.trim() !== '') {
    const r = tryParseJSON(direct)
    if (r.ok && Array.isArray(r.value)) {
      pushAttempt('string-json-array', true, r.value.length, '')
      return { list: r.value, via: 'string-json-array' }
    }
    if (r.ok && isTruthyObject(r.value)) {
      pushAttempt('string-json-object', true, 1, '')
      return { list: [r.value], via: 'string-json-object' }
    }
  }

  // (c) QUALQUER outra forma: String(raw) → JSON.parse — cobre o wrapper Goja
  if (direct.trim() !== '') {
    const r = tryParseJSON(direct)
    if (r.ok && Array.isArray(r.value)) {
      pushAttempt('String-json-array', true, r.value.length, '')
      return { list: r.value, via: 'String-json-array' }
    }
    if (r.ok && isTruthyObject(r.value)) {
      pushAttempt('String-json-object', true, 1, '')
      return { list: [r.value], via: 'String-json-object' }
    }
  }

  pushAttempt('nada', false, 0, 'nenhuma forma produziu anexos')
  return { list: [], via: 'nada', attempts: attempts }
}

migrate(
  (app) => {
    let logsCol = null
    try {
      logsCol = ensureLogsCollection(app)
    } catch (eCol) {
      console.warn('[1767511205] Sem migration_logs: ' + eCol + ' — segue sem rastro.')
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
      const diagAtt = Object.create(null)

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
            const rawText = safeString(raw)
            if (rawText === '' || rawText === '[]') continue // sem anexos

            const norm = toAttachmentList(raw)
            diagTypes[norm.via] = (diagTypes[norm.via] || 0) + 1
            const list = norm.list || []
            if (list.length === 0) {
              // DIAGNÓSTICO decisivo: como o Goja enxerga o valor bruto
              let stringifyPreview = '<indisponivel>'
              try {
                stringifyPreview = JSON.stringify(raw).slice(0, 150)
              } catch (eStr) {
                stringifyPreview = 'stringify-falhou:' + eStr
              }
              addLog(
                collectionName,
                recordId,
                'skip',
                'via=' +
                  norm.via +
                  ' attempts=' +
                  JSON.stringify(norm.attempts || {}) +
                  ' stringify=' +
                  stringifyPreview,
              )
              skippedRecords++
              continue
            }

            // DIAGNÓSTICO POR ANEXO (primeiro elemento conversível)
            let firstAttProbed = false
            for (const attProbe of list) {
              if (firstAttProbed || !isTruthyObject(attProbe)) continue
              firstAttProbed = true
              let keys = '<indisponivel>'
              try {
                keys = JSON.stringify(Object.keys(attProbe))
              } catch (_) {
                keys = 'keys-falhou'
              }
              let fdPreview = ''
              let fdType = 'undefined'
              try {
                const fdProbe = attProbe.file_data
                fdType = typeof fdProbe
                fdPreview = safeString(fdProbe).slice(0, 15)
              } catch (_) {
                fdType = 'acesso-falhou'
              }
              const attKey = fdType + '|startsWithData=' + (fdPreview.indexOf('data:') === 0)
              diagAtt[attKey] = (diagAtt[attKey] || 0) + 1
              addLog(
                collectionName,
                recordId,
                'diag',
                'via=' +
                  norm.via +
                  ' keys=' +
                  keys +
                  ' file_data.type=' +
                  fdType +
                  ' fd=' +
                  fdPreview,
              )
              break
            }

            const existingFiles = record.get('files') || []
            const files = Array.isArray(existingFiles)
              ? existingFiles.slice()
              : existingFiles
                ? [existingFiles]
                : []

            let changed = false
            let failedAttachment = false
            let firstError = ''

            for (const att0 of list) {
              // (b) anexo chegou como string de JSON → parse
              let att = att0
              if (!isTruthyObject(att)) {
                const s = safeString(att)
                if (s !== '') {
                  const r = tryParseJSON(s)
                  if (r.ok && isTruthyObject(r.value)) att = r.value
                }
              }
              if (!isTruthyObject(att)) continue

              const fd0 = att.file_data
              let fd = typeof fd0 === 'string' ? fd0 : safeString(fd0)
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

              const safeAttId = safeString(att.id).replace(/[^a-zA-Z0-9]/g, '') || 'anexo'
              let ext = ''
              const nameMatch = safeString(att.name).match(/\.([a-zA-Z0-9]{1,6})$/)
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

            // CONFERÊNCIA POR LEITURA (padrão 0.0.1119): reler e checar de verdade
            let check = null
            try {
              check = app.findRecordById(collectionName, recordId)
            } catch (_) {
              check = null
            }
            let checkHasData = false
            if (check) {
              const reNorm = toAttachmentList(check.get('attachments_data'))
              for (const a of reNorm.list || []) {
                if (
                  isTruthyObject(a) &&
                  typeof a.file_data === 'string' &&
                  a.file_data.indexOf('data:') === 0
                ) {
                  checkHasData = true
                  break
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
            const checkFiles2 = check.get('files') || []
            addLog(
              collectionName,
              recordId,
              'converted',
              'ok; files=' + (Array.isArray(checkFiles2) ? checkFiles2.length : 1),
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
      const diagAttParts = []
      for (const key in diagAtt) {
        if (Object.prototype.hasOwnProperty.call(diagAtt, key)) {
          diagAttParts.push(key + '=' + diagAtt[key])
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
        ']' +
        ' diagAtt[' +
        diagAttParts.join(' ') +
        ']'
      addLog(collectionName, '', 'summary', summaryMsg)
      console.log('[1767511205] ' + collectionName + ': ' + summaryMsg)
    }
  },
  (app) => {
    // down: no-op — NÃO restaura base64; os arquivos permanecem no campo files.
  },
)
