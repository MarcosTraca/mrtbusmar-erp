/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    const itemsCol = app.findCollectionByNameOrId('items')

    // 1. Coleção material_transfers
    const transfersCollection = new Collection({
      name: 'material_transfers',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'numero', type: 'text', required: true },
        {
          name: 'unidade_origem',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        },
        {
          name: 'unidade_destino',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['SOLICITADA', 'ENVIADA', 'RECEBIDA', 'CANCELADA'],
          maxSelect: 1,
        },
        // Rastro solicitação
        {
          name: 'solicitado_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'solicitado_por_nome', type: 'text' },
        { name: 'data_solicitacao', type: 'date' },
        { name: 'observacao_solicitacao', type: 'text' },

        // Rastro envio
        {
          name: 'enviado_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'enviado_por_nome', type: 'text' },
        { name: 'data_envio', type: 'date' },
        { name: 'observacao_envio', type: 'text' },

        // Rastro recebimento
        {
          name: 'recebido_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'recebido_por_nome', type: 'text' },
        { name: 'data_recebimento', type: 'date' },
        { name: 'observacao_recebimento', type: 'text' },

        // Cancelamento
        {
          name: 'cancelado_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'cancelado_por_nome', type: 'text' },
        { name: 'data_cancelamento', type: 'date' },
        { name: 'motivo_cancelamento', type: 'text' },

        // Campos obrigatórios de sistema
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_mat_trans_numero ON material_transfers (numero)',
        'CREATE INDEX idx_mat_trans_origem ON material_transfers (unidade_origem)',
        'CREATE INDEX idx_mat_trans_destino ON material_transfers (unidade_destino)',
        'CREATE INDEX idx_mat_trans_status ON material_transfers (status)',
        'CREATE INDEX idx_mat_trans_data_sol ON material_transfers (data_solicitacao DESC)',
      ],
    })
    app.save(transfersCollection)

    const savedTransfersCol = app.findCollectionByNameOrId('material_transfers')

    // 2. Coleção material_transfer_items
    const transferItemsCollection = new Collection({
      name: 'material_transfer_items',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        {
          name: 'transfer',
          type: 'relation',
          collectionId: savedTransfersCol.id,
          required: true,
          maxSelect: 1,
          cascadeDelete: true,
        },
        {
          name: 'item',
          type: 'relation',
          collectionId: itemsCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'item_nome', type: 'text', required: true },
        { name: 'unidade_medida', type: 'text' },
        { name: 'quantidade', type: 'number', required: true },
        { name: 'observacao', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_mat_trans_item_transfer ON material_transfer_items (transfer)',
        'CREATE INDEX idx_mat_trans_item_item ON material_transfer_items (item)',
      ],
    })
    app.save(transferItemsCollection)
  },
  (app) => {
    try {
      const transferItemsCol = app.findCollectionByNameOrId('material_transfer_items')
      app.delete(transferItemsCol)
    } catch (_) {}
    try {
      const transfersCol = app.findCollectionByNameOrId('material_transfers')
      app.delete(transfersCol)
    } catch (_) {}
  },
)
