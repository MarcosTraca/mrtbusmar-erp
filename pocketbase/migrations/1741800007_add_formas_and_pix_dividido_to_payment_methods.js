migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payment_methods')
    let modified = false

    if (!col.fields.getByName('formas_selecionadas')) {
      col.fields.add(
        new JSONField({
          name: 'formas_selecionadas',
          required: false,
        }),
      )
      modified = true
    }

    if (!col.fields.getByName('permite_dividir')) {
      col.fields.add(
        new BoolField({
          name: 'permite_dividir',
          required: false,
        }),
      )
      modified = true
    }

    if (!col.fields.getByName('tipo_sinal')) {
      col.fields.add(
        new TextField({
          name: 'tipo_sinal',
          required: false,
        }),
      )
      modified = true
    }

    if (!col.fields.getByName('valor_sinal')) {
      col.fields.add(
        new NumberField({
          name: 'valor_sinal',
          required: false,
        }),
      )
      modified = true
    }

    if (modified) {
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('payment_methods')
      let modified = false
      const f1 = col.fields.getByName('formas_selecionadas')
      if (f1) {
        col.fields.remove(f1)
        modified = true
      }
      const f2 = col.fields.getByName('permite_dividir')
      if (f2) {
        col.fields.remove(f2)
        modified = true
      }
      const f3 = col.fields.getByName('tipo_sinal')
      if (f3) {
        col.fields.remove(f3)
        modified = true
      }
      const f4 = col.fields.getByName('valor_sinal')
      if (f4) {
        col.fields.remove(f4)
        modified = true
      }
      if (modified) {
        app.save(col)
      }
    } catch (_) {}
  },
)
