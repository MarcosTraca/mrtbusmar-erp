/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Criar coleção departments
    let deptCol
    try {
      deptCol = app.findCollectionByNameOrId('departments')
    } catch (_) {
      deptCol = new Collection({
        name: 'departments',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_departments_name ON departments (name)'],
      })
      app.save(deptCol)
    }

    // 2. Seed inicial de departamentos da MRT Busmar (Comercial, Financeiro, Produção, etc.)
    const demoDepts = [
      {
        name: 'Comercial',
        description: 'Vendas, atendimento a clientes, cotações e propostas comerciais',
      },
      { name: 'Financeiro', description: 'Faturamento, contas a pagar/receber e crédito' },
      {
        name: 'Produção',
        description: 'Corte a laser, plasma, dobra CNC, calandra e solda industrial',
      },
      { name: 'Administrativo', description: 'Gestão geral, compras internas e recursos humanos' },
    ]

    const loadedDeptCol = app.findCollectionByNameOrId('departments')
    const savedDeptRecords = []
    for (let i = 0; i < demoDepts.length; i++) {
      const d = demoDepts[i]
      let rec
      try {
        rec = app.findFirstRecordByData('departments', 'name', d.name)
      } catch (_) {
        rec = new Record(loadedDeptCol)
        rec.set('name', d.name)
        rec.set('description', d.description)
        app.save(rec)
      }
      savedDeptRecords.push(rec)
    }

    // 3. Atualizar coleção sellers (colaboradores) adicionando campos department e role/cargo
    const sellersCol = app.findCollectionByNameOrId('sellers')
    if (!sellersCol.fields.getByName('department')) {
      sellersCol.fields.add(
        new RelationField({
          name: 'department',
          collectionId: loadedDeptCol.id,
          maxSelect: 1,
        }),
      )
    }
    if (!sellersCol.fields.getByName('role')) {
      sellersCol.fields.add(new TextField({ name: 'role' }))
    }
    app.save(sellersCol)

    // Se houver colaboradores existentes sem departamento, vincula ao Comercial
    try {
      const comercialDept = app.findFirstRecordByData('departments', 'name', 'Comercial')
      const sellersList = app.findRecordsByFilter('sellers', '', 'name', 50, 0)
      for (let i = 0; i < sellersList.length; i++) {
        const s = sellersList[i]
        if (!s.getString('department')) {
          s.set('department', comercialDept.id)
          app.save(s)
        }
      }
    } catch (_) {}

    // 4. Atualizar coleção clients com person_type, billing_released, release_responsible, release_date, responsible_name, responsible_user
    const clientsCol = app.findCollectionByNameOrId('clients')

    if (!clientsCol.fields.getByName('person_type')) {
      clientsCol.fields.add(
        new SelectField({
          name: 'person_type',
          values: ['PJ', 'PF'],
          maxSelect: 1,
        }),
      )
    }

    if (!clientsCol.fields.getByName('cpf')) {
      clientsCol.fields.add(new TextField({ name: 'cpf' }))
    }

    if (!clientsCol.fields.getByName('rg')) {
      clientsCol.fields.add(new TextField({ name: 'rg' }))
    }

    if (!clientsCol.fields.getByName('billing_released')) {
      clientsCol.fields.add(new BoolField({ name: 'billing_released' }))
    }

    if (!clientsCol.fields.getByName('release_responsible')) {
      clientsCol.fields.add(new TextField({ name: 'release_responsible' }))
    }

    if (!clientsCol.fields.getByName('release_date')) {
      clientsCol.fields.add(new DateField({ name: 'release_date' }))
    }

    if (!clientsCol.fields.getByName('responsible_name')) {
      clientsCol.fields.add(new TextField({ name: 'responsible_name' }))
    }

    if (!clientsCol.fields.getByName('responsible_user')) {
      clientsCol.fields.add(
        new RelationField({
          name: 'responsible_user',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
        }),
      )
    }

    app.save(clientsCol)

    // 5. Backfill clientes existentes: person_type = 'PJ', billing_released = true nos demos se desejado ou false
    try {
      const existingClients = app.findRecordsByFilter('clients', '', 'name', 100, 0)
      for (let i = 0; i < existingClients.length; i++) {
        const c = existingClients[i]
        let changed = false
        if (!c.getString('person_type')) {
          c.set('person_type', 'PJ')
          changed = true
        }
        if (!c.getString('responsible_name')) {
          // Se já tem vendedor vinculado, pega o nome dele ou define Admin
          if (c.getString('seller')) {
            try {
              const sel = app.findRecordById('sellers', c.getString('seller'))
              c.set('responsible_name', sel.getString('name'))
            } catch (_) {
              c.set('responsible_name', 'Marcos (MRT Busmar)')
            }
          } else {
            c.set('responsible_name', 'Marcos (MRT Busmar)')
          }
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
      const deptCol = app.findCollectionByNameOrId('departments')
      app.delete(deptCol)
    } catch (_) {}
  },
)
