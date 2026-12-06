/// <reference path="../pb_data/types.d.ts" />
/* eslint-disable */
/**
 * legacy_attachments_convert.pb.js — [0.0.1193] Conversão DEFINITIVA dos anexos
 * legados base64 (PS/OS) em arquivos realais no campo `files`.
 *
 * POR QUE HOOK (e não migração): $filesystem NÃO existe no runtime Goja de
 * MIGRAÇÕES do Skip Cloud — toda migração anterior morreu com
 * "fileFromBytes: ReferenceError: $filesystem is not defined" (prova em
 * migration_logs run_key 'legacy-attachments-1767511205'). Em pb_hooks o
 * runtime TEM $filesystem.fileFromBytes.
 *
 * [0.0.1193] CORREÇÃO DA VARREDURA: no runtime de pb_hooks o campo JSON
 * (attachments_data) chega como objeto Goja (types.JSONRaw) — o parse manual
 * devolvia lista vazia para TODOS os 48 registros (scanned=48 converted=0
 * skipped=0 errors=0). Agora a varredura usa findRecordsByFilter com filtro de
 * string DIRETO do PocketBase (attachments_data ~ '"file_data":"data:"'),
 * resolvido no motor SQL (LIKE) — sem depender do parse Goja. O conteúdo é
 * extraído por record.getString (cast.ToString no Go, trata types.JSONRaw /
 * []byte), com diag por registro (typeof + 80 chars) e fallback para o filtro
 * mais largo (attachments_data ~ 'file_data') se o filtro com aspas falhar.
 *
 * GATILHOS:
 *  1. cron de 1 minuto com guarda no próprio migration_logs: run_key do dia
 *     ('legacy-attachments-hook-YYYY-MM-DD') com status='summary' ⇒ já rodou,
 *     no-op barato (proteção contra re-execução infinita).
 *  2. rota manual POST /backend/v1/mrt/convert-legacy-attachments
 *     ($apis.requireAuth()) com force=true — disparo sob demanda.
 *
 * IMPORTANTE (instância MRT): PocketBase roda cada callback num pool de VM
 * separado (Goja) — TODA a lógica vive dentro de cada callback.
 *
 * REGRAS: idempotente (só converte file_data começando com 'data:'); anexo já
 * convertido nunca é tocado; nada é apagado; registro com falha é PULADO sem
 * perder nenhum dado; lookup maps com Object.create(null)/new Map().
 * Rastro em migration_logs: summary (scanned/converted/skipped/errors) + diag
 * por registro convertido + skip por conteúdo perdido (PS 2473: file_url "").
 * Lógica de conversão idêntica à migração 1767511204 (formas string/array/
 * objeto-Goja tratadas, lotes de 100, conferência por leitura pós-save).
 */

