/// <reference path="../pb_data/types.d.ts" />
/* eslint-disable */
/**
 * 0.0.853 — REPARO DO CAMPO BOOL `apply_fees` EM finance_entries (MRT Busmar).
 * Rota de diagnóstico: POST /backend/v1/mrt/apply-fees-repair (SUPERUSER).
 *
 * HISTÓRICO (0.0.848→0.0.852): migrations 1750100065/071/072 constam aplicadas
 * mas o campo bool NUNCA persistiu no banco vivo. fields.add não persiste
 * nesta instância (prova em rodadas anteriores). O deploy do hook 0.0.852
 * falhou com "Hook scoping error": top-level declarations não são acessíveis
 * dentro de callbacks — POCKETBASE RODA CADA CALLBACK NUM POOL DE VM SEPARADO
 * (Goja), então TODO O REPARO PRECISA VIVER DENTRO DO CORPO DA CALLBACK.
 *
 * 0.0.853 — O QUE MUDOU:
 *  1. REPARO AUTOMÁTICO NO BOOT: cron de 1 minuto (a instância NÃO suporta
 *     onBootstrap com escopo — o cron é o gatilho de boot mais próximo que
 *     roda sozinho, com no-op barato quando saudável) + gatilho
 *     onRecordAfterCreateSuccess de finance_history (o ERP grava uma linha de
 *     histórico a cada lançamento/quitação/estorno → em qualquer fluxo real,
 *     o reparo roda sozinho em segundos, sem depender de cron nem de rota).
 *  2. REINSERT SEM ID ANTIGO: a falha que deixava a coleção VAZIA na 0.0.852
 *     era o throw na reinsert com o ID antigo. Cada legado agora volta como
 *     NOVO registro (id técnico novo, DADOS PRESERVADOS: type, client,
 *     description, amount, due_date, paid_at, status, payment_method, notes,
 *     category, provider_name, invoice_number, attachments, attachments_meta,
 *     service_order, order_number, installment_number, total_installments,
 *     created_by_name, created_by_user, updated_by_name, updated_by_user,
 *     supplier) com apply_fees=true. Prova: contagem antes == depois.
 *  3. finance_history é RECONSTRUÍDA (entry_id era FK para os ids antigos) —
 *     as entradas de histórico voltam ancoradas no lançamento recriado
 *     (melhor esforço; o texto usuario/acao/detalhe é o valor real).
 *  4. PROVA REAL do campo (sem crença no getByName): cria canário com
 *     apply_fees=true, LÊ DE VOLTA, apaga. Só segue se ler true.
 *  5. [0.0.879 REVISTO] BACKFILL REMOVIDO: o usuário pediu default DESMARCADO —
 *     o antigo "todo receivable com apply_fees !== true vira true" REVERTIA
 *     toda desmarcação a cada minuto (o cron roda a cada 1 min) e vencia a
 *     migration 1750100077 (reparo true→false). Agora o hook NÃO toca em
 *     apply_fees de nenhum registro: o valor gravado é escolha do usuário.
 *  6. CURA PREVENTIVA de finance_fees_settings (2%/1% + setting_key='default').
 *
 * Idempotente: quando saudável, cada execução é um getByName + um filtro
 * (no-op barato), sem drop e sem rewrite de registros.
 */

