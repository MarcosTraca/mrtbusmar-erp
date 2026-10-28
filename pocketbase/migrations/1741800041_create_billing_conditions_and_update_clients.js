migrate(
  (app) => {
    // 1. Cria coleção billing_conditions
    let billingConditionsCol
    try {
      billingConditionsCol = app.findCollectionByNameOrId('billing_conditions')
    } catch (_) {
      billingConditionsCol = new Collection({
        name: 'billing_conditions',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'rule_type', type: 'text' },
          { name: 'active', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_billing_conditions_name ON billing_conditions (name)'],
      })
      app.save(billingConditionsCol)
    }

    // 2. Pré-cadastra as 4 condições obrigatórias do sistema caso não existam
    const seedConditions = [
      {
        name: 'À VISTA — AUTOMÁTICO DO SISTEMA',
        description: 'CONDIÇÃO PADRÃO DE TODO CLIENTE NOVO. AUTOMÁTICO DO SISTEMA.',
        rule_type: 'a_vista',
        active: true,
      },
      {
        name: 'FATURAMENTO LIBERADO',
        description:
          'QUANDO O CADASTRO DO CLIENTE É FEITO/ALTERADO PELO FINANCEIRO OU ADMINISTRADOR.',
        rule_type: 'faturamento_liberado',
        active: true,
      },
      {
        name: 'ENVIADO PARA ANÁLISE',
        description:
          'QUANDO O CADASTRO É FEITO PELO VENDEDOR LOGADO. ENVIA PARA ANÁLISE DO FINANCEIRO.',
        rule_type: 'enviado_analise',
        active: true,
      },
      {
        name: 'BLOQUEADO',
        description: 'SE O CLIENTE TIVER PAGAMENTO EM ABERTO. APÓS A QUITAÇÃO VOLTA PARA À VISTA.',
        rule_type: 'bloqueado',
        active: true,
      },
    ]

    for (const item of seedConditions) {
      try {
        const existing = app.findFirstRecordByFilter('billing_conditions', `name = '${item.name}'`)
        if (existing) continue
      } catch (_) {
        const rec = new Record(billingConditionsCol, {
          name: item.name,
          description: item.description,
          rule_type: item.rule_type,
          active: item.active,
        })
        app.save(rec)
      }
    }

    // 3. Adiciona campo billing_condition na coleção clients se não existir
    const clientsCol = app.findCollectionByNameOrId('clients')
    if (!clientsCol.fields.getByName('billing_condition')) {
      clientsCol.fields.add(new TextField({ name: 'billing_condition' }))
      app.save(clientsCol)
    }

    // 4. Backfill em clients existentes
    try {
      app
        .db()
        .newQuery(
          "UPDATE clients SET billing_condition = 'À VISTA — AUTOMÁTICO DO SISTEMA' WHERE billing_condition IS NULL OR billing_condition = ''",
        )
        .execute()
    } catch (_) {}
  },
  (app) => {
    try {
      const billingConditionsCol = app.findCollectionByNameOrId('billing_conditions')
      app.delete(billingConditionsCol)
    } catch (_) {}
  },
)
