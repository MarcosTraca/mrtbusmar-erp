migrate(
  (app) => {
    try {
      const existing = app.findCollectionByNameOrId('label_calibration')
      if (existing) return
    } catch (_) {}

    const collection = new Collection({
      name: 'label_calibration',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'printer_name', type: 'text', required: true },
        { name: 'scale_x', type: 'number', required: false },
        { name: 'scale_y', type: 'number', required: false },
        { name: 'offset_x_mm', type: 'number', required: false },
        { name: 'offset_y_mm', type: 'number', required: false },
        { name: 'measured_width_mm', type: 'number', required: false },
        { name: 'measured_height_mm', type: 'number', required: false },
        { name: 'measured_offset_x_mm', type: 'number', required: false },
        { name: 'measured_offset_y_mm', type: 'number', required: false },
        { name: 'is_active', type: 'bool', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_label_calibration_printer ON label_calibration (printer_name)',
        'CREATE INDEX idx_label_calibration_created ON label_calibration (created DESC)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('label_calibration')
      if (col) app.delete(col)
    } catch (_) {}
  },
)
