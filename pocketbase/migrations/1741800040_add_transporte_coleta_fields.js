/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. service_proposals
    const proposalsCol = app.findCollectionByNameOrId('service_proposals')

    const proposalFieldsToAdd = [
      { name: 'pedido_coleta', type: 'bool' },
      { name: 'coleta_contato_nome', type: 'text' },
      { name: 'coleta_contato_telefone', type: 'text' },
      { name: 'coleta_cep', type: 'text' },
      { name: 'coleta_endereco', type: 'text' },
      { name: 'coleta_numero', type: 'text' },
      { name: 'coleta_complemento', type: 'text' },
      { name: 'coleta_bairro', type: 'text' },
      { name: 'coleta_cidade', type: 'text' },
      { name: 'coleta_uf', type: 'text' },
      { name: 'coleta_data_hora_desejada', type: 'text' },
      { name: 'coleta_observacoes', type: 'text' },
      { name: 'frete_tipo_veiculo', type: 'text' },
      { name: 'frete_motorista_nome', type: 'text' },
      { name: 'frete_motorista_cpf_cnh', type: 'text' },
      { name: 'frete_motorista_telefone', type: 'text' },
    ]

    for (const f of proposalFieldsToAdd) {
      if (!proposalsCol.fields.getByName(f.name)) {
        if (f.type === 'bool') {
          proposalsCol.fields.add(new BoolField({ name: f.name, required: false }))
        } else {
          proposalsCol.fields.add(new TextField({ name: f.name, required: false }))
        }
      }
    }
    app.save(proposalsCol)

    // 2. service_orders
    const ordersCol = app.findCollectionByNameOrId('service_orders')

    for (const f of proposalFieldsToAdd) {
      if (!ordersCol.fields.getByName(f.name)) {
        if (f.type === 'bool') {
          ordersCol.fields.add(new BoolField({ name: f.name, required: false }))
        } else {
          ordersCol.fields.add(new TextField({ name: f.name, required: false }))
        }
      }
    }
    app.save(ordersCol)
  },
  (app) => {
    const fieldsToRemove = [
      'pedido_coleta',
      'coleta_contato_nome',
      'coleta_contato_telefone',
      'coleta_cep',
      'coleta_endereco',
      'coleta_numero',
      'coleta_complemento',
      'coleta_bairro',
      'coleta_cidade',
      'coleta_uf',
      'coleta_data_hora_desejada',
      'coleta_observacoes',
      'frete_tipo_veiculo',
      'frete_motorista_nome',
      'frete_motorista_cpf_cnh',
      'frete_motorista_telefone',
    ]

    const proposalsCol = app.findCollectionByNameOrId('service_proposals')
    for (const name of fieldsToRemove) {
      const f = proposalsCol.fields.getByName(name)
      if (f) proposalsCol.fields.removeById(f.id)
    }
    app.save(proposalsCol)

    const ordersCol = app.findCollectionByNameOrId('service_orders')
    for (const name of fieldsToRemove) {
      const f = ordersCol.fields.getByName(name)
      if (f) ordersCol.fields.removeById(f.id)
    }
    app.save(ordersCol)
  },
)
