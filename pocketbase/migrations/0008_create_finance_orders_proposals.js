migrate(
  (app) => {
    const clientsCol = app.findCollectionByNameOrId('clients')
    const paymentMethodsCol = app.findCollectionByNameOrId('payment_methods')
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')

    // 1. Coleção finance_entries
    const financeCol = new Collection({
      name: 'finance_entries',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'type',
          type: 'select',
          required: true,
          values: ['receivable', 'payable'],
          maxSelect: 1,
        },
        { name: 'client', type: 'relation', collectionId: clientsCol.id, maxSelect: 1 },
        { name: 'description', type: 'text', required: true },
        { name: 'amount', type: 'number', required: true },
        { name: 'due_date', type: 'date', required: true },
        { name: 'paid_at', type: 'date' },
        { name: 'status', type: 'select', values: ['aberto', 'pago', 'vencido'], maxSelect: 1 },
        {
          name: 'payment_method',
          type: 'relation',
          collectionId: paymentMethodsCol.id,
          maxSelect: 1,
        },
        { name: 'notes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_fin_type_due ON finance_entries (type, due_date)',
        'CREATE INDEX idx_fin_client ON finance_entries (client)',
        'CREATE INDEX idx_fin_status ON finance_entries (status)',
      ],
    })
    app.save(financeCol)

    // 2. Coleção service_orders
    const serviceOrdersCol = new Collection({
      name: 'service_orders',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'number', type: 'text', required: true },
        {
          name: 'client',
          type: 'relation',
          required: true,
          collectionId: clientsCol.id,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['aberta', 'em producao', 'pronta', 'entregue', 'cancelada'],
          maxSelect: 1,
        },
        { name: 'items', type: 'json' },
        { name: 'total', type: 'number' },
        { name: 'description', type: 'text' },
        { name: 'responsible', type: 'text' },
        { name: 'responsible_user', type: 'relation', collectionId: usersCol.id, maxSelect: 1 },
        { name: 'due_date', type: 'date' },
        { name: 'delivered_at', type: 'date' },
        { name: 'notes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_so_number ON service_orders (number)',
        'CREATE INDEX idx_so_client ON service_orders (client)',
        'CREATE INDEX idx_so_status ON service_orders (status)',
      ],
    })
    app.save(serviceOrdersCol)

    // 3. Coleção service_proposals
    const serviceProposalsCol = new Collection({
      name: 'service_proposals',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'number', type: 'text', required: true },
        {
          name: 'client',
          type: 'relation',
          required: true,
          collectionId: clientsCol.id,
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['rascunho', 'enviada', 'aceita', 'recusada', 'vencida'],
          maxSelect: 1,
        },
        { name: 'items', type: 'json' },
        { name: 'total', type: 'number' },
        { name: 'valid_until', type: 'date' },
        { name: 'notes', type: 'text' },
        { name: 'responsible', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_sp_number ON service_proposals (number)',
        'CREATE INDEX idx_sp_client ON service_proposals (client)',
        'CREATE INDEX idx_sp_status ON service_proposals (status)',
      ],
    })
    app.save(serviceProposalsCol)
  },
  (app) => {
    try {
      const sp = app.findCollectionByNameOrId('service_proposals')
      app.delete(sp)
    } catch (_) {}
    try {
      const so = app.findCollectionByNameOrId('service_orders')
      app.delete(so)
    } catch (_) {}
    try {
      const fe = app.findCollectionByNameOrId('finance_entries')
      app.delete(fe)
    } catch (_) {}
  },
)
