migrate(
  (app) => {
    const collection = new Collection({
      name: 'label_templates',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'width_mm', type: 'number', required: false },
        { name: 'height_mm', type: 'number', required: false },
        { name: 'elements', type: 'json', required: false },
        { name: 'config', type: 'json', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_label_templates_name ON label_templates (name)',
        'CREATE INDEX idx_label_templates_created ON label_templates (created DESC)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('label_templates')
      app.delete(collection)
    } catch (_) {}
  },
)
