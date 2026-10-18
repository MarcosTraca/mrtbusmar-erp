/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('service_proposals')
    collection.fields.addAt(
      collection.fields.length,
      new BoolField({
        name: 'show_installments_on_print',
        required: false,
      }),
    )
    return app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('service_proposals')
    const field = collection.fields.getByName('show_installments_on_print')
    if (field) {
      collection.fields.remove(field)
      return app.save(collection)
    }
  },
)
