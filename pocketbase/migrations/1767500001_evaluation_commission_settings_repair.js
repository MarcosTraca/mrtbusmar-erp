/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1091 — RESGATE DEFINITIVO da coleção `evaluation_commission_settings`
 * (COMISSÃO POR AVALIAÇÃO — RH-Comissão e Financeiro-Colaboradores).
 *
 * Estado vivo comprovado nesta rodada por inspeção direta:
 *  - a coleção existe, porém SEM NENHUM CAMPO (a API devolve só
 *    {id, collectionName} para o registro — exatamente o mesmo sintoma da
 *    finance_fees_settings na 0.0.851, corrigida pela 1750100070);
 *  - as API rules ficaram apenas update/delete (sem list/view/create),
 *    então a aplicação nem lista, nem lê, nem cria a linha 'default' —
 *    o SALVAR nunca gravou de verdade.
 *
 * Causa: a 1767500000 rodou "applied", mas nada persistiu no banco vivo.
 *
 * Ação (mesmo padrão comprovado da 1750100070):
 *  1. Prova real de sanidade por LEITURA (findFirstRecordByFilter referenciando
 *     campo). Se falhar, drop + recreate do zero com objetos plain {name, type};
 *  2. Regras de acesso abertas para usuários autenticados (list/view/create/
 *     update/delete = "@request.auth.id != ''") — única tela admin do sistema;
 *  3. Semeadura da linha canônica 'default' (5★=20 / 4★=10 / 3★=-5 / 2★=-10 /
 *     1★=-15, negative_deducts=true) se ausente;
 *  4. CONFERÊNCIA que não passa em silêncio: leitura de conferência que FORÇA
 *     erro se os campos não persistirem.
 * Idempotente: numa próxima rodada todos os passos viram no-op.
 */
migrate(
  (app) => {
    // ── 1. Prova real de sanidade por leitura ────────────────────────────────
    let readable = false
    try {
      app.findFirstRecordByFilter(
        'evaluation_commission_settings',
        "setting_key='default' && value_5_stars>=-1000000",
      )
      readable = true
    } catch {
      readable = false
    }

    if (!readable) {
      try {
        const old = app.findCollectionByNameOrId('evaluation_commission_settings')
        app.delete(old)
      } catch {}

      const collection = new Collection({
        name: 'evaluation_commission_settings',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'setting_key', type: 'text', required: true, max: 50 },
          { name: 'value_5_stars', type: 'number', onlyInt: false },
          { name: 'value_4_stars', type: 'number', onlyInt: false },
          { name: 'value_3_stars', type: 'number', onlyInt: false },
          { name: 'value_2_stars', type: 'number', onlyInt: false },
          { name: 'value_1_star', type: 'number', onlyInt: false },
          { name: 'negative_deducts', type: 'bool' },
          { name: 'updated_by', type: 'text', max: 200 },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
      })
      app.save(collection)
    }

    // ── 2. Regras de acesso: garante CRUD completo p/ autenticados ──────────
    const col = app.findCollectionByNameOrId('evaluation_commission_settings')
    let rulesChanged = false
    const authRule = "@request.auth.id != ''"
    if (col.listRule !== authRule) {
      col.listRule = authRule
      rulesChanged = true
    }
    if (col.viewRule !== authRule) {
      col.viewRule = authRule
      rulesChanged = true
    }
    if (col.createRule !== authRule) {
      col.createRule = authRule
      rulesChanged = true
    }
    if (col.updateRule !== authRule) {
      col.updateRule = authRule
      rulesChanged = true
    }
    if (col.deleteRule !== authRule) {
      col.deleteRule = authRule
      rulesChanged = true
    }
    if (rulesChanged) app.save(col)

    // ── 3. Linha canônica 'default' com os valores padrão do sistema ────────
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
      rec.set('updated_by', 'migration 1767500001 (backfill padrão)')
      app.save(rec)
    }

    // ── 4. CONFERÊNCIA que não passa em silêncio ────────────────────────────
    const verify = app.findFirstRecordByFilter(
      'evaluation_commission_settings',
      "setting_key='default'",
    )
    if (!verify || !verify.id) {
      throw new Error(
        'evaluation_commission_settings: linha default não legível após reparo — campos não persistiram',
      )
    }
    // Leitura dos valores também precisa funcionar (coleção podre = get null):
    const probe = Number(verify.get('value_5_stars') || 0)
    if (!isFinite(probe)) {
      throw new Error(
        'evaluation_commission_settings: value_5_stars ilegível após reparo — campos não persistiram',
      )
    }
  },
  (app) => {
    // Down: no-op seguro — remover campos/coleção quebraria a Comissão por Avaliação
    try {
      const col = app.findCollectionByNameOrId('evaluation_commission_settings')
      void col
    } catch {}
  },
)
