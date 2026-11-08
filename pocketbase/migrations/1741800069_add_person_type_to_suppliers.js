// Adiciona campo person_type (PJ | PF) à coleção suppliers para suportar
// fornecedores pessoa física (prestador de serviço). Registros existentes
// permanecem PJ (valor default da coleção).
migrate(
  (app) => {
    const suppliersCol = app.findCollectionByNameOrId('suppliers')

    if (!suppliersCol.fields.getByName('person_type')) {
      suppliersCol.fields.add(
        new SelectField({
          name: 'person_type',
          required: false,
          values: ['PJ', 'PF'],
          maxSelect: 1,
        }),
      )
      app.save(suppliersCol)
    }
  },
  (app) => {
    try {
      const suppliersCol = app.findCollectionByNameOrId('suppliers')
      if (suppliersCol.fields.getByName('person_type')) {
        suppliersCol.fields.removeByName('person_type')
        app.save(suppliersCol)
      }
    } catch (_) {}
  },
)
