/// <reference path="../pb_data/types.d.ts" />
/* eslint-disable */
/**
 * legacy_files_repair.pb.js — [0.0.1201] Reparo dos anexos legados derrubados do
 * campo `files` por saves que substituíam a lista inteira.
 *
 * CAUSA COMPROVADA: os uploads do app (uploadAttachmentDataUrls, comentários,
 * uploadProposalAttachment/uploadOrderAttachment) enviavam multipart no campo
 * 'files' SEM o modificador '+'. No PocketBase (apis/record_crud.go) um upload
 * multipart sem prefixo/sufixo faz uploaded = SÓ os arquivos novos — a lista
 * inteira é substituída e os arquivos que saíram da lista são APAGADOS do
 * storage. Assim, editar a PS 2476/26 para anexar um DWG novo derrubou os
 * legados_* convertidos em 0.0.1194.
 *
 * O QUE ESTE HOOK FAZ (idempotente): para cada registro de service_proposals /
 * service_orders cujo attachments_data cita 'legado_<id>_', reconstrói o nome
 * esperado do arquivo (basename do file_url, ou o padrão do conversor
 * legado_<recordId>_<safeAttId>.<ext>) e recoloca na lista `files` os nomes que
 * faltam (MERGE — nada é removido). Se o arquivo ainda existir no storage, o
 * link volta a responder; se foi apagado, o comportamento é o mesmo de antes
 * (404) — nada piora.
 *
 * GATILHO: cron de 1 minuto com guarda no migration_logs (run_key do dia com
 * status='summary' ⇒ no-op). Nada é apagado; falha por registro é logada e o
 * processo segue. Lookup maps com objeto simples ({}), sem prototype.
 */

