/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Adicionar campo frete em service_proposals
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')
    if (proposalsCol && !proposalsCol.fields.getByName('frete')) {
      proposalsCol.fields.add(
        new TextField({
          name: 'frete',
          required: false,
        }),
      )
      app.save(proposalsCol)
    }

    // 2. Adicionar campo frete em service_orders
    const ordersCol = app.findCollectionByNameOrId('service_orders')
    if (ordersCol && !ordersCol.fields.getByName('frete')) {
      ordersCol.fields.add(
        new TextField({
          name: 'frete',
          required: false,
        }),
      )
      app.save(ordersCol)
    }
  },
  (app) => {
    // Rollback se necessário
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')
    if (proposalsCol && proposalsCol.fields.getByName('frete')) {
      proposalsCol.fields.removeByName('frete')
      app.save(proposalsCol)
    }

    const ordersCol = app.findCollectionByNameOrId('service_orders')
    if (ordersCol && ordersCol.fields.getByName('frete')) {
      ordersCol.fields.removeByName('frete')
      app.save(ordersCol)
    }
  },
)
