/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Atualizar patrimonio_assets para conter data da última manutenção se ainda não tiver
    try {
      const patrimonioCol = app.findCollectionByNameOrId('patrimonio_assets')
      if (!patrimonioCol.fields.getByName('ultima_manutencao_data')) {
        patrimonioCol.fields.add(
          new DateField({
            name: 'ultima_manutencao_data',
          }),
        )
      }
      if (!patrimonioCol.fields.getByName('ultima_manutencao_id')) {
        patrimonioCol.fields.add(
          new TextField({
            name: 'ultima_manutencao_id',
          }),
        )
      }
      app.save(patrimonioCol)
    } catch (e) {
      console.log('Aviso ao atualizar patrimonio_assets:', e)
    }

    // 2. Coleção maintenance_records
    const patrimonioColId = app.findCollectionByNameOrId('patrimonio_assets').id

    const maintenanceCol = new Collection({
      name: 'maintenance_records',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        // Vínculo com o Ativo do Patrimônio
        {
          name: 'asset',
          type: 'relation',
          required: true,
          collectionId: patrimonioColId,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'asset_nome', type: 'text' },
        {
          name: 'asset_tipo',
          type: 'select',
          required: true,
          values: ['CARRO', 'MAQUINA OPERACIONAL', 'IMÓVEL'],
          maxSelect: 1,
        },
        {
          name: 'asset_localizacao',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        },

        // Dados da Abertura / Solicitação
        { name: 'data_abertura', type: 'date', required: true },
        { name: 'descricao_problema', type: 'text', required: true },
        {
          name: 'urgencia',
          type: 'select',
          required: true,
          values: ['BAIXA', 'MÉDIA', 'ALTA'],
          maxSelect: 1,
        },
        {
          name: 'tipo_manutencao',
          type: 'select',
          required: true,
          values: ['PREVENTIVA', 'CORRETIVA', 'PREDITIVA'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['SOLICITADA', 'APROVADA', 'EM EXECUÇÃO', 'CONCLUÍDA', 'CANCELADA'],
          maxSelect: 1,
        },

        // Solicitante
        {
          name: 'solicitante_unidade',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        },
        { name: 'solicitante_nome', type: 'text', required: true },
        {
          name: 'solicitante_usuario',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },

        // Aprovação (Decisão da Matriz / Administrador)
        { name: 'aprovado_por_nome', type: 'text' },
        { name: 'data_aprovacao', type: 'date' },
        { name: 'motivo_decisao', type: 'text' },

        // Execução
        {
          name: 'local_execucao',
          type: 'select',
          values: ['MATRIZ', 'FILIAL', 'EXTERNO'],
          maxSelect: 1,
        },
        { name: 'fornecedor_prestador', type: 'text' },
        { name: 'data_prevista', type: 'date' },
        { name: 'data_conclusao', type: 'date' },

        // Custos e Peças
        { name: 'custo_estimado', type: 'number' },
        { name: 'custo_final', type: 'number' },
        // Lista repetível em JSON: [{ id, descricao, quantidade, valor_unitario, valor_total }]
        { name: 'pecas_aplicadas', type: 'json' },

        // Anexos (orçamento, laudo, fotos, notas fiscais)
        {
          name: 'anexos',
          type: 'file',
          maxSelect: 30,
          maxSize: 52428800, // 50MB
        },

        // Conclusão e Observações
        { name: 'observacoes', type: 'text' },
        { name: 'relatorio_conclusao', type: 'text' },

        // Auditoria
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_maint_asset ON maintenance_records (asset)',
        'CREATE INDEX idx_maint_status ON maintenance_records (status)',
        'CREATE INDEX idx_maint_urgencia ON maintenance_records (urgencia)',
        'CREATE INDEX idx_maint_tipo ON maintenance_records (tipo_manutencao)',
        'CREATE INDEX idx_maint_solic_unidade ON maintenance_records (solicitante_unidade)',
        'CREATE INDEX idx_maint_created ON maintenance_records (created DESC)',
      ],
    })

    app.save(maintenanceCol)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('maintenance_records')
      app.delete(col)
    } catch (_) {}
  },
)
