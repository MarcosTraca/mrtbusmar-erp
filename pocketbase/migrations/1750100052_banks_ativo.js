///
/// Migration adds a boolean field `ativo` to the `banks` collection so the
/// DESATIVAR column of the /permissoes matrix (can_deactivate) can have a real
/// effect on the Bancos screen: deactivating keeps the record listed but hides
/// it from send/select pickers (getActiveBanks).
///
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('banks')
    collection.fields.add(new BoolField({ name: 'ativo' }))
    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('banks')
    collection.fields.removeByName('ativo')
    app.save(collection)
  },
)
