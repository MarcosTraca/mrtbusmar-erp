/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const clientsCol = app.findCollectionByNameOrId('clients')

    if (!clientsCol.fields.getByName('has_overdue_debts')) {
      clientsCol.fields.add(new BoolField({ name: 'has_overdue_debts' }))
      app.save(clientsCol)
    }
  },
  (app) => {
    try {
      const clientsCol = app.findCollectionByNameOrId('clients')
      const field = clientsCol.fields.getByName('has_overdue_debts')
      if (field) {
        clientsCol.fields.removeByName('has_overdue_debts')
        app.save(clientsCol)
      }
    } catch (_) {}
  },
)
