/// <reference path="../pb_data/types.d.ts" />

migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('dashboard_permissions')
    } catch (_) {
      col = new Collection({
        name: 'dashboard_permissions',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: '@request.auth.id != ""',
        fields: [
          // target_type: 'role' ou 'user'
          {
            name: 'target_type',
            type: 'select',
            required: true,
            values: ['role', 'user'],
            maxSelect: 1,
          },
          // role: 'PRODUÇÃO', 'FINANCEIRO', 'ADMINISTRATIVO', 'COMERCIAL', 'ADMINISTRADOR'
          { name: 'role', type: 'text' },
          // user_id: ID do usuário (auth)
          {
            name: 'user_id',
            type: 'relation',
            collectionId: '_pb_users_auth_',
            cascadeDelete: false,
            maxSelect: 1,
          },
          // collaborator_id: ID do colaborador correspondente (sellers)
          { name: 'collaborator_id', type: 'text' },
          // collaborator_name: Nome do colaborador para exibição rápida e auditoria
          { name: 'collaborator_name', type: 'text' },
          // widget_key: Chave do card/widget do Painel Geral
          { name: 'widget_key', type: 'text', required: true },
          // widget_name: Nome legível do card em CAIXA ALTA
          { name: 'widget_name', type: 'text', required: true },
          // can_view: Booleano indicador se está liberado
          { name: 'can_view', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_dash_perm_target ON dashboard_permissions (target_type)',
          'CREATE INDEX idx_dash_perm_role ON dashboard_permissions (role)',
          'CREATE INDEX idx_dash_perm_user ON dashboard_permissions (user_id)',
          'CREATE INDEX idx_dash_perm_collab ON dashboard_permissions (collaborator_id)',
          'CREATE INDEX idx_dash_perm_widget ON dashboard_permissions (widget_key)',
        ],
      })
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('dashboard_permissions')
      app.delete(col)
    } catch (_) {}
  },
)
