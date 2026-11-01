/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    // 1. Coleção patrimonio_assets
    const patrimonioCol = new Collection({
      name: 'patrimonio_assets',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        // Identificação principal
        { name: 'nome', type: 'text', required: true },
        {
          name: 'tipo',
          type: 'select',
          required: true,
          values: ['CARRO', 'MAQUINA OPERACIONAL', 'IMÓVEL'],
          maxSelect: 1,
        },
        {
          name: 'status',
          type: 'select',
          required: true,
          values: ['ATIVO', 'INATIVO', 'VENDIDO', 'MANUTENÇÃO'],
          maxSelect: 1,
        },
        {
          name: 'localizacao',
          type: 'select',
          required: true,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        },
        { name: 'numero_serie', type: 'text' },
        { name: 'descricao', type: 'text' },

        // Específico para CARRO
        { name: 'placa', type: 'text' },
        { name: 'chassi', type: 'text' },
        { name: 'carro_modelo', type: 'text' },
        { name: 'carro_ano', type: 'text' },

        // Específico para MÁQUINA OPERACIONAL
        { name: 'maquina_ano_fabricacao', type: 'text' },
        { name: 'maquina_modelo', type: 'text' },
        { name: 'maquina_fabricante', type: 'text' },
        { name: 'maquina_peso', type: 'text' },

        // Compra e Documentos (Comum)
        {
          name: 'origem_compra',
          type: 'select',
          required: false,
          values: ['NACIONAL', 'IMPORTADO'],
          maxSelect: 1,
        },
        { name: 'valor_compra', type: 'number' },
        { name: 'numero_nf', type: 'text' },
        { name: 'nome_fabricante', type: 'text' },
        { name: 'nome_importador', type: 'text' },
        { name: 'data_aquisicao', type: 'date' },

        // Anexos (notas fiscais, fotos, manuais, certificados)
        {
          name: 'anexos',
          type: 'file',
          maxSelect: 30,
          maxSize: 52428800, // 50MB
        },

        // Auditoria e Sistema
        {
          name: 'criado_por',
          type: 'relation',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'criado_por_nome', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_patrimonio_tipo ON patrimonio_assets (tipo)',
        'CREATE INDEX idx_patrimonio_status ON patrimonio_assets (status)',
        'CREATE INDEX idx_patrimonio_local ON patrimonio_assets (localizacao)',
        'CREATE INDEX idx_patrimonio_placa ON patrimonio_assets (placa)',
        'CREATE INDEX idx_patrimonio_created ON patrimonio_assets (created DESC)',
      ],
    })

    app.save(patrimonioCol)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('patrimonio_assets')
      app.delete(col)
    } catch (_) {}
  },
)
