migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payroll_records')

    // Vale transporte
    if (!col.fields.getByName('vt_discount_val')) {
      col.fields.add(new NumberField({ name: 'vt_discount_val' }))
    }
    if (!col.fields.getByName('vt_discount_pct')) {
      col.fields.add(new NumberField({ name: 'vt_discount_pct' }))
    }
    if (!col.fields.getByName('vt_operator')) {
      col.fields.add(new TextField({ name: 'vt_operator' }))
    }

    // Férias coletivas
    if (!col.fields.getByName('vacation_is_collective')) {
      col.fields.add(new BoolField({ name: 'vacation_is_collective' }))
    }
    if (!col.fields.getByName('vacation_acquisitive_period')) {
      col.fields.add(new TextField({ name: 'vacation_acquisitive_period' }))
    }
    if (!col.fields.getByName('vacation_concessive_period')) {
      col.fields.add(new TextField({ name: 'vacation_concessive_period' }))
    }
    if (!col.fields.getByName('vacation_abono_pecuniario')) {
      col.fields.add(new NumberField({ name: 'vacation_abono_pecuniario' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('payroll_records')
    if (col.fields.getByName('vt_discount_val')) col.fields.removeByName('vt_discount_val')
    if (col.fields.getByName('vt_discount_pct')) col.fields.removeByName('vt_discount_pct')
    if (col.fields.getByName('vt_operator')) col.fields.removeByName('vt_operator')
    if (col.fields.getByName('vacation_is_collective'))
      col.fields.removeByName('vacation_is_collective')
    if (col.fields.getByName('vacation_acquisitive_period'))
      col.fields.removeByName('vacation_acquisitive_period')
    if (col.fields.getByName('vacation_concessive_period'))
      col.fields.removeByName('vacation_concessive_period')
    if (col.fields.getByName('vacation_abono_pecuniario'))
      col.fields.removeByName('vacation_abono_pecuniario')
    app.save(col)
  },
)
