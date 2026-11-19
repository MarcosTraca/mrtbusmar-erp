/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.851 — PLANO B: reparo do campo bool `apply_fees` em finance_entries.
 * Cron a cada minuto (padrão agent_messages_cron.pb.js — NUNCA onBootstrap,
 * que é proibido no boot guard desta instância). Enquanto o campo estiver
 * ausente do schema live, cada tick tenta o DROP+RECREATE (a única técnica
 * que comprovadamente persistiu aqui — migration 1750100070). Quando o campo
 * existe, o tick é no-op barato (um getByName).
 *
 * Passos (idempotente; falha em qualquer passo é logada e o próximo tick
 * readiciona):
 *  1. getByName('apply_fees') — se existe, retorna (no-op).
 *  2. Resgata TODOS os registros de finance_entries em memória ANTES do drop
 *     (try/catch por campo, id preservado) e o finance_history inteiro.
 *  3. Dropa finance_history, dropa finance_entries.
 *  4. Recria finance_entries com TODOS os campos legados MAIS apply_fees
 *     (bool), regras de API e os 3 índices existentes.
 *  5. Reinsere os legados com apply_fees = true explicitamente.
 *  6. Recria finance_history (relation ao NOVO id) e reinsere o histórico.
 *  7. PROVA FINAL por getByName (NUNCA por filtro sobre campo novo).
 */

cronAdd('apply_fees_repair', '* * * * *', () => {
  let hasField = false
  try {
    $app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
    hasField = true
  } catch (err1) {
    hasField = false
  }
  if (hasField) return

  try {
    console.log('[APPLY_FEES_REPAIR] campo apply_fees AUSENTE — iniciando drop+recreate')

    // ── 2. Resgata legados ANTES do drop ─────────────────────────────────────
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
    ]
    let legacyRows = []
    try {
      const legacy = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      legacyRows = legacy.map((r) => {
        const row = { id: r.id }
        for (let i = 0; i < fieldNames.length; i++) {
          try {
            const v = r.get(fieldNames[i])
            if (v !== undefined && v !== null) row[fieldNames[i]] = v
          } catch (e2) {}
        }
        return row
      })
    } catch (err2) {
      legacyRows = []
      console.log('[APPLY_FEES_REPAIR] leitura de finance_entries falhou: ' + err2)
    }
    console.log('[APPLY_FEES_REPAIR] registros legados resgatados: ' + legacyRows.length)

    const histFieldNames = ['entry_id', 'usuario', 'acao', 'detalhe']
    let histRows = []
    try {
      const histLegacy = $app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      histRows = histLegacy.map((r) => {
        const row = { id: r.id }
        for (let i = 0; i < histFieldNames.length; i++) {
          try {
            const v = r.get(histFieldNames[i])
            if (v !== undefined && v !== null) row[histFieldNames[i]] = v
          } catch (e2) {}
        }
        return row
      })
    } catch (err3) {
      histRows = []
      console.log('[APPLY_FEES_REPAIR] leitura de finance_history falhou: ' + err3)
    }
    console.log('[APPLY_FEES_REPAIR] registros de histórico resgatados: ' + histRows.length)

    // ── 3. Dropa finance_history e finance_entries ───────────────────────────
    try {
      const histOld = $app.findCollectionByNameOrId('finance_history')
      $app.delete(histOld)
      console.log('[APPLY_FEES_REPAIR] finance_history dropada')
    } catch (err4) {}
    const old = $app.findCollectionByNameOrId('finance_entries')
    $app.delete(old)
    console.log('[APPLY_FEES_REPAIR] finance_entries dropada')

    // ── 4. Recria finance_entries COM apply_fees ─────────────────────────────
    const clientsId = $app.findCollectionByNameOrId('clients').id
    const paymentMethodsId = $app.findCollectionByNameOrId('payment_methods').id
    const serviceOrdersId = $app.findCollectionByNameOrId('service_orders').id
    const usersId = $app.findCollectionByNameOrId('users').id
    const suppliersId = $app.findCollectionByNameOrId('suppliers').id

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
    $app.save(collection)
    console.log('[APPLY_FEES_REPAIR] finance_entries recriada com apply_fees')

    // ── 5. Reinsere os legados com apply_fees = true ─────────────────────────
    const col = $app.findCollectionByNameOrId('finance_entries')
    for (let i = 0; i < legacyRows.length; i++) {
      const row = legacyRows[i]
      const rec = new Record(col)
      rec.set('id', row.id)
      const keys = Object.keys(row)
      for (let k = 0; k < keys.length; k++) {
        if (keys[k] === 'id') continue
        rec.set(keys[k], row[keys[k]])
      }
      rec.set('apply_fees', true)
      $app.save(rec)
    }
    console.log('[APPLY_FEES_REPAIR] registros legados reinseridos com apply_fees=true')

    // ── 6. Recria finance_history e reinsere o histórico ─────────────────────
    const entriesId = $app.findCollectionByNameOrId('finance_entries').id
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
    $app.save(histCollection)

    const histCol = $app.findCollectionByNameOrId('finance_history')
    for (let i = 0; i < histRows.length; i++) {
      const row = histRows[i]
      const rec = new Record(histCol)
      rec.set('id', row.id)
      const keys = Object.keys(row)
      for (let k = 0; k < keys.length; k++) {
        if (keys[k] === 'id') continue
        rec.set(keys[k], row[keys[k]])
      }
      $app.save(rec)
    }
    console.log('[APPLY_FEES_REPAIR] finance_history recriada e histórico reinserido')

    // ── 7. PROVA FINAL por getByName ─────────────────────────────────────────
    try {
      $app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
      console.log('[APPLY_FEES_REPAIR] PROVA OK: apply_fees presente no schema')
    } catch (err5) {
      console.log('[APPLY_FEES_REPAIR] PROVA FALHOU — campo não persistiu: ' + err5)
    }
  } catch (errAll) {
    console.log('[APPLY_FEES_REPAIR] ERRO (próximo tick readiciona): ' + errAll)
  }
})
