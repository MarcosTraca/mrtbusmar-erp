/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Coleção clients
    const clients = new Collection({
      name: 'clients',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'cnpj', type: 'text' },
        { name: 'state_registration', type: 'text' },
        { name: 'municipal_registration', type: 'text' },
        { name: 'nire', type: 'text' },
        { name: 'email', type: 'text' },
        { name: 'phone', type: 'text' },
        { name: 'whatsapp', type: 'text' },
        { name: 'purchase_email', type: 'text' },
        { name: 'purchase_phone', type: 'text' },
        { name: 'purchase_whatsapp', type: 'text' },
        { name: 'finance_email', type: 'text' },
        { name: 'finance_phone', type: 'text' },
        { name: 'finance_whatsapp', type: 'text' },
        { name: 'invoice_email', type: 'text' },
        { name: 'notes', type: 'text' },
        {
          name: 'attachments',
          type: 'file',
          maxSelect: 10,
          maxSize: 10485760,
          mimeTypes: [
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/webp',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'text/plain',
          ],
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_clients_name ON clients (name)',
        'CREATE INDEX idx_clients_cnpj ON clients (cnpj)',
      ],
    })
    app.save(clients)

    // 2. Coleção items
    const items = new Collection({
      name: 'items',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'name', type: 'text', required: true },
        {
          name: 'category',
          type: 'select',
          values: ['Matéria-prima', 'Peça', 'Produto', 'Serviço', 'Outro'],
          maxSelect: 1,
        },
        {
          name: 'unit',
          type: 'select',
          values: ['un', 'kg', 'm', 'm²', 'pç', 'ml'],
          maxSelect: 1,
        },
        { name: 'quantity', type: 'number' },
        { name: 'price', type: 'number' },
        { name: 'notes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_items_name ON items (name)',
        'CREATE INDEX idx_items_category ON items (category)',
      ],
    })
    app.save(items)

    // 3. Coleção movements
    const clientsCol = app.findCollectionByNameOrId('clients')
    const itemsCol = app.findCollectionByNameOrId('items')

    const movements = new Collection({
      name: 'movements',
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
          values: ['Entrada', 'Saída', 'Enviado à produção', 'Atendimento do dia'],
          maxSelect: 1,
        },
        {
          name: 'client',
          type: 'relation',
          collectionId: clientsCol.id,
          maxSelect: 1,
        },
        {
          name: 'item',
          type: 'relation',
          collectionId: itemsCol.id,
          maxSelect: 1,
        },
        { name: 'quantity', type: 'number', required: true },
        { name: 'date', type: 'date' },
        { name: 'notes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_movements_date ON movements (date DESC)',
        'CREATE INDEX idx_movements_type ON movements (type)',
        'CREATE INDEX idx_movements_client ON movements (client)',
        'CREATE INDEX idx_movements_item ON movements (item)',
      ],
    })
    app.save(movements)
  },
  (app) => {
    try {
      const movements = app.findCollectionByNameOrId('movements')
      app.delete(movements)
    } catch (_) {}
    try {
      const items = app.findCollectionByNameOrId('items')
      app.delete(items)
    } catch (_) {}
    try {
      const clients = app.findCollectionByNameOrId('clients')
      app.delete(clients)
    } catch (_) {}
  },
)
