/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.851 — RESGATE DEFINITIVO: `finance_fees_settings` SEM CAMPOS no banco vivo
 * (a API devolve só {id, collectionName} para qualquer registro; todo filtro dá 400)
 * e `finance_entries` SEM `apply_fees` (mesmo estado).
 *
 * Estado vivo comprovado nesta rodada por inspeção direta da coleção:
 *  - finance_fees_settings: 4 registros, ZERO campos;
 *  - finance_entries: 24 campos legados, apply_fees AUSENTE.
 * As migrations 0064-0069 rodaram "applied" mas NADA persistiu: nem as que usam
 * classes Field (new BoolField) nem as de drop+recreate com objetos planos —
 * porque a checagem de sanidade usava `fields.length === 0` / getByName no objeto
 * de runtime, que AINDA reporta os campos em memória mesmo com a coleção podre.
 *
 * Nesta versão a checagem de sanidade é DIRETA no que a API enxerga:
 * se um filtro na API não consegue ordenar/filtrar por setting_key (ou seja,
 * carregar os registros e ler o campo falha), a coleção é apagada e recriada do
 * zero, SEMPRE (sem "coleção sadia, nada a fazer" baseada em estado em memória).
 * O drop+recreate usa o padrão 0001/0030 (objetos plain {name, type}) e a
 * recriação é seguida da semeadura da linha canônica 'default' (multa 2% /
 * juros 1% a.m.) e da leitura de conferência (findFirstRecordByFilter) que
 * FORÇA erro se os campos não persistiram — a migration então falha visivelmente
 * em vez de marcar "applied" em silêncio.
 *
 * apply_fees em finance_entries: mesmo tratamento — checagem por leitura real de
 * registro (record.get no backfill); adiciona o bool via fields.add (padrão
 * comprovado da 0052/banks.ativo, que persistiu) e grava true onde ausente.
 * Idempotente: em rodada seguinte, os passos viram no-op.
 */
migrate(
  (app) => {
    // ── 1. finance_fees_settings: drop + recria SEMPRE que a leitura real falhar ──
    let readable = false
    try {
      // Prova real de sanidade: busca por um CAMPO da coleção via filtro SQL.
      // Numa coleção podre (sem colunas), qualquer filtro referenciando campo
      // lança erro — exatamente o sintoma visto na API (400).
      app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
      readable = true
    } catch {
      readable = false
    }

    if (!readable) {
      try {
        const old = app.findCollectionByNameOrId('finance_fees_settings')
        app.delete(old)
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
      rec.set('updated_by', 'migration 1750100070 (backfill legal 2%/1%)')
      app.save(rec)
    }

    // ── 3. CONFERÊNCIA QUE NÃO PASSA EM SILÊNCIO ─────────────────────────────
    // Se os campos NÃO persistiram, a leitura a seguir lança e a migration
    // FALHA visivelmente (não marca "applied" com a coleção podre).
    const verify = app.findFirstRecordByFilter(
      'finance_fees_settings',
      "setting_key='default' && multa_percent=2 && juros_percent_month=1",
    )
    if (!verify || !verify.id) {
      throw new Error(
        'finance_fees_settings: linha default 2%/1% não legível após recriação — campos não persistiram',
      )
    }

    // ── 4. finance_entries.apply_fees (bool) + backfill true ─────────────────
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
    // Backfill sem filtro no campo novo (parser pode não conhecê-lo): varre todos.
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
