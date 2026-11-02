/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      if (!col.fields.getByName('can_view_totals')) {
        col.fields.add(
          new BoolField({
            name: 'can_view_totals',
            required: false,
          }),
        )
        app.save(col)
      }
    } catch (err) {
      console.log('[MIGRATION] Erro ao adicionar can_view_totals a role_permissions:', err)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      col.fields.removeByName('can_view_totals')
      app.save(col)
    } catch (_) {}
  },
)
