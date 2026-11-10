/// <reference path="../pb_data/types.d.ts" />

// REMOÇÃO dos módulos de precificação — remove por completo as coleções:
//   - tabela_precos          (SISTEMA > TABELA DE PREÇOS)
//   - composicao_custos      (SISTEMA > COMPOSIÇÃO DE CUSTOS)
//   - custos_fixos_variaveis (SISTEMA > CUSTOS FIXOS E VARIÁVEIS)
//   - custos_config          (configuração do rateio dos custos fixos)
// Idempotente: em banco vazio (coleções inexistentes) é apenas no-op.
// NÃO remove chapas_estoque / chapas_consumos (Estoque de Chapas permanece)
// nem cost_categories (Tipo Categoria de Custo, usada pelo financeiro).

migrate(
  (app) => {
    const names = ['tabela_precos', 'composicao_custos', 'custos_fixos_variaveis', 'custos_config']
    for (const name of names) {
      try {
        const col = app.findCollectionByNameOrId(name)
        app.delete(col)
        console.log('coleção removida:', name)
      } catch (_) {
        // coleção não existe (banco vazio / já removida) — no-op
      }
    }
  },
  (app) => {
    // Down: recria estruturas mínimas das coleções removidas (para reversão).
    const specs = [
      {
        name: 'tabela_precos',
        fields: [
          { name: 'material', type: 'text', required: true },
          { name: 'espessura', type: 'number' },
          { name: 'preco', type: 'number' },
          { name: 'active', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      },
      {
        name: 'composicao_custos',
        fields: [
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      },
      {
        name: 'custos_fixos_variaveis',
        fields: [
          { name: 'description', type: 'text', required: true },
          { name: 'active', type: 'bool' },
          { name: 'sort', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      },
      {
        name: 'custos_config',
        fields: [
          { name: 'media_vendas_mensal', type: 'number' },
          { name: 'margem_seguranca_pct', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      },
    ]
    for (const spec of specs) {
      try {
        app.findCollectionByNameOrId(spec.name)
        continue
      } catch (_) {}
      try {
        app.save(
          new Collection({
            name: spec.name,
            type: 'base',
            listRule: '@request.auth.id != ""',
            viewRule: '@request.auth.id != ""',
            createRule: '@request.auth.id != ""',
            updateRule: '@request.auth.id != ""',
            deleteRule: '@request.auth.id != ""',
            fields: spec.fields,
          }),
        )
      } catch (err) {
        console.log('down: falha ao recriar', spec.name, err)
      }
    }
  },
)
