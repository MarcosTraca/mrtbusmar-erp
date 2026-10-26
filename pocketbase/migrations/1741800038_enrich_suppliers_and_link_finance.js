migrate(
  (app) => {
    // 1. Enriquecer campos da coleção 'suppliers'
    const suppliersCol = app.findCollectionByNameOrId('suppliers')
    let suppliersChanged = false

    const newTextFields = [
      'state_registration',
      'postal_code',
      'address',
      'number',
      'complement',
      'neighborhood',
      'city',
      'state',
      'bank_name',
      'bank_agency',
      'bank_account',
      'pix_key',
    ]

    for (const fieldName of newTextFields) {
      if (!suppliersCol.fields.getByName(fieldName)) {
        suppliersCol.fields.add(
          new TextField({
            name: fieldName,
            required: false,
          }),
        )
        suppliersChanged = true
      }
    }

    if (!suppliersCol.fields.getByName('pix_key_type')) {
      suppliersCol.fields.add(
        new SelectField({
          name: 'pix_key_type',
          required: false,
          values: ['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Aleatória'],
          maxSelect: 1,
        }),
      )
      suppliersChanged = true
    }

    if (!suppliersCol.fields.getByName('status')) {
      suppliersCol.fields.add(
        new SelectField({
          name: 'status',
          required: false,
          values: ['ATIVO', 'INATIVO'],
          maxSelect: 1,
        }),
      )
      suppliersChanged = true
    }

    if (suppliersChanged) {
      app.save(suppliersCol)
    }

    // 2. Adicionar campo 'supplier' em 'finance_entries' referenciando 'suppliers'
    const financeCol = app.findCollectionByNameOrId('finance_entries')
    let financeChanged = false

    if (!financeCol.fields.getByName('supplier')) {
      financeCol.fields.add(
        new RelationField({
          name: 'supplier',
          collectionId: suppliersCol.id,
          required: false,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
      financeChanged = true
    }

    if (financeChanged) {
      app.save(financeCol)
    }
  },
  (app) => {
    try {
      const financeCol = app.findCollectionByNameOrId('finance_entries')
      if (financeCol.fields.getByName('supplier')) {
        financeCol.fields.removeByName('supplier')
        app.save(financeCol)
      }
    } catch (_) {}

    try {
      const suppliersCol = app.findCollectionByNameOrId('suppliers')
      const fieldsToRemove = [
        'state_registration',
        'postal_code',
        'address',
        'number',
        'complement',
        'neighborhood',
        'city',
        'state',
        'bank_name',
        'bank_agency',
        'bank_account',
        'pix_key',
        'pix_key_type',
        'status',
      ]
      let changed = false
      for (const fieldName of fieldsToRemove) {
        if (suppliersCol.fields.getByName(fieldName)) {
          suppliersCol.fields.removeByName(fieldName)
          changed = true
        }
      }
      if (changed) {
        app.save(suppliersCol)
      }
    } catch (_) {}
  },
)
