migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('label_templates')
      if (!col) return

      const records = app.findRecordsByFilter('label_templates', '1=1', '', 100, 0)
      for (const rec of records) {
        const rawJson = rec.getString('elements')
        if (!rawJson) continue
        let els
        try {
          els = JSON.parse(rawJson)
        } catch (_) {
          continue
        }
        if (!Array.isArray(els)) continue

        let changed = false
        const cleaned = els.filter((el) => {
          if (!el) return false
          // Remove código de barras
          if (el.type === 'barcode') {
            changed = true
            return false
          }
          // Remove campos de endereço/bairro/estado/local
          const txt = String(el.content || '').toLowerCase()
          if (
            txt.includes('{endereco_obra}') ||
            txt.includes('{endereco}') ||
            txt.includes('{local}') ||
            txt.includes('{bairro}') ||
            txt.includes('{cidade}') ||
            txt.includes('{estado}') ||
            txt.startsWith('local:')
          ) {
            changed = true
            return false
          }
          return true
        })

        if (changed) {
          rec.set('elements', cleaned)
          app.save(rec)
        }
      }
    } catch (err) {
      console.log('Erro na migracao clean_label_templates_elements:', err)
    }
  },
  (app) => {
    // no-op down
  },
)
