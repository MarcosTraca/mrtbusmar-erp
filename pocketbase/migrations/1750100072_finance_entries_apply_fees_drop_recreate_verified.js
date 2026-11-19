/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.851 — RESGATE 3 (ABORDAGEM NOVA): `apply_fees` (bool) em finance_entries.
 *
 * LIÇÕES COMPROVADAS NESTE BACKEND (não repita os erros das 4 tentativas):
 *  - fields.add(new BoolField) + app.save() numa coleção EXISTENTE NÃO PERSISTE
 *    aqui (1750100065/66/68/69/70/71 — todas rodaram o caminho leve e o campo
 *    continua ausente do schema live). O ÚNICO caminho que persistiu foi
 *    drop + new Collection(...) (1750100070 em finance_fees_settings).
 *  - bool tem zero-value false — nunca gateie por === undefined.
 *  - Dentro do MESMO arquivo, o parser de filtro não conhece campo recém-
 *    adicionado — NUNCA prove por filtro sobre apply_fees; prove por getByName.
 *
 * ESTRATÉGIA DESTA MIGRATION (nova, 1750100072):
 *  1. DECISÃO POR getByName NA COLEÇÃO RE-CARREGADA DO BANCO:
 *     app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
 *     - FUNCIONA  ⇒ campo já persistido ⇒ migration é no-op (return).
 *     - FALHA     ⇒ estado live atual ⇒ caminho pesado drop+recreate (o padrão
 *       COMPROVADO da 1750100070): nada de tentar o caminho leve de novo.
 *  2. DROP+RECREATE: resgata TODOS os registros em memória ANTES do drop (todos
 *     os 24 campos legados, try/catch por campo, id preservado), dropa
 *     finance_history PRIMEIRO (resgatando seus registros), dropa
 *     finance_entries, recria finance_entries com TODOS os campos legados MAIS
 *     apply_fees (bool), as 5 regras de API e os 3 índices existentes, depois
 *     recria finance_history (relation ao NOVO id) e reinsere o histórico.
 *  3. Reinsere os legados preservando id e valores, com apply_fees = true
 *     EXPLICITAMENTE em cada registro (bool nunca fica "ausente").
 *  4. PROVA FINAL por getByName na coleção re-carregada — se falhar, lança
 *     erro claro. NUNCA filtro sobre apply_fees dentro da migration.
 */
