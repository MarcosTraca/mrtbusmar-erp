// 0.0.803 — Rastreamento de visualização pública da OS: viewed_at (1ª visualização)
// e view_count (total), gravados pelo hook público /api/mrt/os-view/:token.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    if (!col.fields.getByName('viewed_at')) {
      col.fields.add(new DateField({ name: 'viewed_at' }))
    }
    if (!col.fields.getByName('view_count')) {
      col.fields.add(new NumberField({ name: 'view_count', onlyInt: true }))
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    const viewed = col.fields.getByName('viewed_at')
    if (viewed) col.fields.removeByName('viewed_at')
    const count = col.fields.getByName('view_count')
    if (count) col.fields.removeByName('view_count')
    app.save(col)
  },
)
