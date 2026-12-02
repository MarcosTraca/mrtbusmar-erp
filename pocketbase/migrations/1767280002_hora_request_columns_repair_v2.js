/// <reference path="../pb_data/types.d.ts" />
/**
 * v0.0.1081 — Migração CORRETIVA 2 do fluxo de hora.
 * A 1767280000 (e a primeira tentativa) foram marcadas como aplicadas sem
 * efeito: fields.getByName no Goja retorna null (não lança) quando o campo
 * não existe, e new Field genérico não registra o campo. Aqui o teste é por
 * valor nulo e usa os construtores tipados (RelationField/BoolField).
 */
migrate(
  (app) => {
    const hasField = (c, name) => {
      let f = null
      try {
        f = c.fields.getByName(name)
      } catch (_) {
        f = null
      }
      return f !== null && f !== undefined
    }

    // 1) overtime_requests: requested_by_user, target_user, decision_by_user
    const overtime = app.findCollectionByNameOrId('overtime_requests')
    const users = app.findCollectionByNameOrId('users')
    let changed = false
    for (const name of ['requested_by_user', 'target_user', 'decision_by_user']) {
      if (!hasField(overtime, name)) {
        overtime.fields.add(
          new RelationField({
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
      rolePerms.fields.add(new BoolField({ name: 'can_release_overtime' }))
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
