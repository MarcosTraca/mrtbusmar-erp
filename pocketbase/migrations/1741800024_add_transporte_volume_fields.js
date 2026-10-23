migrate(
  (app) => {
    // 1. Campos em service_proposals
    const sp = app.findCollectionByNameOrId('service_proposals')

    if (!sp.fields.getByName('transporte_id'))
      sp.fields.add(new TextField({ name: 'transporte_id' }))
    if (!sp.fields.getByName('transporte_nome'))
      sp.fields.add(new TextField({ name: 'transporte_nome' }))
    if (!sp.fields.getByName('numero_coleta'))
      sp.fields.add(new TextField({ name: 'numero_coleta' }))
    if (!sp.fields.getByName('data_pedido_coleta'))
      sp.fields.add(new DateField({ name: 'data_pedido_coleta' }))
    if (!sp.fields.getByName('nome_atendente'))
      sp.fields.add(new TextField({ name: 'nome_atendente' }))
    if (!sp.fields.getByName('valor_transporte'))
      sp.fields.add(new NumberField({ name: 'valor_transporte' }))
    if (!sp.fields.getByName('quant_volumes'))
      sp.fields.add(new NumberField({ name: 'quant_volumes' }))
    if (!sp.fields.getByName('peso_por_volume'))
      sp.fields.add(new NumberField({ name: 'peso_por_volume' }))
    if (!sp.fields.getByName('total_volume'))
      sp.fields.add(new NumberField({ name: 'total_volume' }))
    if (!sp.fields.getByName('total_peso')) sp.fields.add(new NumberField({ name: 'total_peso' }))
    if (!sp.fields.getByName('volume_items')) sp.fields.add(new JSONField({ name: 'volume_items' }))
    if (!sp.fields.getByName('transporte_dados'))
      sp.fields.add(new JSONField({ name: 'transporte_dados' }))

    app.save(sp)

    // 2. Campos em service_orders
    const so = app.findCollectionByNameOrId('service_orders')

    if (!so.fields.getByName('transporte_id'))
      so.fields.add(new TextField({ name: 'transporte_id' }))
    if (!so.fields.getByName('transporte_nome'))
      so.fields.add(new TextField({ name: 'transporte_nome' }))
    if (!so.fields.getByName('numero_coleta'))
      so.fields.add(new TextField({ name: 'numero_coleta' }))
    if (!so.fields.getByName('data_pedido_coleta'))
      so.fields.add(new DateField({ name: 'data_pedido_coleta' }))
    if (!so.fields.getByName('nome_atendente'))
      so.fields.add(new TextField({ name: 'nome_atendente' }))
    if (!so.fields.getByName('valor_transporte'))
      so.fields.add(new NumberField({ name: 'valor_transporte' }))
    if (!so.fields.getByName('quant_volumes'))
      so.fields.add(new NumberField({ name: 'quant_volumes' }))
    if (!so.fields.getByName('peso_por_volume'))
      so.fields.add(new NumberField({ name: 'peso_por_volume' }))
    if (!so.fields.getByName('total_volume'))
      so.fields.add(new NumberField({ name: 'total_volume' }))
    if (!so.fields.getByName('total_peso')) so.fields.add(new NumberField({ name: 'total_peso' }))
    if (!so.fields.getByName('volume_items')) so.fields.add(new JSONField({ name: 'volume_items' }))
    if (!so.fields.getByName('transporte_dados'))
      so.fields.add(new JSONField({ name: 'transporte_dados' }))

    app.save(so)
  },
  (app) => {
    const sp = app.findCollectionByNameOrId('service_proposals')
    const fieldsToRemove = [
      'transporte_id',
      'transporte_nome',
      'numero_coleta',
      'data_pedido_coleta',
      'nome_atendente',
      'valor_transporte',
      'quant_volumes',
      'peso_por_volume',
      'total_volume',
      'total_peso',
      'volume_items',
      'transporte_dados',
    ]
    for (let f of fieldsToRemove) {
      if (sp.fields.getByName(f)) sp.fields.removeByName(f)
    }
    app.save(sp)

    const so = app.findCollectionByNameOrId('service_orders')
    for (let f of fieldsToRemove) {
      if (so.fields.getByName(f)) so.fields.removeByName(f)
    }
    app.save(so)
  },
)
