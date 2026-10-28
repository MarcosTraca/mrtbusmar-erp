migrate(
  (app) => {
    const sellersCol = app.findCollectionByNameOrId('sellers')

    if (!sellersCol.fields.getByName('can_reset_password')) {
      sellersCol.fields.add(
        new BoolField({
          name: 'can_reset_password',
        }),
      )
      app.save(sellersCol)
    }
  },
  (app) => {
    try {
      const sellersCol = app.findCollectionByNameOrId('sellers')
      const field = sellersCol.fields.getByName('can_reset_password')
      if (field) {
        sellersCol.fields.removeByName('can_reset_password')
        app.save(sellersCol)
      }
    } catch (_) {}
  },
)
