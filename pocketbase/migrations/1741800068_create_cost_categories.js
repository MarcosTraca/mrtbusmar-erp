/// <reference path="../pb_data/types.d.ts" />

// Cria a coleção cost_categories (SISTEMA > TIPO CATEGORIA DE CUSTO) e
// semeia, de forma idempotente, as categorias de custo que já existem no
// módulo financeiro/contas (PAYABLE_CATEGORIES em src/pages/Financeiro.tsx).

migrate(
  (app) => {
    // 1. Coleção cost_categories
    let costCategoriesCol
    try {
      costCategoriesCol = app.findCollectionByNameOrId('cost_categories')
    } catch (_) {
      costCategoriesCol = new Collection({
        name: 'cost_categories',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'active', type: 'bool' },
          { name: 'sort_index', type: 'number' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_cost_categories_name ON cost_categories (name)'],
      })
      app.save(costCategoriesCol)
    }

    // 2. Seed idempotente com as categorias existentes no contas a pagar
    const seedCategories = [
      'Fornecedor',
      'Terceirizado',
      'Custos Fixos',
      'Custos Variáveis',
      'Folha de Pagamento',
      'Outros',
    ]

    for (let i = 0; i < seedCategories.length; i++) {
      const name = seedCategories[i]
      try {
        app.findFirstRecordByData('cost_categories', 'name', name)
      } catch (_) {
        const record = new Record(costCategoriesCol)
        record.set('name', name)
        record.set('description', 'CATEGORIA DE CUSTO ORIGINÁRIA DO MÓDULO FINANCEIRO / CONTAS')
        record.set('active', true)
        record.set('sort_index', i + 1)
        app.save(record)
      }
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('cost_categories')
      app.delete(col)
    } catch (_) {}
  },
)
