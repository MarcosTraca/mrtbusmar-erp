migrate(
  (app) => {
    // 1. Adiciona campo commission_pct na coleção sellers (se não existir)
    const sellersCol = app.findCollectionByNameOrId('sellers')
    if (!sellersCol.fields.getByName('commission_pct')) {
      sellersCol.fields.add(
        new NumberField({
          name: 'commission_pct',
          min: 0,
          max: 100,
        }),
      )
      app.save(sellersCol)
    }

    // Backfill inicial: copia commission_rate para commission_pct se commission_pct for nulo/0
    try {
      app
        .db()
        .newQuery(`
      UPDATE sellers 
      SET commission_pct = commission_rate 
      WHERE (commission_pct IS NULL OR commission_pct = 0) AND commission_rate > 0
    `)
        .execute()
    } catch (_) {}

    // 2. Cria a collection commission_records se ainda não existir
    let hasCommissionRecords = false
    try {
      app.findCollectionByNameOrId('commission_records')
      hasCommissionRecords = true
    } catch (_) {
      hasCommissionRecords = false
    }

    if (!hasCommissionRecords) {
      const sellersId = app.findCollectionByNameOrId('sellers').id
      const clientsId = app.findCollectionByNameOrId('clients').id

      const collection = new Collection({
        name: 'commission_records',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          {
            name: 'seller',
            type: 'relation',
            required: true,
            collectionId: sellersId,
            cascadeDelete: false,
            maxSelect: 1,
          },
          {
            name: 'client',
            type: 'relation',
            required: false,
            collectionId: clientsId,
            cascadeDelete: false,
            maxSelect: 1,
          },
          { name: 'competence', type: 'text', required: true }, // ex.: "2026-10"
          { name: 'order_number', type: 'text' }, // ex.: "OS nº 1/26" ou ref
          { name: 'client_name', type: 'text' },
          { name: 'sales_amount', type: 'number' }, // base de vendas / faturamento
          { name: 'commission_pct', type: 'number' }, // % de comissão aplicado
          { name: 'commission_gross', type: 'number' }, // comissão calculada bruta devida
          { name: 'commission_withheld', type: 'number' }, // comissão retida por atraso financeiro do cliente
          { name: 'commission_released', type: 'number' }, // comissão liberada / retornada após quitação
          { name: 'commission_net_payable', type: 'number' }, // comissão líquida a pagar no mês
          {
            name: 'status',
            type: 'select',
            values: ['apurada', 'paga', 'parcialmente_retida', 'retida_atraso', 'cancelada'],
            maxSelect: 1,
          },
          { name: 'withheld_reason', type: 'text' },
          { name: 'released_at', type: 'date' },
          { name: 'paid_at', type: 'date' },
          { name: 'notes', type: 'text' },
          { name: 'details_json', type: 'json' }, // itens detalhados por venda / cliente / títulos
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_comm_seller_comp ON commission_records (seller, competence)',
          'CREATE INDEX idx_comm_status ON commission_records (status)',
        ],
      })
      app.save(collection)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('commission_records')
      app.delete(col)
    } catch (_) {}
  },
)