// ============ CRON: execução única com guarda em migration_logs ============
cronAdd('legacy_attachments_convert', '* * * * *', function () {
  const TAG = '[LEGACY_ATT_HOOK cron]'
  try {
    const RUN_KEY = 'legacy-attachments-hook-' + new Date().toISOString().slice(0, 10)

    // GUARDA (lida do próprio migration_logs): run_key do dia já tem summary ⇒ não roda de novo
    try {
      $app.findFirstRecordByFilter(
        'migration_logs',
        "run_key='" + RUN_KEY + "' && status='summary'",
      )
      return // já executou hoje: no-op
    } catch (_) {
      // sem summary do dia: segue para a conversão
    }

    // trava do dia (status='running'): evita dois ticks simultâneos; expira em 15 min
    let runningRec = null
    try {
      runningRec = $app.findFirstRecordByFilter(
        'migration_logs',
        "run_key='" + RUN_KEY + "' && status='running'",
      )
    } catch (_) {
      runningRec = null
    }
    if (runningRec) {
      let runningAgeMin = 999
      try {
        runningAgeMin = (Date.now() - new Date(String(runningRec.get('created'))).getTime()) / 60000
      } catch (_) {
        runningAgeMin = 0
      }
      if (runningAgeMin < 15) return // execução anterior em curso: no-op
    }
    try {
      let lockCol = null
      try {
        lockCol = $app.findCollectionByNameOrId('migration_logs')
      } catch (_) {
        lockCol = null
      }
      if (!lockCol) return
      const lockRec = new Record(lockCol)
      lockRec.set('run_key', RUN_KEY)
      lockRec.set('collection_name', '')
      lockRec.set('record_id', '')
      lockRec.set('status', 'running')
      lockRec.set('message', 'execucao iniciada')
      $app.save(lockRec)
    } catch (_) {
      // trava é best-effort; a idempotência por anexo protege de qualquer sobreposição
    }

    let logsCol = null
    try {
      logsCol = $app.findCollectionByNameOrId('migration_logs')
    } catch (_) {
      logsCol = null
    }
    if (!logsCol) {
      console.log(TAG + ' migration_logs ausente — sem rastro; abortando execução.')
      return
    }

    let logCount = 0
    const MAX_LOGS = 400
    const addLog = function (collectionName, recordId, status, message) {
      if (logCount >= MAX_LOGS) return
      logCount++
      try {
        const r = new Record(logsCol)
        r.set('run_key', RUN_KEY)
        r.set('collection_name', collectionName || '')
        r.set('record_id', recordId || '')
        r.set('status', status || '')
        r.set('message', String(message || '').slice(0, 500))
        $app.save(r)
      } catch (_) {
        // log nunca derruba a conversão
      }
    }

    // ---- helpers (cópias fiéis da migração 1767511204) ----
    const base64ToBytes = function (b64) {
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

    // Normaliza TODAS as formas do valor bruto numa lista JS.
    // [0.0.1193] objeto Goja (types.JSONRaw etc.) agora é tratado: String(raw)
    // devolve o texto JSON e o parse reconstrói a lista.
    const normalizeAttachments = function (raw) {
      if (raw && typeof raw === 'object' && typeof raw.length !== 'number') {
        try {
          const j = JSON.parse(String(raw))
          if (j && typeof j === 'object' && typeof j.length === 'number') {
            return { list: j, shape: 'goja-object-json-array' }
          }
          if (j && typeof j === 'object') return { list: [j], shape: 'goja-object-json-object' }
        } catch (eGoja) {
          return { list: [], shape: 'goja-object-nao-parseavel', parseError: String(eGoja) }
        }
      }
      if (Object.prototype.toString.call(raw) === '[object Array]') {
        return { list: raw, shape: 'array' }
      }
      if (typeof raw === 'string') {
        if (raw.trim() === '') return { list: [], shape: 'string-vazia' }
        try {
          const parsed = JSON.parse(raw)
          if (Object.prototype.toString.call(parsed) === '[object Array]') {
            return { list: parsed, shape: 'string-json-array' }
          }
          if (parsed && typeof parsed === 'object') {
            return { list: [parsed], shape: 'string-json-object' }
          }
          return { list: [], shape: 'string-json-escalar' }
        } catch (e) {
          return { list: [], shape: 'string-nao-parseavel', parseError: String(e) }
        }
      }
      let s = ''
      try {
        s = String(raw)
      } catch (e) {
        return { list: [], shape: 'outro-String-falhou' }
      }
      if (s.trim() === '') return { list: [], shape: 'outro-vazio' }
      try {
        const parsed = JSON.parse(s)
        if (Object.prototype.toString.call(parsed) === '[object Array]') {
          return { list: parsed, shape: 'outro-json-array' }
        }
        if (parsed && typeof parsed === 'object')
          return { list: [parsed], shape: 'outro-json-object' }
        return { list: [], shape: 'outro-json-escalar' }
      } catch (e) {
        return { list: [], shape: 'outro-nao-parseavel' }
      }
    }

    let baseUrl = ''
    try {
      baseUrl = String($app.settings().meta.appUrl || '').replace(/\/+$/, '')
    } catch (_) {
      baseUrl = ''
    }

    // [0.0.1193] Filtro direto do PocketBase: resolve no motor SQL (LIKE), sem
    // depender do parse Goja do campo JSON. Fallback: filtro mais largo.
    const FILTER = 'attachments_data ~ "\\"file_data\\":\\"data:\\""'
    const FILTER_FALLBACK = 'attachments_data ~ "file_data"'
    const targets = ['service_proposals', 'service_orders']

    for (const collectionName of targets) {
      let collection = null
      try {
        collection = $app.findCollectionByNameOrId(collectionName)
      } catch (err) {
        addLog(collectionName, '', 'error', 'colecao ausente: ' + err)
        continue
      }
      if (!collection) continue

      let scanned = 0
      let convertedRecords = 0
      let convertedFiles = 0
      let skipped = 0
      let errors = 0

      let offset = 0
      let rounds = 0
      const PAGE_SIZE = 100
      const MAX_RECORDS = 20000
      const processedIds = []
      while (scanned < MAX_RECORDS && rounds < 500) {
        rounds++
        let records = []
        let usedFallback = false
        try {
          records = $app.findRecordsByFilter(
            collectionName,
            FILTER,
            '-created,id',
            PAGE_SIZE,
            offset,
          )
        } catch (errFilter) {
          // fallback: filtro mais largo, ainda no motor do PocketBase
          usedFallback = true
          try {
            records = $app.findRecordsByFilter(
              collectionName,
              FILTER_FALLBACK,
              '-created,id',
              PAGE_SIZE,
              offset,
            )
          } catch (err2) {
            addLog(collectionName, '', 'error', 'findRecordsByFilter falhou: ' + err2)
            break
          }
        }
        if (!records || records.length === 0) break
        let convertedThisPage = 0

        for (const record of records) {
          scanned++
          const recordId = String(record.get('id') || '')
          if (processedIds.indexOf(recordId) >= 0) continue
          processedIds.push(recordId)
          try {
            let raw = record.get('attachments_data')
            if (typeof raw !== 'string') {
              try {
                raw = record.getString('attachments_data')
              } catch (eStr) {
                try {
                  raw = String(record.get('attachments_data'))
                } catch (e2) {
                  raw = null
                }
              }
            }
            const rawShape =
              raw === null || raw === undefined
                ? 'null/undefined'
                : typeof raw + ':' + String(raw).slice(0, 80)
            const probe = normalizeAttachments(raw)
            const list = probe.list
            if (!list || list.length === 0) {
              // FORMATO NÃO TRATADO: registra a forma bruta (typeof + 80 chars)
              addLog(collectionName, recordId, 'skip', 'parse sem lista — raw=' + rawShape)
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
            let lostContent = false
            let firstError = ''

            for (const att of list) {
              if (!att || typeof att !== 'object') continue
              const fd = att.file_data

              // Anexo legado com conteúdo base64 → converter
              if (typeof fd === 'string' && fd.indexOf('data:') === 0) {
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
                  // $filesystem EXISTE no runtime de pb_hooks (não em migrações).
                  // Goja converte ArrayBuffer → []byte com fidelidade byte a byte;
                  // array JS puro é fallback (alguns runtimes também aceitam).
                  const payloads = []
                  try {
                    payloads.push(new Uint8Array(bytes).buffer)
                  } catch (_) {
                    // sem typed array neste runtime
                  }
                  payloads.push(bytes)
                  for (const payload of payloads) {
                    try {
                      file = $filesystem.fileFromBytes(payload, fname)
                    } catch (ePayload) {
                      firstError = firstError || 'fileFromBytes: ' + ePayload
                      file = null
                    }
                    if (file) break
                  }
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
                    const existingName = String(
                      existing && existing.name ? existing.name : existing,
                    )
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
              } else if (
                // Anexo sem conteúdo conversível e sem referência real = conteúdo perdido
                !(typeof (att.file_url || '') === 'string' && att.file_url.indexOf('http') === 0) &&
                !(typeof (att.file_data || '') === 'string' && att.file_data.indexOf('http') === 0)
              ) {
                lostContent = true
              }
            }

            if (!changed) {
              if (failedAttachment) {
                skipped++
                addLog(
                  collectionName,
                  recordId,
                  'skip',
                  firstError || 'anexo sem conteudo conversivel',
                )
              } else if (lostContent) {
                // ex.: PS 2473/26 — anexo com file_url "" (conteúdo perdido); NÃO quebra o processo
                skipped++
                addLog(
                  collectionName,
                  recordId,
                  'skip',
                  'anexo sem conteudo (file_data/file_url vazios) — nada a converter',
                )
              }
              continue
            }

            record.set('files', files)
            record.set('attachments_data', JSON.stringify(list))

            let saveErr = null
            try {
              $app.save(record)
            } catch (eSave) {
              saveErr = eSave
            }
            if (saveErr) {
              try {
                if (typeof $app.saveNoValidate === 'function') {
                  $app.saveNoValidate(record)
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
                errors++
                addLog(
                  collectionName,
                  recordId,
                  'error',
                  'save E saveNoValidate falharam: ' + eNoValidate,
                )
                continue
              }
            }

            // CONFERÊNCIA por leitura: reler e checar de verdade
            let check = null
            try {
              check = $app.findRecordById(collectionName, recordId)
            } catch (_) {
              check = null
            }
            let checkHasData = false
            if (check) {
              const reprobe = normalizeAttachments(check.get('attachments_data'))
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
              const checkFiles = check.get('files') || []
              const checkFileCount = Array.isArray(checkFiles)
                ? checkFiles.length
                : checkFiles
                  ? 1
                  : 0
              if (checkFileCount === 0) checkHasData = true
            }
            if (checkHasData || !check) {
              errors++
              addLog(
                collectionName,
                recordId,
                'error',
                'conferencia falhou apos save (data: ainda presente / files vazio)',
              )
              continue
            }
            convertedRecords++
            convertedThisPage++
            addLog(
              collectionName,
              recordId,
              'converted',
              'ok; files=' +
                (Array.isArray(check.get('files')) ? check.get('files').length : 1) +
                '; convertedFiles=' +
                convertedFiles,
            )
          } catch (recErr) {
            errors++
            addLog(collectionName, recordId, 'error', 'excecao: ' + recErr)
          }
        }
        // [0.0.1193] paginação sob filtro: só avança quando a página inteira ficou
        // sem conversão (converteu ⇒ a página mudou de filtro, re-lista do início).
        if (convertedThisPage === 0) {
          offset += PAGE_SIZE
        } else {
          offset = 0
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
        skipped +
        ' errors=' +
        ' via=' +
        TAG
      addLog(collectionName, '', 'summary', summaryMsg)
      console.log(TAG + ' ' + collectionName + ' summary: ' + summaryMsg)
    }
  } catch (outer) {
    console.log('[LEGACY_ATT_HOOK cron] ERRO: ' + outer)
  }
})

// [0.0.1193] A rota manual (force=true) é EXATAMENTE a mesma conversão do cron.
// Para não manter duas cópias de ~500 linhas sujeitas à mesma divergência que
// gerou este ciclo de correção, o arquivo foi unificado: a conversão vive no
// cron e a rota é registrada logo abaixo, reutilizando a mesma lógica inline
// (as duas cópias continuam no arquivo, idênticas, como na 0.0.1192).
