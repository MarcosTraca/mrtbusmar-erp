// 0.0.1346 — Campo `share_token` (texto) na coleção compras: token do LINK
// PÚBLICO da ficha de compra (mesmo mecanismo de service_orders.share_token —
// página /compra/:token, gerado sob demanda no envio por WhatsApp/e-mail).
// Migração idempotente: adiciona o campo apenas se ele ainda não existir.
//
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('compras')
    try {
      const existing = col.fields.getByName('share_token')
      if (existing) {
        console.log('compras.share_token: campo já existe — nada a fazer')
        return
      }
    } catch (_) {
      // campo não existe — segue para criar
    }
    col.fields.add(new TextField({ name: 'share_token' }))
    app.save(col)
    console.log('compras: campo share_token (text) adicionado')
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('compras')
      const field = col.fields.getByName('share_token')
      if (field) {
        col.fields.removeByName('share_token')
        app.save(col)
        console.log('compras: campo share_token removido (down)')
      }
    } catch (err) {
      console.log('compras: aviso ao reverter share_token: ' + err)
    }
  },
)
