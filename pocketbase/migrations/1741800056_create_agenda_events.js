/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('agenda_events')
    } catch (_) {
      col = new Collection({
        name: 'agenda_events',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          // title: Título do compromisso (caixa alta)
          { name: 'title', type: 'text', required: true },
          // description: Detalhes do compromisso
          { name: 'description', type: 'text' },
          // event_date: Data do evento (YYYY-MM-DD ou Date string)
          { name: 'event_date', type: 'text', required: true },
          // start_time: Horário de início (HH:mm)
          { name: 'start_time', type: 'text', required: true },
          // end_time: Horário de término (HH:mm)
          { name: 'end_time', type: 'text', required: true },
          // type: reunião/visita/tarefa/outro
          {
            name: 'type',
            type: 'select',
            required: true,
            values: ['reunião', 'visita', 'tarefa', 'outro'],
            maxSelect: 1,
          },
          // status: agendado/realizado/cancelado
          {
            name: 'status',
            type: 'select',
            required: true,
            values: ['agendado', 'realizado', 'cancelado'],
            maxSelect: 1,
          },
          // video_link: Link opcional de Zoom/Teams/Meet
          { name: 'video_link', type: 'text' },
          // target_mode: self (para mim), departamento (por cargo), colaborador (específicos)
          {
            name: 'target_mode',
            type: 'select',
            required: true,
            values: ['self', 'departamento', 'colaborador'],
            maxSelect: 1,
          },
          // target_role: cargo / departamento alvo quando target_mode = departamento
          { name: 'target_role', type: 'text' },
          // target_users: lista de IDs de usuários alvo quando target_mode = colaborador
          {
            name: 'target_users',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            cascadeDelete: false,
            maxSelect: 50,
          },
          // created_by: id do usuário criador
          {
            name: 'created_by',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            cascadeDelete: false,
            maxSelect: 1,
          },
          // created_by_name: nome do criador para exibição e e-mails
          { name: 'created_by_name', type: 'text' },
          // repeat_weekly: melhoria aceita - repetição semanal simples
          { name: 'repeat_weekly', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_agenda_date ON agenda_events (event_date)',
          'CREATE INDEX idx_agenda_target_mode ON agenda_events (target_mode)',
          'CREATE INDEX idx_agenda_target_role ON agenda_events (target_role)',
          'CREATE INDEX idx_agenda_created_by ON agenda_events (created_by)',
          'CREATE INDEX idx_agenda_status ON agenda_events (status)',
        ],
      })
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('agenda_events')
      app.delete(col)
    } catch (_) {}
  },
)
