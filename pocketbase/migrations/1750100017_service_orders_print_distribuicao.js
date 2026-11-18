// 0.0.800 — Toggle SAIR NA DISTRIBUIÇÃO das Observações Técnicas & Produção na OS
// print_distribuicao (default FALSE) em service_orders.

migrate(
  (app) => {
    const orderCol = app.findCollectionByNameOrId('service_orders')
    if (!orderCol.fields.getByName('print_distribuicao')) {
      orderCol.fields.add(new BoolField({ name: 'print_distribuicao' }))
    }
    app.save(orderCol)
  },
  (app) => {
    const orderCol = app.findCollectionByNameOrId('service_orders')
    const f = orderCol.fields.getByName('print_distribuicao')
    if (f) orderCol.fields.removeByName('print_distribuicao')
    app.save(orderCol)
  },
)
