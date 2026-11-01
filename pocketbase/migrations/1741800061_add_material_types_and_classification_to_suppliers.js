migrate(
  (app) => {
    const suppliersCol = app.findCollectionByNameOrId('suppliers')
    let changed = false

    if (!suppliersCol.fields.getByName('material_types')) {
      suppliersCol.fields.add(
        new TextField({
          name: 'material_types',
          required: false,
        }),
      )
      changed = true
    }

    if (!suppliersCol.fields.getByName('classification')) {
      suppliersCol.fields.add(
        new SelectField({
          name: 'classification',
          required: false,
          values: ['FABRICANTE', 'DISTRIBUIDOR', 'REVENDA'],
          maxSelect: 1,
        }),
      )
      changed = true
    }

    if (changed) {
      app.save(suppliersCol)
    }
  },
  (app) => {
    try {
      const suppliersCol = app.findCollectionByNameOrId('suppliers')
      let changed = false

      if (suppliersCol.fields.getByName('material_types')) {
        suppliersCol.fields.removeByName('material_types')
        changed = true
      }

      if (suppliersCol.fields.getByName('classification')) {
        suppliersCol.fields.removeByName('classification')
        changed = true
      }

      if (changed) {
        app.save(suppliersCol)
      }
    } catch (_) {}
  },
)
