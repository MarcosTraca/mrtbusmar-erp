migrate(
  (app) => {
    // 1. Estender a coleção `sellers` com novos campos de RH/DP
    const sellersCol = app.findCollectionByNameOrId('sellers')

    const newTextFields = [
      'address',
      'ctps_number',
      'category_name',
      'weekly_off_days', // JSON array ex: "[0]" para domingo
      'schedule_by_day', // JSON objeto com { "0": { active: false }, "1": { start: "07:00", end: "17:00" }, ... }
      'lunch_start', // Ex: "12:00"
      'lunch_end', // Ex: "13:00"
      'insalubridade_grau', // "nenhum" | "minimo" (10%) | "medio" (20%) | "maximo" (40%)
    ]

    newTextFields.forEach((fieldName) => {
      if (!sellersCol.fields.getByName(fieldName)) {
        sellersCol.fields.add(
          new TextField({
            name: fieldName,
            required: false,
          }),
        )
      }
    })

    const newDateFields = ['admission_date', 'termination_date']
    newDateFields.forEach((fieldName) => {
      if (!sellersCol.fields.getByName(fieldName)) {
        sellersCol.fields.add(
          new DateField({
            name: fieldName,
            required: false,
          }),
        )
      }
    })

    const newNumberFields = [
      { name: 'weekly_hours', onlyInt: false },
      { name: 'monthly_hours', onlyInt: false },
      { name: 'agreed_salary', onlyInt: false },
      { name: 'lunch_extra_minutes', onlyInt: true }, // Minutos adicionais solicitados no almoço (default 15)
    ]

    newNumberFields.forEach((nf) => {
      if (!sellersCol.fields.getByName(nf.name)) {
        sellersCol.fields.add(
          new NumberField({
            name: nf.name,
            required: false,
            onlyInt: nf.onlyInt,
          }),
        )
      }
    })

    app.save(sellersCol)

    const sellersId = sellersCol.id

    // 2. Criar coleção `payroll_records` (Holerites salvos/fechamentos mensais)
    if (!app.hasTable('payroll_records')) {
      const payrollCol = new Collection({
        name: 'payroll_records',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          {
            name: 'seller',
            type: 'relation',
            collectionId: sellersId,
            required: true,
            maxSelect: 1,
          },
          { name: 'competence', type: 'text', required: true }, // "YYYY-MM", ex.: "2025-05"
          { name: 'base_salary', type: 'number', required: false },
          { name: 'weekly_hours', type: 'number', required: false },
          { name: 'monthly_hours', type: 'number', required: false },
          { name: 'worked_days', type: 'number', required: false },
          { name: 'absences_days', type: 'number', required: false },
          { name: 'delay_hours', type: 'number', required: false },
          { name: 'overtime_hours_50', type: 'number', required: false },
          { name: 'overtime_hours_100', type: 'number', required: false },
          { name: 'insalubridade_grau', type: 'text', required: false },
          { name: 'insalubridade_val', type: 'number', required: false },
          { name: 'gross_salary', type: 'number', required: false },
          { name: 'inss_discount', type: 'number', required: false },
          { name: 'inss_effective_rate', type: 'number', required: false },
          { name: 'irrf_discount', type: 'number', required: false },
          { name: 'fgts_value', type: 'number', required: false },
          { name: 'absences_discount', type: 'number', required: false },
          { name: 'delay_discount', type: 'number', required: false },
          { name: 'other_earnings', type: 'number', required: false },
          { name: 'other_discounts', type: 'number', required: false },
          { name: 'net_salary', type: 'number', required: false },
          { name: 'notes', type: 'text', required: false },
          { name: 'calculation_details', type: 'json', required: false },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_payroll_seller_comp ON payroll_records (seller, competence)'],
      })
      app.save(payrollCol)
    }

    // 3. Criar coleção `time_tracking` (Lançamentos de Cartão de Ponto)
    if (!app.hasTable('time_tracking')) {
      const timeCol = new Collection({
        name: 'time_tracking',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          {
            name: 'seller',
            type: 'relation',
            collectionId: sellersId,
            required: true,
            maxSelect: 1,
          },
          { name: 'date', type: 'date', required: true }, // "YYYY-MM-DD"
          { name: 'entry_1', type: 'text', required: false }, // "08:00"
          { name: 'exit_1', type: 'text', required: false }, // "12:00"
          { name: 'entry_2', type: 'text', required: false }, // "13:00"
          { name: 'exit_2', type: 'text', required: false }, // "17:00"
          { name: 'entry_3', type: 'text', required: false }, // hora extra entrada
          { name: 'exit_3', type: 'text', required: false }, // hora extra saída
          { name: 'total_worked_minutes', type: 'number', required: false },
          { name: 'overtime_minutes', type: 'number', required: false },
          { name: 'delay_minutes', type: 'number', required: false },
          { name: 'is_day_off', type: 'bool', required: false },
          { name: 'is_absent', type: 'bool', required: false },
          { name: 'notes', type: 'text', required: false },
          { name: 'lunch_extended_min', type: 'number', required: false }, // Ex.: 15 se pediu mais tempo
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_time_tracking_seller_date ON time_tracking (seller, date)'],
      })
      app.save(timeCol)
    }

    // 4. Criar coleção `overtime_requests` (Solicitações e autorizações de Hora Extra)
    if (!app.hasTable('overtime_requests')) {
      const overtimeCol = new Collection({
        name: 'overtime_requests',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          {
            name: 'seller',
            type: 'relation',
            collectionId: sellersId,
            required: true,
            maxSelect: 1,
          },
          { name: 'requested_date', type: 'date', required: true },
          { name: 'requested_minutes', type: 'number', required: true }, // até 60 min
          { name: 'authorized_minutes', type: 'number', required: false }, // aprovado até 60 min
          { name: 'reason', type: 'text', required: false },
          { name: 'status', type: 'text', required: true }, // "pendente" | "aprovada" | "rejeitada"
          { name: 'approved_by_name', type: 'text', required: false },
          { name: 'approved_by_role', type: 'text', required: false },
          { name: 'decision_at', type: 'date', required: false },
          { name: 'decision_notes', type: 'text', required: false },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_overtime_seller_date ON overtime_requests (seller, requested_date)',
          'CREATE INDEX idx_overtime_status ON overtime_requests (status)',
        ],
      })
      app.save(overtimeCol)
    }
  },
  (app) => {
    // Rollback
    if (app.hasTable('overtime_requests')) {
      app.delete(app.findCollectionByNameOrId('overtime_requests'))
    }
    if (app.hasTable('time_tracking')) {
      app.delete(app.findCollectionByNameOrId('time_tracking'))
    }
    if (app.hasTable('payroll_records')) {
      app.delete(app.findCollectionByNameOrId('payroll_records'))
    }
  },
)
