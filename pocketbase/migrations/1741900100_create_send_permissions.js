/// <reference path="../pb_data/types.d.ts" />
/**
 * 1741900100_create_send_permissions.js
 * Coleção send_permissions: permissão SEPARADA por item do hub ENVIOS.
 * Um registro por (user_email, item): allowed = false BLOQUEIA aquele item
 * para aquele usuário. Ausência de registro = LIBERADO (padrão do sistema).
 * Itens: bancos, localizacao, proposta, ordem, agente_mensagens.
 * Gerência/Administrador têm bypass no código — nunca precisam de registro.
 */
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('send_permissions')
    } catch (_) {
      col = new Collection({
        name: 'send_permissions',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          {
            name: 'user_email',
            type: 'text',
            required: true,
            presentable: true,
          },
          {
            name: 'item',
            type: 'select',
            maxSelect: 1,
            required: true,
            values: ['bancos', 'localizacao', 'proposta', 'ordem', 'agente_mensagens'],
          },
          { name: 'allowed', type: 'bool' },
          { name: 'updated_by', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_send_permissions_user_item ON send_permissions (user_email, item)',
        ],
      })
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('send_permissions')
      app.delete(col)
    } catch (_) {}
  },
)
