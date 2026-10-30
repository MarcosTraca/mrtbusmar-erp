/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      const fieldsToAdd = [
        { name: 'can_add', type: 'bool' },
        { name: 'can_delete', type: 'bool' },
        { name: 'can_edit', type: 'bool' },
        { name: 'can_save', type: 'bool' },
        { name: 'only_user', type: 'bool' },
      ]

      for (let i = 0; i < fieldsToAdd.length; i++) {
        const f = fieldsToAdd[i]
        try {
          col.fields.add(
            new Field({
              name: f.name,
              type: f.type,
            }),
          )
        } catch (_) {}
      }

      app.save(col)
    } catch (_) {}
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      const names = ['can_add', 'can_delete', 'can_edit', 'can_save', 'only_user']
      for (let i = 0; i < names.length; i++) {
        try {
          col.fields.removeByName(names[i])
        } catch (_) {}
      }
      app.save(col)
    } catch (_) {}
  },
)
