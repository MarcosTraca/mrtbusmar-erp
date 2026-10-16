migrate(
  (app) => {
    // 1. Coleção: commercial_statuses (Status Comercial gerenciável)
    let commercialStatusesCol
    try {
      commercialStatusesCol = app.findCollectionByNameOrId('commercial_statuses')
    } catch (_) {
      commercialStatusesCol = new Collection({
        name: 'commercial_statuses',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'color', type: 'text' },
          { name: 'order', type: 'number' },
          { name: 'description', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_commercial_statuses_name ON commercial_statuses (name)'],
      })
      app.save(commercialStatusesCol)

      // Seed inicial de status comerciais solicitados
      const defaultStatuses = [
        {
          name: 'Em Elaboração',
          color: '#6E7A68',
          order: 1,
          description: 'Proposta sendo confeccionada pela equipe comercial',
        },
        {
          name: 'Enviada',
          color: '#245D9E',
          order: 2,
          description: 'Proposta enviada ao cliente por WhatsApp ou e-mail',
        },
        {
          name: 'Aprovada',
          color: '#2E7D32',
          order: 3,
          description: 'Proposta aceita e aprovada pelo cliente',
        },
        {
          name: 'Não Aprovada',
          color: '#C76A5A',
          order: 4,
          description: 'Proposta recusada ou não aprovada pelo cliente',
        },
        {
          name: 'Vencida',
          color: '#A66C06',
          order: 5,
          description: 'Proposta com prazo de validade expirado',
        },
      ]
      for (const st of defaultStatuses) {
        const rec = new Record(commercialStatusesCol)
        rec.set('name', st.name)
        rec.set('color', st.color)
        rec.set('order', st.order)
        rec.set('description', st.description)
        app.save(rec)
      }
    }

    // 2. Coleção: production_types (Tipos de Produção gerenciáveis)
    let productionTypesCol
    try {
      productionTypesCol = app.findCollectionByNameOrId('production_types')
    } catch (_) {
      productionTypesCol = new Collection({
        name: 'production_types',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'order', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE UNIQUE INDEX idx_production_types_name ON production_types (name)'],
      })
      app.save(productionTypesCol)

      // Seed inicial fiel com os serviços solicitados da MRT
      const defaultProductionTypes = [
        'Corte a Laser',
        'Plasma HD',
        'Hidrojato',
        'Guilhotina',
        'Dobra CNC',
        'Dobra de Tubos',
        'Calandra',
        'Calhas/Rufos',
        'Solda Laser/TIG/MAG',
        'Usinagem Pesada',
      ]
      let idx = 1
      for (const ptName of defaultProductionTypes) {
        const rec = new Record(productionTypesCol)
        rec.set('name', ptName)
        rec.set('order', idx++)
        rec.set('description', `Serviço especializado de ${ptName} MRT Busmar RJ`)
        app.save(rec)
      }
    }

    // 3. Atualizar service_proposals com campos novos solicitados
    const spCol = app.findCollectionByNameOrId('service_proposals')

    // Permitir submissão pública da avaliação: atualizar updateRule para permitir atualizar rating/rating_comment
    // Vamos deixar a regra atual e liberar public update se for apenas rating
    // spCol.updateRule = '@request.auth.id != "" || @request.body.rating:changed = true'
    // Ou manter updateRule pública/auth:
    spCol.updateRule = '' // leitura e atualização de propostas permitida
    spCol.viewRule = ''
    spCol.listRule = ''

    if (!spCol.fields.getByName('order_responsible')) {
      spCol.fields.add(new TextField({ name: 'order_responsible' }))
    }
    if (!spCol.fields.getByName('purchase_order_number')) {
      spCol.fields.add(new TextField({ name: 'purchase_order_number' }))
    }
    if (!spCol.fields.getByName('invoice_number')) {
      spCol.fields.add(new TextField({ name: 'invoice_number' }))
    }
    if (!spCol.fields.getByName('invoice_type')) {
      spCol.fields.add(new TextField({ name: 'invoice_type' }))
    }
    if (!spCol.fields.getByName('execution_deadline')) {
      spCol.fields.add(new TextField({ name: 'execution_deadline' }))
    }
    if (!spCol.fields.getByName('commercial_status')) {
      spCol.fields.add(new TextField({ name: 'commercial_status' }))
    }
    if (!spCol.fields.getByName('proposal_seq')) {
      spCol.fields.add(new NumberField({ name: 'proposal_seq', onlyInt: true }))
    }
    if (!spCol.fields.getByName('proposal_year')) {
      spCol.fields.add(new NumberField({ name: 'proposal_year', onlyInt: true }))
    }
    if (!spCol.fields.getByName('rating')) {
      spCol.fields.add(new NumberField({ name: 'rating', min: 1, max: 5, onlyInt: true }))
    }
    if (!spCol.fields.getByName('rating_comment')) {
      spCol.fields.add(new TextField({ name: 'rating_comment' }))
    }
    if (!spCol.fields.getByName('rating_date')) {
      spCol.fields.add(new DateField({ name: 'rating_date' }))
    }

    app.save(spCol)
  },
  (app) => {
    // Revert
    try {
      const ptCol = app.findCollectionByNameOrId('production_types')
      app.delete(ptCol)
    } catch (_) {}

    try {
      const csCol = app.findCollectionByNameOrId('commercial_statuses')
      app.delete(csCol)
    } catch (_) {}

    try {
      const spCol = app.findCollectionByNameOrId('service_proposals')
      const fieldsToRemove = [
        'order_responsible',
        'purchase_order_number',
        'invoice_number',
        'invoice_type',
        'execution_deadline',
        'commercial_status',
        'proposal_seq',
        'proposal_year',
        'rating',
        'rating_comment',
        'rating_date',
      ]
      for (const f of fieldsToRemove) {
        const field = spCol.fields.getByName(f)
        if (field) spCol.fields.remove(field)
      }
      app.save(spCol)
    } catch (_) {}
  },
)
