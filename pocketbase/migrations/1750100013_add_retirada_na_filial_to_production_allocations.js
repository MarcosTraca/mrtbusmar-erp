migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    const field = col.fields.getByName('retirada')
    if (field && field.type === 'select') {
      // PocketBase/Goja: sempre reatribuir o array completo de valores (nunca slice+push)
      field.values = ['NOSSO CARRO', 'CLIENTE', 'RETIRADA NA FILIAL']
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    const field = col.fields.getByName('retirada')
    if (field && field.type === 'select') {
      field.values = ['NOSSO CARRO', 'CLIENTE']
      app.save(col)
    }
  },
)
