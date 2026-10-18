migrate(
  (app) => {
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')

    if (proposalsCol) {
      if (!proposalsCol.fields.getByName('invoice_notes')) {
        proposalsCol.fields.add(
          new TextField({
            name: 'invoice_notes',
            required: false,
          }),
        )
      }

      if (!proposalsCol.fields.getByName('frete_tipo_terceirizado')) {
        proposalsCol.fields.add(
          new TextField({
            name: 'frete_tipo_terceirizado',
            required: false,
          }),
        )
      }

      if (!proposalsCol.fields.getByName('frete_terceirizado_nome')) {
        proposalsCol.fields.add(
          new TextField({
            name: 'frete_terceirizado_nome',
            required: false,
          }),
        )
      }

      if (!proposalsCol.fields.getByName('frete_terceirizado_placa')) {
        proposalsCol.fields.add(
          new TextField({
            name: 'frete_terceirizado_placa',
            required: false,
          }),
        )
      }

      if (!proposalsCol.fields.getByName('frete_terceirizado_cpf')) {
        proposalsCol.fields.add(
          new TextField({
            name: 'frete_terceirizado_cpf',
            required: false,
          }),
        )
      }

      if (!proposalsCol.fields.getByName('frete_terceirizado_telefone')) {
        proposalsCol.fields.add(
          new TextField({
            name: 'frete_terceirizado_telefone',
            required: false,
          }),
        )
      }

      app.save(proposalsCol)
    }
  },
  (app) => {
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')
    if (proposalsCol) {
      if (proposalsCol.fields.getByName('invoice_notes')) {
        proposalsCol.fields.removeByName('invoice_notes')
      }
      if (proposalsCol.fields.getByName('frete_tipo_terceirizado')) {
        proposalsCol.fields.removeByName('frete_tipo_terceirizado')
      }
      if (proposalsCol.fields.getByName('frete_terceirizado_nome')) {
        proposalsCol.fields.removeByName('frete_terceirizado_nome')
      }
      if (proposalsCol.fields.getByName('frete_terceirizado_placa')) {
        proposalsCol.fields.removeByName('frete_terceirizado_placa')
      }
      if (proposalsCol.fields.getByName('frete_terceirizado_cpf')) {
        proposalsCol.fields.removeByName('frete_terceirizado_cpf')
      }
      if (proposalsCol.fields.getByName('frete_terceirizado_telefone')) {
        proposalsCol.fields.removeByName('frete_terceirizado_telefone')
      }
      app.save(proposalsCol)
    }
  },
)
