migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const sellersCol = app.findCollectionByNameOrId('sellers')

    // 1. Adicionar campos de bloqueio individual e preferências de layout/fundo no users
    if (!usersCol.fields.getByName('is_blocked')) {
      usersCol.fields.add(new BoolField({ name: 'is_blocked' }))
    }
    if (!usersCol.fields.getByName('blocked_at')) {
      usersCol.fields.add(new DateField({ name: 'blocked_at' }))
    }
    if (!usersCol.fields.getByName('blocked_by_name')) {
      usersCol.fields.add(new TextField({ name: 'blocked_by_name' }))
    }
    if (!usersCol.fields.getByName('blocked_by_email')) {
      usersCol.fields.add(new TextField({ name: 'blocked_by_email' }))
    }
    if (!usersCol.fields.getByName('block_reason')) {
      usersCol.fields.add(new TextField({ name: 'block_reason' }))
    }
    if (!usersCol.fields.getByName('bg_color')) {
      usersCol.fields.add(new TextField({ name: 'bg_color' }))
    }
    if (!usersCol.fields.getByName('layout_style')) {
      usersCol.fields.add(new TextField({ name: 'layout_style' }))
    }
    app.save(usersCol)

    // 2. Adicionar campos de bloqueio individual no sellers (para visualização direta na listagem)
    if (!sellersCol.fields.getByName('is_blocked')) {
      sellersCol.fields.add(new BoolField({ name: 'is_blocked' }))
    }
    if (!sellersCol.fields.getByName('blocked_at')) {
      sellersCol.fields.add(new DateField({ name: 'blocked_at' }))
    }
    if (!sellersCol.fields.getByName('blocked_by_name')) {
      sellersCol.fields.add(new TextField({ name: 'blocked_by_name' }))
    }
    if (!sellersCol.fields.getByName('blocked_by_email')) {
      sellersCol.fields.add(new TextField({ name: 'blocked_by_email' }))
    }
    if (!sellersCol.fields.getByName('block_reason')) {
      sellersCol.fields.add(new TextField({ name: 'block_reason' }))
    }
    app.save(sellersCol)

    // 3. Coleção collaborator_lock_history para auditoria de bloqueio/desbloqueio individual
    let collabLockHistCol
    try {
      collabLockHistCol = app.findCollectionByNameOrId('collaborator_lock_history')
    } catch (_) {
      collabLockHistCol = new Collection({
        name: 'collaborator_lock_history',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'action',
            type: 'select',
            required: true,
            values: ['block', 'unblock'],
            maxSelect: 1,
          },
          {
            name: 'seller',
            type: 'relation',
            collectionId: sellersCol.id,
            maxSelect: 1,
            cascadeDelete: false,
          },
          {
            name: 'user',
            type: 'relation',
            collectionId: usersCol.id,
            maxSelect: 1,
            cascadeDelete: false,
          },
          { name: 'collaborator_name', type: 'text', required: true },
          { name: 'collaborator_email', type: 'text' },
          { name: 'performed_by_name', type: 'text', required: true },
          { name: 'performed_by_email', type: 'text' },
          { name: 'reason', type: 'text' },
          { name: 'timestamp', type: 'date', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_collab_lock_hist_time ON collaborator_lock_history (timestamp DESC)',
          'CREATE INDEX idx_collab_lock_hist_action ON collaborator_lock_history (action)',
          'CREATE INDEX idx_collab_lock_hist_collab ON collaborator_lock_history (collaborator_name)',
        ],
      })
      app.save(collabLockHistCol)
    }

    // 4. Coleção suggestions (Sugestões e Ideias enviadas por colaboradores/usuários)
    let suggestionsCol
    try {
      suggestionsCol = app.findCollectionByNameOrId('suggestions')
    } catch (_) {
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
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_suggestions_status ON suggestions (status)',
          'CREATE INDEX idx_suggestions_created ON suggestions (created DESC)',
          'CREATE INDEX idx_suggestions_category ON suggestions (category)',
        ],
      })
      app.save(suggestionsCol)
    }
  },
  (app) => {
    try {
      const s = app.findCollectionByNameOrId('suggestions')
      app.delete(s)
    } catch (_) {}
    try {
      const clh = app.findCollectionByNameOrId('collaborator_lock_history')
      app.delete(clh)
    } catch (_) {}
  },
)
