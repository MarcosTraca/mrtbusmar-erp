migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const clientsCol = app.findCollectionByNameOrId('clients')

    // 1. Coleção crm_leads
    const leadsCollection = new Collection({
      name: 'crm_leads',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'nome', type: 'text', required: true },
        { name: 'empresa', type: 'text' },
        { name: 'cnpj', type: 'text' },
        { name: 'telefone', type: 'text' },
        { name: 'whatsapp', type: 'text' },
        { name: 'email', type: 'text' },
        { name: 'cidade', type: 'text' },
        { name: 'uf', type: 'text' },
        {
          name: 'origem',
          type: 'select',
          required: true,
          values: ['WHATSAPP', 'TELEFONE', 'E-MAIL', 'LOJA FÍSICA', 'INDICAÇÃO', 'SITE', 'OUTRO'],
          maxSelect: 1,
        },
        { name: 'interesse', type: 'text' },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['NOVO', 'EM CONTATO', 'PROPOSTA ENVIADA', 'CLIENTE GANHO', 'CLIENTE PERDIDO'],
          maxSelect: 1,
        },
        {
          name: 'responsavel',
          type: 'relation',
          collectionId: usersCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'responsavel_nome', type: 'text' },
        {
          name: 'cliente_convertido',
          type: 'relation',
          collectionId: clientsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_crm_leads_nome ON crm_leads (nome)',
        'CREATE INDEX idx_crm_leads_empresa ON crm_leads (empresa)',
        'CREATE INDEX idx_crm_leads_cnpj ON crm_leads (cnpj)',
        'CREATE INDEX idx_crm_leads_status ON crm_leads (status)',
        'CREATE INDEX idx_crm_leads_origem ON crm_leads (origem)',
      ],
    })
    app.save(leadsCollection)

    // 2. Coleção crm_atividades
    const savedLeadsCol = app.findCollectionByNameOrId('crm_leads')

    const atividadesCollection = new Collection({
      name: 'crm_atividades',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'lead',
          type: 'relation',
          collectionId: savedLeadsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'cliente',
          type: 'relation',
          collectionId: clientsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'tipo',
          type: 'select',
          required: true,
          values: ['LIGAÇÃO', 'WHATSAPP', 'E-MAIL', 'REUNIÃO', 'VISITA', 'OUTRO'],
          maxSelect: 1,
        },
        { name: 'assunto', type: 'text', required: true },
        { name: 'descricao', type: 'text' },
        { name: 'data', type: 'date' },
        { name: 'concluida', type: 'bool' },
        {
          name: 'responsavel',
          type: 'relation',
          collectionId: usersCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'responsavel_nome', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_crm_ativ_lead ON crm_atividades (lead)',
        'CREATE INDEX idx_crm_ativ_cliente ON crm_atividades (cliente)',
        'CREATE INDEX idx_crm_ativ_data ON crm_atividades (data)',
        'CREATE INDEX idx_crm_ativ_tipo ON crm_atividades (tipo)',
        'CREATE INDEX idx_crm_ativ_concluida ON crm_atividades (concluida)',
      ],
    })
    app.save(atividadesCollection)
  },
  (app) => {
    try {
      const ativCol = app.findCollectionByNameOrId('crm_atividades')
      app.delete(ativCol)
    } catch (_) {}
    try {
      const leadsCol = app.findCollectionByNameOrId('crm_leads')
      app.delete(leadsCol)
    } catch (_) {}
  },
)