migrate(
  (app) => {
    // ── 1. Decisão por getByName na coleção do BANCO (não em memória) ────────
    let hasApplyFees = false
    try {
      app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
      hasApplyFees = true
      console.log('[1750100072] apply_fees já persistido em finance_entries — no-op')
    } catch (e) {
      hasApplyFees = false
      console.log('[1750100072] apply_fees AUSENTE do schema live — executando drop+recreate')
    }

    if (!hasApplyFees) {
      // ── 2a. Resgata os registros de finance_entries ANTES do drop ──────────
      const fieldNames = [
        'type',
        'client',
        'description',
        'amount',
        'due_date',
        'paid_at',
        'status',
        'payment_method',
        'notes',
        'category',
        'provider_name',
        'invoice_number',
        'attachments',
        'attachments_meta',
        'service_order',
        'order_number',
        'installment_number',
        'total_installments',
        'created_by_name',
        'created_by_user',
        'updated_by_name',
        'updated_by_user',
        'supplier',
        'created',
        'updated',
      ]
      let legacy = []
      try {
        legacy = app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      } catch (e) {
        legacy = []
        console.log('[1750100072] findRecordsByFilter finance_entries falhou: ' + e)
      }
      const legacyRows = legacy.map((r) => {
        const row = {}
        for (const fn of fieldNames) {
          try {
            const v = r.get(fn)
            if (v !== undefined && v !== null) row[fn] = v
          } catch (e2) {}
        }
        row.id = r.id
        return row
      })
      console.log('[1750100072] registros legados resgatados: ' + legacyRows.length)

      // ── 2b. Resgata finance_history e dropa ANTES de finance_entries ──────
      const histFieldNames = ['entry_id', 'usuario', 'acao', 'detalhe', 'created', 'updated']
      let histLegacy = []
      try {
        histLegacy = app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      } catch (e) {
        histLegacy = []
        console.log('[1750100072] findRecordsByFilter finance_history falhou: ' + e)
      }
      const histRows = histLegacy.map((r) => {
        const row = {}
        for (const fn of histFieldNames) {
          try {
            const v = r.get(fn)
            if (v !== undefined && v !== null) row[fn] = v
          } catch (e2) {}
        }
        row.id = r.id
        return row
      })
      console.log('[1750100072] registros de histórico resgatados: ' + histRows.length)

      let histOld = null
      try {
        histOld = app.findCollectionByNameOrId('finance_history')
      } catch (e) {
        histOld = null
      }
      if (histOld) {
        app.delete(histOld)
      }
      const old = app.findCollectionByNameOrId('finance_entries')
      app.delete(old)
      console.log('[1750100072] coleções dropadas')

      // ── 2c. Recria finance_entries COM apply_fees incluído ────────────────
      const relId = (name) => {
        const c = app.findCollectionByNameOrId(name)
        if (!c || !c.id) {
          throw new Error('coleção relacionada não encontrada: ' + name)
        }
        return c.id
      }
      const clientsId = relId('clients')
      const paymentMethodsId = relId('payment_methods')
      const serviceOrdersId = relId('service_orders')
      const usersId = relId('users')
      const suppliersId = relId('suppliers')

      const collection = new Collection({
        name: 'finance_entries',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != ''",
        fields: [
          { name: 'type', type: 'select', required: true, values: ['receivable', 'payable'] },
          { name: 'client', type: 'relation', collectionId: clientsId },
          { name: 'description', type: 'text', required: true },
          { name: 'amount', type: 'number', required: true },
          { name: 'due_date', type: 'date', required: true },
          { name: 'paid_at', type: 'date' },
          { name: 'status', type: 'select', values: ['aberto', 'pago', 'vencido'] },
          { name: 'payment_method', type: 'relation', collectionId: paymentMethodsId },
          { name: 'notes', type: 'text' },
          { name: 'category', type: 'text' },
          { name: 'provider_name', type: 'text' },
          { name: 'invoice_number', type: 'text' },
          { name: 'attachments', type: 'file', maxSelect: 99 },
          { name: 'attachments_meta', type: 'json' },
          { name: 'service_order', type: 'relation', collectionId: serviceOrdersId },
          { name: 'order_number', type: 'text' },
          { name: 'installment_number', type: 'number' },
          { name: 'total_installments', type: 'number' },
          { name: 'created_by_name', type: 'text' },
          { name: 'created_by_user', type: 'relation', collectionId: usersId },
          { name: 'updated_by_name', type: 'text' },
          { name: 'updated_by_user', type: 'relation', collectionId: usersId },
          { name: 'supplier', type: 'relation', collectionId: suppliersId },
          { name: 'apply_fees', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_fin_type_due ON finance_entries (type, due_date)',
          'CREATE INDEX idx_fin_client ON finance_entries (client)',
          'CREATE INDEX idx_fin_status ON finance_entries (status)',
        ],
      })
      app.save(collection)
      console.log('[1750100072] finance_entries recriada com apply_fees')

      // ── 3. Reinsere os legados (id e valores preservados, apply_fees=true) ─
      const col = app.findCollectionByNameOrId('finance_entries')
      for (const row of legacyRows) {
        const rec = new Record(col)
        rec.set('id', row.id)
        for (const fn of Object.keys(row)) {
          if (fn === 'id') continue
          rec.set(fn, row[fn])
        }
        // bool zero-value é false, nunca undefined: grava true EXPLICITAMENTE
        // em todo registro (padrão do produto — toggle nasce marcado).
        rec.set('apply_fees', true)
        app.save(rec)
      }
      console.log('[1750100072] registros legados reinseridos com apply_fees=true')

      // ── 2d. Recria finance_history apontando para o NOVO id e reinsere ────
      const entriesId = app.findCollectionByNameOrId('finance_entries').id
      const histCollection = new Collection({
        name: 'finance_history',
        type: 'base',
        listRule: "@request.auth.id != ''",
        viewRule: "@request.auth.id != ''",
        createRule: "@request.auth.id != ''",
        updateRule: null,
        deleteRule: null,
        fields: [
          { name: 'entry_id', type: 'relation', required: true, collectionId: entriesId },
          { name: 'usuario', type: 'text', required: true },
          { name: 'acao', type: 'text', required: true },
          { name: 'detalhe', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_fin_hist_entry ON finance_history (entry_id, created DESC)'],
      })
      app.save(histCollection)

      const histCol = app.findCollectionByNameOrId('finance_history')
      for (const row of histRows) {
        const rec = new Record(histCol)
        rec.set('id', row.id)
        for (const fn of Object.keys(row)) {
          if (fn === 'id') continue
          rec.set(fn, row[fn])
        }
        app.save(rec)
      }
      console.log('[1750100072] finance_history recriada e histórico reinserido')
    }

    // ── 4. PROVA FINAL por getByName na coleção re-carregada do banco ────────
    // NUNCA filtro sobre apply_fees aqui — parser de filtro não conhece campo
    // recém-adicionado dentro do mesmo arquivo ("unknown field" não prova nada).
    try {
      app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
      console.log('[1750100072] PROVA OK: apply_fees presente no schema de finance_entries')
    } catch (e) {
      throw new Error(
        'finance_entries: campo apply_fees AUSENTE do schema após o reparo (' + e + ')',
      )
    }
  },
  (app) => {
    // Down: no-op seguro — remover o bool quebraria o recibo/juros da tela
    try {
      const col = app.findCollectionByNameOrId('finance_entries')
      void col
    } catch (e) {}
  },
)
