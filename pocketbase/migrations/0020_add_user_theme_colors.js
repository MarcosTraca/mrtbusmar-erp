migrate(
  (app) => {
    // Adiciona primary_color e color_source na coleção de usuários (_pb_users_auth_)
    // para permitir personalização individual de cores por colaborador
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')

    if (!usersCol.fields.getByName('primary_color')) {
      usersCol.fields.add(new TextField({ name: 'primary_color' }))
    }

    if (!usersCol.fields.getByName('color_source')) {
      usersCol.fields.add(new TextField({ name: 'color_source' }))
    }

    app.save(usersCol)
  },
  (app) => {
    // Reverter campos se necessário
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')
    const primaryColorField = usersCol.fields.getByName('primary_color')
    if (primaryColorField) {
      usersCol.fields.remove(primaryColorField)
    }
    const colorSourceField = usersCol.fields.getByName('color_source')
    if (colorSourceField) {
      usersCol.fields.remove(colorSourceField)
    }
    app.save(usersCol)
  },
)
