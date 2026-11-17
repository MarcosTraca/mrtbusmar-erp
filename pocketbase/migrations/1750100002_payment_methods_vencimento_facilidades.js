/// <reference path="../pb_data/types.d.ts" />
// 0.0.757 — Facilidades de vencimento em payment_methods:
// - vencimento_dias: vencimento único em dias corridos (ex.: 28 = 28 dias após o faturamento)
// - dia_fixo_mes: "vence todo dia X" (ex.: 10 = todo dia 10)
// - backfill de sort_order nulo/zerado para manter o novo cadastro sempre no FIM da lista
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('payment_methods')
    if (!collection.fields.getByName('vencimento_dias')) {
      collection.fields.add(
        new Field({
          name: 'vencimento_dias',
          type: 'number',
          onlyInt: true,
          min: 0,
          max: 3650,
        }),
      )
    }
    if (!collection.fields.getByName('dia_fixo_mes')) {
      collection.fields.add(
        new Field({
          name: 'dia_fixo_mes',
          type: 'number',
          onlyInt: true,
          min: 0,
          max: 31,
        }),
      )
    }
    app.save(collection)

    // Backfill: registros sem sort_order válido vão para o fim da fila na ordem de criação
    // Na gramática de filtros do PocketBase não existe "nil": número vazio é tratado como 0
    const records = app.findRecordsByFilter('payment_methods', 'sort_order = 0', '-created')
    let nextSort = 10
    try {
      const maxRecord = app.findFirstRecordByFilter(
        'payment_methods',
        'sort_order > 0',
        '-sort_order',
      )
      if (maxRecord) nextSort = (Number(maxRecord.get('sort_order')) || 0) + 10
    } catch (_) {
      /* nenhum registro com sort_order */
    }
    for (const rec of records) {
      rec.set('sort_order', nextSort)
      nextSort += 10
      app.save(rec)
    }
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('payment_methods')
    if (collection.fields.getByName('dia_fixo_mes')) collection.fields.removeByName('dia_fixo_mes')
    if (collection.fields.getByName('vencimento_dias'))
      collection.fields.removeByName('vencimento_dias')
    app.save(collection)
  },
)
