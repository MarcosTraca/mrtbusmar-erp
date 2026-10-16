migrate(
  (app) => {
    // 1. Coleção singleton system_lock
    let lockCol
    try {
      lockCol = app.findCollectionByNameOrId('system_lock')
    } catch (_) {
      lockCol = new Collection({
        name: 'system_lock',
        type: 'base',
        // listRule e viewRule públicos para que telas de login e usuários desconectados vejam o status em realtime
        listRule: '',
        viewRule: '',
        createRule: '@request.auth.id != ""',
        updateRule: '',
        deleteRule: '@request.auth.id != ""',
        fields: [
          { name: 'locked', type: 'bool' },
          { name: 'locked_at', type: 'date' },
          { name: 'locked_by_name', type: 'text' },
          { name: 'locked_by_email', type: 'text' },
          { name: 'unlocked_at', type: 'date' },
          { name: 'unlocked_by_name', type: 'text' },
          { name: 'unlocked_by_email', type: 'text' },
          { name: 'reason', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      })
      app.save(lockCol)
    }

    // Garante que existe pelo menos um registro inicial destravado (singleton com id padrão)
    try {
      const existing = app.findFirstRecordByData('system_lock', 'id', 'system_lock_cfg')
      // já existe
    } catch (_) {
      try {
        const records = app.findRecordsByFilter('system_lock', '', '', 1, 0)
        if (records.length === 0) {
          const rec = new Record(lockCol)
          rec.set('id', 'system_lock_cfg')
          rec.set('locked', false)
          rec.set('reason', 'Operação normal do sistema')
          app.save(rec)
        }
      } catch (err) {
        console.log('Aviso ao inicializar registro de system_lock:', err)
      }
    }

    // 2. Coleção de histórico / auditoria system_lock_history
    let histCol
    try {
      histCol = app.findCollectionByNameOrId('system_lock_history')
    } catch (_) {
      histCol = new Collection({
        name: 'system_lock_history',
        type: 'base',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          {
            name: 'action',
            type: 'select',
            required: true,
            values: ['lock', 'unlock'],
            maxSelect: 1,
          },
          { name: 'performed_by_name', type: 'text', required: true },
          { name: 'performed_by_email', type: 'text' },
          { name: 'reason', type: 'text' },
          { name: 'timestamp', type: 'date', required: true },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_syslockhist_created ON system_lock_history (created DESC)',
          'CREATE INDEX idx_syslockhist_action ON system_lock_history (action)',
        ],
      })
      app.save(histCol)
    }
  },
  (app) => {
    try {
      const h = app.findCollectionByNameOrId('system_lock_history')
      app.delete(h)
    } catch (_) {}
    try {
      const l = app.findCollectionByNameOrId('system_lock')
      app.delete(l)
    } catch (_) {}
  },
)
