migrate(
  (app) => {
    const spCol = app.findCollectionByNameOrId('service_proposals')

    if (!spCol.fields.getByName('share_token')) {
      spCol.fields.add(new TextField({ name: 'share_token' }))
    }

    // Garante que listRule e viewRule permitam leitura pública (já estavam "" ou superuser, garantimos público para visualização pelo token)
    spCol.listRule = ''
    spCol.viewRule = ''

    app.save(spCol)

    // Adiciona índice não-único em share_token para buscas rápidas
    try {
      spCol.addIndex('idx_sp_share_token', false, 'share_token', '')
      app.save(spCol)
    } catch (_) {}

    // Backfill seguro de share_token para registros existentes que ainda não tenham
    try {
      const records = app.findRecordsByFilter(
        'service_proposals',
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
  },
  (app) => {
    try {
      const spCol = app.findCollectionByNameOrId('service_proposals')
      const field = spCol.fields.getByName('share_token')
      if (field) {
        spCol.fields.remove(field)
      }
      try {
        spCol.removeIndex('idx_sp_share_token')
      } catch (_) {}
      app.save(spCol)
    } catch (_) {}
  },
)
