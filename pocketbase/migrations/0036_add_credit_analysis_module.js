/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Adicionar campos de análise de crédito à coleção clients
    const clientsCol = app.findCollectionByNameOrId('clients')
    let clientsModified = false

    // credit_status: select ('enviado_analise', 'em_analise', 'liberado_limite', 'somente_a_vista', 'bloqueado')
    if (!clientsCol.fields.getByName('credit_status')) {
      clientsCol.fields.add(
        new SelectField({
          name: 'credit_status',
          required: false,
          maxSelect: 1,
          values: [
            'enviado_analise',
            'em_analise',
            'liberado_limite',
            'somente_a_vista',
            'bloqueado',
          ],
        }),
      )
      clientsModified = true
    }

    // credit_limit: number
    if (!clientsCol.fields.getByName('credit_limit')) {
      clientsCol.fields.add(
        new NumberField({
          name: 'credit_limit',
          required: false,
        }),
      )
      clientsModified = true
    }

    // credit_notes: text
    if (!clientsCol.fields.getByName('credit_notes')) {
      clientsCol.fields.add(
        new TextField({
          name: 'credit_notes',
          required: false,
        }),
      )
      clientsModified = true
    }

    // credit_analyzed_at: date
    if (!clientsCol.fields.getByName('credit_analyzed_at')) {
      clientsCol.fields.add(
        new DateField({
          name: 'credit_analyzed_at',
          required: false,
        }),
      )
      clientsModified = true
    }

    // credit_analyzed_by_name: text
    if (!clientsCol.fields.getByName('credit_analyzed_by_name')) {
      clientsCol.fields.add(
        new TextField({
          name: 'credit_analyzed_by_name',
          required: false,
        }),
      )
      clientsModified = true
    }

    // credit_analyzed_by_user: relation -> users
    if (!clientsCol.fields.getByName('credit_analyzed_by_user')) {
      clientsCol.fields.add(
        new RelationField({
          name: 'credit_analyzed_by_user',
          required: false,
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
        }),
      )
      clientsModified = true
    }

    // credit_requested_at: date
    if (!clientsCol.fields.getByName('credit_requested_at')) {
      clientsCol.fields.add(
        new DateField({
          name: 'credit_requested_at',
          required: false,
        }),
      )
      clientsModified = true
    }

    // credit_requested_by_name: text
    if (!clientsCol.fields.getByName('credit_requested_by_name')) {
      clientsCol.fields.add(
        new TextField({
          name: 'credit_requested_by_name',
          required: false,
        }),
      )
      clientsModified = true
    }

    // credit_requested_by_user: relation -> users
    if (!clientsCol.fields.getByName('credit_requested_by_user')) {
      clientsCol.fields.add(
        new RelationField({
          name: 'credit_requested_by_user',
          required: false,
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
        }),
      )
      clientsModified = true
    }

    // last_purchase_date: date (data da última movimentação/compra do cliente)
    if (!clientsCol.fields.getByName('last_purchase_date')) {
      clientsCol.fields.add(
        new DateField({
          name: 'last_purchase_date',
          required: false,
        }),
      )
      clientsModified = true
    }

    if (clientsModified) {
      app.save(clientsCol)
    }

    // 2. Criar coleção para histórico de análises / liberações de crédito
    let creditHistoryCol
    try {
      creditHistoryCol = app.findCollectionByNameOrId('credit_analysis_history')
    } catch (_) {
      creditHistoryCol = new Collection({
        name: 'credit_analysis_history',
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
            name: 'status',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: [
              'enviado_analise',
              'em_analise',
              'liberado_limite',
              'somente_a_vista',
              'bloqueado',
            ],
          },
          {
            name: 'status_label',
            type: 'text',
          },
          {
            name: 'credit_limit',
            type: 'number',
          },
          {
            name: 'notes',
            type: 'text',
          },
          {
            name: 'operator_name',
            type: 'text',
          },
          {
            name: 'operator_user',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          {
            name: 'action_type',
            type: 'text',
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_credit_history_client ON credit_analysis_history (client, created)',
        ],
      })
      app.save(creditHistoryCol)
    }

    // 3. Atualizar enum de types da coleção notifications para incluir tipos de crédito
    try {
      const notifCol = app.findCollectionByNameOrId('notifications')
      const typeField = notifCol.fields.getByName('type')
      if (typeField && typeField instanceof SelectField) {
        const existingValues = typeField.values || []
        const needed = [
          'credit_analysis_requested',
          'credit_analysis_completed',
          'credit_release_requested',
        ]
        let changed = false
        needed.forEach((val) => {
          if (!existingValues.includes(val)) {
            existingValues.push(val)
            changed = true
          }
        })
        if (changed) {
          typeField.values = existingValues
          app.save(notifCol)
        }
      }
    } catch (_) {}

    // 4. Backfill inicial idempotente para clientes que já possuem faturamento liberado ou limite
    try {
      app
        .db()
        .newQuery(`
        UPDATE clients 
        SET credit_status = 'liberado_limite',
            credit_limit = approved_credit
        WHERE billing_released = true 
          AND (credit_status IS NULL OR credit_status = '')
      `)
        .execute()

      app
        .db()
        .newQuery(`
        UPDATE clients 
        SET credit_status = 'somente_a_vista'
        WHERE (billing_released IS NULL OR billing_released = false)
          AND (credit_status IS NULL OR credit_status = '')
      `)
        .execute()
    } catch (_) {}
  },
  (app) => {
    try {
      const creditHistoryCol = app.findCollectionByNameOrId('credit_analysis_history')
      if (creditHistoryCol) {
        app.delete(creditHistoryCol)
      }
    } catch (_) {}
  },
)
