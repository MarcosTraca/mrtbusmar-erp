/**
 * 0.0.847 — Contas a receber: persistência do botão
 * "INCLUIR JUROS E MORA NO TOTAL A RECEBER".
 * Campo bool `apply_fees` em finance_entries: true = total a receber inclui
 * juros + mora; false = cobra somente o valor da venda. Backfill true para os
 * títulos existentes (marcado por padrão, igual ao comportamento atual).
 * Idempotente: só adiciona o campo se ainda não existir.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('finance_entries')
    let hasField = false
    try {
      col.fields.getByName('apply_fees')
      hasField = true
    } catch {
      hasField = false
    }
    if (!hasField) {
      col.fields.add(new BoolField({ name: 'apply_fees' }))
      app.save(col)
    }

    // Backfill: títulos já gravados continuam cobrando juros (marcado por padrão).
    // Sem filtro no campo novo (o parser pode não conhecê-lo ainda): varre todos
    // e grava true somente onde o valor está ausente.
    const records = app.findRecordsByFilter('finance_entries', '', '', 0, 0)
    for (const rec of records) {
      if (rec.get('apply_fees') === undefined || rec.get('apply_fees') === null) {
        rec.set('apply_fees', true)
        app.save(rec)
      }
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('finance_entries')
    col.fields.removeByName('apply_fees')
    app.save(col)
  },
)
