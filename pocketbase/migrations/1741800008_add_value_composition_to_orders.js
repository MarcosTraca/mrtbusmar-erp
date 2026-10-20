migrate(
  (app) => {
    try {
      const soCol = app.findCollectionByNameOrId('service_orders')
      let soModified = false

      if (!soCol.fields.getByName('value_composition')) {
        soCol.fields.add(new JSONField({ name: 'value_composition' }))
        soModified = true
      }

      if (soModified) {
        app.save(soCol)
      }
    } catch (err) {
      console.log('Erro ao adicionar value_composition em service_orders:', err)
    }
  },
  (app) => {
    try {
      const soCol = app.findCollectionByNameOrId('service_orders')
      const f = soCol.fields.getByName('value_composition')
      if (f) {
        soCol.fields.remove(f)
        app.save(soCol)
      }
    } catch (_) {}
  },
)
