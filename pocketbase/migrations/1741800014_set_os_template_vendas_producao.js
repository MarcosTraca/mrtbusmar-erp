migrate(
  (app) => {
    try {
      const records = app.findRecordsByFilter(
        'label_templates',
        "name ~ 'OS_' || name ~ 'BUSMAR'",
        '',
        20,
        0,
      )
      for (const rec of records) {
        let cfg = {}
        try {
          const raw = rec.getString('config')
          if (raw) cfg = JSON.parse(raw)
        } catch (_) {}

        cfg.destination = 'vendas_producao'
        cfg.width_mm = 104.1
        cfg.height_mm = 50.8
        cfg.marginLeft_mm = 0
        cfg.marginRight_mm = 0
        cfg.marginTop_mm = 0
        cfg.marginBottom_mm = 0
        cfg.orientation = 'landscape'
        cfg.rotation = 0

        rec.set('config', cfg)
        rec.set('width_mm', 104.1)
        rec.set('height_mm', 50.8)
        app.save(rec)
      }
    } catch (err) {
      console.log('Erro ao atualizar modelo de OS para vendas_producao:', err)
    }
  },
  (app) => {
    // no-op down
  },
)
