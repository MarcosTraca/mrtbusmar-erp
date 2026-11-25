migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('service_orders')

    if (!collection.fields.getByName('requester_name')) {
      collection.fields.add(
        new TextField({
          name: 'requester_name',
          max: 0,
        }),
      )
    }

    if (!collection.fields.getByName('invoice_notes')) {
      collection.fields.add(
        new TextField({
          name: 'invoice_notes',
          max: 0,
        }),
      )
    }

    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('service_orders')

    const requester = collection.fields.getByName('requester_name')
    if (requester) {
      collection.fields.removeByName('requester_name')
    }

    const notes = collection.fields.getByName('invoice_notes')
    if (notes) {
      collection.fields.removeByName('invoice_notes')
    }

    app.save(collection)
  },
)
