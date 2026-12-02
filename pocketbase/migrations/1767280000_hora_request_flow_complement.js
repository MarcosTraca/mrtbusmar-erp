/// <reference path="../pb_data/types.d.ts" />
/**
 * v0.0.1080 — Migração COMPLEMENTAR do fluxo de hora (idempotente).
 * A 1767187200 (0.0.1079) registrou o type de notificação, mas as colunas de
 * overtime_requests e role_permissions não chegaram ao banco. Cria aqui, com
 * verificação de existência antes de cada alteração.
 */
migrate(
  (app) => {
    const hasField = (c, name) => {
      try {
        c.fields.getByName(name)
        return true
      } catch (_) {
        return false
      }
    }

    // 1) overtime_requests: requested_by_user, target_user, decision_by_user
    const overtime = app.findCollectionByNameOrId('overtime_requests')
    const users = app.findCollectionByNameOrId('users')
    let changed = false
    for (const name of ['requested_by_user', 'target_user', 'decision_by_user']) {
      if (!hasField(overtime, name)) {
        overtime.fields.add(
          new Field({
            type: 'relation',
            name: name,
            collectionId: users.id,
            maxSelect: 1,
            required: false,
          }),
        )
        changed = true
      }
    }
    if (changed) app.save(overtime)

    // 2) role_permissions: can_release_overtime
    const rolePerms = app.findCollectionByNameOrId('role_permissions')
    if (!hasField(rolePerms, 'can_release_overtime')) {
      rolePerms.fields.add(new Field({ type: 'bool', name: 'can_release_overtime' }))
      app.save(rolePerms)
    }
  },
  (app) => {
    try {
      const overtime = app.findCollectionByNameOrId('overtime_requests')
      let changed = false
      for (const name of ['requested_by_user', 'target_user', 'decision_by_user']) {
        try {
          overtime.fields.removeByName(name)
          changed = true
        } catch (_) {}
      }
      if (changed) app.save(overtime)
    } catch (_) {}
    try {
      const rolePerms = app.findCollectionByNameOrId('role_permissions')
      rolePerms.fields.removeByName('can_release_overtime')
      app.save(rolePerms)
    } catch (_) {}
  },
)
