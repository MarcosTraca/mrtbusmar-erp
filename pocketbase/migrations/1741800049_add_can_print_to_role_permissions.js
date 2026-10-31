/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      if (!col.fields.getByName('can_print')) {
        col.fields.add(
          new BoolField({
            name: 'can_print',
            required: false,
          }),
        )
        app.save(col)
      }
    } catch (err) {
      console.log('[MIGRATION] Erro ao adicionar can_print a role_permissions:', err)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      if (col.fields.getByName('can_print')) {
        col.fields.removeByName('can_print')
        app.save(col)
      }
    } catch (_) {}
  },
)
