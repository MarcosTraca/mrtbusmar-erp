/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    try {
      const existing = app.findCollectionByNameOrId('finance_history')
      if (existing) return
    } catch (_) {
      // Não existe, prosseguir com criação
    }

    const financeCol = app.findCollectionByNameOrId('finance_entries')

    const collection = new Collection({
      name: 'finance_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'entry_id',
          type: 'relation',
          required: true,
          collectionId: financeCol.id,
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
      indexes: ['CREATE INDEX idx_fin_hist_entry ON finance_history (entry_id, created DESC)'],
    })

    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('finance_history')
      if (col) {
        app.delete(col)
      }
    } catch (_) {
      // Ignora se não existir
    }
  },
)
