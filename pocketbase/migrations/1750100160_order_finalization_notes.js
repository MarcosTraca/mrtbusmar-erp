// NOTAS — AVISO DE FINALIZAÇÃO/RETIRADA (OS): texto editável pelo usuário,
// enviado por link público/PDF e usado para avisar o cliente da finalização.
// Idempotente (no-op em base vazia e quando o campo já existe).

migrate(
  (app) => {
    const orderCol = app.findCollectionByNameOrId('service_orders')
    if (!orderCol.fields.getByName('finalization_notes')) {
      orderCol.fields.add(new TextField({ name: 'finalization_notes', max: 20000 }))
      app.save(orderCol)
    }
  },
  (app) => {
    const orderCol = app.findCollectionByNameOrId('service_orders')
    if (orderCol.fields.getByName('finalization_notes')) {
      orderCol.fields.removeByName('finalization_notes')
      app.save(orderCol)
    }
  },
)
