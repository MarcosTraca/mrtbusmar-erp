/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.850 — REPARO DEFINITIVO: `finance_fees_settings` sem campos no banco vivo
 * (coleção vazia, queries com 400) e `finance_entries` sem `apply_fees`.
 * As migrations 0064/0065/0066 e 0067 (que usava classes Field tipadas) rodaram
 * "com sucesso" mas nada persistiu no schema real.
 *
 * Esta versão usa o MESMO formato de field da migration 0001 (que comprovadamente
 * persiste neste backend): objetos planos { name, type, ... } — não classes
 * new TextField()/new NumberField()/new BoolField(). Recria a coleção do zero
 * (drop + create) com as regras de API liberadas para autenticados, semeia a
 * linha canônica 'default' (multa 2% / juros 1% a.m.) e adiciona apply_fees em
 * finance_entries com backfill true. Idempotente.
 */
migrate(
  (app) => {
    // ── 1. finance_fees_settings: drop + recria se estiver sem campos ────────
    let feesCol = null
    try {
      feesCol = app.findCollectionByNameOrId('finance_fees_settings')
    } catch {
      feesCol = null
    }
    const needsRecreate = !feesCol || !feesCol.fields || feesCol.fields.length === 0

    if (needsRecreate) {
      if (feesCol) {
        app.delete(feesCol)
      }
      const collection = new Collection({
        name: 'finance_fees_settings',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'setting_key', type: 'text', required: true, max: 50 },
          { name: 'multa_percent', type: 'number', onlyInt: false, min: 0, max: 100 },
          { name: 'juros_percent_month', type: 'number', onlyInt: false, min: 0, max: 100 },
          { name: 'updated_by', type: 'text', max: 200 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      })
      app.save(collection)
    }

    // ── 2. Linha canônica 'default' com percentuais legais ───────────────────
    let existing = null
    try {
      existing = app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
    } catch {
      existing = null
    }
    if (!existing) {
      const col2 = app.findCollectionByNameOrId('finance_fees_settings')
      const rec = new Record(col2)
      rec.set('setting_key', 'default')
      rec.set('multa_percent', 2)
      rec.set('juros_percent_month', 1)
      rec.set('updated_by', 'migration 1750100068 (backfill legal 2%/1%)')
      app.save(rec)
    }

    // ── 3. finance_entries.apply_fees (bool) + backfill true ─────────────────
    const finCol = app.findCollectionByNameOrId('finance_entries')
    let hasApplyFees = false
    try {
      finCol.fields.getByName('apply_fees')
      hasApplyFees = true
    } catch {
      hasApplyFees = false
    }
    if (!hasApplyFees) {
      finCol.fields.add({ name: 'apply_fees', type: 'bool' })
      app.save(finCol)
    }
    // Backfill: varre sem filtro no campo novo (parser pode não conhecê-lo)
    const entries = app.findRecordsByFilter('finance_entries', '', '', 0, 0)
    for (const e of entries) {
      if (e.get('apply_fees') === undefined || e.get('apply_fees') === null) {
        e.set('apply_fees', true)
        app.save(e)
      }
    }
  },
  (app) => {
    // Down: no-op seguro — remover campos/coleção quebraria o cálculo de juros
    try {
      const col = app.findCollectionByNameOrId('finance_fees_settings')
      void col
    } catch {}
  },
)
