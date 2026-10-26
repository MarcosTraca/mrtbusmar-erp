migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    if (!col.fields.getByName('tag_scopes')) {
      col.fields.add(
        new JSONField({
          name: 'tag_scopes',
          required: false,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('production_allocations')
      const field = col.fields.getByName('tag_scopes')
      if (field) {
        col.fields.removeByName('tag_scopes')
        app.save(col)
      }
    } catch (_) {}
  },
)