cronAdd('legacy_files_repair', '* * * * *', function () {
  const TAG = '[LEGACY_FILES_REPAIR]'
  try {
    const RUN_KEY = 'repair-legacy-files-' + new Date().toISOString().slice(0, 10)

    // Guarda: summary do dia já gravado ⇒ no-op barato
    try {
      $app.findFirstRecordByFilter(
        'migration_logs',
        "run_key='" + RUN_KEY + "' && status='summary'",
      )
      return
    } catch (_) {
      // sem summary do dia: segue
    }

    let logsCol = null
    try {
      logsCol = $app.findCollectionByNameOrId('migration_logs')
    } catch (_) {
      logsCol = null
    }
    if (!logsCol) {
      console.log(TAG + ' migration_logs ausente — abortando.')
      return
    }

    let logCount = 0
    const MAX_LOGS = 300
    const addLog = function (recordId, status, message) {
      if (logCount >= MAX_LOGS) return
      logCount++
      try {
        const r = new Record(logsCol)
        r.set('run_key', RUN_KEY)
        r.set('collection_name', '')
        r.set('record_id', recordId || '')
        r.set('status', status || '')
        r.set('message', String(message || '').slice(0, 500))
        $app.save(r)
      } catch (_) {
        // log nunca derruba o reparo
      }
    }

    const targets = ['service_proposals', 'service_orders']
    let scanned = 0
    let repairedRecords = 0
    let repairedNames = 0
    let errors = 0

    for (const collectionName of targets) {
      let col = null
      try {
        col = $app.findCollectionByNameOrId(collectionName)
      } catch (errCol) {
        addLog('', 'error', 'colecao ausente: ' + errCol)
        continue
      }
      if (!col) continue

      let offset = 0
      while (offset < 20000) {
        let records = []
        try {
          records = $app.findRecordsByFilter(collectionName, 'id != ""', '-created,id', 100, offset)
        } catch (errFilter) {
          addLog('', 'error', collectionName + ' findRecordsByFilter falhou: ' + errFilter)
          break
        }
        if (!records || records.length === 0) break
        offset += records.length

        for (const record of records) {
          scanned++
          const recordId = String(record.get('id') || '')
          let raw = ''
          try {
            raw = record.getString('attachments_data')
          } catch (_) {
            try {
              raw = String(record.get('attachments_data') || '')
            } catch (_) {
              raw = ''
            }
          }
          // Pré-check barato: só registros cujo JSON cita o prefixo legado deste id
          if (String(raw).indexOf('legado_' + recordId + '_') < 0) continue

          let list = null
          try {
            const j = JSON.parse(String(raw))
            if (Object.prototype.toString.call(j) === '[object Array]') list = j
            else if (j && typeof j === 'object') list = [j]
          } catch (_) {
            list = null
          }
          if (!list || list.length === 0) continue

          const existing = record.get('files') || []
          const files = Array.isArray(existing) ? existing.slice() : existing ? [existing] : []
          const have = {}
          for (const f of files) {
            const n = String(f && f.name ? f.name : f)
            have[n] = true
          }

          let changed = false
          const added = []
          for (const att of list) {
            if (!att || typeof att !== 'object') continue

            // Nome esperado 1: basename do file_url gravado pelo conversor
            let fname = ''
            try {
              const u = String(att.file_url || '')
              if (u.indexOf('legado_') >= 0) {
                const path = u.split('?')[0]
                const base = path.substring(path.lastIndexOf('/') + 1)
                fname = decodeURIComponent(base)
              }
            } catch (_) {
              fname = ''
            }
            // Nome esperado 2 (fallback): padrão do conversor 0.0.1194
            if (!fname) {
              const safeAttId = String(att.id || 'anexo').replace(/[^a-zA-Z0-9]/g, '') || 'anexo'
              let ext = ''
              const nm = String(att.name || '').match(/\.([a-zA-Z0-9]{1,6})$/)
              if (nm) ext = nm[1].toLowerCase()
              if (!ext) {
                const mm = String(att.file_data || '').match(/data:([^;]+)/)
                ext = mm
                  ? String(mm[1].split('/')[1] || 'bin')
                      .replace(/[^a-zA-Z0-9]/g, '')
                      .slice(0, 6)
                  : 'bin'
              }
              fname = 'legado_' + recordId + '_' + safeAttId + '.' + (ext || 'bin')
            }

            if (!fname || have[fname]) continue
            files.push(fname)
            have[fname] = true
            changed = true
            added.push(fname)
            repairedNames++
          }

          if (!changed) continue

          record.set('files', files)
          let saveErr = null
          try {
            $app.save(record)
          } catch (e) {
            saveErr = e
          }
          if (saveErr) {
            try {
              $app.saveNoValidate(record)
              addLog(recordId, 'saved-novalidate', String(saveErr))
            } catch (e2) {
              errors++
              addLog(recordId, 'error', String(e2))
              continue
            }
          }
          repairedRecords++
          addLog(recordId, 'repaired', collectionName + ' devolveu: ' + added.join(', '))
        }
      }
    }

    // Summary do dia — liga a guarda
    try {
      const r = new Record(logsCol)
      r.set('run_key', RUN_KEY)
      r.set('collection_name', '')
      r.set('record_id', '')
      r.set('status', 'summary')
      r.set(
        'message',
        'scanned=' +
          scanned +
          ' repaired=' +
          repairedRecords +
          ' names=' +
          repairedNames +
          ' errors=' +
          errors,
      )
      $app.save(r)
    } catch (_) {
      // sem summary a execução repete no próximo tick — reparo é idempotente
    }
    console.log(
      TAG +
        ' scanned=' +
        scanned +
        ' repaired=' +
        repairedRecords +
        ' names=' +
        repairedNames +
        ' errors=' +
        errors,
    )
  } catch (eOuter) {
    console.log(TAG + ' falhou: ' + eOuter)
  }
})

