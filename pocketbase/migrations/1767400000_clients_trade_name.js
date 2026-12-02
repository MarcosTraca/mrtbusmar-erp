/// <reference path="../pb_data/types.d.ts" />
/**
 * v0.0.1082 — Campo de NOME FANTASIA no cadastro de clientes.
 * Cria o campo trade_name (text) em clients. O campo `name` existente passa a
 * ser tratado como RAZÃO SOCIAL (nenhum dado é perdido).
 * hasField testa valor null — no Goja, fields.getByName NÃO lança quando o
 * campo não existe (padrão da 1767280002).
 */
migrate(
  (app) => {
    const hasField = (c, name) => {
      let f = null
      try {
        f = c.fields.getByName(name)
      } catch (_) {
        f = null
      }
      return f !== null && f !== undefined
    }

    const clients = app.findCollectionByNameOrId('clients')
    if (!hasField(clients, 'trade_name')) {
      clients.fields.add(new TextField({ name: 'trade_name', required: false }))
      app.save(clients)
    }
  },
  (app) => {
    try {
      const clients = app.findCollectionByNameOrId('clients')
      if (hasField(clients, 'trade_name')) {
        clients.fields.removeByName('trade_name')
        app.save(clients)
      }
    } catch (_) {}
  },
)
