migrate(
  (app) => {
    const spCol = app.findCollectionByNameOrId('service_proposals')

    if (!spCol.fields.getByName('issue_date')) {
      spCol.fields.add(new DateField({ name: 'issue_date' }))
    }
    if (!spCol.fields.getByName('delivery_forecast')) {
      spCol.fields.add(new DateField({ name: 'delivery_forecast' }))
    }
    if (!spCol.fields.getByName('service_type')) {
      spCol.fields.add(new TextField({ name: 'service_type' }))
    }
    if (!spCol.fields.getByName('ref_order_number')) {
      spCol.fields.add(new TextField({ name: 'ref_order_number' }))
    }
    if (!spCol.fields.getByName('payment_term')) {
      spCol.fields.add(new TextField({ name: 'payment_term' }))
    }
    if (!spCol.fields.getByName('installments_data')) {
      spCol.fields.add(new JSONField({ name: 'installments_data' }))
    }
    if (!spCol.fields.getByName('attachments_data')) {
      spCol.fields.add(new JSONField({ name: 'attachments_data' }))
    }
    if (!spCol.fields.getByName('authorization_status')) {
      spCol.fields.add(new TextField({ name: 'authorization_status' }))
    }

    app.save(spCol)
  },
  (app) => {
    const spCol = app.findCollectionByNameOrId('service_proposals')
    const fieldNames = [
      'issue_date',
      'delivery_forecast',
      'service_type',
      'ref_order_number',
      'payment_term',
      'installments_data',
      'attachments_data',
      'authorization_status',
    ]
    for (const name of fieldNames) {
      const field = spCol.fields.getByName(name)
      if (field) spCol.fields.remove(field)
    }
    app.save(spCol)
  },
)
