/**
 * 0.0.842 — Configuração de TAXA E JUROS do menu Financeiro.
 * Cria a coleção `finance_fees_settings` com uma única linha canônica
 * (setting_key = 'default') pré-preenchida com os valores legais de hoje:
 * multa 2% e juros 1% ao mês. Os valores são editáveis na nova tela
 * /financeiro/taxa-juros e usados no cálculo do contas a receber.
 * Idempotente: só cria se a coleção ainda não existir.
 */
migrate(
  (app) => {
    let col = null
    try {
      col = app.findCollectionByNameOrId('finance_fees_settings')
    } catch {
      col = null
    }
    if (!col) {
      col = new Collection({
        name: 'finance_fees_settings',
        listRule: '',
        viewRule: '',
        createRule: '',
        updateRule: '',
        deleteRule: '',
        fields: [
          new TextField({
            name: 'setting_key',
            max: 50,
            required: true,
          }),
          new NumberField({
            name: 'multa_percent',
            onlyInt: false,
            min: 0,
            max: 100,
          }),
          new NumberField({
            name: 'juros_percent_month',
            onlyInt: false,
            min: 0,
            max: 100,
          }),
          new TextField({
            name: 'updated_by',
            max: 200,
          }),
        ],
      })
      app.save(col)
    }

    // Garante a linha canônica 'default' com os defaults legais
    let existing = null
    try {
      existing = app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
    } catch {
      existing = null
    }
    if (!existing) {
      const rec = new Record(col)
      rec.set('setting_key', 'default')
      rec.set('multa_percent', 2)
      rec.set('juros_percent_month', 1)
      app.save(rec)
    }
  },
  (app) => {
    // down: no-op seguro (remover quebraria o cálculo de juros do Financeiro)
    const col = app.findCollectionByNameOrId('finance_fees_settings')
    void col
  },
)
