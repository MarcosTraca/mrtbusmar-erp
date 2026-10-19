/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      if (proposalsCol) {
        if (!proposalsCol.fields.getByName('cancel_reason')) {
          proposalsCol.fields.add(new TextField({ name: 'cancel_reason' }))
          app.save(proposalsCol)
        }
      }
    } catch (err) {
      console.log('Erro ao adicionar cancel_reason em service_proposals:', err)
    }
  },
  (app) => {
    try {
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      if (proposalsCol) {
        const field = proposalsCol.fields.getByName('cancel_reason')
        if (field) {
          proposalsCol.fields.remove(field)
          app.save(proposalsCol)
        }
      }
    } catch (_) {}
  },
)
