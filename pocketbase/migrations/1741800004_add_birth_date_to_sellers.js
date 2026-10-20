migrate(
  (app) => {
    const sellersCol = app.findCollectionByNameOrId('sellers')
    if (!sellersCol.fields.getByName('birth_date')) {
      sellersCol.fields.add(new DateField({ name: 'birth_date' }))
      app.save(sellersCol)
    }
  },
  (app) => {
    try {
      const sellersCol = app.findCollectionByNameOrId('sellers')
      const field = sellersCol.fields.getByName('birth_date')
      if (field) {
        sellersCol.fields.remove(field)
        app.save(sellersCol)
      }
    } catch (_) {}
  },
)
