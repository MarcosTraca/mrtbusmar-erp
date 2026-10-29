/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Adiciona campos pin_ponto (armazenado com hash sha256) e unidade na coleção sellers
    const sellersCol = app.findCollectionByNameOrId('sellers')
    if (!sellersCol.fields.getByName('pin_ponto')) {
      sellersCol.fields.add(
        new TextField({
          name: 'pin_ponto',
          required: false,
        }),
      )
    }
    if (!sellersCol.fields.getByName('unidade')) {
      sellersCol.fields.add(
        new SelectField({
          name: 'unidade',
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
          required: false,
        }),
      )
    }
    if (!sellersCol.fields.getByName('ponto_por_pin')) {
      sellersCol.fields.add(
        new BoolField({
          name: 'ponto_por_pin',
          required: false,
        }),
      )
    }
    app.save(sellersCol)

    // 2. Adiciona campos unidade, event_type, source na coleção time_tracking
    const timeCol = app.findCollectionByNameOrId('time_tracking')
    if (!timeCol.fields.getByName('unidade')) {
      timeCol.fields.add(
        new SelectField({
          name: 'unidade',
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
          required: false,
        }),
      )
    }
    if (!timeCol.fields.getByName('source')) {
      timeCol.fields.add(
        new TextField({
          name: 'source',
          required: false,
        }),
      )
    }
    if (!timeCol.fields.getByName('last_event')) {
      timeCol.fields.add(
        new TextField({
          name: 'last_event',
          required: false,
        }),
      )
    }
    if (!timeCol.fields.getByName('last_event_time')) {
      timeCol.fields.add(
        new TextField({
          name: 'last_event_time',
          required: false,
        }),
      )
    }
    app.save(timeCol)
  },
  (app) => {
    try {
      const sellersCol = app.findCollectionByNameOrId('sellers')
      sellersCol.fields.removeByName('pin_ponto')
      sellersCol.fields.removeByName('unidade')
      sellersCol.fields.removeByName('ponto_por_pin')
      app.save(sellersCol)
    } catch (_) {}

    try {
      const timeCol = app.findCollectionByNameOrId('time_tracking')
      timeCol.fields.removeByName('unidade')
      timeCol.fields.removeByName('source')
      timeCol.fields.removeByName('last_event')
      timeCol.fields.removeByName('last_event_time')
      app.save(timeCol)
    } catch (_) {}
  },
)
