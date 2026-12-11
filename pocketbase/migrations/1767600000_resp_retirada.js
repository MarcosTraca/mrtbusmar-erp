/// <reference path="../pb_data/types.d.ts" />
/**
 * [0.0.1320] RESP. PELA RETIRADA — novo campo texto por item de alocação
 * (production_allocations.resp_retirada). Guarda o NOME do colaborador
 * selecionado no seletor RESP. PELA RETIRADA da Distribuição de OS (abaixo
 * do seletor RETIRADA). Opcional: '' = sem seleção. Lista de candidatos
 * (PRODUÇÃO / COMERCIAL / GERÊNCIA / ADMINISTRAÇÃO) vem do cadastro de
 * colaboradores (sellers), filtrado no frontend.
 * Idempotente: só cria o campo se ele ainda não existir.
 */
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('production_allocations')
    if (!collection || collection.fields.getByName('resp_retirada')) return
    collection.fields.add(new TextField({ name: 'resp_retirada', required: false, max: 0 }))
    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('production_allocations')
    if (!collection) return
    const f = collection.fields.getByName('resp_retirada')
    if (f) {
      collection.fields.removeByName('resp_retirada')
      app.save(collection)
    }
  },
)
