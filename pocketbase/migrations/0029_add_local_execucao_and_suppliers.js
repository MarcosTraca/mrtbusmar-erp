migrate(
  (app) => {
    // 1. Criar coleção 'suppliers' caso não exista
    let suppliersCol
    try {
      suppliersCol = app.findCollectionByNameOrId('suppliers')
    } catch (_) {
      suppliersCol = new Collection({
        name: 'suppliers',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'trade_name', type: 'text' },
          { name: 'cnpj', type: 'text' },
          { name: 'phone', type: 'text' },
          { name: 'whatsapp', type: 'text' },
          { name: 'email', type: 'text' },
          { name: 'contact_person', type: 'text' },
          { name: 'notes', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_suppliers_name ON suppliers (name)'],
      })
      app.save(suppliersCol)
    }

    // 2. Adicionar campos local_execucao e fornecedor_terceirizado em service_proposals
    const spCol = app.findCollectionByNameOrId('service_proposals')
    let spModified = false

    if (!spCol.fields.getByName('local_execucao')) {
      spCol.fields.add(new TextField({ name: 'local_execucao' }))
      spModified = true
    }

    if (!spCol.fields.getByName('fornecedor_terceirizado')) {
      spCol.fields.add(new TextField({ name: 'fornecedor_terceirizado' }))
      spModified = true
    }

    if (spModified) {
      app.save(spCol)
    }

    // 3. Adicionar campos correspondentes também em service_orders para herança futura se aplicável
    try {
      const soCol = app.findCollectionByNameOrId('service_orders')
      let soModified = false
      if (!soCol.fields.getByName('local_execucao')) {
        soCol.fields.add(new TextField({ name: 'local_execucao' }))
        soModified = true
      }
      if (!soCol.fields.getByName('fornecedor_terceirizado')) {
        soCol.fields.add(new TextField({ name: 'fornecedor_terceirizado' }))
        soModified = true
      }
      if (soModified) {
        app.save(soCol)
      }
    } catch (_) {}

    // 4. Backfill seguro: propostas existentes sem local_execucao recebem 'Matriz'
    try {
      const existing = app.findRecordsByFilter(
        'service_proposals',
        "local_execucao = '' || local_execucao = null",
        '',
        500,
        0,
      )
      for (const rec of existing) {
        rec.set('local_execucao', 'Matriz')
        app.save(rec)
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const spCol = app.findCollectionByNameOrId('service_proposals')
      const f1 = spCol.fields.getByName('local_execucao')
      if (f1) spCol.fields.remove(f1)
      const f2 = spCol.fields.getByName('fornecedor_terceirizado')
      if (f2) spCol.fields.remove(f2)
      app.save(spCol)
    } catch (_) {}

    try {
      const soCol = app.findCollectionByNameOrId('service_orders')
      const f1 = soCol.fields.getByName('local_execucao')
      if (f1) soCol.fields.remove(f1)
      const f2 = soCol.fields.getByName('fornecedor_terceirizado')
      if (f2) soCol.fields.remove(f2)
      app.save(soCol)
    } catch (_) {}

    try {
      const suppliersCol = app.findCollectionByNameOrId('suppliers')
      app.delete(suppliersCol)
    } catch (_) {}
  },
)
