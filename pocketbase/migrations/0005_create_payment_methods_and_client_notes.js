/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Coleção payment_methods (Formas de Pagamento)
    // Campos: name (text, obrigatório), installments (number)
    let paymentMethodsCol
    try {
      paymentMethodsCol = app.findCollectionByNameOrId('payment_methods')
    } catch (_) {
      paymentMethodsCol = new Collection({
        name: 'payment_methods',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'installments', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_payment_methods_name ON payment_methods (name)'],
      })
      app.save(paymentMethodsCol)
    }

    // 2. Semear as 4 condições solicitadas pelo usuário:
    // À vista (1x), Sinal + retirada (2x), Cartão de débito ou crédito (1x), Link de pagamento (1x)
    const seedMethods = [
      { name: 'À vista', installments: 1 },
      { name: 'Sinal + retirada', installments: 2 },
      { name: 'Cartão de débito ou crédito', installments: 1 },
      { name: 'Link de pagamento', installments: 1 },
    ]

    for (let i = 0; i < seedMethods.length; i++) {
      const item = seedMethods[i]
      try {
        app.findFirstRecordByData('payment_methods', 'name', item.name)
      } catch (_) {
        const record = new Record(paymentMethodsCol)
        record.set('name', item.name)
        record.set('installments', item.installments)
        app.save(record)
      }
    }

    // 3. Atualizar a coleção clients adicionando:
    // - payment_term (text)
    // - approved_credit (number)
    const clientsCol = app.findCollectionByNameOrId('clients')

    if (!clientsCol.fields.getByName('payment_term')) {
      clientsCol.fields.add(new TextField({ name: 'payment_term' }))
    }

    if (!clientsCol.fields.getByName('approved_credit')) {
      clientsCol.fields.add(new NumberField({ name: 'approved_credit' }))
    }

    app.save(clientsCol)

    // 4. Coleção client_notes (Observações internas com autor, data e histórico completo)
    let notesCol
    try {
      notesCol = app.findCollectionByNameOrId('client_notes')
    } catch (_) {
      notesCol = new Collection({
        name: 'client_notes',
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
          { name: 'content', type: 'text', required: true },
          { name: 'author_name', type: 'text' },
          {
            name: 'author_user',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
          },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_client_notes_client ON client_notes (client)'],
      })
      app.save(notesCol)
    }

    // 5. Backfill inicial: migrar notas existentes do campo text `clients.notes` para `client_notes` se ainda não existirem
    try {
      const existingClients = app.findRecordsByFilter('clients', "notes != ''", 'name', 100, 0)
      for (let i = 0; i < existingClients.length; i++) {
        const c = existingClients[i]
        const rawNote = c.getString('notes')
        if (rawNote && rawNote.trim()) {
          const count = app.countRecords('client_notes', `client = '${c.id}'`)
          if (count === 0) {
            const noteRec = new Record(notesCol)
            noteRec.set('client', c.id)
            noteRec.set('content', rawNote.trim())
            noteRec.set('author_name', c.getString('responsible_name') || 'Equipe MRT Busmar')
            app.save(noteRec)
          }
        }
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const notesCol = app.findCollectionByNameOrId('client_notes')
      app.delete(notesCol)
    } catch (_) {}
    try {
      const pmCol = app.findCollectionByNameOrId('payment_methods')
      app.delete(pmCol)
    } catch (_) {}
    try {
      const clientsCol = app.findCollectionByNameOrId('clients')
      const f1 = clientsCol.fields.getByName('payment_term')
      if (f1) clientsCol.fields.removeByName('payment_term')
      const f2 = clientsCol.fields.getByName('approved_credit')
      if (f2) clientsCol.fields.removeByName('approved_credit')
      app.save(clientsCol)
    } catch (_) {}
  },
)
