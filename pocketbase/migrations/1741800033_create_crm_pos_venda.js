migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const clientsCol = app.findCollectionByNameOrId('clients')
    const ordersCol = app.findCollectionByNameOrId('service_orders')

    // Coleção crm_pos_venda
    const posVendaCollection = new Collection({
      name: 'crm_pos_venda',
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
          collectionId: ordersCol.id,
          required: true,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'client',
          type: 'relation',
          collectionId: clientsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'tipo',
          type: 'select',
          required: true,
          values: [
            'CONTATO PÓS-ENTREGA',
            'VERIFICAÇÃO DE SATISFAÇÃO',
            'ACOMPANHAMENTO DO SERVIÇO',
            'OCORRÊNCIA / RETRABALHO',
            'OUTRO',
          ],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['PENDENTE', 'EM ANDAMENTO', 'CONCLUÍDO', 'CANCELADO'],
          maxSelect: 1,
        },
        {
          name: 'satisfacao',
          type: 'select',
          values: [
            'MUITO SATISFEITO',
            'SATISFEITO',
            'NEUTRO',
            'INSATISFEITO',
            'MUITO INSATISFEITO',
          ],
          maxSelect: 1,
        },
        { name: 'assunto', type: 'text', required: true },
        { name: 'descricao', type: 'text' },
        { name: 'data_contato', type: 'date' },
        { name: 'data_conclusao', type: 'date' },
        {
          name: 'responsavel',
          type: 'relation',
          collectionId: usersCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'responsavel_nome', type: 'text' },
        { name: 'contato_nome', type: 'text' },
        { name: 'contato_telefone', type: 'text' },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_crm_pv_order ON crm_pos_venda (service_order)',
        'CREATE INDEX idx_crm_pv_client ON crm_pos_venda (client)',
        'CREATE INDEX idx_crm_pv_status ON crm_pos_venda (status)',
        'CREATE INDEX idx_crm_pv_tipo ON crm_pos_venda (tipo)',
        'CREATE INDEX idx_crm_pv_data ON crm_pos_venda (data_contato)',
      ],
    })
    app.save(posVendaCollection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('crm_pos_venda')
      app.delete(col)
    } catch (_) {}
  },
)
