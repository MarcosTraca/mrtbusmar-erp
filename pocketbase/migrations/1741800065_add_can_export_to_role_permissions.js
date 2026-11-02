/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      if (!col.fields.getByName('can_export')) {
        col.fields.add(
          new BoolField({
            name: 'can_export',
            required: false,
          }),
        )
        app.save(col)
      }
    } catch (err) {
      console.log('[MIGRATION] Erro ao adicionar can_export a role_permissions:', err)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      if (col.fields.getByName('can_export')) {
        col.fields.removeByName('can_export')
        app.save(col)
      }
    } catch (_) {}
  },
)
