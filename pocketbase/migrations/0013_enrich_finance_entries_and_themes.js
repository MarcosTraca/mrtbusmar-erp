migrate(
  (app) => {
    // 1. Atualizar finance_entries
    const feCol = app.findCollectionByNameOrId('finance_entries')

    // Campos solicitados:
    // - category: Fornecedor | Terceirizado | Custos Fixos | Custos Variáveis | Folha de Pagamento (ou categorias livres / a receber)
    if (!feCol.fields.getByName('category')) {
      feCol.fields.add(new TextField({ name: 'category' }))
    }
    // - provider_name: Nome do prestador / fornecedor / colaborador
    if (!feCol.fields.getByName('provider_name')) {
      feCol.fields.add(new TextField({ name: 'provider_name' }))
    }
    // - invoice_number: Número da NF
    if (!feCol.fields.getByName('invoice_number')) {
      feCol.fields.add(new TextField({ name: 'invoice_number' }))
    }
    // - attachments: arquivos anexados (Nota Fiscal, XML, Boleto, Outros)
    if (!feCol.fields.getByName('attachments')) {
      feCol.fields.add(
        new FileField({
          name: 'attachments',
          maxSelect: 10,
          maxSize: 10485760, // 10MB
        }),
      )
    }
    // - attachments_meta: json com [{ fileName, category, uploadedAt, size }]
    if (!feCol.fields.getByName('attachments_meta')) {
      feCol.fields.add(new JSONField({ name: 'attachments_meta' }))
    }
    // - service_order: relação com service_orders (para contas a receber geradas por OS)
    if (!feCol.fields.getByName('service_order')) {
      const soCol = app.findCollectionByNameOrId('service_orders')
      feCol.fields.add(
        new RelationField({
          name: 'service_order',
          collectionId: soCol.id,
          maxSelect: 1,
        }),
      )
    }
    // - order_number: texto com número da OS vinculada (ex: "OS nº 1/26")
    if (!feCol.fields.getByName('order_number')) {
      feCol.fields.add(new TextField({ name: 'order_number' }))
    }
    // - installment_number: número da parcela (ex: 1, 2)
    if (!feCol.fields.getByName('installment_number')) {
      feCol.fields.add(new NumberField({ name: 'installment_number', onlyInt: true }))
    }
    // - total_installments: total de parcelas (ex: 3)
    if (!feCol.fields.getByName('total_installments')) {
      feCol.fields.add(new NumberField({ name: 'total_installments', onlyInt: true }))
    }
    // - created_by_name: nome do colaborador do financeiro que incluiu
    if (!feCol.fields.getByName('created_by_name')) {
      feCol.fields.add(new TextField({ name: 'created_by_name' }))
    }
    // - created_by_user: id do usuário que incluiu
    if (!feCol.fields.getByName('created_by_user')) {
      feCol.fields.add(
        new RelationField({
          name: 'created_by_user',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
        }),
      )
    }
    // - updated_by_name: nome do colaborador do financeiro que alterou por último
    if (!feCol.fields.getByName('updated_by_name')) {
      feCol.fields.add(new TextField({ name: 'updated_by_name' }))
    }
    // - updated_by_user: id do usuário que alterou
    if (!feCol.fields.getByName('updated_by_user')) {
      feCol.fields.add(
        new RelationField({
          name: 'updated_by_user',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
        }),
      )
    }

    // Regras de acesso do finance_entries: manter acessível por auth
    feCol.listRule = "@request.auth.id != ''"
    feCol.viewRule = "@request.auth.id != ''"
    feCol.createRule = "@request.auth.id != ''"
    feCol.updateRule = "@request.auth.id != ''"
    feCol.deleteRule = "@request.auth.id != ''"

    app.save(feCol)

    // 2. Atualizar company_profile para armazenar a cor do tema e extração da logo
    const cpCol = app.findCollectionByNameOrId('company_profile')
    if (!cpCol.fields.getByName('primary_color')) {
      cpCol.fields.add(new TextField({ name: 'primary_color' }))
    }
    if (!cpCol.fields.getByName('color_source')) {
      cpCol.fields.add(new TextField({ name: 'color_source' })) // 'logo' | 'palette' | 'custom'
    }
    app.save(cpCol)

    // 3. Atualizar users para armazenar preferência individual de tema (dark | light | system)
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!usersCol.fields.getByName('theme_preference')) {
      usersCol.fields.add(new TextField({ name: 'theme_preference' }))
    }
    app.save(usersCol)
  },
  (app) => {
    // Reverter campos se necessário
  },
)
