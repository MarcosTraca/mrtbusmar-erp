/// <reference path="../pb_data/types.d.ts" />

// Cria a coleção custos_config (registro único de configuração do rateio).
// Apenas ESTRUTURA: o registro é criado pelo próprio usuário na tela.
// Idempotente: se a coleção já existir, não é recriada.

migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId('custos_config')
      return
    } catch (_) {}

    const col = new Collection({
      name: 'custos_config',
      type: 'base',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: '@request.auth.id != ""',
      fields: [
        { name: 'media_vendas_mensal', type: 'number' },
        { name: 'margem_seguranca_pct', type: 'number' },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    })
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('custos_config')
      app.delete(col)
    } catch (_) {}
  },
)
