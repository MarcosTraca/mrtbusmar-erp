/// <reference path="../pb_data/types.d.ts" />

// Cria as coleções do módulo TABELA DE PREÇO DE VENDA:
//   - tabela_precos      (SISTEMA > TABELA DE PREÇOS — listagem/cadastro de materiais)
//   - composicao_custos  (SISTEMA > COMPOSIÇÃO DE CUSTOS — registro único de configuração)
// Apenas ESTRUTURA: nenhum valor, percentual ou preço real é gravado pela migração.
// Todos os campos numéricos nascem vazios/zerados e são preenchidos pelas telas.
// Idempotente: se a coleção já existir, não é recriada.

migrate(
  (app) => {
    // ---- tabela_precos ----
    try {
      app.findCollectionByNameOrId('tabela_precos')
    } catch (_) {
      const tabela = new Collection({
        name: 'tabela_precos',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'material', type: 'text', required: true },
          { name: 'espessura', type: 'number' },
          { name: 'msg_usg_poleg_bwg', type: 'text' },
          { name: 'kg_por_m2', type: 'number' },
          { name: 'peso_especifico', type: 'number' },
          { name: 'preco_venda', type: 'number' },
          { name: 'valor_kg', type: 'number' },
          { name: 'markup', type: 'number' },
          { name: 'ipi_pct', type: 'number' },
          { name: 'icms_pct', type: 'number' },
          { name: 'fornecedor_ultima_compra', type: 'text' },
          { name: 'data_ultima_compra', type: 'date' },
          { name: 'localizacao_material', type: 'text' },
          { name: 'tamanho_chapa_comprada', type: 'text' },
          { name: 'quantidade_comprada', type: 'number' },
          { name: 'active', type: 'bool' },
          { name: 'sort', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_tabela_precos_material ON tabela_precos (material)',
          'CREATE INDEX idx_tabela_precos_espessura ON tabela_precos (espessura)',
          'CREATE INDEX idx_tabela_precos_active ON tabela_precos (active)',
        ],
      })
      app.save(tabela)
    }

    // ---- composicao_custos (registro único, sem dados semeados) ----
    try {
      app.findCollectionByNameOrId('composicao_custos')
    } catch (_) {
      const composicao = new Collection({
        name: 'composicao_custos',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: null,
        fields: [
          // CHAPA INTEIRA
          { name: 'ci_compra_kg', type: 'number' },
          { name: 'ci_ipi_pct', type: 'number' },
          { name: 'ci_transporte_pct', type: 'number' },
          { name: 'ci_custos_fixo_variaveis_pct', type: 'number' },
          { name: 'ci_valor_boleto', type: 'number' },
          { name: 'ci_cond_pagamento_pct', type: 'number' },
          { name: 'ci_pct_venda', type: 'number' },
          { name: 'ci_pct_nota_fiscal', type: 'number' },
          { name: 'ci_pct_comissao_vendedor', type: 'number' },
          { name: 'ci_markup_venda_perfil', type: 'number' },
          // LASER
          { name: 'ls_custo_hora', type: 'number' },
          { name: 'ls_ipi_pct', type: 'number' },
          { name: 'ls_cond_pagamento_pct', type: 'number' },
          { name: 'ls_pct_venda', type: 'number' },
          { name: 'ls_pct_nota_fiscal', type: 'number' },
          { name: 'ls_pct_comissao_vendedor', type: 'number' },
          { name: 'ls_pct_consumiveis_outros', type: 'number' },
          // SERVIÇO CORTE E DOBRA
          { name: 'sd_pct_corte', type: 'number' },
          { name: 'sd_pct_dobra', type: 'number' },
          // MÃO DE OBRA / FUNCIONÁRIOS
          { name: 'mo_custo_hora_colaboradores', type: 'number' },
          // TABELA/IMPOSTOS GERAIS
          { name: 'gi_ipi_pct', type: 'number' },
          { name: 'gi_icms_pct', type: 'number' },
          { name: 'gi_pct_venda', type: 'number' },
          { name: 'gi_pct_venda_servico', type: 'number' },
          { name: 'gi_pct_venda_chapa', type: 'number' },
          { name: 'gi_custos_fixo_variavel_pct', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [],
      })
      app.save(composicao)
    }
  },
  (app) => {
    try {
      const tabela = app.findCollectionByNameOrId('tabela_precos')
      app.delete(tabela)
    } catch (_) {}
    try {
      const composicao = app.findCollectionByNameOrId('composicao_custos')
      app.delete(composicao)
    } catch (_) {}
  },
)
