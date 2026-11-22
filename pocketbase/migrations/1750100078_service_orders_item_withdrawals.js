/// <reference path="../_pb_migrations_types.d.ts" />
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    if (!col.fields.getByName('item_withdrawals')) {
      col.fields.add(
        new JSONField({
          name: 'item_withdrawals',
          maxSize: 2000000,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    if (col.fields.getByName('item_withdrawals')) {
      col.fields.removeByName('item_withdrawals')
      app.save(col)
    }
  },
)
