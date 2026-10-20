/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')

    if (!col.fields.getByName('frete_tipo_terceirizado')) {
      col.fields.add(new TextField({ name: 'frete_tipo_terceirizado' }))
    }
    if (!col.fields.getByName('frete_terceirizado_nome')) {
      col.fields.add(new TextField({ name: 'frete_terceirizado_nome' }))
    }
    if (!col.fields.getByName('frete_terceirizado_placa')) {
      col.fields.add(new TextField({ name: 'frete_terceirizado_placa' }))
    }
    if (!col.fields.getByName('frete_terceirizado_cpf')) {
      col.fields.add(new TextField({ name: 'frete_terceirizado_cpf' }))
    }
    if (!col.fields.getByName('frete_terceirizado_telefone')) {
      col.fields.add(new TextField({ name: 'frete_terceirizado_telefone' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    const fieldNames = [
      'frete_tipo_terceirizado',
      'frete_terceirizado_nome',
      'frete_terceirizado_placa',
      'frete_terceirizado_cpf',
      'frete_terceirizado_telefone',
    ]
    for (const f of fieldNames) {
      const field = col.fields.getByName(f)
      if (field) {
        col.fields.removeById(field.id)
      }
    }
    app.save(col)
  },
)
