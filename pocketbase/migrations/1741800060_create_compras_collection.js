/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // Busca coleções existentes para vínculos de relação caso necessário
    let suppliersColId = null
    let patrimonioColId = null
    let maintenanceColId = null

    try {
      suppliersColId = app.findCollectionByNameOrId('suppliers').id
    } catch (_) {}

    try {
      patrimonioColId = app.findCollectionByNameOrId('patrimonio_assets').id
    } catch (_) {}

    try {
      maintenanceColId = app.findCollectionByNameOrId('maintenance_records').id
    } catch (_) {}

    const fields = [
      // Número sequencial ou código identificador
      { name: 'codigo_sequencial', type: 'text' },

      // Solicitante
      { name: 'solicitante_nome', type: 'text', required: true },
      {
        name: 'solicitante_usuario',
        type: 'relation',
        collectionId: '_pb_users_auth_',
        maxSelect: 1,
        cascadeDelete: false,
      },

      // Unidade de destino da compra
      {
        name: 'unidade_destino',
        type: 'select',
        required: true,
        values: ['MATRIZ', 'FILIAL'],
        maxSelect: 1,
      },

      // Setor ou departamento de destino (comunicação com setores do sistema)
      { name: 'setor_destino', type: 'text' },

      // Fornecedor
      {
        name: 'fornecedor',
        type: 'relation',
        collectionId: suppliersColId || 'suppliers',
        maxSelect: 1,
        cascadeDelete: false,
      },
      { name: 'fornecedor_nome', type: 'text' },
      { name: 'fornecedor_cnpj', type: 'text' },
      { name: 'fornecedor_contato', type: 'text' },

      // Prioridade
      {
        name: 'prioridade',
        type: 'select',
        required: true,
        values: ['BAIXA', 'MÉDIA', 'ALTA', 'URGENTE'],
        maxSelect: 1,
      },

      // Status do fluxo
      {
        name: 'status',
        type: 'select',
        required: true,
        values: ['SOLICITADA', 'APROVADA', 'EM COTAÇÃO', 'COMPRADA', 'RECEBIDA', 'CANCELADA'],
        maxSelect: 1,
      },

      // Datas
      { name: 'data_solicitacao', type: 'date', required: true },
      { name: 'data_prevista', type: 'date' },
      { name: 'data_aprovacao', type: 'date' },
      { name: 'data_recebimento', type: 'date' },

      // Decisão / Aprovação
      { name: 'aprovado_por_nome', type: 'text' },
      { name: 'motivo_decisao', type: 'text' },

      // Valores
      { name: 'valor_total', type: 'number' },
      { name: 'forma_pagamento', type: 'text' },

      // Itens da compra (repetíveis em JSON: [{ id, descricao, quantidade, valor_unitario, valor_total, unidade_medida, patrimonio_vinculo, maintenance_vinculo }])
      { name: 'itens', type: 'json' },

      // Vínculos automáticos / diretos
      {
        name: 'patrimonio_asset',
        type: 'relation',
        collectionId: patrimonioColId || 'patrimonio_assets',
        maxSelect: 1,
        cascadeDelete: false,
      },
      { name: 'patrimonio_asset_nome', type: 'text' },

      {
        name: 'maintenance_record',
        type: 'relation',
        collectionId: maintenanceColId || 'maintenance_records',
        maxSelect: 1,
        cascadeDelete: false,
      },
      { name: 'maintenance_descricao', type: 'text' },

      // Observações e Anexos (orçamento, cotação, nota fiscal, comprovante)
      { name: 'observacoes', type: 'text' },
      { name: 'numero_nf', type: 'text' },
      {
        name: 'anexos',
        type: 'file',
        maxSelect: 30,
        maxSize: 52428800, // 50MB
      },

      // Auditoria
      { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
    ]

    const comprasCol = new Collection({
      name: 'compras',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields,
      indexes: ['CREATE INDEX idx_compras_created ON compras (created DESC)'],
    })

    app.save(comprasCol)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('compras')
      app.delete(col)
    } catch (_) {}
  },
)
