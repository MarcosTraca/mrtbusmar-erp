/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('material_transfers')
      let changed = false

      if (!col.fields.getByName('enviado_por')) {
        col.fields.add(
          new RelationField({
            name: 'enviado_por',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
        changed = true
      }

      if (!col.fields.getByName('enviado_por_nome')) {
        col.fields.add(
          new TextField({
            name: 'enviado_por_nome',
          }),
        )
        changed = true
      }

      if (changed) {
        app.save(col)
      }
    } catch (err) {
      console.warn('Migração 1741800048 (enviado_por em material_transfers):', err)
    }
  },
  (app) => {
    // Reversão segura se necessário
    try {
      const col = app.findCollectionByNameOrId('material_transfers')
      let changed = false
      if (col.fields.getByName('enviado_por_nome')) {
        col.fields.removeByName('enviado_por_nome')
        changed = true
      }
      if (col.fields.getByName('enviado_por')) {
        col.fields.removeByName('enviado_por')
        changed = true
      }
      if (changed) {
        app.save(col)
      }
    } catch (_) {}
  },
)
