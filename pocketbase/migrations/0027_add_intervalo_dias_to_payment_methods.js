migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('payment_methods')
    if (!col.fields.getByName('intervalo_dias')) {
      col.fields.add(
        new NumberField({
          name: 'intervalo_dias',
          min: 1,
          onlyInt: true,
          required: false,
        }),
      )
      app.save(col)
    }

    // Preencher registros legados que ainda não possuam intervalo_dias
    app
      .db()
      .newQuery(
        'UPDATE payment_methods SET intervalo_dias = 30 WHERE intervalo_dias IS NULL OR intervalo_dias = 0',
      )
      .execute()
  },
  (app) => {
    const col = app.findCollectionByNameOrId('payment_methods')
    if (col.fields.getByName('intervalo_dias')) {
      col.fields.removeByName('intervalo_dias')
      app.save(col)
    }
  },
)
