migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payroll_records')

    if (!col.fields.getByName('vt_fixed_val')) {
      col.fields.add(new NumberField({ name: 'vt_fixed_val' }))
    }
    if (!col.fields.getByName('vt_included')) {
      col.fields.add(new BoolField({ name: 'vt_included' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('payroll_records')
    if (col.fields.getByName('vt_fixed_val')) col.fields.removeByName('vt_fixed_val')
    if (col.fields.getByName('vt_included')) col.fields.removeByName('vt_included')
    app.save(col)
  },
)
