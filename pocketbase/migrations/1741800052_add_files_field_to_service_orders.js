migrate(
  (app) => {
    // 1. Adicionar campo 'files' na coleção service_orders para armazenamento de anexos nativos
    const ordersCol = app.findCollectionByNameOrId('service_orders')
    if (!ordersCol.fields.getByName('files')) {
      ordersCol.fields.add(
        new FileField({
          name: 'files',
          maxSelect: 30,
          maxSize: 52428800, // 50MB
        }),
      )
      app.save(ordersCol)
    }

    // 2. Garantir que o campo 'files' de service_proposals também não restrinja mimeTypes de arquivos DWG/CAD
    try {
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      const filesField = proposalsCol.fields.getByName('files')
      if (filesField) {
        filesField.mimeTypes = []
        app.save(proposalsCol)
      }
    } catch (e) {
      console.warn('Aviso ao ajustar mimeTypes de service_proposals:', e)
    }
  },
  (app) => {
    const ordersCol = app.findCollectionByNameOrId('service_orders')
    const field = ordersCol.fields.getByName('files')
    if (field) {
      ordersCol.fields.removeByName('files')
      app.save(ordersCol)
    }
  },
)
