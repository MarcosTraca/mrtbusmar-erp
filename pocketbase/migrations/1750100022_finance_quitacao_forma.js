/// <reference path="../_pb_types.d.ts" />
// [0.0.1221] Forma de quitação no Financeiro: finance_entries.quitacao_forma (texto,
// 1 forma) — COMO o cliente quitou (a receber, vem da OS) e COMO o fornecedor foi
// pago (a pagar). Mesmo padrão de payment_modalities na OS (texto livre das formas
// das condições de pagamento cadastradas — nada de options fechadas, que quebrariam
// a cada forma nova cadastrada no sistema).
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('finance_entries')
    if (!collection.fields.getByName('quitacao_forma')) {
      collection.fields.add(
        new TextField({
          name: 'quitacao_forma',
          required: false,
          presentable: false,
          max: 120,
        }),
      )
      app.save(collection)
    }
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('finance_entries')
      const f = collection.fields.getByName('quitacao_forma')
      if (f) {
        collection.fields.remove(f)
        app.save(collection)
      }
    } catch (e) {
      console.log('migrate down finance_entries.quitacao_forma: ' + e)
    }
  },
)
