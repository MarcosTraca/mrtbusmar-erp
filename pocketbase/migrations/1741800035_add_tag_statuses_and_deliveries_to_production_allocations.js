migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    let changed = false

    if (!col.fields.getByName('tag_statuses')) {
      col.fields.add(
        new JSONField({
          name: 'tag_statuses',
          required: false,
        }),
      )
      changed = true
    }

    if (!col.fields.getByName('tag_deliveries')) {
      col.fields.add(
        new JSONField({
          name: 'tag_deliveries',
          required: false,
        }),
      )
      changed = true
    }

    if (changed) {
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('production_allocations')
      let changed = false
      if (col.fields.getByName('tag_statuses')) {
        col.fields.removeByName('tag_statuses')
        changed = true
      }
      if (col.fields.getByName('tag_deliveries')) {
        col.fields.removeByName('tag_deliveries')
        changed = true
      }
      if (changed) {
        app.save(col)
      }
    } catch (_) {}
  },
)
