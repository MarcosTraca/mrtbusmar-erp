/**
 * 0.0.837 — Campos fiscais informados pelo cliente na OS:
 * - invoice_client_number: NOTA FISCAL Nº (ENVIADA PELO CLIENTE)
 * - invoice_client_type:   TIPO DE NOTA (CLIENTE) — texto livre (antes era select venda de mercadoria/serviço)
 * - invoice_client_cfop:   CFOP — texto livre
 * Idempotente: só adiciona o campo se ele ainda não existir.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    if (!col.fields.getByName('invoice_client_number')) {
      col.fields.add(new TextField({ name: 'invoice_client_number', max: 100 }))
    }
    if (!col.fields.getByName('invoice_client_type')) {
      col.fields.add(new TextField({ name: 'invoice_client_type', max: 100 }))
    }
    if (!col.fields.getByName('invoice_client_cfop')) {
      col.fields.add(new TextField({ name: 'invoice_client_cfop', max: 20 }))
    }
    app.save(col)
  },
  (app) => {
    // down: no-op seguro (campos novos, sem dados dependentes)
    const col = app.findCollectionByNameOrId('service_orders')
    void col
  },
)