// Rota manual POST /backend/v1/mrt/repair-legacy-files ($apis.requireAuth()):
// dispara o reparo sob demanda, SEM depender do tick do cron. Sem guarda diária —
// cada chamada executa de fato (reparo idempotente: nomes já presentes não repetem).
routerAdd(
  'POST',
  '/backend/v1/mrt/repair-legacy-files',
  function (e) {
    const TAG = '[LEGACY_FILES_REPAIR route]'
    let logsCol = null
    try {
      logsCol = $app.findCollectionByNameOrId('migration_logs')
    } catch (_) {
      logsCol = null
    }
    if (!logsCol) return e.json(500, { error: 'migration_logs ausente — reparo abortado.' })

    const RUN_KEY = 'repair-legacy-files-force-' + new Date().toISOString().replace(/[:.]/g, '-')
    let logCount = 0
    const addLog = function (recordId, status, message) {
      if (logCount >= 300) return
      logCount++
      try {
        const r = new Record(logsCol)
        r.set('run_key', RUN_KEY)
        r.set('collection_name', '')
        r.set('record_id', recordId || '')
        r.set('status', status || '')
        r.set('message', String(message || '').slice(0, 500))
        $app.save(r)
      } catch (_) {
        // log nunca derruba o reparo
      }
    }

    const targets = ['service_proposals', 'service_orders']
    let scanned = 0
    let repairedRecords = 0
    let repairedNames = 0
    let errors = 0

    for (const collectionName of targets) {
      let col = null
      try {
        col = $app.findCollectionByNameOrId(collectionName)
      } catch (errCol) {
        addLog('', 'error', 'colecao ausente: ' + errCol)
        continue
      }
      if (!col) continue

      let offset = 0
      while (offset < 20000) {
        let records = []
        try {
          records = $app.findRecordsByFilter(collectionName, 'id != ""', '-created,id', 100, offset)
        } catch (errFilter) {
          addLog('', 'error', collectionName + ' findRecordsByFilter falhou: ' + errFilter)
          break
        }
        if (!records || records.length === 0) break
        offset += records.length

        for (const record of records) {
          scanned++
          const recordId = String(record.get('id') || '')
          let raw = ''
          try {
            raw = record.getString('attachments_data')
          } catch (_) {
            try {
              raw = String(record.get('attachments_data') || '')
            } catch (_) {
              raw = ''
            }
          }
          if (String(raw).indexOf('legado_' + recordId + '_') < 0) continue

          let list = null
          try {
            const j = JSON.parse(String(raw))
            if (Object.prototype.toString.call(j) === '[object Array]') list = j
            else if (j && typeof j === 'object') list = [j]
          } catch (_) {
            list = null
          }
          if (!list || list.length === 0) continue

          const existing = record.get('files') || []
          const files = Array.isArray(existing) ? existing.slice() : existing ? [existing] : []
          const have = {}
          for (const f of files) {
            const n = String(f && f.name ? f.name : f)
            have[n] = true
          }

          let changed = false
          const added = []
          for (const att of list) {
            if (!att || typeof att !== 'object') continue

            let fname = ''
            try {
              const u = String(att.file_url || '')
              if (u.indexOf('legado_') >= 0) {
                const path = u.split('?')[0]
                const base = path.substring(path.lastIndexOf('/') + 1)
                fname = decodeURIComponent(base)
              }
            } catch (_) {
              fname = ''
            }
            if (!fname) {
              const safeAttId = String(att.id || 'anexo').replace(/[^a-zA-Z0-9]/g, '') || 'anexo'
              let ext = ''
              const nm = String(att.name || '').match(/\.([a-zA-Z0-9]{1,6})$/)
              if (nm) ext = nm[1].toLowerCase()
              if (!ext) {
                const mm = String(att.file_data || '').match(/data:([^;]+)/)
                ext = mm
                  ? String(mm[1].split('/')[1] || 'bin')
                      .replace(/[^a-zA-Z0-9]/g, '')
                      .slice(0, 6)
                  : 'bin'
              }
              fname = 'legado_' + recordId + '_' + safeAttId + '.' + (ext || 'bin')
            }

            if (!fname || have[fname]) continue
            files.push(fname)
            have[fname] = true
            changed = true
            added.push(fname)
            repairedNames++
          }

          if (!changed) continue

          record.set('files', files)
          let saveErr = null
          try {
            $app.save(record)
          } catch (eSave) {
            saveErr = eSave
          }
          if (saveErr) {
            try {
              $app.saveNoValidate(record)
              addLog(recordId, 'saved-novalidate', String(saveErr))
            } catch (e2) {
              errors++
              addLog(recordId, 'error', String(e2))
              continue
            }
          }
          repairedRecords++
          addLog(recordId, 'repaired', collectionName + ' devolveu: ' + added.join(', '))
        }
      }
    }

    try {
      const r = new Record(logsCol)
      r.set('run_key', RUN_KEY)
      r.set('collection_name', '')
      r.set('record_id', '')
      r.set('status', 'summary')
      r.set(
        'message',
        'scanned=' +
          scanned +
          ' repaired=' +
          repairedRecords +
          ' names=' +
          repairedNames +
          ' errors=' +
          errors,
      )
      $app.save(r)
    } catch (_) {
      // best-effort
    }
    console.log(
      TAG +
        ' scanned=' +
        scanned +
        ' repaired=' +
        repairedRecords +
        ' names=' +
        repairedNames +
        ' errors=' +
        errors,
    )
    return e.json(200, { scanned, repairedRecords, repairedNames, errors })
  },
  $apis.requireAuth(),
)
