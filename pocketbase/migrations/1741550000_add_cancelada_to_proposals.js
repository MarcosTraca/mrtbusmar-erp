/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('service_proposals')
    const statusField = collection.fields.getByName('status')
    if (statusField) {
      if (!statusField.values.includes('cancelada')) {
        statusField.values.push('cancelada')
        app.save(collection)
      }
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('service_proposals')
    const statusField = collection.fields.getByName('status')
    if (statusField) {
      statusField.values = statusField.values.filter((v) => v !== 'cancelada')
      app.save(collection)
    }
  },
)
