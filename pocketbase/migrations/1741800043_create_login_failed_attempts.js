migrate(
  (app) => {
    try {
      app.findCollectionByNameOrId('login_failed_attempts')
      return // Já existe
    } catch (_) {}

    const collection = new Collection({
      name: 'login_failed_attempts',
      type: 'base',
      listRule: '',
      viewRule: '',
      createRule: '',
      updateRule: '',
      deleteRule: '',
      fields: [
        { name: 'email', type: 'text', required: true },
        { name: 'attempts', type: 'number', required: false },
        { name: 'last_attempt_at', type: 'text', required: false },
        { name: 'reset_email_sent', type: 'bool', required: false },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE UNIQUE INDEX idx_failed_attempts_email ON login_failed_attempts (email)'],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('login_failed_attempts')
      app.delete(collection)
    } catch (_) {}
  },
)
