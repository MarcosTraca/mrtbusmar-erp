migrate(
  (app) => {
    // 1. Atualizar coleção production_types com campos de execução, terceirizado e tag coringa
    const ptCol = app.findCollectionByNameOrId('production_types')

    if (!ptCol.fields.getByName('execution')) {
      ptCol.fields.add(
        new SelectField({
          name: 'execution',
          required: false,
          maxSelect: 1,
          values: ['MATRIZ', 'FILIAL', 'TERCEIRIZADO'],
        }),
      )
    }

    if (!ptCol.fields.getByName('terceirizado_nome')) {
      ptCol.fields.add(new TextField({ name: 'terceirizado_nome' }))
    }

    if (!ptCol.fields.getByName('terceirizado_data_envio')) {
      ptCol.fields.add(new TextField({ name: 'terceirizado_data_envio' }))
    }

    if (!ptCol.fields.getByName('terceirizado_responsavel')) {
      ptCol.fields.add(new TextField({ name: 'terceirizado_responsavel' }))
    }

    if (!ptCol.fields.getByName('terceirizado_valor')) {
      ptCol.fields.add(new NumberField({ name: 'terceirizado_valor' }))
    }

    if (!ptCol.fields.getByName('terceirizado_recebedor')) {
      ptCol.fields.add(new TextField({ name: 'terceirizado_recebedor' }))
    }

    if (!ptCol.fields.getByName('tag_coringa')) {
      ptCol.fields.add(new TextField({ name: 'tag_coringa' }))
    }

    app.save(ptCol)

    // 2. Atualizar production_allocations para suportar TERCEIRIZADO em exec_scope
    try {
      const allocCol = app.findCollectionByNameOrId('production_allocations')
      const execScopeField = allocCol.fields.getByName('exec_scope')
      if (execScopeField) {
        execScopeField.values = ['MATRIZ', 'FILIAL', 'AMBOS', 'TERCEIRIZADO']
        app.save(allocCol)
      }
    } catch (e) {
      console.warn('Aviso ao ajustar exec_scope em production_allocations:', e)
    }
  },
  (app) => {
    try {
      const ptCol = app.findCollectionByNameOrId('production_types')
      const fieldsToRemove = [
        'execution',
        'terceirizado_nome',
        'terceirizado_data_envio',
        'terceirizado_responsavel',
        'terceirizado_valor',
        'terceirizado_recebedor',
        'tag_coringa',
      ]
      for (const f of fieldsToRemove) {
        if (ptCol.fields.getByName(f)) {
          ptCol.fields.removeByName(f)
        }
      }
      app.save(ptCol)
    } catch (_) {}

    try {
      const allocCol = app.findCollectionByNameOrId('production_allocations')
      const execScopeField = allocCol.fields.getByName('exec_scope')
      if (execScopeField) {
        execScopeField.values = ['MATRIZ', 'FILIAL', 'AMBOS']
        app.save(allocCol)
      }
    } catch (_) {}
  },
)
