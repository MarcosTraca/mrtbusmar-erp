migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payroll_records')

    if (!col.fields.getByName('thirteenth_advance_pay')) {
      col.fields.add(new NumberField({ name: 'thirteenth_advance_pay' }))
    }
    if (!col.fields.getByName('thirteenth_advance_date')) {
      col.fields.add(new DateField({ name: 'thirteenth_advance_date' }))
    }
    if (!col.fields.getByName('thirteenth_final_pay')) {
      col.fields.add(new NumberField({ name: 'thirteenth_final_pay' }))
    }
    if (!col.fields.getByName('thirteenth_final_date')) {
      col.fields.add(new DateField({ name: 'thirteenth_final_date' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('payroll_records')
    if (col.fields.getByName('thirteenth_advance_pay')) {
      col.fields.removeByName('thirteenth_advance_pay')
    }
    if (col.fields.getByName('thirteenth_advance_date')) {
      col.fields.removeByName('thirteenth_advance_date')
    }
    if (col.fields.getByName('thirteenth_final_pay')) {
      col.fields.removeByName('thirteenth_final_pay')
    }
    if (col.fields.getByName('thirteenth_final_date')) {
      col.fields.removeByName('thirteenth_final_date')
    }
    app.save(col)
  },
)
