migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    let changed = false

    if (!usersCol.fields.getByName('unidade')) {
      usersCol.fields.add(
        new SelectField({
          name: 'unidade',
          required: false,
          values: ['MATRIZ', 'FILIAL'],
          maxSelect: 1,
        }),
      )
      changed = true
    }

    if (changed) {
      app.save(usersCol)
    }

    // Backfill idempotente: usuários existentes sem unidade definida recebem 'MATRIZ'
    try {
      const records = app.findRecordsByFilter(
        '_pb_users_auth_',
        'unidade = "" || unidade = null',
        '',
        1000,
        0,
      )
      for (const userRecord of records) {
        userRecord.set('unidade', 'MATRIZ')
        app.save(userRecord)
      }
    } catch (err) {
      console.log('Aviso ao atualizar unidade de usuários legados:', err)
    }

    // Garante Marcos Traça como MATRIZ explicitamente
    try {
      const marcos = app.findAuthRecordByEmail('_pb_users_auth_', 'marcostraca@icloud.com')
      if (marcos && marcos.get('unidade') !== 'MATRIZ') {
        marcos.set('unidade', 'MATRIZ')
        app.save(marcos)
      }
    } catch (_) {}
  },
  (app) => {
    try {
      const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
      if (usersCol.fields.getByName('unidade')) {
        usersCol.fields.removeByName('unidade')
        app.save(usersCol)
      }
    } catch (_) {}
  },
)
