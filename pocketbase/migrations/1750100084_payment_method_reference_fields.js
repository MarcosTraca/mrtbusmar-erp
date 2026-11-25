/**
 * 0.0.986 — Condição de pagamento por REFERÊNCIA (ID) na proposta:
 * - payment_method_id em service_proposals: ID da forma cadastrada em Comercial → Condição de
 *   Pagamento. A proposta passa a referenciar a forma (editar a descrição/dias lá reflete aqui),
 *   com o texto payment_term mantido apenas para compatibilidade/legado.
 * - payment_method_id em service_orders: espelhado ao GERAR OS a partir da proposta.
 * Idempotente: só adiciona o campo se ele ainda não existir.
 */
migrate(
  (app) => {
    const proposals = app.findCollectionByNameOrId('service_proposals')
    if (!proposals.fields.getByName('payment_method_id')) {
      proposals.fields.add(new TextField({ name: 'payment_method_id', max: 30 }))
    }
    app.save(proposals)

    const orders = app.findCollectionByNameOrId('service_orders')
    if (!orders.fields.getByName('payment_method_id')) {
      orders.fields.add(new TextField({ name: 'payment_method_id', max: 30 }))
    }
    app.save(orders)
  },
  (app) => {
    // down: no-op seguro (campos novos, sem dados dependentes)
    const proposals = app.findCollectionByNameOrId('service_proposals')
    void proposals
    const orders = app.findCollectionByNameOrId('service_orders')
    void orders
  },
)
