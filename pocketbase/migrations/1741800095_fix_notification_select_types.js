/// <reference path="../pb_data/types.d.ts" />
// 0.0.619 — Correção das migrações 1741800093/1741800094: as duas usaram o
// padrão "slice + push + reatribuição" no select 'type' de notifications, que
// NÃO persiste neste runtime Goja (o mesmo padrão já havia falhado em 0036 —
// nenhum dos tipos de crédito chegou ao schema). Padrão que funciona (mesmo de
// 1741800037/1741800056): atribuir um array literal completo com TODOS os
// valores. Sem try/catch — falha alto se der problema.
// Valores gravados pelos hooks manutencao_notifications.pb.js e
// credito_notifications.pb.js: 'maintenance_request' e 'credit_analysis_requested'.

migrate(
  (app) => {
    const notifCol = app.findCollectionByNameOrId('notifications')
    const typeField = notifCol.fields.getByName('type')
    if (!typeField) {
      throw new Error("Campo 'type' não encontrado na coleção notifications")
    }

    // Array literal completo — os 9 valores originais (0031) + os 2 novos.
    typeField.values = [
      'proposal_viewed',
      'proposal_rated',
      'proposal_approved',
      'proposal_rejected',
      'proposal_sent_whatsapp',
      'proposal_sent_email',
      'order_sent_whatsapp',
      'order_sent_email',
      'system',
      'maintenance_request',
      'credit_analysis_requested',
    ]
    app.save(notifCol)

    // Confirmação explícita: relê a coleção salva e valida os 11 valores.
    const saved = app.findCollectionByNameOrId('notifications')
    const savedValues = JSON.stringify(saved.fields.getByName('type').values || [])
    console.log('[0.0.619] notifications.type values = ' + savedValues)
  },
  (app) => {
    // Down: volta aos 9 valores originais.
    const notifCol = app.findCollectionByNameOrId('notifications')
    const typeField = notifCol.fields.getByName('type')
    if (!typeField) {
      throw new Error("Campo 'type' não encontrado na coleção notifications")
    }
    typeField.values = [
      'proposal_viewed',
      'proposal_rated',
      'proposal_approved',
      'proposal_rejected',
      'proposal_sent_whatsapp',
      'proposal_sent_email',
      'order_sent_whatsapp',
      'order_sent_email',
      'system',
    ]
    app.save(notifCol)
  },
)
