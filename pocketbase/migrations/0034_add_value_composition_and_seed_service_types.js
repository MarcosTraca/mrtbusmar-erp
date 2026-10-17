migrate(
  (app) => {
    // 1. Garantir que todos os tipos de serviço padrão solicitados estejam na coleção production_types
    const defaultTypes = [
      'Corte a Laser',
      'Plasma',
      'Hidrojato',
      'Guilhotina',
      'Dobra de Chapa',
      'Dobra de Tubo',
      'Calandra',
      'Calhas e Rufos',
      'Solda Laser',
      'Solda TIG',
      'Solda MAG',
    ]

    try {
      const ptCol = app.findCollectionByNameOrId('production_types')
      let maxOrder = 0
      const existing = app.findRecordsByFilter('production_types', '', '-order', 1, 0)
      if (existing && existing.length > 0) {
        maxOrder = Number(existing[0].get('order')) || 0
      }

      for (const name of defaultTypes) {
        try {
          const found = app.findFirstRecordByFilter(
            'production_types',
            `name ~ '${name.replace(/'/g, "''")}'`,
          )
          if (!found) {
            maxOrder += 1
            const rec = new Record(ptCol)
            rec.set('name', name)
            rec.set('order', maxOrder)
            app.save(rec)
          }
        } catch (_) {
          maxOrder += 1
          const rec = new Record(ptCol)
          rec.set('name', name)
          rec.set('order', maxOrder)
          app.save(rec)
        }
      }
    } catch (err) {
      console.log('Aviso ao sincronizar production_types:', err)
    }

    // 2. Adicionar campo value_composition em service_proposals (JSON)
    const spCol = app.findCollectionByNameOrId('service_proposals')
    let spModified = false

    if (!spCol.fields.getByName('value_composition')) {
      spCol.fields.add(new JSONField({ name: 'value_composition' }))
      spModified = true
    }

    if (spModified) {
      app.save(spCol)
    }
  },
  (app) => {
    try {
      const spCol = app.findCollectionByNameOrId('service_proposals')
      const f = spCol.fields.getByName('value_composition')
      if (f) {
        spCol.fields.remove(f)
        app.save(spCol)
      }
    } catch (_) {}
  },
)
