/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')

    if (!col.fields.getByName('terceirizado_nome')) {
      col.fields.add(new TextField({ name: 'terceirizado_nome' }))
    }
    if (!col.fields.getByName('terceirizado_data_envio')) {
      col.fields.add(new TextField({ name: 'terceirizado_data_envio' }))
    }
    if (!col.fields.getByName('terceirizado_responsavel')) {
      col.fields.add(new TextField({ name: 'terceirizado_responsavel' }))
    }
    if (!col.fields.getByName('terceirizado_valor')) {
      col.fields.add(new NumberField({ name: 'terceirizado_valor' }))
    }
    if (!col.fields.getByName('terceirizado_recebedor')) {
      col.fields.add(new TextField({ name: 'terceirizado_recebedor' }))
    }
    if (!col.fields.getByName('terceirizado_dados')) {
      col.fields.add(new JSONField({ name: 'terceirizado_dados' }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    const toRemove = [
      'terceirizado_nome',
      'terceirizado_data_envio',
      'terceirizado_responsavel',
      'terceirizado_valor',
      'terceirizado_recebedor',
      'terceirizado_dados',
    ]
    toRemove.forEach((fieldName) => {
      const f = col.fields.getByName(fieldName)
      if (f) {
        col.fields.remove(f)
      }
    })
    app.save(col)
  },
)
