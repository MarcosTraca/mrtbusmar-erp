/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const clientsCol = app.findCollectionByNameOrId('clients')

    let historyCol
    try {
      historyCol = app.findCollectionByNameOrId('billing_release_history')
    } catch (_) {
      historyCol = new Collection({
        name: 'billing_release_history',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'client',
            type: 'relation',
            required: true,
            collectionId: clientsCol.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'billing_released',
            type: 'bool',
          },
          {
            name: 'status_label',
            type: 'text',
          },
          {
            name: 'responsible_name',
            type: 'text',
          },
          {
            name: 'responsible_user',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          {
            name: 'notes',
            type: 'text',
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_billing_release_history_client ON billing_release_history (client, created)',
        ],
      })
      app.save(historyCol)
    }

    // Backfill inicial: para clientes que já possuem registro de liberação ativo
    try {
      const releasedClients = app.findRecordsByFilter(
        'clients',
        'billing_released = true',
        '-created',
        100,
        0,
      )
      for (let i = 0; i < releasedClients.length; i++) {
        const c = releasedClients[i]
        const existingCount = app.countRecords('billing_release_history', `client = '${c.id}'`)
        if (existingCount === 0) {
          const histRec = new Record(historyCol)
          histRec.set('client', c.id)
          histRec.set('billing_released', true)
          histRec.set('status_label', 'Liberado para faturamento')
          histRec.set(
            'responsible_name',
            c.getString('release_responsible') ||
              c.getString('responsible_name') ||
              'Marco Straca (MRT Busmar)',
          )
          const respUser = c.getString('responsible_user')
          if (respUser) {
            histRec.set('responsible_user', respUser)
          }
          histRec.set('notes', 'Registro inicial de faturamento liberado')
          app.save(histRec)
        }
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const historyCol = app.findCollectionByNameOrId('billing_release_history')
      app.delete(historyCol)
    } catch (_) {}
  },
)
