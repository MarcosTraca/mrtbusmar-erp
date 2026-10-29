/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('role_permissions')
    } catch (_) {
      col = new Collection({
        name: 'role_permissions',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'role', type: 'text', required: true },
          { name: 'module_key', type: 'text', required: true },
          { name: 'module_name', type: 'text', required: true },
          { name: 'can_view', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_role_perm_role_mod ON role_permissions (role, module_key)',
        ],
      })
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('role_permissions')
      app.delete(col)
    } catch (_) {}
  },
)
