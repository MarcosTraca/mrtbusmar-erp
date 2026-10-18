migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId('transportadoras')
      return // já existe
    } catch (_) {}

    const collection = new Collection({
      name: 'transportadoras',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != ''",
      fields: [
        { name: 'nome', type: 'text', required: true },
        { name: 'placa', type: 'text', required: true },
        { name: 'cpf', type: 'text', required: true },
        { name: 'telefone', type: 'text', required: false },
        { name: 'email', type: 'text', required: false },
        { name: 'observacoes', type: 'text', required: false },
        { name: 'ativo', type: 'bool', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_transportadoras_nome ON transportadoras (nome)',
        'CREATE INDEX idx_transportadoras_placa ON transportadoras (placa)',
        'CREATE INDEX idx_transportadoras_cpf ON transportadoras (cpf)',
      ],
    })

    app.save(collection)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('transportadoras')
      app.delete(col)
    } catch (_) {}
  },
)
