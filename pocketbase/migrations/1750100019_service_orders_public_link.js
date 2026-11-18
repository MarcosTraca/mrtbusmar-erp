// 1750100019 — Link público rastreável da OS (mesmo padrão da proposta):
// - service_orders ganha share_token (texto) e read_at (data/hora da visualização)
// - leitura pública liberada (list/view "") para a página /os/<token>
// - notifications.type ganha 'order_viewed' (rebuild do select com array literal completo)
migrate(
  (app) => {
    // ---- service_orders: campos + regras públicas de leitura ----
    const col = app.findCollectionByNameOrId('service_orders')

    if (!col.fields.getByName('share_token')) {
      col.fields.add(new TextField({ name: 'share_token' }))
    }
    if (!col.fields.getByName('read_at')) {
      col.fields.add(new DateField({ name: 'read_at' }))
    }

    col.listRule = ''
    col.viewRule = ''
    app.save(col)

    try {
      col.addIndex('idx_so_share_token', false, 'share_token', '')
      app.save(col)
    } catch (_) {}

    // Backfill de tokens para OS existentes
    try {
      const records = app.findRecordsByFilter(
        'service_orders',
        "share_token = '' || share_token = null",
        '',
        500,
        0,
      )
      for (const rec of records) {
        rec.set('share_token', $security.randomString(32))
        app.save(rec)
      }
    } catch (_) {}

    // ---- notifications: tipo novo 'order_viewed' ----
    // Goja: select fields SEMPRE com array literal completo (rebuild),
    // removeByName + add — padrão da migration 1750100016.
    const nCol = app.findCollectionByNameOrId('notifications')
    const typeField = nCol.fields.getByName('type')
    if (typeField) nCol.fields.removeByName('type')
    nCol.fields.add(
      new SelectField({
        name: 'type',
        required: true,
        maxSelect: 1,
        values: [
          'proposal_viewed',
          'proposal_rated',
          'proposal_approved',
          'proposal_rejected',
          'proposal_sent_whatsapp',
          'proposal_sent_email',
          'order_sent_whatsapp',
          'order_sent_email',
          'order_viewed',
          'system',
          'maintenance_request',
          'credit_analysis_requested',
          'suggestion',
        ],
      }),
    )
    app.save(nCol)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('service_orders')
      const tokenField = col.fields.getByName('share_token')
      if (tokenField) col.fields.removeByName('share_token')
      const readField = col.fields.getByName('read_at')
      if (readField) col.fields.removeByName('read_at')
      try {
        col.removeIndex('idx_so_share_token')
      } catch (_) {}
      col.listRule = null
      col.viewRule = null
      app.save(col)
    } catch (_) {}
    try {
      const nCol = app.findCollectionByNameOrId('notifications')
      const typeField = nCol.fields.getByName('type')
      if (typeField) nCol.fields.removeByName('type')
      nCol.fields.add(
        new SelectField({
          name: 'type',
          required: true,
          maxSelect: 1,
          values: [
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
            'suggestion',
          ],
        }),
      )
      app.save(nCol)
    } catch (_) {}
  },
)
