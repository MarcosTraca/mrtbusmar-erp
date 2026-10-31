migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('material_transfers')
    if (!col.fields.getByName('numero_os')) {
      col.fields.add(new TextField({ name: 'numero_os' }))
    }
    if (!col.fields.getByName('item_os')) {
      col.fields.add(new TextField({ name: 'item_os' }))
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('material_transfers')
    col.fields.removeByName('numero_os')
    col.fields.removeByName('item_os')
    app.save(col)
  },
)
