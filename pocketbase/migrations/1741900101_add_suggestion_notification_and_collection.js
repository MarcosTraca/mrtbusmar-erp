/// <reference path="../pb_data/types.d.ts" />
// 1741900101 — Garante a coleção 'suggestions' (idempotente) e expande os tipos do select 'type'
// de 'notifications' incluindo 'suggestion'.

migrate(
  (app) => {
    // 1. Garantir coleção suggestions
    let suggestionsCol
    try {
      suggestionsCol = app.findCollectionByNameOrId('suggestions')
    } catch (_) {
      const usersCol = app.findCollectionByNameOrId('users')
      suggestionsCol = new Collection({
        name: 'suggestions',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'title', type: 'text', required: true },
          { name: 'description', type: 'text', required: true },
          {
            name: 'category',
            type: 'select',
            required: true,
            values: [
              'Melhoria no Sistema',
              'Processo / Produção',
              'Comercial / Vendas',
              'Financeiro',
              'Ambiente de Trabalho',
              'Outros',
            ],
            maxSelect: 1,
          },
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['Recebida', 'Em análise', 'Aprovada', 'Concluída', 'Recusada'],
            maxSelect: 1,
          },
          { name: 'author_name', type: 'text', required: true },
          { name: 'author_email', type: 'text' },
          {
            name: 'author_user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
            cascadeDelete: false,
          },
          { name: 'admin_notes', type: 'text' },
          { name: 'reviewed_by_name', type: 'text' },
          { name: 'reviewed_at', type: 'date' },
        ],
        indexes: [
          'CREATE INDEX idx_suggestions_status ON suggestions (status)',
          'CREATE INDEX idx_suggestions_created ON suggestions (created DESC)',
          'CREATE INDEX idx_suggestions_category ON suggestions (category)',
        ],
      })
      app.save(suggestionsCol)
    }

    // 2. Expandir types em notifications incluindo 'suggestion'
    const notifCol = app.findCollectionByNameOrId('notifications')
    const typeField = notifCol.fields.getByName('type')
    if (typeField) {
      typeField.values = [
        'proposal_viewed',
        'proposal_rated',
        'proposal_approved',
        'proposal_rejected',
        'proposal_sent_whatsapp',
        'proposal_sent_email',
        'order_sent_whatsapp',
        'order_sent_email',
        'system',
        'maintenance_request',
        'credit_analysis_requested',
        'suggestion',
      ]
      app.save(notifCol)
    }
  },
  (app) => {
    try {
      const notifCol = app.findCollectionByNameOrId('notifications')
      const typeField = notifCol.fields.getByName('type')
      if (typeField) {
        typeField.values = [
          'proposal_viewed',
          'proposal_rated',
          'proposal_approved',
          'proposal_rejected',
          'proposal_sent_whatsapp',
          'proposal_sent_email',
          'order_sent_whatsapp',
          'order_sent_email',
          'system',
          'maintenance_request',
          'credit_analysis_requested',
        ]
        app.save(notifCol)
      }
    } catch (_) {}
  },
)
