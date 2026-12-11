/// <reference lib="es5" />
// [0.0.1313] FATIA B — AUTORIZAÇÃO DE ENTREGA por item da OS.
// Campo novo em production_allocations: entrega_autorizacao (JSON)
// { autorizador_id, autorizador_nome, autorizado_em }
// Gravado na ficha da OS por perfis COMERCIAL / FINANCEIRO / GERÊNCIA / ADMINISTRADOR.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('production_allocations')
    if (!col.fields.getByName('entrega_autorizacao')) {
      col.fields.addAt(
        col.fields.length,
        new JSONField({
          name: 'entrega_autorizacao',
          maxSize: 2000000,
          required: false,
        }),
      )
    }
    app.save(col)
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('production_allocations')
      const f = col.fields.getByName('entrega_autorizacao')
      if (f) col.fields.removeByName('entrega_autorizacao')
      app.save(col)
    } catch (_) {}
  },
)
