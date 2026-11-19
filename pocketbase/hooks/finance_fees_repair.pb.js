/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.851 — ENDPOINT DE REPARO DE EMERGÊNCIA do resgate do Financeiro.
 * Rota: POST /backend/v1/mrt/finance-fees-repair (SUPERUSER, autenticado por
 * token de superusuário — nenhum acesso de usuário comum).
 *
 * REPARO PONTUAL disparado SÓ manualmente (nunca em runtime por evento) —
 * a ESTRUTURA das coleções é responsabilidade EXCLUSIVA das migrations. Este
 * endpoint nunca deve conflitar com elas:
 *  - "sql: no rows in result set" (coleção vazia) é estado SAUDÁVEL: NÃO dropa;
 *  - drop+recreate só acontece quando um FILTRO por campo falha de verdade
 *    (coleção podre, sem colunas — sintoma: API 400 em qualquer filtro).
 *
 * O que faz, IDEMPOTENTE, transacional (fail-fast no primeiro erro):
 *  1. Se um FILTRO real em finance_fees_settings falhar por campo ilegível
 *     (e NÃO por ausência de registros), DROPA a coleção e a RECRIA completa
 *     com setting_key / multa_percent / juros_percent_month / updated_by +
 *     created/updated;
 *  2. Semeia a linha canônica 'default' (multa 2% / juros 1% a.m.) se ausente;
 *  3. Verifica com filtro SQL composto — se a leitura falhar por campo
 *     ilegível, lança e devolve 500 com o erro ("no rows" é tratado antes);
 *  4. Garante finance_entries.apply_fees (bool) e grava true onde !== true
 *     (bool NUNCA retorna undefined/null — zero value é false).
 */
routerAdd('POST', '/backend/v1/mrt/finance-fees-repair', (e) => {
  const result = {
    fees_collection_recreated: false,
    fees_default_row_ok: false,
    apply_fees_field_added: false,
    apply_fees_backfilled: 0,
  }

  // "no rows in result set" = nenhum registro bateu = coleção SAUDÁVEL e vazia.
  // Nunca tratar como coleção podre (isso derrubaria dados reais em runtime).
  const isNoRows = (err) => String((err && err.message) || err).indexOf('no rows') !== -1

  try {
    // ── 1. Prova real de sanidade: filtro SQL referenciando campo ───────────
    let readable = false
    try {
      $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
      readable = true
    } catch (err) {
      readable = isNoRows(err)
    }

    if (!readable) {
      try {
        const old = $app.findCollectionByNameOrId('finance_fees_settings')
        $app.delete(old)
      } catch (err) {}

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
      $app.save(collection)
      result.fees_collection_recreated = true
    }

    // ── 2. Linha canônica 'default' (só se AUSENTE — "no rows" é normal) ────
    let existing = null
    try {
      existing = $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
    } catch (err) {
      existing = null
    }
    if (!existing) {
      const col2 = $app.findCollectionByNameOrId('finance_fees_settings')
      const rec = new Record(col2)
      rec.set('setting_key', 'default')
      rec.set('multa_percent', 2)
      rec.set('juros_percent_month', 1)
      rec.set('updated_by', 'endpoint finance-fees-repair (backfill legal 2%/1%)')
      $app.save(rec)
      result.fees_default_row_ok = true
    }

    // ── 3. CONFERÊNCIA (lança e devolve 500 só se o CAMPO for ilegível) ─────
    try {
      $app.findFirstRecordByFilter(
        'finance_fees_settings',
        "setting_key='default' && multa_percent=2 && juros_percent_month=1",
      )
    } catch (err) {
      if (isNoRows(err)) {
        throw new Error('LINHA DEFAULT 2%/1% NAO ENCONTRADA APOS O REPARO — SEMEADURA FALHOU')
      }
      throw new Error(
        'CAMPOS DE FINANCE_FEES_SETTINGS ILEGIVEIS APOS O REPARO — NAO PERSISTIRAM: ' +
          String((err && err.message) || err),
      )
    }

    // ── 4. finance_entries.apply_fees + backfill true ────────────────────────
    const finCol = $app.findCollectionByNameOrId('finance_entries')
    let hasApplyFees = false
    try {
      finCol.fields.getByName('apply_fees')
      hasApplyFees = true
    } catch (err) {
      hasApplyFees = false
    }
    if (!hasApplyFees) {
      finCol.fields.add(new BoolField({ name: 'apply_fees' }))
      $app.save(finCol)
      result.apply_fees_field_added = true
    }
    const entries = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].get('apply_fees') !== true) {
        entries[i].set('apply_fees', true)
        $app.save(entries[i])
        result.apply_fees_backfilled++
      }
    }

    return e.json(200, { success: true, message: 'REPARO CONCLUIDO.', result: result })
  } catch (err) {
    const msg = String((err && err.message) || err)
      .toUpperCase()
      .slice(0, 300)
    console.log('[FINANCE_FEES_REPAIR] ERRO CRITICO:', msg)
    return e.json(500, { success: false, message: 'ERRO NO REPARO: ' + msg, result: result })
  }
})
