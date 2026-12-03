/// <reference path="../pb_data/types.d.ts" />
// PRIVACIDADE DO WEBDESK (conversa individual):
// - Adiciona campo participant_users (relation -> users, múltiplo) em webdesk_tickets.
// - Backfill idempotente: conversas legadas recebem created_by_user + assigned_user
//   como participantes; conversas SEM nenhum usuário identificado ficam vazias e
//   permanecem visíveis para todos (regra no frontend).
migrate(
  (app) => {
    const ticketsCol = app.findCollectionByNameOrId('webdesk_tickets')
    if (ticketsCol && !ticketsCol.fields.getByName('participant_users')) {
      const usersCol = app.findCollectionByNameOrId('users')
      ticketsCol.fields.add(
        new RelationField({
          name: 'participant_users',
          collectionId: usersCol.id,
          cascadeDelete: false,
          maxSelect: 99,
          required: false,
        }),
      )
      app.save(ticketsCol)
    }

    // Backfill das conversas legadas (roda sempre, mas só preenche o que está vazio)
    const col = app.findCollectionByNameOrId('webdesk_tickets')
    if (col && col.fields.getByName('participant_users')) {
      const tickets = app.findRecordsByFilter('webdesk_tickets', '', '-created', 0, 0)
      for (const t of tickets) {
        const existing = t.get('participant_users') || []
        if (existing.length > 0) continue

        const ids = []
        const createdBy = t.get('created_by_user')
        const assigned = t.get('assigned_user')
        if (createdBy) ids.push(createdBy)
        if (assigned && assigned !== createdBy) ids.push(assigned)
        if (ids.length > 0) {
          t.set('participant_users', ids)
          app.save(t)
        }
      }
    }
  },
  (app) => {
    const ticketsCol = app.findCollectionByNameOrId('webdesk_tickets')
    if (ticketsCol && ticketsCol.fields.getByName('participant_users')) {
      ticketsCol.fields.removeByName('participant_users')
      app.save(ticketsCol)
    }
  },
)
