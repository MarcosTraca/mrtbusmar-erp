/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.850 — REPARO FINAL de `finance_fees_settings` + `finance_entries.apply_fees`.
 *
 * Estado vivo observado: a coleção existe com registros (ids preservados) mas a
 * API a expõe SEM NENHUM campo (qualquer filtro dá 400). As tentativas anteriores
 * não persistiram campos porque:
 *  - checar `fields.length === 0` não detecta o estado (length > 0 no runner
 *    mesmo com a API vazia) → o drop+recreate nunca disparava;
 *  - `fields.add(...)` na coleção corrompida não persiste.
 * Único caminho que comprovadamente persiste neste backend: APAGAR a coleção e
 * recriá-la do zero (padrão da migration 0001/0030, objetos plain {name, type}).
 *
 * Idempotência: se `fields.getByName('setting_key')` existir, a coleção já está
 * sadia → no-op. Aplica também `apply_fees` (bool) em finance_entries.
 */
migrate(
  (app) => {
    // ── 1. finance_fees_settings: drop + recria se setting_key não existir ───
    let unhealthy = true
    try {
      const col = app.findCollectionByNameOrId('finance_fees_settings')
      col.fields.getByName('setting_key')
      unhealthy = false // coleção sadia, nada a fazer
    } catch {
      unhealthy = true
    }

    if (unhealthy) {
      try {
        const old = app.findCollectionByNameOrId('finance_fees_settings')
        app.delete(old) // apaga junto os registros vazios semeados antes
      } catch {}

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

    // ── 2. Linha canônica 'default' (multa 2% / juros 1% a.m. — legais) ──────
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
      rec.set('updated_by', 'migration 1750100069 (backfill legal 2%/1%)')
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
      finCol.fields.add(new BoolField({ name: 'apply_fees' }))
      app.save(finCol)
    }
    // Backfill sem filtro no campo novo (parser pode não conhecê-lo)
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
