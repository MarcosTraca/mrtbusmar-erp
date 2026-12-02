/**
 * 0.0.1087 — COMISSÃO POR AVALIAÇÃO (RH-Comissão e Financeiro-Colaboradores).
 *
 * Cria a coleção `evaluation_commission_settings` (uma única linha canônica,
 * setting_key='default') com o valor em R$ pago por cada estrela de avaliação
 * recebida nas PS (service_proposals.rating) do vendedor (campo responsible),
 * e os descontos aplicados a avaliações negativas (1–3 estrelas).
 * Valores default: 5★=R$20 · 4★=R$10 · 3★=-R$5 · 2★=-R$10 · 1★=-R$15 —
 * tudo editável na tela pelo usuário (persistem no banco).
 * Idempotente: só cria se a coleção ainda não existir.
 */
migrate(
  (app) => {
    let col = null
    try {
      col = app.findCollectionByNameOrId('evaluation_commission_settings')
    } catch {
      col = null
    }
    if (!col) {
      col = new Collection({
        name: 'evaluation_commission_settings',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          new TextField({ name: 'setting_key', max: 50, required: true }),
          new NumberField({ name: 'value_5_stars', onlyInt: false }),
          new NumberField({ name: 'value_4_stars', onlyInt: false }),
          new NumberField({ name: 'value_3_stars', onlyInt: false }),
          new NumberField({ name: 'value_2_stars', onlyInt: false }),
          new NumberField({ name: 'value_1_star', onlyInt: false }),
          new BoolField({ name: 'negative_deducts', required: false }),
          new TextField({ name: 'updated_by', max: 200 }),
        ],
      })
      app.save(col)
      console.log('[1767500000] coleção evaluation_commission_settings criada')
    }

    // Garante a linha canônica 'default' com os valores padrão
    let existing = null
    try {
      existing = app.findFirstRecordByFilter(
        'evaluation_commission_settings',
        "setting_key='default'",
      )
    } catch {
      existing = null
    }
    if (!existing) {
      const rec = new Record(col)
      rec.set('setting_key', 'default')
      rec.set('value_5_stars', 20)
      rec.set('value_4_stars', 10)
      rec.set('value_3_stars', -5)
      rec.set('value_2_stars', -10)
      rec.set('value_1_star', -15)
      rec.set('negative_deducts', true)
      rec.set('updated_by', '')
      app.save(rec)
      console.log('[1767500000] linha default criada')
    }
  },
  (app) => {
    // down: no-op seguro (remover quebraria a Comissão por Avaliação)
    const col = app.findCollectionByNameOrId('evaluation_commission_settings')
    void col
  },
)
