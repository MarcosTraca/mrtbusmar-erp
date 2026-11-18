// [0.0.796] Corretiva definitiva: o select 'retirada' da production_allocations live
// tem só NOSSO CARRO | CLIENTE — as migrations 1750100013 e 1750100015 foram marcadas
// como aplicadas mas SEM EFEITO (mutar field.values in place não persistiu). Esta
// migração remove o campo e o readiciona do zero com a lista completa dos 3 valores
// (literal de array completo — slice+push em select fields falha no PocketBase/Goja).
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    const values = ['NOSSO CARRO', 'CLIENTE', 'RETIRADA NA FILIAL']

    const existing = col.fields.getByName('retirada')
    const needsRebuild =
      !existing ||
      existing.type !== 'select' ||
      values.some((v) => !(existing.values || []).includes(v))

    if (needsRebuild) {
      if (existing) {
        col.fields.removeByName('retirada')
      }
      col.fields.add(
        new SelectField({
          name: 'retirada',
          values: values,
          maxSelect: 1,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    // Down NÃO remove 'RETIRADA NA FILIAL': se houver registros usando o valor,
    // rebaixar o select quebraria a leitura deles. Ação reversa manual apenas.
  },
)
