/// <reference path="../pb_data/types.d.ts" />
/**
 * v0.0.1079 — Fluxo de solicitação de hora com responsável escolhido:
 * - notifications.type ganha 'hora_request' e 'hora_request_result'
 * - overtime_requests ganha requested_by_user, target_user e decision_by_user (relation→users)
 * - role_permissions ganha can_release_overtime (bool) — permissão "LIBERAR HORA"
 */
migrate(
  (app) => {
    // 1) notifications: novos valores do select type
    const notifications = app.findCollectionByNameOrId('notifications')
    const typeField = notifications.fields.getByName('type')
    if (!typeField.values.includes('hora_request')) {
      typeField.values.push('hora_request')
    }
    if (!typeField.values.includes('hora_request_result')) {
      typeField.values.push('hora_request_result')
    }
    app.save(notifications)

    // 2) overtime_requests: relações com users
    const overtime = app.findCollectionByNameOrId('overtime_requests')
    const users = app.findCollectionByNameOrId('users')
    const hasField = (c, name) => {
      try {
        c.fields.getByName(name)
        return true
      } catch (_) {
        return false
      }
    }
    if (!hasField(overtime, 'requested_by_user')) {
      overtime.fields.add(
        new Field({
          type: 'relation',
          name: 'requested_by_user',
          collectionId: users.id,
          maxSelect: 1,
          required: false,
        }),
      )
    }
    if (!hasField(overtime, 'target_user')) {
      overtime.fields.add(
        new Field({
          type: 'relation',
          name: 'target_user',
          collectionId: users.id,
          maxSelect: 1,
          required: false,
        }),
      )
    }
    if (!hasField(overtime, 'decision_by_user')) {
      overtime.fields.add(
        new Field({
          type: 'relation',
          name: 'decision_by_user',
          collectionId: users.id,
          maxSelect: 1,
          required: false,
        }),
      )
    }
    app.save(overtime)

    // 3) role_permissions: permissão granular LIBERAR HORA
    const rolePerms = app.findCollectionByNameOrId('role_permissions')
    if (!hasField(rolePerms, 'can_release_overtime')) {
      rolePerms.fields.add(new Field({ type: 'bool', name: 'can_release_overtime' }))
    }
    app.save(rolePerms)
  },
  (app) => {
    // Reverso: remove os campos adicionados (os novos valores do select type permanecem)
    try {
      const overtime = app.findCollectionByNameOrId('overtime_requests')
      for (const name of ['requested_by_user', 'target_user', 'decision_by_user']) {
        try {
          overtime.fields.removeByName(name)
        } catch (_) {}
      }
      app.save(overtime)
    } catch (_) {}
    try {
      const rolePerms = app.findCollectionByNameOrId('role_permissions')
      try {
        rolePerms.fields.removeByName('can_release_overtime')
      } catch (_) {}
      app.save(rolePerms)
    } catch (_) {}
  },
)
