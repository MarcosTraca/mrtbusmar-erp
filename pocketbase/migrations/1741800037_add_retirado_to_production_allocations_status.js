migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    const statusField = col.fields.getByName('status')
    if (statusField) {
      statusField.values = ['PENDENTE', 'EM PRODUÇÃO', 'PRONTA', 'ENTREGUE', 'RETIRADO']
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('production_allocations')
      const statusField = col.fields.getByName('status')
      if (statusField) {
        statusField.values = ['PENDENTE', 'EM PRODUÇÃO', 'PRONTA', 'ENTREGUE']
        app.save(col)
      }
    } catch (_) {}
  },
)
