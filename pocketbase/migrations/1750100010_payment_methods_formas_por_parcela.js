/// <reference path="../pb_data/types.d.ts" />
// 0.0.766 — Quitação POR PARCELA em payment_methods:
// - formas_avista: formas de quitação aceitas em trechos À VISTA (sinal/entrada)
// - formas_faturado: formas de quitação aceitas em trechos FATURADO (boleto/prazo)
// Idempotente (checa getByName antes de add), retrocompatível: registros antigos
// ficam com os campos vazios e o comportamento cai no fallback formas_selecionadas.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('payment_methods')
    let changed = false
    if (!collection.fields.getByName('formas_avista')) {
      collection.fields.add(
        new Field({
          name: 'formas_avista',
          type: 'select',
          maxSelect: 7,
          values: [
            'Dinheiro',
            'Pix',
            'Transferência Bancária',
            'Cartão de Crédito',
            'Cartão de Débito',
            'Link de Pagamento',
            'Boleto',
          ],
        }),
      )
      changed = true
    }
    if (!collection.fields.getByName('formas_faturado')) {
      collection.fields.add(
        new Field({
          name: 'formas_faturado',
          type: 'select',
          maxSelect: 7,
          values: [
            'Dinheiro',
            'Pix',
            'Transferência Bancária',
            'Cartão de Crédito',
            'Cartão de Débito',
            'Link de Pagamento',
            'Boleto',
          ],
        }),
      )
      changed = true
    }
    if (changed) app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('payment_methods')
    if (collection.fields.getByName('formas_faturado'))
      collection.fields.removeByName('formas_faturado')
    if (collection.fields.getByName('formas_avista'))
      collection.fields.removeByName('formas_avista')
    app.save(collection)
  },
)
