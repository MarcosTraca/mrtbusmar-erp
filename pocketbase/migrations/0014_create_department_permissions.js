migrate(
  (app) => {
    // 1. Coleção department_permissions para controle granular por departamento
    let deptPermsCol
    try {
      deptPermsCol = app.findCollectionByNameOrId('department_permissions')
    } catch (_) {
      const deptsCol = app.findCollectionByNameOrId('departments')
      deptPermsCol = new Collection({
        name: 'department_permissions',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'department',
            type: 'relation',
            required: true,
            collectionId: deptsCol.id,
            maxSelect: 1,
            cascadeDelete: true,
          },
          { name: 'module_key', type: 'text', required: true },
          { name: 'module_name', type: 'text', required: true },
          { name: 'description', type: 'text' },
          { name: 'can_view', type: 'bool' },
          { name: 'can_add', type: 'bool' },
          { name: 'can_update', type: 'bool' },
          { name: 'can_delete', type: 'bool' },
          { name: 'can_configure', type: 'bool' },
          { name: 'visible_in_sidebar', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_dept_perm_dept_module ON department_permissions (department, module_key)',
          'CREATE INDEX idx_dept_perm_dept ON department_permissions (department)',
        ],
      })
      app.save(deptPermsCol)
    }

    // 2. Adicionar campos complementares na collection menu_permissions caso ela ainda seja consultada
    try {
      const mpCol = app.findCollectionByNameOrId('menu_permissions')
      if (!mpCol.fields.getByName('department')) {
        const deptsCol = app.findCollectionByNameOrId('departments')
        mpCol.fields.add(
          new RelationField({
            name: 'department',
            collectionId: deptsCol.id,
            maxSelect: 1,
          }),
        )
      }
      if (!mpCol.fields.getByName('can_add')) {
        mpCol.fields.add(new BoolField({ name: 'can_add' }))
      }
      if (!mpCol.fields.getByName('can_update')) {
        mpCol.fields.add(new BoolField({ name: 'can_update' }))
      }
      if (!mpCol.fields.getByName('can_delete')) {
        mpCol.fields.add(new BoolField({ name: 'can_delete' }))
      }
      if (!mpCol.fields.getByName('can_configure')) {
        mpCol.fields.add(new BoolField({ name: 'can_configure' }))
      }
      app.save(mpCol)
    } catch (e) {
      console.log('menu_permissions update skipped or already updated:', e)
    }

    // 3. Seed inicial idempotente para os departamentos existentes
    try {
      const depts = app.findRecordsByFilter('departments', 'name != ""', 'name', 50, 0)
      const modules = [
        {
          key: 'painel',
          name: 'Painel',
          description:
            'Visão geral com indicadores rápidos de desempenho, métricas financeiras e resumos do sistema.',
        },
        {
          key: 'clientes',
          name: 'Clientes',
          description:
            'Cadastro completo de clientes PJ/PF, contatos, endereços, notas e histórico comercial.',
        },
        {
          key: 'itens',
          name: 'Itens',
          description:
            'Catálogo de matérias-primas, produtos acabados, serviços e controle de estoque.',
        },
        {
          key: 'movimentacoes',
          name: 'Movimentações',
          description:
            'Registro de entradas, saídas, envio para produção e histórico de materiais.',
        },
        {
          key: 'busca',
          name: 'Busca',
          description:
            'Consulta rápida global por clientes, CNPJ/CPF, contatos e itens de catálogo.',
        },
        {
          key: 'financeiro',
          name: 'Financeiro',
          description:
            'Gestão de contas a pagar e receber, fluxo de caixa, conciliação e comprovantes.',
        },
        {
          key: 'ordens_servico',
          name: 'Ordens de Serviço',
          description:
            'Acompanhamento do fluxo operacional da fábrica, status, prazos e ordens de serviço.',
        },
        {
          key: 'propostas',
          name: 'Propostas',
          description:
            'Elaboração e envio de orçamentos, cotações e propostas técnicas comerciais.',
        },
        {
          key: 'colaboradores',
          name: 'Colaboradores',
          description: 'Cadastro de equipe, vendedores, operadores, cargos e departamentos.',
        },
      ]

      for (const dept of depts) {
        const deptId = dept.getString('id')
        const deptName = (dept.getString('name') || '').toLowerCase()

        for (const mod of modules) {
          const existing = app.findRecordsByFilter(
            'department_permissions',
            `department = '${deptId}' && module_key = '${mod.key}'`,
            '',
            1,
            0,
          )
          if (existing.length === 0) {
            const rec = new Record(deptPermsCol)
            rec.set('department', deptId)
            rec.set('module_key', mod.key)
            rec.set('module_name', mod.name)
            rec.set('description', mod.description)

            // Regras padrão inteligentes por departamento:
            const isFinanceDept = deptName.includes('financ')
            const isComercialDept = deptName.includes('comerc')
            const isProducaoDept = deptName.includes('prod')
            const isAdminDept = deptName.includes('admin')

            let canView = true
            let canAdd = true
            let canUpdate = true
            let canDelete = true
            let canConfigure = false
            let visibleInSidebar = true

            if (isAdminDept) {
              canView = true
              canAdd = true
              canUpdate = true
              canDelete = true
              canConfigure = true
              visibleInSidebar = true
            } else if (isFinanceDept) {
              canView = true
              canAdd = true
              canUpdate = true
              canDelete = mod.key === 'financeiro' || mod.key === 'clientes'
              canConfigure = false
              visibleInSidebar = true
            } else if (isComercialDept) {
              if (mod.key === 'financeiro') {
                canView = false
                canAdd = false
                canUpdate = false
                canDelete = false
                visibleInSidebar = false
              } else {
                canView = true
                canAdd = true
                canUpdate = true
                canDelete = false
                visibleInSidebar = true
              }
            } else if (isProducaoDept) {
              if (mod.key === 'financeiro' || mod.key === 'colaboradores') {
                canView = false
                canAdd = false
                canUpdate = false
                canDelete = false
                visibleInSidebar = false
              } else {
                canView = true
                canAdd = mod.key === 'movimentacoes' || mod.key === 'ordens_servico'
                canUpdate =
                  mod.key === 'movimentacoes' || mod.key === 'ordens_servico' || mod.key === 'itens'
                canDelete = false
                visibleInSidebar = true
              }
            }

            rec.set('can_view', canView)
            rec.set('can_add', canAdd)
            rec.set('can_update', canUpdate)
            rec.set('can_delete', canDelete)
            rec.set('can_configure', canConfigure)
            rec.set('visible_in_sidebar', visibleInSidebar)
            app.save(rec)
          }
        }
      }
    } catch (err) {
      console.log('Seed department_permissions error:', err)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('department_permissions')
      app.delete(col)
    } catch (_) {}
  },
)
