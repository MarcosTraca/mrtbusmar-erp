/**
 * 0.0.683 — Neutraliza a calibração LEGADA (0.0.199) da Elgin L42 Pro no banco.
 *
 * Causa raiz do relato "ainda não está saindo na escala": o registro
 * label_calibration ainda continha scale_x=1.4348 / scale_y=1.0645 e offsets
 * -4/-14mm. A proteção da 0.0.675 só cobria o caminho localStorage — o
 * getActiveCalibration() lê o banco primeiro e gravava de volta no localStorage,
 * ressuscitando os fatores que deformam a etiqueta (o rasterizador 0.0.675 é
 * 1:1 exato, 800×400 dots, @page 100x50mm).
 *
 * Idempotente: só mexe no registro se ele ainda tiver os fatores legados.
 */
migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('label_calibration')
      if (!col) return

      let record
      try {
        record = app.findFirstRecordByData('label_calibration', 'printer_name', 'Elgin L42 Pro')
      } catch (_) {
        record = undefined
      }

      if (!record) return

      const sx = Number(record.getFloat ? record.getFloat('scale_x') : record.get('scale_x')) || 0
      const sy = Number(record.getFloat ? record.getFloat('scale_y') : record.get('scale_y')) || 0
      const isLegacy = sx === 1.4348 || sx === 1.0645 || sy === 1.4348 || sy === 1.0645

      if (!isLegacy) return // já neutralizado — no-op

      record.set('scale_x', 1.0)
      record.set('scale_y', 1.0)
      record.set('offset_x_mm', 0.0)
      record.set('offset_y_mm', 0.0)
      record.set('measured_width_mm', 33.0)
      record.set('measured_height_mm', 33.0)
      record.set('measured_offset_x_mm', 0.0)
      record.set('measured_offset_y_mm', 0.0)
      record.set('is_active', true)
      app.save(record)
      console.log('Calibração legacy da Elgin L42 Pro neutralizada para 1:1 (0.0.683)')
    } catch (e) {
      console.log('Erro ao neutralizar calibração legacy da Elgin L42 Pro:', e)
    }
  },
  (app) => {
    // Down: restaura a calibração legacy original da 0.0.199
    try {
      const record = app.findFirstRecordByData('label_calibration', 'printer_name', 'Elgin L42 Pro')
      if (!record) return
      record.set('scale_x', 1.4348)
      record.set('scale_y', 1.0645)
      record.set('offset_x_mm', -4.0)
      record.set('offset_y_mm', -14.0)
      record.set('measured_width_mm', 23.0)
      record.set('measured_height_mm', 31.0)
      record.set('measured_offset_x_mm', 4.0)
      record.set('measured_offset_y_mm', 14.0)
      app.save(record)
    } catch (_) {}
  },
)
