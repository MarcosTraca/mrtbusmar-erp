/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    try {
      const existing = app.findCollectionByNameOrId('order_history')
      if (existing) return
    } catch (_) {
      // não existe, prosseguir com criação
    }

    const ordersCol = app.findCollectionByNameOrId('service_orders')

    const collection = new Collection({
      name: 'order_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'order_id',
          type: 'relation',
          required: true,
          collectionId: ordersCol.id,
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
      indexes: ['CREATE INDEX idx_ord_hist_order ON order_history (order_id, created DESC)'],
    })

    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('order_history')
      if (col) {
        app.delete(col)
      }
    } catch (_) {
      // ignora se não existir
    }
  },
)
