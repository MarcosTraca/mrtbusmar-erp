/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. service_proposals
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')
    if (!proposalsCol.fields.getByName('frete_incluso_mercadoria')) {
      proposalsCol.fields.add(new BoolField({ name: 'frete_incluso_mercadoria', required: false }))
    }
    app.save(proposalsCol)

    // 2. service_orders
    const ordersCol = app.findCollectionByNameOrId('service_orders')
    if (!ordersCol.fields.getByName('frete_incluso_mercadoria')) {
      ordersCol.fields.add(new BoolField({ name: 'frete_incluso_mercadoria', required: false }))
    }
    app.save(ordersCol)
  },
  (app) => {
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')
    const pField = proposalsCol.fields.getByName('frete_incluso_mercadoria')
    if (pField) {
      proposalsCol.fields.removeById(pField.id)
      app.save(proposalsCol)
    }

    const ordersCol = app.findCollectionByNameOrId('service_orders')
    const oField = ordersCol.fields.getByName('frete_incluso_mercadoria')
    if (oField) {
      ordersCol.fields.removeById(oField.id)
      app.save(ordersCol)
    }
  },
)