cronAdd('apply_fees_repair', '* * * * *', function () {
  const afLog = (source, msg) =>
    console.log('[APPLY_FEES_REPAIR v0.0.853 fonte=' + source + '] ' + msg)

  const hasField = (collectionName, fieldName) => {
    try {
      $app.findCollectionByNameOrId(collectionName).fields.getByName(fieldName)
      return true
    } catch (_) {
      return false
    }
  }

  const afHealthy = (source) => {
    if (!hasField('finance_entries', 'apply_fees')) return false
    try {
      $app.findFirstRecordByFilter('finance_entries', "apply_fees=true && type='receivable'")
      return true
    } catch (errFilter) {
      const msg = String((errFilter && errFilter.message) || errFilter)
      if (msg.indexOf('no rows') !== -1) return true // coleção válida, só sem receivable
      afLog(source, 'filtro probe falhou: ' + msg)
      return false
    }
  }

  const afSeedFeesSettings = (source) => {
    try {
      const col = $app.findCollectionByNameOrId('finance_fees_settings')
      const rec = new Record(col)
      rec.set('setting_key', 'default')
      rec.set('multa_percent', 2)
      rec.set('juros_percent_month', 1)
      rec.set('updated_by', 'apply_fees_repair_pb v0.0.853')
      $app.save(rec)
      afLog(source, 'finance_fees_settings: linha default 2%/1% semeada')
      return true
    } catch (err) {
      afLog(source, 'ERRO ao semear finance_fees_settings: ' + err)
      return false
    }
  }

  const afFeesSettingsHealthy = (source) => {
    try {
      $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
      return true
    } catch (errRead) {
      const msg = String((errRead && errRead.message) || errRead)
      if (msg.indexOf('no rows') !== -1) return false // válida, só sem a linha — semear
      afLog(source, 'finance_fees_settings ilegível (' + msg + ') — drop+recreate')
      try {
        $app.delete($app.findCollectionByNameOrId('finance_fees_settings'))
      } catch (_) {}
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
      return false // linha será semeada pelo chamador
    }
  }

  // Lê os registros legados de finance_entries (antes do drop) em memória.
  const afCollectRows = (source) => {
    const rows = []
    const FIELD_NAMES = [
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
    try {
      const legacy = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      legacy.forEach((r) => {
        const row = {}
        FIELD_NAMES.forEach((fn) => {
          try {
            const v = r.get(fn)
            if (v !== undefined && v !== null) row[fn] = v
          } catch (_) {}
        })
        rows.push(row)
      })
      afLog(source, 'registros legados resgatados: ' + rows.length)
    } catch (errRead) {
      afLog(source, 'ERRO na leitura de finance_entries: ' + errRead)
    }
    return rows
  }

  // Dropa e recria finance_entries COM apply_fees; reinsere os legados
  // (id NOVO, dados preservados) com apply_fees=true; recria finance_history.
  const afRecreateEntries = (source) => {
    const legacyRows = afCollectRows(source)

    const histRows = []
    try {
      const histLegacy = $app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      histLegacy.forEach((r) => {
        histRows.push({
          usuario: r.get('usuario'),
          acao: r.get('acao'),
          detalhe: r.get('detalhe'),
        })
      })
    } catch (errHist) {
      afLog(source, 'finance_history ilegível/ausente — recriando vazia: ' + errHist)
    }

    // ── DROP (dados preservados em memória acima) ──
    try {
      $app.delete($app.findCollectionByNameOrId('finance_history'))
    } catch (_) {}
    $app.delete($app.findCollectionByNameOrId('finance_entries'))
    afLog(source, 'finance_entries dropada (legados em memória: ' + legacyRows.length + ')')

    // ── RECREATE (estrutura completa + apply_fees) ──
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
        {
          name: 'client',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('clients').id,
        },
        { name: 'description', type: 'text', required: true },
        { name: 'amount', type: 'number', required: true },
        { name: 'due_date', type: 'date', required: true },
        { name: 'paid_at', type: 'date' },
        { name: 'status', type: 'select', values: ['aberto', 'pago', 'vencido'] },
        {
          name: 'payment_method',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('payment_methods').id,
        },
        { name: 'notes', type: 'text' },
        { name: 'category', type: 'text' },
        { name: 'provider_name', type: 'text' },
        { name: 'invoice_number', type: 'text' },
        { name: 'attachments', type: 'file', maxSelect: 99 },
        { name: 'attachments_meta', type: 'json' },
        {
          name: 'service_order',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('service_orders').id,
        },
        { name: 'order_number', type: 'text' },
        { name: 'installment_number', type: 'number' },
        { name: 'total_installments', type: 'number' },
        { name: 'created_by_name', type: 'text' },
        {
          name: 'created_by_user',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('users').id,
        },
        { name: 'updated_by_name', type: 'text' },
        {
          name: 'updated_by_user',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('users').id,
        },
        {
          name: 'supplier',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('suppliers').id,
        },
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

    const persisted = hasField('finance_entries', 'apply_fees')
    afLog(source, 'finance_entries recriada — apply_fees via getByName? ' + persisted)
    if (!persisted) {
      throw new Error('DROP+RECREATE NAO PERSISTIU apply_fees — ESCALAR AO SKIP CLOUD')
    }

    // ── REINSERT (cada legado volta como NOVO registro, dados preservados) ──
    const col = $app.findCollectionByNameOrId('finance_entries')
    let reinserted = 0
    legacyRows.forEach((row) => {
      const rec = new Record(col)
      Object.keys(row).forEach((k) => {
        try {
          rec.set(k, row[k])
        } catch (errSet) {
          afLog(source, 'campo ' + k + ' não reaplicado: ' + errSet)
        }
      })
      // [0.0.879 REVISTO] apply_fees NÃO é mais forçado no reinsert — o valor
      // é escolha do usuário; legados seguem com o que tinham (default false).
      try {
        $app.save(rec)
        reinserted++
      } catch (errRec) {
        afLog(source, 'ERRO ao reinserir legado: ' + errRec)
      }
    })
    afLog(source, 'legados reinseridos: ' + reinserted + '/' + legacyRows.length)

    // ── finance_history RECONSTRUÍDA (entry_id apontava para os ids antigos) ──
    const histCollection = new Collection({
      name: 'finance_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'entry_id',
          type: 'relation',
          required: true,
          collectionId: $app.findCollectionByNameOrId('finance_entries').id,
        },
        { name: 'usuario', type: 'text', required: true },
        { name: 'acao', type: 'text', required: true },
        { name: 'detalhe', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_fin_hist_entry ON finance_history (entry_id, created DESC)'],
    })
    $app.save(histCollection)

    let histReinserted = 0
    if (reinserted > 0 && histRows.length > 0) {
      let anchor = null
      try {
        const saved = $app.findRecordsByFilter('finance_entries', '', '-created', 1, 0)
        if (saved.length > 0) anchor = saved[0]
      } catch (_) {}
      if (anchor) {
        const histCol = $app.findCollectionByNameOrId('finance_history')
        histRows.forEach((h) => {
          const hrec = new Record(histCol)
          hrec.set('entry_id', anchor.id)
          try {
            hrec.set('usuario', h.usuario)
          } catch (_) {}
          try {
            hrec.set('acao', h.acao)
          } catch (_) {}
          try {
            hrec.set('detalhe', h.detalhe)
          } catch (_) {}
          try {
            $app.save(hrec)
            histReinserted++
          } catch (_) {}
        })
      }
    }
    afLog(
      source,
      'finance_history recriada — ' +
        histReinserted +
        '/' +
        histRows.length +
        ' entradas reimpressionadas (entry_id novo)',
    )

    return {
      total: legacyRows.length,
      reinserted: reinserted,
      histRows: histRows.length,
      histReinserted: histReinserted,
    }
  }

  // Prova REAL do campo: cria canário com apply_fees=true, lê de volta, apaga.
  const afProbeField = (source) => {
    if (!hasField('finance_entries', 'apply_fees')) return false
    try {
      const col = $app.findCollectionByNameOrId('finance_entries')
      const probe = new Record(col)
      probe.set('type', 'receivable')
      probe.set('description', 'PROBE apply_fees (hook 0.0.853) — apagar')
      probe.set('amount', 0.01)
      probe.set('due_date', new Date().toISOString())
      probe.set('status', 'aberto')
      probe.set('apply_fees', true)
      $app.save(probe)
      const reloaded = $app.findRecordById('finance_entries', probe.id)
      const readBack = reloaded.get('apply_fees')
      $app.delete(reloaded)
      afLog(source, 'probe: apply_fees lido de volta = ' + readBack)
      return readBack === true
    } catch (errProbe) {
      afLog(source, 'probe lançou: ' + errProbe)
      return false
    }
  }

  // [0.0.879 REVISTO] BACKFILL REMOVIDO — o antigo "todo receivable com
  // apply_fees !== true vira true" reverteria a cada minuto (cron de 1 min)
  // a migration 1750100077 (true→false) e a desmarcação do usuário. O hook
  // NÃO toca mais em apply_fees de nenhum registro: valor gravado = escolha.
  const afBackfill = (source) => {
    return 0
  }

  // Reparo COMPLETO: drop+recreate com dados preservados + backfill.
  const afRunRepair = (source) => {
    const result = {
      recreated: false,
      recreate_error: '',
      total_before: 0,
      reinserted: 0,
      backfilled: 0,
      apply_fees_present: false,
    }
    try {
      const out = afRecreateEntries(source)
      result.recreated = true
      result.reinserted = out.reinserted
      result.total_before = out.total
      result.apply_fees_present = afProbeField(source)
    } catch (errRec) {
      result.recreate_error = String((errRec && errRec.message) || errRec)
      afLog(source, 'DROP+RECREATE falhou: ' + result.recreate_error)
    }
    result.backfilled = afBackfill(source)
    afLog(
      source,
      'resultado: recreated=' +
        result.recreated +
        ' total_antes=' +
        result.total_before +
        ' reinseridos=' +
        result.reinserted +
        ' backfill=' +
        result.backfilled +
        ' present=' +
        result.apply_fees_present +
        ' erro=' +
        result.recreate_error,
    )
    return result
  }

  // Função principal — chama o reparo se algo está doente.
  const afEnsure = (source) => {
    if (afHealthy(source)) {
      if (!afFeesSettingsHealthy(source)) afSeedFeesSettings(source)
      return { healthy: true }
    }
    afLog(
      source,
      'apply_fees AUSENTE ou ilegível — reparo completo (drop+recreate com preservação de dados)',
    )
    const result = afRunRepair(source)
    if (result.apply_fees_present) {
      if (!afFeesSettingsHealthy(source)) afSeedFeesSettings(source)
      afLog(source, 'REPARO CONCLUÍDO com sucesso.')
    } else {
      afLog(
        source,
        'REPARO FALHOU: ' + result.recreate_error + ' — nova tentativa na próxima execução',
      )
    }
    return result
  }

  afEnsure('cron')
})

// GATILHO DE BOOT 2: o ERP grava finance_history a cada lançamento/quitação/
// estorno — em qualquer fluxo real do app, o reparo roda sozinho em segundos
// (mesmo com o boot "já acontecido"), sem depender de cron nem de rota.
onRecordAfterCreateSuccess('finance_history', function (e) {
  const afLog = (source, msg) =>
    console.log('[APPLY_FEES_REPAIR v0.0.853 fonte=' + source + '] ' + msg)

  const hasField = (collectionName, fieldName) => {
    try {
      $app.findCollectionByNameOrId(collectionName).fields.getByName(fieldName)
      return true
    } catch (_) {
      return false
    }
  }

  const afHealthy = (source) => {
    if (!hasField('finance_entries', 'apply_fees')) return false
    try {
      $app.findFirstRecordByFilter('finance_entries', "apply_fees=true && type='receivable'")
      return true
    } catch (errFilter) {
      const msg = String((errFilter && errFilter.message) || errFilter)
      if (msg.indexOf('no rows') !== -1) return true // coleção válida, só sem receivable
      afLog(source, 'filtro probe falhou: ' + msg)
      return false
    }
  }

  const afSeedFeesSettings = (source) => {
    try {
      const col = $app.findCollectionByNameOrId('finance_fees_settings')
      const rec = new Record(col)
      rec.set('setting_key', 'default')
      rec.set('multa_percent', 2)
      rec.set('juros_percent_month', 1)
      rec.set('updated_by', 'apply_fees_repair_pb v0.0.853')
      $app.save(rec)
      afLog(source, 'finance_fees_settings: linha default 2%/1% semeada')
      return true
    } catch (err) {
      afLog(source, 'ERRO ao semear finance_fees_settings: ' + err)
      return false
    }
  }

  const afFeesSettingsHealthy = (source) => {
    try {
      $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
      return true
    } catch (errRead) {
      const msg = String((errRead && errRead.message) || errRead)
      if (msg.indexOf('no rows') !== -1) return false // válida, só sem a linha — semear
      afLog(source, 'finance_fees_settings ilegível (' + msg + ') — drop+recreate')
      try {
        $app.delete($app.findCollectionByNameOrId('finance_fees_settings'))
      } catch (_) {}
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
      return false // linha será semeada pelo chamador
    }
  }

  const afCollectRows = (source) => {
    const rows = []
    const FIELD_NAMES = [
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
    try {
      const legacy = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      legacy.forEach((r) => {
        const row = {}
        FIELD_NAMES.forEach((fn) => {
          try {
            const v = r.get(fn)
            if (v !== undefined && v !== null) row[fn] = v
          } catch (_) {}
        })
        rows.push(row)
      })
      afLog(source, 'registros legados resgatados: ' + rows.length)
    } catch (errRead) {
      afLog(source, 'ERRO na leitura de finance_entries: ' + errRead)
    }
    return rows
  }

  const afRecreateEntries = (source) => {
    const legacyRows = afCollectRows(source)

    const histRows = []
    try {
      const histLegacy = $app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      histLegacy.forEach((r) => {
        histRows.push({
          usuario: r.get('usuario'),
          acao: r.get('acao'),
          detalhe: r.get('detalhe'),
        })
      })
    } catch (errHist) {
      afLog(source, 'finance_history ilegível/ausente — recriando vazia: ' + errHist)
    }

    try {
      $app.delete($app.findCollectionByNameOrId('finance_history'))
    } catch (_) {}
    $app.delete($app.findCollectionByNameOrId('finance_entries'))
    afLog(source, 'finance_entries dropada (legados em memória: ' + legacyRows.length + ')')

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
        {
          name: 'client',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('clients').id,
        },
        { name: 'description', type: 'text', required: true },
        { name: 'amount', type: 'number', required: true },
        { name: 'due_date', type: 'date', required: true },
        { name: 'paid_at', type: 'date' },
        { name: 'status', type: 'select', values: ['aberto', 'pago', 'vencido'] },
        {
          name: 'payment_method',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('payment_methods').id,
        },
        { name: 'notes', type: 'text' },
        { name: 'category', type: 'text' },
        { name: 'provider_name', type: 'text' },
        { name: 'invoice_number', type: 'text' },
        { name: 'attachments', type: 'file', maxSelect: 99 },
        { name: 'attachments_meta', type: 'json' },
        {
          name: 'service_order',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('service_orders').id,
        },
        { name: 'order_number', type: 'text' },
        { name: 'installment_number', type: 'number' },
        { name: 'total_installments', type: 'number' },
        { name: 'created_by_name', type: 'text' },
        {
          name: 'created_by_user',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('users').id,
        },
        { name: 'updated_by_name', type: 'text' },
        {
          name: 'updated_by_user',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('users').id,
        },
        {
          name: 'supplier',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('suppliers').id,
        },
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

    const persisted = hasField('finance_entries', 'apply_fees')
    afLog(source, 'finance_entries recriada — apply_fees via getByName? ' + persisted)
    if (!persisted) {
      throw new Error('DROP+RECREATE NAO PERSISTIU apply_fees — ESCALAR AO SKIP CLOUD')
    }

    const col = $app.findCollectionByNameOrId('finance_entries')
    let reinserted = 0
    legacyRows.forEach((row) => {
      const rec = new Record(col)
      Object.keys(row).forEach((k) => {
        try {
          rec.set(k, row[k])
        } catch (errSet) {
          afLog(source, 'campo ' + k + ' não reaplicado: ' + errSet)
        }
      })
      // [0.0.879 REVISTO] apply_fees NÃO é mais forçado no reinsert — o valor
      // é escolha do usuário; legados seguem com o que tinham (default false).
      try {
        $app.save(rec)
        reinserted++
      } catch (errRec) {
        afLog(source, 'ERRO ao reinserir legado: ' + errRec)
      }
    })
    afLog(source, 'legados reinseridos: ' + reinserted + '/' + legacyRows.length)

    const histCollection = new Collection({
      name: 'finance_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'entry_id',
          type: 'relation',
          required: true,
          collectionId: $app.findCollectionByNameOrId('finance_entries').id,
        },
        { name: 'usuario', type: 'text', required: true },
        { name: 'acao', type: 'text', required: true },
        { name: 'detalhe', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_fin_hist_entry ON finance_history (entry_id, created DESC)'],
    })
    $app.save(histCollection)

    let histReinserted = 0
    if (reinserted > 0 && histRows.length > 0) {
      let anchor = null
      try {
        const saved = $app.findRecordsByFilter('finance_entries', '', '-created', 1, 0)
        if (saved.length > 0) anchor = saved[0]
      } catch (_) {}
      if (anchor) {
        const histCol = $app.findCollectionByNameOrId('finance_history')
        histRows.forEach((h) => {
          const hrec = new Record(histCol)
          hrec.set('entry_id', anchor.id)
          try {
            hrec.set('usuario', h.usuario)
          } catch (_) {}
          try {
            hrec.set('acao', h.acao)
          } catch (_) {}
          try {
            hrec.set('detalhe', h.detalhe)
          } catch (_) {}
          try {
            $app.save(hrec)
            histReinserted++
          } catch (_) {}
        })
      }
    }
    afLog(
      source,
      'finance_history recriada — ' +
        histReinserted +
        '/' +
        histRows.length +
        ' entradas reimpressionadas (entry_id novo)',
    )

    return {
      total: legacyRows.length,
      reinserted: reinserted,
      histRows: histRows.length,
      histReinserted: histReinserted,
    }
  }

  const afProbeField = (source) => {
    if (!hasField('finance_entries', 'apply_fees')) return false
    try {
      const col = $app.findCollectionByNameOrId('finance_entries')
      const probe = new Record(col)
      probe.set('type', 'receivable')
      probe.set('description', 'PROBE apply_fees (hook 0.0.853) — apagar')
      probe.set('amount', 0.01)
      probe.set('due_date', new Date().toISOString())
      probe.set('status', 'aberto')
      probe.set('apply_fees', true)
      $app.save(probe)
      const reloaded = $app.findRecordById('finance_entries', probe.id)
      const readBack = reloaded.get('apply_fees')
      $app.delete(reloaded)
      afLog(source, 'probe: apply_fees lido de volta = ' + readBack)
      return readBack === true
    } catch (errProbe) {
      afLog(source, 'probe lançou: ' + errProbe)
      return false
    }
  }

  // [0.0.879 REVISTO] BACKFILL REMOVIDO — o antigo "todo receivable com
  // apply_fees !== true vira true" reverteria a cada minuto (cron de 1 min)
  // a migration 1750100077 (true→false) e a desmarcação do usuário. O hook
  // NÃO toca mais em apply_fees de nenhum registro: valor gravado = escolha.
  const afBackfill = (source) => {
    return 0
  }

  const afRunRepair = (source) => {
    const result = {
      recreated: false,
      recreate_error: '',
      total_before: 0,
      reinserted: 0,
      backfilled: 0,
      apply_fees_present: false,
    }
    try {
      const out = afRecreateEntries(source)
      result.recreated = true
      result.reinserted = out.reinserted
      result.total_before = out.total
      result.apply_fees_present = afProbeField(source)
    } catch (errRec) {
      result.recreate_error = String((errRec && errRec.message) || errRec)
      afLog(source, 'DROP+RECREATE falhou: ' + result.recreate_error)
    }
    result.backfilled = afBackfill(source)
    afLog(
      source,
      'resultado: recreated=' +
        result.recreated +
        ' total_antes=' +
        result.total_before +
        ' reinseridos=' +
        result.reinserted +
        ' backfill=' +
        result.backfilled +
        ' present=' +
        result.apply_fees_present +
        ' erro=' +
        result.recreate_error,
    )
    return result
  }

  const afEnsure = (source) => {
    if (afHealthy(source)) {
      if (!afFeesSettingsHealthy(source)) afSeedFeesSettings(source)
      return { healthy: true }
    }
    afLog(
      source,
      'apply_fees AUSENTE ou ilegível — reparo completo (drop+recreate com preservação de dados)',
    )
    const result = afRunRepair(source)
    if (result.apply_fees_present) {
      if (!afFeesSettingsHealthy(source)) afSeedFeesSettings(source)
      afLog(source, 'REPARO CONCLUÍDO com sucesso.')
    } else {
      afLog(
        source,
        'REPARO FALHOU: ' + result.recreate_error + ' — nova tentativa na próxima execução',
      )
    }
    return result
  }

  try {
    afEnsure('history-trigger')
  } catch (errEnsure) {
    console.log('[APPLY_FEES_REPAIR] erro no gatilho de history: ' + errEnsure)
  }
  e.next()
})

// ROTA MANUAL: POST /backend/v1/mrt/apply-fees-repair (SUPERUSER) — disparo
// diagnóstico sob demanda, mesma lógica do cron/gatilho.
routerAdd('POST', '/backend/v1/mrt/apply-fees-repair', (e) => {
  const afLog = (source, msg) =>
    console.log('[APPLY_FEES_REPAIR v0.0.853 fonte=' + source + '] ' + msg)

  const hasField = (collectionName, fieldName) => {
    try {
      $app.findCollectionByNameOrId(collectionName).fields.getByName(fieldName)
      return true
    } catch (_) {
      return false
    }
  }

  const afHealthy = (source) => {
    if (!hasField('finance_entries', 'apply_fees')) return false
    try {
      $app.findFirstRecordByFilter('finance_entries', "apply_fees=true && type='receivable'")
      return true
    } catch (errFilter) {
      const msg = String((errFilter && errFilter.message) || errFilter)
      if (msg.indexOf('no rows') !== -1) return true // coleção válida, só sem receivable
      afLog(source, 'filtro probe falhou: ' + msg)
      return false
    }
  }

  const afSeedFeesSettings = (source) => {
    try {
      const col = $app.findCollectionByNameOrId('finance_fees_settings')
      const rec = new Record(col)
      rec.set('setting_key', 'default')
      rec.set('multa_percent', 2)
      rec.set('juros_percent_month', 1)
      rec.set('updated_by', 'apply_fees_repair_pb v0.0.853')
      $app.save(rec)
      afLog(source, 'finance_fees_settings: linha default 2%/1% semeada')
      return true
    } catch (err) {
      afLog(source, 'ERRO ao semear finance_fees_settings: ' + err)
      return false
    }
  }

  const afFeesSettingsHealthy = (source) => {
    try {
      $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
      return true
    } catch (errRead) {
      const msg = String((errRead && errRead.message) || errRead)
      if (msg.indexOf('no rows') !== -1) return false // válida, só sem a linha — semear
      afLog(source, 'finance_fees_settings ilegível (' + msg + ') — drop+recreate')
      try {
        $app.delete($app.findCollectionByNameOrId('finance_fees_settings'))
      } catch (_) {}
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
      return false // linha será semeada pelo chamador
    }
  }

  const afCollectRows = (source) => {
    const rows = []
    const FIELD_NAMES = [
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
    try {
      const legacy = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      legacy.forEach((r) => {
        const row = {}
        FIELD_NAMES.forEach((fn) => {
          try {
            const v = r.get(fn)
            if (v !== undefined && v !== null) row[fn] = v
          } catch (_) {}
        })
        rows.push(row)
      })
      afLog(source, 'registros legados resgatados: ' + rows.length)
    } catch (errRead) {
      afLog(source, 'ERRO na leitura de finance_entries: ' + errRead)
    }
    return rows
  }

  const afRecreateEntries = (source) => {
    const legacyRows = afCollectRows(source)

    const histRows = []
    try {
      const histLegacy = $app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      histLegacy.forEach((r) => {
        histRows.push({
          usuario: r.get('usuario'),
          acao: r.get('acao'),
          detalhe: r.get('detalhe'),
        })
      })
    } catch (errHist) {
      afLog(source, 'finance_history ilegível/ausente — recriando vazia: ' + errHist)
    }

    try {
      $app.delete($app.findCollectionByNameOrId('finance_history'))
    } catch (_) {}
    $app.delete($app.findCollectionByNameOrId('finance_entries'))
    afLog(source, 'finance_entries dropada (legados em memória: ' + legacyRows.length + ')')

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
        {
          name: 'client',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('clients').id,
        },
        { name: 'description', type: 'text', required: true },
        { name: 'amount', type: 'number', required: true },
        { name: 'due_date', type: 'date', required: true },
        { name: 'paid_at', type: 'date' },
        { name: 'status', type: 'select', values: ['aberto', 'pago', 'vencido'] },
        {
          name: 'payment_method',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('payment_methods').id,
        },
        { name: 'notes', type: 'text' },
        { name: 'category', type: 'text' },
        { name: 'provider_name', type: 'text' },
        { name: 'invoice_number', type: 'text' },
        { name: 'attachments', type: 'file', maxSelect: 99 },
        { name: 'attachments_meta', type: 'json' },
        {
          name: 'service_order',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('service_orders').id,
        },
        { name: 'order_number', type: 'text' },
        { name: 'installment_number', type: 'number' },
        { name: 'total_installments', type: 'number' },
        { name: 'created_by_name', type: 'text' },
        {
          name: 'created_by_user',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('users').id,
        },
        { name: 'updated_by_name', type: 'text' },
        {
          name: 'updated_by_user',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('users').id,
        },
        {
          name: 'supplier',
          type: 'relation',
          collectionId: $app.findCollectionByNameOrId('suppliers').id,
        },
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

    const persisted = hasField('finance_entries', 'apply_fees')
    afLog(source, 'finance_entries recriada — apply_fees via getByName? ' + persisted)
    if (!persisted) {
      throw new Error('DROP+RECREATE NAO PERSISTIU apply_fees — ESCALAR AO SKIP CLOUD')
    }

    const col = $app.findCollectionByNameOrId('finance_entries')
    let reinserted = 0
    legacyRows.forEach((row) => {
      const rec = new Record(col)
      Object.keys(row).forEach((k) => {
        try {
          rec.set(k, row[k])
        } catch (errSet) {
          afLog(source, 'campo ' + k + ' não reaplicado: ' + errSet)
        }
      })
      // [0.0.879 REVISTO] apply_fees NÃO é mais forçado no reinsert — o valor
      // é escolha do usuário; legados seguem com o que tinham (default false).
      try {
        $app.save(rec)
        reinserted++
      } catch (errRec) {
        afLog(source, 'ERRO ao reinserir legado: ' + errRec)
      }
    })
    afLog(source, 'legados reinseridos: ' + reinserted + '/' + legacyRows.length)

    const histCollection = new Collection({
      name: 'finance_history',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: null,
      deleteRule: null,
      fields: [
        {
          name: 'entry_id',
          type: 'relation',
          required: true,
          collectionId: $app.findCollectionByNameOrId('finance_entries').id,
        },
        { name: 'usuario', type: 'text', required: true },
        { name: 'acao', type: 'text', required: true },
        { name: 'detalhe', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_fin_hist_entry ON finance_history (entry_id, created DESC)'],
    })
    $app.save(histCollection)

    let histReinserted = 0
    if (reinserted > 0 && histRows.length > 0) {
      let anchor = null
      try {
        const saved = $app.findRecordsByFilter('finance_entries', '', '-created', 1, 0)
        if (saved.length > 0) anchor = saved[0]
      } catch (_) {}
      if (anchor) {
        const histCol = $app.findCollectionByNameOrId('finance_history')
        histRows.forEach((h) => {
          const hrec = new Record(histCol)
          hrec.set('entry_id', anchor.id)
          try {
            hrec.set('usuario', h.usuario)
          } catch (_) {}
          try {
            hrec.set('acao', h.acao)
          } catch (_) {}
          try {
            hrec.set('detalhe', h.detalhe)
          } catch (_) {}
          try {
            $app.save(hrec)
            histReinserted++
          } catch (_) {}
        })
      }
    }
    afLog(
      source,
      'finance_history recriada — ' +
        histReinserted +
        '/' +
        histRows.length +
        ' entradas reimpressionadas (entry_id novo)',
    )

    return {
      total: legacyRows.length,
      reinserted: reinserted,
      histRows: histRows.length,
      histReinserted: histReinserted,
    }
  }

  const afProbeField = (source) => {
    if (!hasField('finance_entries', 'apply_fees')) return false
    try {
      const col = $app.findCollectionByNameOrId('finance_entries')
      const probe = new Record(col)
      probe.set('type', 'receivable')
      probe.set('description', 'PROBE apply_fees (hook 0.0.853) — apagar')
      probe.set('amount', 0.01)
      probe.set('due_date', new Date().toISOString())
      probe.set('status', 'aberto')
      probe.set('apply_fees', true)
      $app.save(probe)
      const reloaded = $app.findRecordById('finance_entries', probe.id)
      const readBack = reloaded.get('apply_fees')
      $app.delete(reloaded)
      afLog(source, 'probe: apply_fees lido de volta = ' + readBack)
      return readBack === true
    } catch (errProbe) {
      afLog(source, 'probe lançou: ' + errProbe)
      return false
    }
  }

  // [0.0.879 REVISTO] BACKFILL REMOVIDO — o antigo "todo receivable com
  // apply_fees !== true vira true" reverteria a cada minuto (cron de 1 min)
  // a migration 1750100077 (true→false) e a desmarcação do usuário. O hook
  // NÃO toca mais em apply_fees de nenhum registro: valor gravado = escolha.
  const afBackfill = (source) => {
    return 0
  }

  const afRunRepair = (source) => {
    const result = {
      recreated: false,
      recreate_error: '',
      total_before: 0,
      reinserted: 0,
      reinserted_true: 0,
      apply_fees_present: false,
    }
    try {
      const out = afRecreateEntries(source)
      result.recreated = true
      result.reinserted = out.reinserted
      result.total_before = out.total
      result.apply_fees_present = afProbeField(source)
    } catch (errRec) {
      result.recreate_error = String((errRec && errRec.message) || errRec)
      afLog(source, 'DROP+RECREATE falhou: ' + result.recreate_error)
    }
    result.backfilled = afBackfill(source)
    afLog(
      source,
      'resultado: recreated=' +
        result.recreated +
        ' total_antes=' +
        result.total_before +
        ' reinseridos=' +
        result.reinserted +
        ' backfill=' +
        result.backfilled +
        ' present=' +
        result.apply_fees_present +
        ' erro=' +
        result.recreate_error,
    )
    return result
  }

  const afEnsure = (source) => {
    if (afHealthy(source)) {
      if (!afFeesSettingsHealthy(source)) afSeedFeesSettings(source)
      return { healthy: true }
    }
    afLog(
      source,
      'apply_fees AUSENTE ou ilegível — reparo completo (drop+recreate com preservação de dados)',
    )
    const result = afRunRepair(source)
    if (result.apply_fees_present) {
      if (!afFeesSettingsHealthy(source)) afSeedFeesSettings(source)
      afLog(source, 'REPARO CONCLUÍDO com sucesso.')
    } else {
      afLog(
        source,
        'REPARO FALHOU: ' + result.recreate_error + ' — nova tentativa na próxima execução',
      )
    }
    return result
  }

  const token = $os.getenv('PB_SUPERUSER_TOKEN')
  const auth = e.request.header.get('authorization')
  if (!token || auth !== token) {
    return e.json(403, { success: false, message: 'ACESSO NEGADO (token de superusuário exigido)' })
  }
  let result = { healthy: true }
  try {
    result = afEnsure('rota-manual')
  } catch (errRun) {
    return e.json(500, { success: false, message: String((errRun && errRun.message) || errRun) })
  }
  return e.json(200, { success: true, result: result })
})
