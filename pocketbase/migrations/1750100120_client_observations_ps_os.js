// Observações Cliente (PS e OS) — texto digitado + flag "sair na impressão".
// A PS grava; ao GERAR OS o texto e a flag são copiados para a OS gerada.

migrate(
  (app) => {
    const proposalCol = app.findCollectionByNameOrId('service_proposals')
    if (!proposalCol.fields.getByName('client_observations')) {
      proposalCol.fields.add(new TextField({ name: 'client_observations', max: 20000 }))
    }
    if (!proposalCol.fields.getByName('print_client_observations')) {
      proposalCol.fields.add(new BoolField({ name: 'print_client_observations' }))
    }
    app.save(proposalCol)

    const orderCol = app.findCollectionByNameOrId('service_orders')
    if (!orderCol.fields.getByName('client_observations')) {
      orderCol.fields.add(new TextField({ name: 'client_observations', max: 20000 }))
    }
    if (!orderCol.fields.getByName('print_client_observations')) {
      orderCol.fields.add(new BoolField({ name: 'print_client_observations' }))
    }
    app.save(orderCol)
  },
  (app) => {
    const proposalCol = app.findCollectionByNameOrId('service_proposals')
    ;['client_observations', 'print_client_observations'].forEach((name) => {
      const f = proposalCol.fields.getByName(name)
      if (f) proposalCol.fields.removeByName(name)
    })
    app.save(proposalCol)

    const orderCol = app.findCollectionByNameOrId('service_orders')
    ;['client_observations', 'print_client_observations'].forEach((name) => {
      const f = orderCol.fields.getByName(name)
      if (f) orderCol.fields.removeByName(name)
    })
    app.save(orderCol)
  },
)
