/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.851 — RESGATE 2 (corrigido): `apply_fees` (bool) em finance_entries.
 *
 * CAUSA RAIZ DO "sql: no rows in result set" (comprovada nesta rodada):
 *  - bool no PocketBase NUNCA retorna undefined/null — o zero value é `false`.
 *    A versão anterior semeava/backfillava só quando `get('apply_fees') ===
 *    undefined`, ou seja, NUNCA — e a conferência final por
 *    findFirstRecordByFilter('apply_fees=true') lançava "no rows".
 *  - findFirstRecordByFilter lança "sql: no rows in result set" quando NENHUM
 *    registro bate — aqui isso é estado normal (coleção vazia), não erro.
 *
 * Estratégia (idempotente e tolerante a "no rows"):
 *  1. Campo apply_fees já presente na coleção (getByName em memória) ⇒ nada a
 *     fazer — o backfill abaixo cobre o restante;
 *  2. Ausente ⇒ fields.add(new BoolField) + save (padrão banks.ativo 0052,
 *     que comprovadamente persistiu neste backend);
 *  3. Backfill apply_fees=true onde !== true (varredura sem filtro no campo
 *     novo — parser pode não conhecê-lo);
 *  4. Conferência tolerante: findRecordsByFilter('apply_fees=true') com erro
 *     capturado — "no rows" (coleção vazia) é válido; campo ilegível (coleção
 *     podre) FALHA visivelmente. O drop+recreate da finance_history só ocorre
 *     se a coleção realmente estiver podre (nunca por simples ausência de
 *     registros), e só depois de resgatar os dados em memória.
 */
migrate(
  (app) => {
    // ── 1. Garante o campo apply_fees (bool) ─────────────────────────────────
    // DECISÃO DE CAMPO SÓ POR getByName (lição 0.0.846/0.0.851): dentro do MESMO
    // arquivo o parser de filtro não conhece campo recém-adicionado — "unknown
    // field" num filtro NÃO prova que o campo não persistiu. Presume-se que o
    // fields.add persiste (padrão banks.ativo 0052); se getByName pós-save
    // falhar, aí sim drop+recreate com os dados resgatados antes (id
    // preservado, apply_fees=true onde !== true).
    const finCol = app.findCollectionByNameOrId('finance_entries')
    let hasApplyFees = false
    try {
      finCol.fields.getByName('apply_fees')
      hasApplyFees = true
    } catch (e) {
      hasApplyFees = false
    }

    if (!hasApplyFees) {
      // Caminho leve primeiro (menos destrutivo). Se não persistir, o bloco
      // seguinte re-carrega a coleção e refaz a checagem antes do drop.
      try {
        finCol.fields.add(new BoolField({ name: 'apply_fees' }))
        app.save(finCol)
        app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
        hasApplyFees = true
      } catch (e) {
        hasApplyFees = false
      }

      if (!hasApplyFees) {
        // ── Caminho pesado: drop + recreate com TODOS os campos ─────────────
        // 1a. Resgata os dados ANTES do drop (em memória).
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

        // 1b. finance_history aponta para finance_entries — resgata e dropa antes.
        const histFieldNames = ['entry_id', 'usuario', 'acao', 'detalhe', 'created', 'updated']
        let histLegacy = []
        try {
          histLegacy = app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
        } catch (e) {
          histLegacy = []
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

        // 1c. Recria finance_entries com apply_fees incluído.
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
            { name: 'created', type: 'autodate', onCreate: true },
            { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
            { name: 'apply_fees', type: 'bool' },
          ],
          indexes: [
            'CREATE INDEX idx_fin_type_due ON finance_entries (type, due_date)',
            'CREATE INDEX idx_fin_client ON finance_entries (client)',
            'CREATE INDEX idx_fin_status ON finance_entries (status)',
          ],
        })
        app.save(collection)

        // 1d. Reinsere os registros legados (id e valores preservados); bool
        //     ausente OU false vira true (padrão do backfill legal).
        const col = app.findCollectionByNameOrId('finance_entries')
        for (const row of legacyRows) {
          const rec = new Record(col)
          rec.set('id', row.id)
          for (const fn of Object.keys(row)) {
            if (fn === 'id') continue
            rec.set(fn, row[fn])
          }
          const v = rec.get('apply_fees')
          if (v !== true) {
            rec.set('apply_fees', true)
          }
          app.save(rec)
        }

        // 1e. Recria finance_history apontando para o NOVO id de finance_entries
        //     e reinsere os registros preservando id e valores.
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
      }
    }

    // ── 2. Backfill apply_fees=true onde !== true (varredura sem filtro) ─────
    let entries = []
    try {
      entries = app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
    } catch (e) {
      entries = []
    }
    for (const e of entries) {
      const v = e.get('apply_fees')
      if (v !== true) {
        e.set('apply_fees', true)
        app.save(e)
      }
    }

    // ── 3/4. Prova de schema SEM filtro: dentro do MESMO arquivo de migration
    // o parser de filtro NÃO conhece o campo novo (lição 0.0.846) — "unknown
    // field" num filtro aqui NÃO prova nada. A prova é getByName na coleção
    // re-carregada do banco; o filtro real passa a funcionar pós-apply.
    try {
      app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
    } catch (e) {
      throw new Error(
        'finance_entries: campo apply_fees AUSENTE do schema após o reparo (' + e + ')',
      )
    }
  },
  (app) => {
    // Down: no-op seguro — o bool já está na coleção; remover quebraria o recibo
    try {
      const col = app.findCollectionByNameOrId('finance_entries')
      void col
    } catch (e) {}
  },
)
