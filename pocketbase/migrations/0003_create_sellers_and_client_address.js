/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Criar coleção sellers se não existir
    let sellersCol
    try {
      sellersCol = app.findCollectionByNameOrId('sellers')
    } catch (_) {
      sellersCol = new Collection({
        name: 'sellers',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'cpf', type: 'text' },
          { name: 'phone', type: 'text' },
          { name: 'whatsapp', type: 'text' },
          { name: 'commission_rate', type: 'number' },
          { name: 'email', type: 'text' },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_sellers_name ON sellers (name)',
          'CREATE INDEX idx_sellers_cpf ON sellers (cpf)',
        ],
      })
      app.save(sellersCol)
    }

    // 2. Atualizar a coleção clients adicionando novos campos de endereço, vendedor e anexos_metadata
    const clientsCol = app.findCollectionByNameOrId('clients')
    const sellersLoaded = app.findCollectionByNameOrId('sellers')

    if (!clientsCol.fields.getByName('seller')) {
      clientsCol.fields.add(
        new RelationField({
          name: 'seller',
          collectionId: sellersLoaded.id,
          maxSelect: 1,
        }),
      )
    }

    if (!clientsCol.fields.getByName('postal_code')) {
      clientsCol.fields.add(new TextField({ name: 'postal_code' }))
    }
    if (!clientsCol.fields.getByName('address')) {
      clientsCol.fields.add(new TextField({ name: 'address' }))
    }
    if (!clientsCol.fields.getByName('number')) {
      clientsCol.fields.add(new TextField({ name: 'number' }))
    }
    if (!clientsCol.fields.getByName('complement')) {
      clientsCol.fields.add(new TextField({ name: 'complement' }))
    }
    if (!clientsCol.fields.getByName('neighborhood')) {
      clientsCol.fields.add(new TextField({ name: 'neighborhood' }))
    }
    if (!clientsCol.fields.getByName('city')) {
      clientsCol.fields.add(new TextField({ name: 'city' }))
    }
    if (!clientsCol.fields.getByName('state')) {
      clientsCol.fields.add(new TextField({ name: 'state' }))
    }
    if (!clientsCol.fields.getByName('attachments_meta')) {
      clientsCol.fields.add(new JSONField({ name: 'attachments_meta' }))
    }

    app.save(clientsCol)

    // 3. Seed demo de 2 Vendedores da MRT Busmar (idempotente)
    const demoSellers = [
      {
        name: 'Carlos Eduardo Silveira',
        cpf: '123.456.789-00',
        phone: '(21) 3456-7810',
        whatsapp: '(21) 98877-6655',
        commission_rate: 3.5,
        email: 'carlos.silveira@mrtbusmar.com.br',
        notes: 'Especialista em contratos industriais de corte a laser para galpões e naval.',
      },
      {
        name: 'Mariana Alencar Rocha',
        cpf: '987.654.321-11',
        phone: '(21) 3456-7811',
        whatsapp: '(21) 97766-5544',
        commission_rate: 4.0,
        email: 'mariana.rocha@mrtbusmar.com.br',
        notes: 'Atendimento a serralherias, calhas, rufos e estruturas metálicas no Grande Rio.',
      },
    ]

    const createdSellers = []
    for (let i = 0; i < demoSellers.length; i++) {
      const s = demoSellers[i]
      let rec
      try {
        rec = app.findFirstRecordByData('sellers', 'name', s.name)
      } catch (_) {
        rec = new Record(sellersLoaded)
        rec.set('name', s.name)
        rec.set('cpf', s.cpf)
        rec.set('phone', s.phone)
        rec.set('whatsapp', s.whatsapp)
        rec.set('commission_rate', s.commission_rate)
        rec.set('email', s.email)
        rec.set('notes', s.notes)
        app.save(rec)
      }
      createdSellers.push(rec)
    }

    // 4. Vincular vendedor aos clientes demo existentes (se ainda não tiverem)
    try {
      const clients = app.findRecordsByFilter('clients', '', 'name', 10, 0)
      for (let i = 0; i < clients.length; i++) {
        const c = clients[i]
        let changed = false
        if (!c.getString('seller') && createdSellers.length > 0) {
          c.set('seller', createdSellers[i % createdSellers.length].id)
          changed = true
        }
        if (!c.getString('city')) {
          c.set('postal_code', '20930-040')
          c.set('address', 'Rua São Cristóvão')
          c.set('number', String(500 + i * 20))
          c.set('neighborhood', 'São Cristóvão')
          c.set('city', 'Rio de Janeiro')
          c.set('state', 'RJ')
          changed = true
        }
        if (changed) {
          app.save(c)
        }
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const sellers = app.findCollectionByNameOrId('sellers')
      app.delete(sellers)
    } catch (_) {}
  },
)
