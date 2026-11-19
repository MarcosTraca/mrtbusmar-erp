/**
 * 0.0.849 — REPARO: juros e mora não aparecem no contas a receber / recibo.
 * Causa real (logs de produção 2026-11-19): a coleção `finance_fees_settings`
 * chegou ao ambiente publicada SEM campos e SEM regras de API — as requisições
 * do navegador falhavam com 403 ("Only superusers can perform this action") e
 * 400 no filtro setting_key='default'. E `finance_entries` estava sem o campo
 * `apply_fees` (migrações 1750100064/1750100065 não aplicadas por completo).
 * Esta migração idempotente GARANTE o estado final correto nos dois objetos:
 * 1. finance_fees_settings com os 4 campos e regras liberadas para autenticados;
 * 2. linha canônica setting_key='default' (multa 2%, juros 1% a.m.);
 * 3. finance_entries.apply_fees (bool) com backfill true.
 * Segura em banco vazio e em banco já corrigido (no-op).
 */
migrate(
  (app) => {
    // ---- 1. Coleção finance_fees_settings: criar ou completar ----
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
          new TextField({ name: 'setting_key', max: 50, required: true }),
          new NumberField({ name: 'multa_percent', onlyInt: false, min: 0, max: 100 }),
          new NumberField({ name: 'juros_percent_month', onlyInt: false, min: 0, max: 100 }),
          new TextField({ name: 'updated_by', max: 200 }),
        ],
      })
      app.save(col)
    } else {
      // Garante campo a campo (coleção pode existir vazia, como na produção)
      let dirty = false
      const ensureField = (name, make) => {
        try {
          col.fields.getByName(name)
        } catch {
          col.fields.add(make())
          dirty = true
        }
      }
      ensureField(
        'setting_key',
        () => new TextField({ name: 'setting_key', max: 50, required: true }),
      )
      ensureField(
        'multa_percent',
        () => new NumberField({ name: 'multa_percent', onlyInt: false, min: 0, max: 100 }),
      )
      ensureField(
        'juros_percent_month',
        () => new NumberField({ name: 'juros_percent_month', onlyInt: false, min: 0, max: 100 }),
      )
      ensureField('updated_by', () => new TextField({ name: 'updated_by', max: 200 }))
      // Regras de API: null = só superusuário (era a causa do 403). '' = qualquer
      // usuário autenticado lê/grava — a tela de edição é protegida no front (admin).
      if (
        col.listRule === null ||
        col.viewRule === null ||
        col.createRule === null ||
        col.updateRule === null ||
        col.deleteRule === null
      ) {
        col.listRule = ''
        col.viewRule = ''
        col.createRule = ''
        col.updateRule = ''
        col.deleteRule = ''
        dirty = true
      }
      if (dirty) app.save(col)
    }

    // ---- 2. Linha canônica 'default' ----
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

    // ---- 3. finance_entries.apply_fees + backfill ----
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
    // Sem filtro no campo novo (parser pode não conhecê-lo): varre tudo e grava
    // true somente onde o valor está ausente — idempotente.
    const records = app.findRecordsByFilter('finance_entries', '', '', 0, 0)
    for (const rec of records) {
      if (rec.get('apply_fees') === undefined || rec.get('apply_fees') === null) {
        rec.set('apply_fees', true)
        app.save(rec)
      }
    }
  },
  (app) => {
    // down: no-op seguro — remover campos/coleção quebraria o cálculo de juros
    const col = app.findCollectionByNameOrId('finance_fees_settings')
    void col
  },
)
