/// <reference types="vite/client" />

/**
 * Migration 0019: Criação da coleção de notificações e limpeza dos cadastros transacionais de demonstração
 */
migrate(
  (app) => {
    // 1. Criar coleção notifications se não existir
    try {
      app.findCollectionByNameOrId('notifications')
    } catch (_) {
      const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
      const sellersCol = app.findCollectionByNameOrId('sellers')
      const proposalsCol = app.findCollectionByNameOrId('service_proposals')
      const ordersCol = app.findCollectionByNameOrId('service_orders')

      const notifications = new Collection({
        name: 'notifications',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'message', type: 'text', required: true },
          {
            name: 'type',
            type: 'select',
            required: true,
            values: [
              'proposal_viewed',
              'proposal_rated',
              'proposal_sent_whatsapp',
              'proposal_sent_email',
              'order_sent_whatsapp',
              'order_sent_email',
              'system',
            ],
            maxSelect: 1,
          },
          {
            name: 'target_user',
            type: 'relation',
            collectionId: usersCol.id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'target_collaborator',
            type: 'relation',
            collectionId: sellersCol.id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'service_proposal',
            type: 'relation',
            collectionId: proposalsCol.id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'service_order',
            type: 'relation',
            collectionId: ordersCol.id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          { name: 'link', type: 'text' },
          { name: 'read', type: 'bool' },
          { name: 'metadata', type: 'json' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_notifications_target_user ON notifications (target_user, read, created DESC)',
          'CREATE INDEX idx_notifications_target_collab ON notifications (target_collaborator, read, created DESC)',
          'CREATE INDEX idx_notifications_created ON notifications (created DESC)',
        ],
      })

      app.save(notifications)
    }

    // 2. Limpeza dos registros de demonstração das coleções transacionais
    // webdesk_replies, webdesk_tickets, billing_release_history, client_notes,
    // finance_entries, movements, service_orders, service_proposals, items, clients
    const demoCollections = [
      'webdesk_replies',
      'webdesk_tickets',
      'billing_release_history',
      'client_notes',
      'finance_entries',
      'movements',
      'service_orders',
      'service_proposals',
      'items',
      'clients',
    ]

    for (let i = 0; i < demoCollections.length; i++) {
      const colName = demoCollections[i]
      try {
        const records = app.findRecordsByFilter(colName, '', '-created', 500, 0)
        for (let j = 0; j < records.length; j++) {
          try {
            app.delete(records[j])
          } catch (delErr) {
            console.log('Falha ao deletar registro de ' + colName + ':', delErr)
          }
        }
      } catch (colErr) {
        console.log('Coleção ' + colName + ' sem registros ou inacessível:', colErr)
      }
    }
  },
  (app) => {
    try {
      const notif = app.findCollectionByNameOrId('notifications')
      app.delete(notif)
    } catch (_) {}
  },
)
