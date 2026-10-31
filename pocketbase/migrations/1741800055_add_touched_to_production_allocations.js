migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    if (!col.fields.getByName('touched')) {
      col.fields.add(
        new BoolField({
          name: 'touched',
          required: false,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    const field = col.fields.getByName('touched')
    if (field) {
      col.fields.removeByName('touched')
      app.save(col)
    }
  },
)
