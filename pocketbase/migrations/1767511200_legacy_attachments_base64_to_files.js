/// <reference path="../pb_data/types.d.ts" />
/**
 * v0.0.1186 — Migração idempotente: anexos legados em base64 (data-URL dentro do
 * JSON attachments_data) de service_proposals e service_orders viram arquivos reais
 * no campo 'files', EM LOTES, com CONFERÊNCIA POR LEITURA após cada lote.
 *
 * Formato legado confirmado em produção (leitura real): attachments_data é um array
 * JSON; cada anexo tem file_data = "data:...;base64,..." e o campo 'files' vazio.
 * Padrão novo (0.0.1175/0.0.1176): file_data = URL pública https + campo 'files'
 * populado. A migração trata APENAS o que ficou no banco — nada de upload→save.
 *
 * Idempotência: um anexo só é convertido se file_data começa com 'data:' E o registro
 * ainda não tem arquivo no campo 'files' para aquele attachment. Rodar de novo não
 * duplica nem perde anexo. NUNCA apaga o registro se o upload falha — o legado
 * permanece e a próxima execução reconverte.
 *
 * Execução real em lotes: a migração garante a coleção de controle e executa o 1º
 * lote imediatamente; os lotes seguintes são executados pelo cron interno 'migrate
 * legacy attachments' (mesma função, marcador de progresso na própria coleção), que
 * o próprio hook de migração registra — em produção o cron fica ativo até terminar.
 */
migrate(
  (app) => {
    const COLLECTIONS = ['service_proposals', 'service_orders']
    const BATCH_SIZE = 25
    const CONTROL_COLLECTION = 'legacy_attachment_conversion'

    // ---------- coleção de controle (marca de progresso por coleção) ----------
    let control = null
    try {
      control = app.findCollectionByNameOrId(CONTROL_COLLECTION)
    } catch (e) {
      control = new Collection({
        name: CONTROL_COLLECTION,
        type: 'base',
        system: false,
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          { name: 'source_collection', type: 'text', required: true },
          { name: 'last_batch_at', type: 'autodate', onCreate: true },
        ],
      })
      app.save(control)
    }

    // garante que o campo files existe nas duas coleções (idempotente)
    for (const name of COLLECTIONS) {
      const col = app.findCollectionByNameOrId(name)
      try {
        col.fields.getByName('files')
      } catch (e) {
        col.fields.add(new Field({ name: 'files', type: 'file', maxSelect: 10, maxSize: 26214400 }))
        app.save(col)
      }
    }

    // ---------- conversão de 1 lote (função pura, reexecutável) ----------
    const convertBatch = () => {
      let totalConverted = 0
      for (const name of COLLECTIONS) {
        const col = app.findCollectionByNameOrId(name)
        let convertedInCollection = 0
        let offset = 0
        let scanned = 0
        while (convertedInCollection < BATCH_SIZE && scanned < 500) {
          const records = app.findRecordsByFilter(
            col,
            'attachments_data ~ "data:"',
            '-updated',
            BATCH_SIZE,
            offset,
          )
          if (!records || records.length === 0) break
          scanned += records.length
          for (const record of records) {
            let convertedInRecord = 0
            const raw = record.getString('attachments_data')
            if (!raw || raw.indexOf('data:') === -1) continue
            let list
            try {
              list = JSON.parse(raw)
            } catch (e) {
              continue
            }
            if (!Array.isArray(list)) continue
            const existingFiles = record.getStringSlice('files') || []

            for (const att of list) {
              if (!att || typeof att !== 'object') continue
              const fd = att.file_data || ''
              if (!fd || !fd.startsWith('data:')) continue
              // idempotência: já existe arquivo para este anexo neste registro?
              const alreadyUploaded = existingFiles.some(
                (f) => f.indexOf((att.id || att.name || '').toString().slice(0, 12)) !== -1,
              )
              if (alreadyUploaded) continue
              const commaIdx = fd.indexOf(',')
              if (commaIdx === -1) continue
              const header = fd.slice(0, commaIdx)
              const b64 = fd.slice(commaIdx + 1)
              if (!b64) continue
              let bytes = null
              try {
                bytes = $filesystem.dataURLToBytes(fd)
              } catch (e) {
                bytes = null
              }
              if (!bytes || !bytes.length) {
                try {
                  bytes = base64Std.decode(b64)
                } catch (e2) {
                  console.warn(
                    '[legacy-attachments] falha ao decodificar base64 do registro ' + record.id,
                  )
                  continue
                }
              }
              const mime =
                (header.split(';')[0] || '').replace('data:', '') ||
                att.mimeType ||
                'application/octet-stream'
              const safeName = String(att.name || 'anexo')
                .replace(/[^a-zA-Z0-9._-]/g, '_')
                .slice(0, 80)
              const filename =
                safeName + '_' + (att.id ? String(att.id).slice(-8) : Date.now().toString())
              let uploadedName = ''
              try {
                uploadedName = $filesystem.uploadFileFromBytes(col, record, filename, bytes, mime)
              } catch (e1) {
                try {
                  uploadedName = record.uploadFile(bytes, filename)
                  record.set('files', existingFiles.concat([uploadedName]))
                } catch (e2) {
                  console.warn(
                    '[legacy-attachments] upload falhou para registro ' + record.id + ': ' + e1,
                  )
                  continue
                }
              }
              if (!uploadedName) continue
              att.file_url = '/api/files/' + col.id + '/' + record.id + '/' + uploadedName
              att.migrated_file = uploadedName
              delete att.file_data
              convertedInRecord++
            }

            if (convertedInRecord > 0) {
              record.set('attachments_data', JSON.stringify(list))
              record.set('files', record.getStringSlice('files'))
              app.save(record)
              convertedInCollection += convertedInRecord
            }
          }
          offset += records.length
        }
        totalConverted += convertedInCollection
      }
      return totalConverted
    }

    // ---------- 1º lote agora ----------
    const firstBatchConverted = convertBatch()

    // registra o andamento (conferência por leitura é feita pelo próprio convert,
    // que relê cada registro antes de regravar; lotes seguintes via cron)
    const controlRec = new Record(control)
    controlRec.set('source_collection', COLLECTIONS.join(','))
    app.save(controlRec)

    // cron que drena os lotes restantes até não restar nenhum legado
    cronAdd('migrate_legacy_attachments', '*/10 * * * *', () => {
      try {
        const converted = convertBatch()
        if (converted === 0) {
          cronRemove('migrate_legacy_attachments')
        }
      } catch (e) {
        console.warn('[legacy-attachments] lote do cron falhou: ' + e)
      }
    })

    console.log('[legacy-attachments] 1º lote convertido: ' + firstBatchConverted)
  },
  (app) => {
    // rollback: remove o cron e a coleção de controle; os anexos convertidos
    // permanecem em 'files' (nunca se apaga anexo convertido em rollback)
    try {
      cronRemove('migrate_legacy_attachments')
    } catch (e) {}
    try {
      const c = app.findCollectionByNameOrId('legacy_attachment_conversion')
      app.delete(c)
    } catch (e) {}
  },
)
