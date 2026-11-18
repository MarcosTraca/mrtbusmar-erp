/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      if (!col.fields.getByName('can_send')) {
        col.fields.add(
          new BoolField({
            name: 'can_send',
            required: false,
          }),
        )
      }
      if (!col.fields.getByName('can_deactivate')) {
        col.fields.add(
          new BoolField({
            name: 'can_deactivate',
            required: false,
          }),
        )
      }
      app.save(col)
    } catch (err) {
      console.log('[MIGRATION] Erro ao adicionar can_send/can_deactivate a role_permissions:', err)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      col.fields.removeByName('can_send')
      col.fields.removeByName('can_deactivate')
      app.save(col)
    } catch (_) {}
  },
)
