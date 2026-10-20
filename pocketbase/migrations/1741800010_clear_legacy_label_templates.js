migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('label_templates')
      if (col) {
        app.truncateCollection(col)
      }
    } catch (err) {
      console.log('Sem coleção label_templates ou erro ao limpar:', err)
    }
  },
  (app) => {
    // no-op down
  },
)
