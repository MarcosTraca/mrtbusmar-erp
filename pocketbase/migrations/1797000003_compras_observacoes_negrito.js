// 0.0.1338 — Campo `observacoes_negrito` (boolean) na coleção compras.
// Parte 1 do pacote de ajustes da tela de COMPRAS: grava a escolha de negrito
// das observações para o modal renderizar em negrito (impressão em negrito é a parte 2).
// Migração idempotente: adiciona o campo apenas se ele ainda não existir.
//
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('compras')
    try {
      const existing = col.fields.getByName('observacoes_negrito')
      if (existing) {
        console.log('compras.observacoes_negrito: campo já existe — nada a fazer')
        return
      }
    } catch (_) {
      // campo não existe — segue para criar
    }
    col.fields.add(new BoolField({ name: 'observacoes_negrito' }))
    app.save(col)
    console.log('compras: campo observacoes_negrito (bool) adicionado')
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('compras')
      const field = col.fields.getByName('observacoes_negrito')
      if (field) {
        col.fields.removeByName('observacoes_negrito')
        app.save(col)
        console.log('compras: campo observacoes_negrito removido (down)')
      }
    } catch (err) {
      console.log('compras: aviso ao reverter observacoes_negrito: ' + err)
    }
  },
)
