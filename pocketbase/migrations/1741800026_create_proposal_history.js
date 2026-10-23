/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    try {
      const existing = app.findCollectionByNameOrId('proposal_history')
      if (existing) return
    } catch (_) {
      // não existe, prosseguir com criação
    }

    const proposalsCol = app.findCollectionByNameOrId('service_proposals')

    const collection = new Collection({
      name: 'proposal_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'proposal_id',
          type: 'relation',
          required: true,
          collectionId: proposalsCol.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        {
          name: 'usuario',
          type: 'text',
          required: true,
        },
        {
          name: 'acao',
          type: 'text',
          required: true,
        },
        {
          name: 'detalhe',
          type: 'text',
        },
        {
          name: 'created',
          type: 'autodate',
          onCreate: true,
          onUpdate: false,
        },
        {
          name: 'updated',
          type: 'autodate',
          onCreate: true,
          onUpdate: true,
        },
      ],
      indexes: [
        'CREATE INDEX idx_prop_hist_proposal ON proposal_history (proposal_id, created DESC)',
      ],
    })

    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('proposal_history')
      if (col) {
        app.delete(col)
      }
    } catch (_) {
      // ignora se não existir
    }
  },
)
