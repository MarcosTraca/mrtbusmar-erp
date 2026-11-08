/// <reference path="../pb_data/types.d.ts" />

// Cria a coleção custos_fixos_variaveis (SISTEMA > CUSTOS FIXOS E VARIÁVEIS).
// Apenas ESTRUTURA: nenhum valor de custo é gravado pela migração.
// Idempotente: se a coleção já existir, não é recriada.

migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId('custos_fixos_variaveis')
      return
    } catch (_) {}

    const col = new Collection({
      name: 'custos_fixos_variaveis',
      type: 'base',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: '@request.auth.id != ""',
      fields: [
        { name: 'group', type: 'text' },
        { name: 'description', type: 'text', required: true },
        {
          name: 'periodicity',
          type: 'select',
          maxSelect: 1,
          values: [
            'MENSAL',
            'ANUAL',
            'SEMESTRAL',
            'BIMESTRAL',
            'TRIMESTRAL',
            '2 ANOS',
            '3 ANOS',
            'OUTRO',
          ],
        },
        {
          name: 'unit',
          type: 'select',
          maxSelect: 1,
          values: ['MATRIZ', 'FILIAL', 'AMBAS'],
        },
        { name: 'annual_value', type: 'number' },
        { name: 'monthly_value', type: 'number' },
        { name: 'active', type: 'bool' },
        { name: 'sort', type: 'number' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_custos_fv_active ON custos_fixos_variaveis (active)',
        'CREATE INDEX idx_custos_fv_unit ON custos_fixos_variaveis (unit)',
        'CREATE INDEX idx_custos_fv_sort ON custos_fixos_variaveis (sort)',
      ],
    })
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('custos_fixos_variaveis')
      app.delete(col)
    } catch (_) {}
  },
)
