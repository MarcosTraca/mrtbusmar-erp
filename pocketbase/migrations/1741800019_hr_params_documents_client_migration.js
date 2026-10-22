migrate(
  (app) => {
    const sellers = app.findCollectionByNameOrId('sellers')

    // Campos de comissão diferenciada e férias/adiantamento em sellers
    if (!sellers.fields.getByName('commission_rate_migrated')) {
      sellers.fields.add(
        new NumberField({
          name: 'commission_rate_migrated',
          required: false,
          onlyInt: false,
        }),
      )
    }

    if (!sellers.fields.getByName('vacation_start_date')) {
      sellers.fields.add(
        new DateField({
          name: 'vacation_start_date',
          required: false,
        }),
      )
    }

    if (!sellers.fields.getByName('vacation_days')) {
      sellers.fields.add(
        new NumberField({
          name: 'vacation_days',
          required: false,
          onlyInt: true,
        }),
      )
    }

    if (!sellers.fields.getByName('vacation_end_date')) {
      sellers.fields.add(
        new DateField({
          name: 'vacation_end_date',
          required: false,
        }),
      )
    }

    if (!sellers.fields.getByName('advance_salary_pct')) {
      sellers.fields.add(
        new NumberField({
          name: 'advance_salary_pct',
          required: false,
          onlyInt: false,
        }),
      )
    }

    if (!sellers.fields.getByName('advance_salary_fixed')) {
      sellers.fields.add(
        new NumberField({
          name: 'advance_salary_fixed',
          required: false,
          onlyInt: false,
        }),
      )
    }

    app.save(sellers)

    // Campos para clientes: migração, vendedor anterior e histórico
    const clients = app.findCollectionByNameOrId('clients')

    if (!clients.fields.getByName('client_origin')) {
      clients.fields.add(
        new TextField({
          name: 'client_origin',
          required: false, // 'novo' | 'migrado'
        }),
      )
    }

    if (!clients.fields.getByName('migrated_at')) {
      clients.fields.add(
        new DateField({
          name: 'migrated_at',
          required: false,
        }),
      )
    }

    if (!clients.fields.getByName('original_seller_name')) {
      clients.fields.add(
        new TextField({
          name: 'original_seller_name',
          required: false,
        }),
      )
    }

    if (!clients.fields.getByName('previous_sellers_history')) {
      clients.fields.add(
        new JSONField({
          name: 'previous_sellers_history',
          required: false,
        }),
      )
    }

    app.save(clients)

    // Coleção collaborator_documents
    if (!app.hasTable('collaborator_documents')) {
      const docsCol = new Collection({
        name: 'collaborator_documents',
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
            collectionId: sellers.id,
            required: true,
            maxSelect: 1,
          },
          { name: 'category', type: 'text', required: true }, // 'admissao' | 'mensal' | 'outros'
          { name: 'doc_type', type: 'text', required: false }, // 'Atestado Médico', 'CTPS', etc.
          { name: 'competence', type: 'text', required: false }, // 'YYYY-MM'
          { name: 'title', type: 'text', required: true },
          { name: 'file', type: 'file', required: false, maxSelect: 1, maxSize: 25 * 1024 * 1024 },
          { name: 'notes', type: 'text', required: false },
          { name: 'document_date', type: 'date', required: false },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_collab_docs_seller ON collaborator_documents (seller)',
          'CREATE INDEX idx_collab_docs_comp ON collaborator_documents (seller, competence)',
        ],
      })
      app.save(docsCol)
    }

    // Coleção payroll_salary_parameters (Parâmetros da Legislação de Folha)
    if (!app.hasTable('payroll_salary_parameters')) {
      const paramsCol = new Collection({
        name: 'payroll_salary_parameters',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'year', type: 'number', required: true },
          { name: 'name', type: 'text', required: true },
          { name: 'active', type: 'bool', required: false },
          { name: 'min_wage', type: 'number', required: false },
          { name: 'inss_ceiling', type: 'number', required: false },
          { name: 'inss_table', type: 'json', required: false },
          { name: 'irrf_table', type: 'json', required: false },
          { name: 'irrf_dependent_deduction', type: 'number', required: false },
          { name: 'irrf_simplified_discount', type: 'number', required: false },
          { name: 'fgts_rate', type: 'number', required: false },
          { name: 'notes', type: 'text', required: false },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      })
      app.save(paramsCol)
    }
  },
  (app) => {
    if (app.hasTable('payroll_salary_parameters')) {
      app.delete(app.findCollectionByNameOrId('payroll_salary_parameters'))
    }
    if (app.hasTable('collaborator_documents')) {
      app.delete(app.findCollectionByNameOrId('collaborator_documents'))
    }
  },
)
