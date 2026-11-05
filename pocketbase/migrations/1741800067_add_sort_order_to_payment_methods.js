migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payment_methods')
    let modified = false

    if (!col.fields.getByName('sort_order')) {
      col.fields.add(
        new NumberField({
          name: 'sort_order',
          required: false,
        }),
      )
      modified = true
    }

    if (modified) {
      app.save(col)
    }

    // Inicializa sort_order existente com base na ordem alfabética de name
    try {
      const records = app.findRecordsByFilter('payment_methods', '1=1', 'name', 0, 0)
      for (let i = 0; i < records.length; i++) {
        const r = records[i]
        if (
          r.get('sort_order') === null ||
          r.get('sort_order') === undefined ||
          r.get('sort_order') === 0
        ) {
          r.set('sort_order', (i + 1) * 10)
          app.save(r)
        }
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('payment_methods')
      const field = col.fields.getByName('sort_order')
      if (field) {
        col.fields.remove(field)
        app.save(col)
      }
    } catch (_) {}
  },
)
