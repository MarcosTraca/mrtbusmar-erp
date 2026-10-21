migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('sellers')

    if (!col.fields.getByName('allowed_days')) {
      col.fields.add(
        new TextField({
          name: 'allowed_days',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('allowed_start')) {
      col.fields.add(
        new TextField({
          name: 'allowed_start',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('allowed_end')) {
      col.fields.add(
        new TextField({
          name: 'allowed_end',
          required: false,
        }),
      )
    }

    if (!col.fields.getByName('inactivity_timeout_min')) {
      col.fields.add(
        new NumberField({
          name: 'inactivity_timeout_min',
          required: false,
          onlyInt: true,
          min: 0,
        }),
      )
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('sellers')

    const fieldsToRemove = [
      'allowed_days',
      'allowed_start',
      'allowed_end',
      'inactivity_timeout_min',
    ]
    fieldsToRemove.forEach((name) => {
      const f = col.fields.getByName(name)
      if (f) {
        col.fields.remove(f)
      }
    })

    app.save(col)
  },
)
