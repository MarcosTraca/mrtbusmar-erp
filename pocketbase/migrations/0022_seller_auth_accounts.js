migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const sellersCol = app.findCollectionByNameOrId('sellers')

    // 1. Atualizar regras da coleção users para permitir que usuários autenticados
    // gerenciem contas de colaboradores (criar usuário, atualizar senha e listar)
    usersCol.listRule = '@request.auth.id != ""'
    usersCol.viewRule = '@request.auth.id != ""'
    usersCol.createRule = '' // aberto para criação de conta
    usersCol.updateRule = '@request.auth.id != ""'
    usersCol.deleteRule = '@request.auth.id != ""'
    app.save(usersCol)

    // 2. Adicionar relação user_account e has_login_account na coleção sellers (se ainda não existirem)
    if (!sellersCol.fields.getByName('user_account')) {
      sellersCol.fields.add(
        new RelationField({
          name: 'user_account',
          collectionId: usersCol.id,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }

    if (!sellersCol.fields.getByName('has_login')) {
      sellersCol.fields.add(
        new BoolField({
          name: 'has_login',
        }),
      )
    }

    app.save(sellersCol)

    // 3. Criar coleção seller_accounts para metadados administrativos de credenciais
    // (registro de status de acesso, data de última alteração de senha e vínculo direto)
    let sellerAccCol
    try {
      sellerAccCol = app.findCollectionByNameOrId('seller_accounts')
    } catch (_) {
      sellerAccCol = new Collection({
        name: 'seller_accounts',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'seller',
            type: 'relation',
            required: true,
            collectionId: sellersCol.id,
            maxSelect: 1,
            cascadeDelete: true,
          },
          {
            name: 'user',
            type: 'relation',
            required: true,
            collectionId: usersCol.id,
            maxSelect: 1,
            cascadeDelete: true,
          },
          { name: 'email', type: 'text', required: true },
          { name: 'last_password_reset', type: 'date' },
          { name: 'reset_by_admin', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_seller_acc_seller ON seller_accounts (seller)',
          'CREATE UNIQUE INDEX idx_seller_acc_user ON seller_accounts (user)',
          'CREATE INDEX idx_seller_acc_email ON seller_accounts (email)',
        ],
      })
      app.save(sellerAccCol)
    }

    // 4. Garantir que o usuário atual marcostraca@icloud.com existe e está com a senha Skip@Pass
    try {
      const adminUser = app.findAuthRecordByEmail('_pb_users_auth_', 'marcostraca@icloud.com')
      // Usuário já existe, assegura verified
      adminUser.setVerified(true)
      app.save(adminUser)
    } catch (_) {
      const newAdmin = new Record(usersCol)
      newAdmin.setEmail('marcostraca@icloud.com')
      newAdmin.setPassword('Skip@Pass')
      newAdmin.setVerified(true)
      newAdmin.set('name', 'Marcos Traça')
      app.save(newAdmin)
    }
  },
  (app) => {
    try {
      const sa = app.findCollectionByNameOrId('seller_accounts')
      app.delete(sa)
    } catch (_) {}
  },
)
