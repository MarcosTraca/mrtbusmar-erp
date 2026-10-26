migrate(
  (app) => {
    const serviceOrdersCol = app.findCollectionByNameOrId('service_orders')

    // 1. Coleção production_units
    const unitsCollection = new Collection({
      name: 'production_units',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'nome', type: 'text', required: true },
        {
          name: 'tipo',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        },
        { name: 'cnpj', type: 'text' },
        { name: 'endereco', type: 'text' },
        { name: 'cidade', type: 'text' },
        { name: 'uf', type: 'text' },
        { name: 'telefone', type: 'text' },
        { name: 'email', type: 'text' },
        { name: 'responsavel', type: 'text' },
        { name: 'ativo', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_prod_units_nome ON production_units (nome)',
        'CREATE INDEX idx_prod_units_tipo ON production_units (tipo)',
        'CREATE INDEX idx_prod_units_ativo ON production_units (ativo)',
      ],
    })
    app.save(unitsCollection)

    const savedUnitsCol = app.findCollectionByNameOrId('production_units')

    // 2. Coleção production_allocations
    const allocationsCollection = new Collection({
      name: 'production_allocations',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'service_order',
          type: 'relation',
          collectionId: serviceOrdersCol.id,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'service_order_item_id', type: 'text' },
        { name: 'service_type', type: 'text' },
        {
          name: 'exec_unit',
          type: 'relation',
          collectionId: savedUnitsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'exec_scope',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL', 'AMBOS'],
          maxSelect: 1,
        },
        {
          name: 'delivery_unit',
          type: 'relation',
          collectionId: savedUnitsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['PENDENTE', 'EM PRODUÇÃO', 'PRONTA', 'ENTREGUE'],
          maxSelect: 1,
        },
        { name: 'observacoes', type: 'text' },
        { name: 'responsavel', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_prod_alloc_order ON production_allocations (service_order)',
        'CREATE INDEX idx_prod_alloc_item ON production_allocations (service_order_item_id)',
        'CREATE INDEX idx_prod_alloc_scope ON production_allocations (exec_scope)',
        'CREATE INDEX idx_prod_alloc_status ON production_allocations (status)',
      ],
    })
    app.save(allocationsCollection)

    // Seed idempotente das duas unidades básicas: MATRIZ e FILIAL
    try {
      const existingUnits = app.findRecordsByFilter('production_units', '', '', 10, 0)
      if (existingUnits.length === 0) {
        const matrizRecord = new Record(savedUnitsCol)
        matrizRecord.set('nome', 'MATRIZ')
        matrizRecord.set('tipo', 'MATRIZ')
        matrizRecord.set('ativo', true)
        matrizRecord.set('responsavel', 'DIREÇÃO GERAL')
        app.save(matrizRecord)

        const filialRecord = new Record(savedUnitsCol)
        filialRecord.set('nome', 'FILIAL')
        filialRecord.set('tipo', 'FILIAL')
        filialRecord.set('ativo', true)
        filialRecord.set('responsavel', 'GERÊNCIA FILIAL')
        app.save(filialRecord)
      }
    } catch (seedErr) {
      console.log('Aviso ao semear unidades de produção:', seedErr)
    }
  },
  (app) => {
    try {
      const allocCol = app.findCollectionByNameOrId('production_allocations')
      app.delete(allocCol)
    } catch (_) {}
    try {
      const unitsCol = app.findCollectionByNameOrId('production_units')
      app.delete(unitsCol)
    } catch (_) {}
  },
)
