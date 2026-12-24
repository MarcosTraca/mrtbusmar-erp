/**
 * 0.0.1423 — Normaliza a calibração da Elgin L42 Pro para NEUTRA (escala 1x,
 * deslocamento 0) em QUALQUER registro da coleção label_calibration.
 *
 * Contexto: a régua de calibração foi ajustada no passado PARA COMPENSAR um bug
 * antigo do rasterizador (ctx.filter esticando o conteúdo). Com o rasterizador
 * corrigido (0.0.1421/0.0.1422 — calibração como geometria + clamp + auto-fit),
 * o desenho já sai no tamanho real; qualquer escala ≠ 1x salva pela régua antiga
 * está AMPLIANDO indevidamente o conteúdo impresso (relato: conteúdo de 23mm
 * saindo como 33mm na Elgin L42 Pro Full) e é errada por construção.
 *
 * Idempotente: registros já neutros (escala 1/1, offsets 0) não são tocados;
 * em banco vazio é no-op. O down é no-op de propósito — nunca restaurar a
 * amplificação que causa o transbordo.
 */
migrate(
  (app) => {
    try {
      const records = app.findRecordsByFilter('label_calibration', '', '-updated', 200, 0)
      for (const rec of records) {
        const sx = Number(rec.getFloat('scale_x')) || 0
        const sy = Number(rec.getFloat('scale_y')) || 0
        const ox = Number(rec.getFloat('offset_x_mm')) || 0
        const oy = Number(rec.getFloat('offset_y_mm')) || 0

        if (sx === 1 && sy === 1 && ox === 0 && oy === 0) continue // já neutra — no-op

        rec.set('scale_x', 1.0)
        rec.set('scale_y', 1.0)
        rec.set('offset_x_mm', 0.0)
        rec.set('offset_y_mm', 0.0)
        rec.set('measured_width_mm', 33.0)
        rec.set('measured_height_mm', 33.0)
        rec.set('measured_offset_x_mm', 0.0)
        rec.set('measured_offset_y_mm', 0.0)
        rec.set('is_active', true)
        app.save(rec)
        console.log(
          'label_calibration normalizada para 1x/0 (0.0.1423):',
          rec.getString('printer_name'),
        )
      }
    } catch (e) {
      console.log('Erro ao normalizar calibração da Elgin (0.0.1423):', e)
    }
  },
  (app) => {
    // Down deliberadamente VAZIO: recriar a escala amplificada traria de volta
    // o transbordo na impressão térmica.
  },
)
