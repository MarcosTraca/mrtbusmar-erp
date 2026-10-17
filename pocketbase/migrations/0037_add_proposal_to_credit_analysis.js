/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Adicionar credit_proposal_number na coleção clients
    const clientsCol = app.findCollectionByNameOrId('clients')
    if (!clientsCol.fields.getByName('credit_proposal_number')) {
      clientsCol.fields.add(
        new TextField({
          name: 'credit_proposal_number',
          required: false,
        }),
      )
      app.save(clientsCol)
    }

    // 2. Adicionar proposal_number na coleção credit_analysis_history
    const historyCol = app.findCollectionByNameOrId('credit_analysis_history')
    if (!historyCol.fields.getByName('proposal_number')) {
      historyCol.fields.add(
        new TextField({
          name: 'proposal_number',
          required: false,
        }),
      )
      app.save(historyCol)
    }
  },
  (app) => {
    try {
      const clientsCol = app.findCollectionByNameOrId('clients')
      const f1 = clientsCol.fields.getByName('credit_proposal_number')
      if (f1) {
        clientsCol.fields.remove(f1)
        app.save(clientsCol)
      }
    } catch (_) {}

    try {
      const historyCol = app.findCollectionByNameOrId('credit_analysis_history')
      const f2 = historyCol.fields.getByName('proposal_number')
      if (f2) {
        historyCol.fields.remove(f2)
        app.save(historyCol)
      }
    } catch (_) {}
  },
)
