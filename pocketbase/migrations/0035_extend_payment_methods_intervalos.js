migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payment_methods')
    let modified = false

    if (!col.fields.getByName('tipo_intervalo')) {
      col.fields.add(
        new TextField({
          name: 'tipo_intervalo',
          required: false,
        }),
      )
      modified = true
    }

    if (!col.fields.getByName('intervalos_custom')) {
      col.fields.add(
        new TextField({
          name: 'intervalos_custom',
          required: false,
        }),
      )
      modified = true
    }

    if (modified) {
      app.save(col)
    }

    // Define valores padrão para registros existentes de forma idempotente
    app
      .db()
      .newQuery(
        "UPDATE payment_methods SET tipo_intervalo = 'fixo' WHERE tipo_intervalo IS NULL OR tipo_intervalo = ''",
      )
      .execute()
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('payment_methods')
      let modified = false
      const f1 = col.fields.getByName('tipo_intervalo')
      if (f1) {
        col.fields.remove(f1)
        modified = true
      }
      const f2 = col.fields.getByName('intervalos_custom')
      if (f2) {
        col.fields.remove(f2)
        modified = true
      }
      if (modified) {
        app.save(col)
      }
    } catch (_) {}
  },
)
