migrate(
  (app) => {
    // 1. Adicionar novos campos em department_permissions
    const deptPermsCol = app.findCollectionByNameOrId('department_permissions')

    const newBoolFields = [
      'can_view_values',
      'can_print_with_value',
      'can_print_without_value',
      'can_settle_payable',
      'can_settle_receivable',
      'can_view_payment_terms',
    ]

    for (const fieldName of newBoolFields) {
      if (!deptPermsCol.fields.getByName(fieldName)) {
        deptPermsCol.fields.add(new BoolField({ name: fieldName }))
      }
    }
    app.save(deptPermsCol)

    // 2. Adicionar os mesmos campos na menu_permissions para consistência caso haja fallback legado
    try {
      const menuPermsCol = app.findCollectionByNameOrId('menu_permissions')
      for (const fieldName of newBoolFields) {
        if (!menuPermsCol.fields.getByName(fieldName)) {
          menuPermsCol.fields.add(new BoolField({ name: fieldName }))
        }
      }
      app.save(menuPermsCol)
    } catch (e) {
      console.log('menu_permissions update skipped or already updated:', e)
    }

    // 3. Backfill nos registros existentes de department_permissions
    // Padrão: Administrativo e Financeiro recebem true para tudo.
    // Comercial: can_view_values = true, can_print_with_value = true, can_print_without_value = true, can_view_payment_terms = true, baixa = false.
    // Produção: can_view_values = false, can_print_with_value = false, can_print_without_value = true, can_view_payment_terms = false, baixa = false.
    try {
      const records = app.findRecordsByFilter('department_permissions', 'id != ""', '', 500, 0)
      const depts = app.findRecordsByFilter('departments', 'id != ""', '', 50, 0)
      const deptMap = {}
      for (const d of depts) {
        deptMap[d.getString('id')] = (d.getString('name') || '').toLowerCase()
      }

      for (const rec of records) {
        const deptId = rec.getString('department')
        const deptName = deptMap[deptId] || ''
        const isAdminDept = deptName.includes('admin')
        const isFinanceDept = deptName.includes('financ')
        const isComercialDept = deptName.includes('comerc')
        const isProducaoDept = deptName.includes('prod')

        let canViewValues = true
        let canPrintWithValue = true
        let canPrintWithoutValue = true
        let canSettlePayable = true
        let canSettleReceivable = true
        let canViewPaymentTerms = true

        if (isAdminDept || isFinanceDept) {
          canViewValues = true
          canPrintWithValue = true
          canPrintWithoutValue = true
          canSettlePayable = true
          canSettleReceivable = true
          canViewPaymentTerms = true
        } else if (isComercialDept) {
          canViewValues = true
          canPrintWithValue = true
          canPrintWithoutValue = true
          canSettlePayable = false
          canSettleReceivable = false
          canViewPaymentTerms = true
        } else if (isProducaoDept) {
          canViewValues = false
          canPrintWithValue = false
          canPrintWithoutValue = true
          canSettlePayable = false
          canSettleReceivable = false
          canViewPaymentTerms = false
        } else {
          // Outro departamento padrão
          canViewValues = true
          canPrintWithValue = true
          canPrintWithoutValue = true
          canSettlePayable = false
          canSettleReceivable = false
          canViewPaymentTerms = true
        }

        rec.set('can_view_values', canViewValues)
        rec.set('can_print_with_value', canPrintWithValue)
        rec.set('can_print_without_value', canPrintWithoutValue)
        rec.set('can_settle_payable', canSettlePayable)
        rec.set('can_settle_receivable', canSettleReceivable)
        rec.set('can_view_payment_terms', canViewPaymentTerms)
        app.save(rec)
      }
    } catch (err) {
      console.log('Backfill error in department_permissions:', err)
    }
  },
  (app) => {
    try {
      const deptPermsCol = app.findCollectionByNameOrId('department_permissions')
      const fieldsToRemove = [
        'can_view_values',
        'can_print_with_value',
        'can_print_without_value',
        'can_settle_payable',
        'can_settle_receivable',
        'can_view_payment_terms',
      ]
      for (const fieldName of fieldsToRemove) {
        deptPermsCol.fields.removeByName(fieldName)
      }
      app.save(deptPermsCol)
    } catch (_) {}
  },
)
