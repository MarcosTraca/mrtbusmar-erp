///
/// Backfill: PocketBase creates new bool fields as false for existing rows, so
/// every pre-existing bank was born "inactive". True means active — flip the
/// rows that never got a deliberate false.
///
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('banks')
    const records = app.findRecordsByFilter(collection.id, 'ativo = false', '', 0, 0)
    for (const record of records) {
      record.set('ativo', true)
      app.save(record)
    }
  },
  (app) => {
    // irreversible backfill — nothing to undo (rows that were deliberately
    // deactivated after 0.0.813 must not be flipped back)
  },
)
