// [0.0.800] Status RETRABALHO no fluxo de produção: serviço que voltou para refazer.
// O select 'status' de service_orders não tinha o valor RETRABALHO (gravação retornava
// 400 de validação). Rebuild do campo com a lista completa dos valores — literal de
// array completo, pois mutar field.values in place não persiste (slice+push falha).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    const values = [
      'aberta',
      'em producao',
      'em_producao',
      'Enviado a Produção',
      'enviado_a_producao',
      'enviado a producao',
      'aguardando_material',
      'pausada',
      'pronta',
      'entregue',
      'cancelada',
      'retrabalho',
    ]

    const existing = col.fields.getByName('status')
    const needsRebuild =
      !existing ||
      existing.type !== 'select' ||
      values.some((v) => !(existing.values || []).includes(v))

    if (needsRebuild) {
      if (existing) {
        col.fields.removeByName('status')
      }
      col.fields.add(
        new SelectField({
          name: 'status',
          values: values,
          maxSelect: 1,
          required: true,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    // Down NÃO remove 'retrabalho': se houver registros usando o valor, rebaixar o
    // select quebraria a leitura deles. Ação reversa manual apenas.
  },
)
