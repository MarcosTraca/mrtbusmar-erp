migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('label_calibration')
      if (!col) return

      let record
      try {
        record = app.findFirstRecordByData('label_calibration', 'printer_name', 'Elgin L42 Pro')
      } catch (_) {
        // registro não existe ainda
      }

      if (record) {
        record.set('scale_x', 1.4348)
        record.set('scale_y', 1.0645)
        record.set('offset_x_mm', -4.0)
        record.set('offset_y_mm', -14.0)
        record.set('measured_width_mm', 23.0)
        record.set('measured_height_mm', 31.0)
        record.set('measured_offset_x_mm', 4.0)
        record.set('measured_offset_y_mm', 14.0)
        record.set('is_active', true)
        app.save(record)
      } else {
        const newRecord = new Record(col, {
          printer_name: 'Elgin L42 Pro',
          scale_x: 1.4348,
          scale_y: 1.0645,
          offset_x_mm: -4.0,
          offset_y_mm: -14.0,
          measured_width_mm: 23.0,
          measured_height_mm: 31.0,
          measured_offset_x_mm: 4.0,
          measured_offset_y_mm: 14.0,
          is_active: true,
        })
        app.save(newRecord)
      }
    } catch (e) {
      console.log(
        'Erro ao atualizar calibração corrigida da Elgin L42 Pro (X: 1.4348, Y: 1.0645):',
        e,
      )
    }
  },
  (app) => {
    try {
      const record = app.findFirstRecordByData('label_calibration', 'printer_name', 'Elgin L42 Pro')
      if (record) {
        record.set('scale_x', 1.0645)
        record.set('scale_y', 1.4348)
        record.set('offset_x_mm', -4.0)
        record.set('offset_y_mm', -14.0)
        record.set('measured_width_mm', 31.0)
        record.set('measured_height_mm', 23.0)
        record.set('measured_offset_x_mm', 4.0)
        record.set('measured_offset_y_mm', 14.0)
        app.save(record)
      }
    } catch (_) {}
  },
)
