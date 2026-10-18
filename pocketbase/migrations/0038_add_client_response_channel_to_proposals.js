migrate(
  (app) => {
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')

    if (!proposalsCol.fields.getByName('client_response_channel')) {
      proposalsCol.fields.add(
        new TextField({
          name: 'client_response_channel',
        }),
      )
      app.save(proposalsCol)
    }
  },
  (app) => {
    try {
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      if (proposalsCol.fields.getByName('client_response_channel')) {
        proposalsCol.fields.removeByName('client_response_channel')
        app.save(proposalsCol)
      }
    } catch (_) {}
  },
)
