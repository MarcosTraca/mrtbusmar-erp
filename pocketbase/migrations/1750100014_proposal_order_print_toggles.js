// 0.0.788 — Toggles de impressão + comentários internos na OS
// print_observacoes (default TRUE) e print_comentarios (default FALSE) em
// service_proposals e service_orders; internal_comments em service_orders.

migrate(
  (app) => {
    const proposalCol = app.findCollectionByNameOrId('service_proposals')
    if (!proposalCol.fields.getByName('print_observacoes')) {
      proposalCol.fields.add(new BoolField({ name: 'print_observacoes' }))
    }
    if (!proposalCol.fields.getByName('print_comentarios')) {
      proposalCol.fields.add(new BoolField({ name: 'print_comentarios' }))
    }
    app.save(proposalCol)

    const orderCol = app.findCollectionByNameOrId('service_orders')
    if (!orderCol.fields.getByName('print_observacoes')) {
      orderCol.fields.add(new BoolField({ name: 'print_observacoes' }))
    }
    if (!orderCol.fields.getByName('print_comentarios')) {
      orderCol.fields.add(new BoolField({ name: 'print_comentarios' }))
    }
    if (!orderCol.fields.getByName('internal_comments')) {
      orderCol.fields.add(new JSONField({ name: 'internal_comments', maxSize: 2000000 }))
    }
    app.save(orderCol)
  },
  (app) => {
    const proposalCol = app.findCollectionByNameOrId('service_proposals')
    ;['print_observacoes', 'print_comentarios'].forEach((name) => {
      const f = proposalCol.fields.getByName(name)
      if (f) proposalCol.fields.removeByName(name)
    })
    app.save(proposalCol)

    const orderCol = app.findCollectionByNameOrId('service_orders')
    ;['print_observacoes', 'print_comentarios', 'internal_comments'].forEach((name) => {
      const f = orderCol.fields.getByName(name)
      if (f) orderCol.fields.removeByName(name)
    })
    app.save(orderCol)
  },
)
