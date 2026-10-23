/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('transportadoras')

    // Torna placa e cpf opcionais
    try {
      const placaField = collection.fields.getByName('placa')
      if (placaField) {
        placaField.required = false
      }
    } catch (e) {}

    try {
      const cpfField = collection.fields.getByName('cpf')
      if (cpfField) {
        cpfField.required = false
      }
    } catch (e) {}

    try {
      const nomeField = collection.fields.getByName('nome')
      if (nomeField) {
        nomeField.required = false
      }
    } catch (e) {}

    const addIfMissing = (name, type = 'text') => {
      try {
        collection.fields.getByName(name)
      } catch (e) {
        if (type === 'number') {
          collection.fields.add(new NumberField({ name, required: false }))
        } else if (type === 'json') {
          collection.fields.add(new JSONField({ name, required: false }))
        } else {
          collection.fields.add(new TextField({ name, required: false }))
        }
      }
    }

    addIfMissing('cnpj')
    addIfMissing('cep')
    addIfMissing('logradouro')
    addIfMissing('numero')
    addIfMissing('bairro')
    addIfMissing('cidade')
    addIfMissing('estado')
    addIfMissing('numero_coleta')
    addIfMissing('data_pedido_coleta')
    addIfMissing('nome_atendente')

    app.save(collection)

    // Campos em service_proposals
    const sp = app.findCollectionByNameOrId('service_proposals')
    const addSpField = (name, type = 'text') => {
      try {
        sp.fields.getByName(name)
      } catch (e) {
        if (type === 'number') {
          sp.fields.add(new NumberField({ name, required: false }))
        } else if (type === 'json') {
          sp.fields.add(new JSONField({ name, required: false }))
        } else {
          sp.fields.add(new TextField({ name, required: false }))
        }
      }
    }

    addSpField('transporte_id')
    addSpField('transporte_nome')
    addSpField('numero_coleta')
    addSpField('data_pedido_coleta')
    addSpField('nome_atendente')
    addSpField('quant_volumes', 'number')
    addSpField('peso_por_volume', 'number')
    addSpField('total_volume', 'number')
    addSpField('total_peso', 'number')
    addSpField('valor_transporte', 'number')
    addSpField('transporte_dados', 'json')
    app.save(sp)

    // Campos em service_orders
    const so = app.findCollectionByNameOrId('service_orders')
    const addSoField = (name, type = 'text') => {
      try {
        so.fields.getByName(name)
      } catch (e) {
        if (type === 'number') {
          so.fields.add(new NumberField({ name, required: false }))
        } else if (type === 'json') {
          so.fields.add(new JSONField({ name, required: false }))
        } else {
          so.fields.add(new TextField({ name, required: false }))
        }
      }
    }

    addSoField('transporte_id')
    addSoField('transporte_nome')
    addSoField('numero_coleta')
    addSoField('data_pedido_coleta')
    addSoField('nome_atendente')
    addSoField('quant_volumes', 'number')
    addSoField('peso_por_volume', 'number')
    addSoField('total_volume', 'number')
    addSoField('total_peso', 'number')
    addSoField('valor_transporte', 'number')
    addSoField('transporte_dados', 'json')
    app.save(so)
  },
  (app) => {
    // rollback opcional
  },
)
