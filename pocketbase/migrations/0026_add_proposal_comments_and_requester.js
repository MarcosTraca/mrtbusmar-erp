migrate(
  (app) => {
    const spCol = app.findCollectionByNameOrId('service_proposals')

    if (!spCol.fields.getByName('internal_comments')) {
      spCol.fields.add(new JSONField({ name: 'internal_comments' }))
    }
    if (!spCol.fields.getByName('requester_name')) {
      spCol.fields.add(new TextField({ name: 'requester_name' }))
    }
    if (!spCol.fields.getByName('requester_contact')) {
      spCol.fields.add(new TextField({ name: 'requester_contact' }))
    }
    if (!spCol.fields.getByName('requester_phone')) {
      spCol.fields.add(new TextField({ name: 'requester_phone' }))
    }
    if (!spCol.fields.getByName('requester_email')) {
      spCol.fields.add(new TextField({ name: 'requester_email' }))
    }

    app.save(spCol)
  },
  (app) => {
    try {
      const spCol = app.findCollectionByNameOrId('service_proposals')
      const fieldsToRemove = [
        'internal_comments',
        'requester_name',
        'requester_contact',
        'requester_phone',
        'requester_email',
      ]
      for (const f of fieldsToRemove) {
        const field = spCol.fields.getByName(f)
        if (field) spCol.fields.remove(field)
      }
      app.save(spCol)
    } catch (_) {}
  },
)
