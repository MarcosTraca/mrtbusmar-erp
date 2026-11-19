/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.852 — REPARO DO CAMPO BOOL `apply_fees` EM finance_entries (e cura
 * preventiva de finance_fees_settings se ela perder os campos de novo).
 *
 * Histórico: migrations 1750100065/071/072 constam aplicadas mas o campo bool
 * NUNCA persistiu no banco vivo (padrão conhecido: fields.add numa coleção
 * afetada por corrupção não persiste). O cron anterior só tentava
 * drop+recreate no tick — os logs mostravam "finished ok" a cada minuto e o
 * campo continuava ausente, sem diagnóstico do PORQUÊ.
 *
 * IMPORTANTE JSVM: callbacks do PocketBase rodam em pool de VM separado —
 * declarações top-level NÃO são visíveis dentro dos callbacks. Por isso TODA
 * a lógica fica inline em cada callback (cron e rota), sem funções globais.
 *
 *  1. LOGA A CAUSA RAIZ: tenta o caminho leve (fields.add + $app.save) e prova
 *     com getByName. Se não persistir, loga o motivo exato.
 *  2. DROP+RECREATE como plano B (técnica que persistiu na 1750100070):
 *     resgata todos os registros em memória, dropa finance_history e
 *     finance_entries, recria as duas com todos os campos legados +
 *     apply_fees, reinsere os legados com apply_fees=true e o histórico.
 *  3. ROTA DE DISPARO MANUAL: POST /backend/v1/mrt/apply-fees-repair
 *     (SUPERUSER via header authorization = PB_SUPERUSER_TOKEN).
 *  4. O cron se AUTO-DISPARA por HTTP quando detecta o campo ausente (o
 *     reparo roda no fluxo de request mesmo se o boot já aconteceu); se o
 *     $http falhar, roda o reparo direto no próprio tick.
 *  5. CURA PREVENTIVA de finance_fees_settings (mesmos nomes de campo que o
 *     frontend src/services/financeFees.ts consome) + linha 2%/1%.
 *
 * Idempotente: quando tudo está saudável, o tick é no-op (um getByName).
 */

cronAdd('apply_fees_repair', '* * * * *', function () {
  var source = 'cron'
  var log = function (msg) {
    console.log('[APPLY_FEES_REPAIR v0.0.852 fonte=' + source + '] ' + msg)
  }
  var hasFieldLocal = function (collectionName, fieldName) {
    try {
      $app.findCollectionByNameOrId(collectionName).fields.getByName(fieldName)
      return true
    } catch (err) {
      return false
    }
  }
  var recreateEntriesWithField = function () {
    var fieldNames = [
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
    var legacyRows = []
    try {
      var legacy = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      legacyRows = legacy.map(function (r) {
        var row = { id: r.id }
        for (var i = 0; i < fieldNames.length; i++) {
          try {
            var v = r.get(fieldNames[i])
            if (v !== undefined && v !== null) row[fieldNames[i]] = v
          } catch (e2) {}
        }
        return row
      })
    } catch (err2) {
      log('leitura de finance_entries falhou: ' + err2)
    }
    log('registros legados resgatados: ' + legacyRows.length)
    var histFieldNames = ['entry_id', 'usuario', 'acao', 'detalhe']
    var histRows = []
    try {
      var histLegacy = $app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      histRows = histLegacy.map(function (r) {
        var row = { id: r.id }
        for (var i2 = 0; i2 < histFieldNames.length; i2++) {
          try {
            var v2 = r.get(histFieldNames[i2])
            if (v2 !== undefined && v2 !== null) row[histFieldNames[i2]] = v2
          } catch (e3) {}
        }
        return row
      })
    } catch (err3) {
      log('leitura de finance_history falhou: ' + err3)
    }
    try {
      var histOld = $app.findCollectionByNameOrId('finance_history')
      $app.delete(histOld)
    } catch (err4) {}
    var old = $app.findCollectionByNameOrId('finance_entries')
    $app.delete(old)
    log('finance_entries dropada')
    var clientsId = $app.findCollectionByNameOrId('clients').id
    var paymentMethodsId = $app.findCollectionByNameOrId('payment_methods').id
    var serviceOrdersId = $app.findCollectionByNameOrId('service_orders').id
    var usersId = $app.findCollectionByNameOrId('users').id
    var suppliersId = $app.findCollectionByNameOrId('suppliers').id
    var collection = new Collection({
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
    var persisted = hasFieldLocal('finance_entries', 'apply_fees')
    log('finance_entries recriada — apply_fees persistiu? ' + persisted)
    if (!persisted) {
      throw new Error('DROP+RECREATE NAO PERSISTIU apply_fees — ESCALAR AO SKIP CLOUD')
    }
    var col = $app.findCollectionByNameOrId('finance_entries')
    for (var j = 0; j < legacyRows.length; j++) {
      var row = legacyRows[j]
      var rec = new Record(col)
      rec.set('id', row.id)
      var keys = Object.keys(row)
      for (var k = 0; k < keys.length; k++) {
        if (keys[k] === 'id') continue
        rec.set(keys[k], row[keys[k]])
      }
      rec.set('apply_fees', true)
      $app.save(rec)
    }
    log('registros legados reinseridos com apply_fees=true: ' + legacyRows.length)
    var entriesId = $app.findCollectionByNameOrId('finance_entries').id
    var histCollection = new Collection({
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
    var histCol = $app.findCollectionByNameOrId('finance_history')
    for (var h = 0; h < histRows.length; h++) {
      var hrow = histRows[h]
      var hrec = new Record(histCol)
      hrec.set('id', hrow.id)
      var hkeys = Object.keys(hrow)
      for (var hk = 0; hk < hkeys.length; hk++) {
        if (hkeys[hk] === 'id') continue
        try {
          hrec.set(hkeys[hk], hrow[hkeys[hk]])
        } catch (eHist) {}
      }
      $app.save(hrec)
    }
    log('finance_history recriada e histórico reinserido: ' + histRows.length)
  }

  var presentTick = false
  try {
    $app.findCollectionByNameOrId('finance_entries').fields.getByName('apply_fees')
    presentTick = true
  } catch (errProbe) {}
  try {
    var probeTick = $app.findFirstRecordByFilter(
      'finance_entries',
      "apply_fees=true && type='receivable'",
      '',
      1,
      0,
    )
    if (probeTick !== null && probeTick !== undefined) presentTick = true
  } catch (errFilterTick) {
    var mTick = String((errFilterTick && errFilterTick.message) || errFilterTick)
    if (mTick.indexOf('apply_fees') !== -1 && mTick.indexOf('no such column') !== -1) {
      log('tick: probe filtro confirmou apply_fees AUSENTE (' + mTick + ')')
      presentTick = false
    } else if (mTick.indexOf('apply_fees') !== -1) {
      log('tick: probe filtro falhou com apply_fees no erro — assumindo AUSENTE: ' + mTick)
      presentTick = false
    }
  }
  if (presentTick) return // no-op barato: campo presente e filtro responde
  log('tick: campo AUSENTE — disparando reparo')
  var instance = $os.getenv('PB_INSTANCE_URL')
  var token = $os.getenv('PB_SUPERUSER_TOKEN')
  if (instance && token) {
    try {
      var res = $http.send({
        url: instance + '/backend/v1/mrt/apply-fees-repair',
        method: 'POST',
        headers: { authorization: token },
        timeout: 120,
      })
      log('auto-disparo HTTP: status=' + res.statusCode + ' body=' + res.raw)
      return
    } catch (errHttp) {
      log('auto-disparo HTTP falhou — rodando reparo direto: ' + errHttp)
    }
  } else {
    log('PB_INSTANCE_URL/PB_SUPERUSER_TOKEN ausentes — reparo direto')
  }

  var result = {
    apply_fees_present: false,
    fields_add_persisted: false,
    fields_add_error: '',
    recreated: false,
    recreate_error: '',
    backfilled: 0,
    fees_settings_ok: false,
  }
  try {
    $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
    result.fees_settings_ok = true
  } catch (errRead) {
    var msg = String((errRead && errRead.message) || errRead)
    if (msg.indexOf('no rows') !== -1) {
      try {
        var colFees = $app.findCollectionByNameOrId('finance_fees_settings')
        var recFees = new Record(colFees)
        recFees.set('setting_key', 'default')
        recFees.set('multa_percent', 2)
        recFees.set('juros_percent_month', 1)
        recFees.set('updated_by', 'apply_fees_repair_pb (backfill legal 2%/1%)')
        $app.save(recFees)
        log('finance_fees_settings vazia — linha default 2%/1% semeada')
        result.fees_settings_ok = true
      } catch (errSeed) {
        log('ERRO ao semear linha default: ' + errSeed)
      }
    } else {
      log('finance_fees_settings ILEGIVEL por filtro (' + msg + ') — drop+recreate')
      try {
        var oldFees = $app.findCollectionByNameOrId('finance_fees_settings')
        $app.delete(oldFees)
      } catch (errDrop) {}
      var feesCollection = new Collection({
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
      $app.save(feesCollection)
      log(
        'finance_fees_settings recriada — persistiu? setting_key=' +
          hasFieldLocal('finance_fees_settings', 'setting_key') +
          ' multa_percent=' +
          hasFieldLocal('finance_fees_settings', 'multa_percent') +
          ' juros_percent_month=' +
          hasFieldLocal('finance_fees_settings', 'juros_percent_month'),
      )
      try {
        var colFees2 = $app.findCollectionByNameOrId('finance_fees_settings')
        var recFees2 = new Record(colFees2)
        recFees2.set('setting_key', 'default')
        recFees2.set('multa_percent', 2)
        recFees2.set('juros_percent_month', 1)
        recFees2.set('updated_by', 'apply_fees_repair_pb (drop+recreate 2%/1%)')
        $app.save(recFees2)
        log('linha default 2%/1% semeada pós-recreate')
        result.fees_settings_ok = true
      } catch (errSeed2) {
        log('ERRO ao semear linha default pós-recreate: ' + errSeed2)
      }
    }
  }

  if (hasFieldLocal('finance_entries', 'apply_fees')) {
    result.apply_fees_present = true
  } else {
    try {
      var finCol = $app.findCollectionByNameOrId('finance_entries')
      finCol.fields.add(new BoolField({ name: 'apply_fees' }))
      $app.save(finCol)
      var ok = hasFieldLocal('finance_entries', 'apply_fees')
      result.fields_add_persisted = ok
      if (ok) {
        result.apply_fees_present = true
        log('CAMINHO LEVE FUNCIONOU: fields.add PERSISTIU apply_fees')
      } else {
        result.fields_add_error = 'fields.add + save NAO persistiu (getByName falhou apos save)'
        log('CAUSA RAIZ CONFIRMADA: ' + result.fields_add_error)
      }
    } catch (errAdd) {
      result.fields_add_error = String((errAdd && errAdd.message) || errAdd)
      log('fields.add lançou: ' + result.fields_add_error)
    }
    if (!result.apply_fees_present) {
      try {
        recreateEntriesWithField()
        result.recreated = true
        result.apply_fees_present = hasFieldLocal('finance_entries', 'apply_fees')
      } catch (errRec) {
        result.recreate_error = String((errRec && errRec.message) || errRec)
        log('DROP+RECREATE falhou: ' + result.recreate_error)
      }
    }
  }
  if (result.apply_fees_present) {
    try {
      var entries = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].get('apply_fees') !== true) {
          entries[i].set('apply_fees', true)
          $app.save(entries[i])
          result.backfilled++
        }
      }
    } catch (errBack) {
      log('backfill falhou: ' + errBack)
    }
  }
  log(
    'resultado: apply_fees_present=' +
      result.apply_fees_present +
      ' fields_add_persisted=' +
      result.fields_add_persisted +
      ' recreated=' +
      result.recreated +
      ' backfilled=' +
      result.backfilled +
      ' fees_settings_ok=' +
      result.fees_settings_ok,
  )
})

routerAdd('POST', '/backend/v1/mrt/apply-fees-repair', function (e) {
  var source = 'rota-manual'
  var log = function (msg) {
    console.log('[APPLY_FEES_REPAIR v0.0.852 fonte=' + source + '] ' + msg)
  }
  var hasFieldLocal = function (collectionName, fieldName) {
    try {
      $app.findCollectionByNameOrId(collectionName).fields.getByName(fieldName)
      return true
    } catch (err) {
      return false
    }
  }
  var recreateEntriesWithField = function () {
    var fieldNames = [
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
    var legacyRows = []
    try {
      var legacy = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      legacyRows = legacy.map(function (r) {
        var row = { id: r.id }
        for (var i = 0; i < fieldNames.length; i++) {
          try {
            var v = r.get(fieldNames[i])
            if (v !== undefined && v !== null) row[fieldNames[i]] = v
          } catch (e2) {}
        }
        return row
      })
    } catch (err2) {
      log('leitura de finance_entries falhou: ' + err2)
    }
    log('registros legados resgatados: ' + legacyRows.length)
    var histFieldNames = ['entry_id', 'usuario', 'acao', 'detalhe']
    var histRows = []
    try {
      var histLegacy = $app.findRecordsByFilter('finance_history', '', '-created', 0, 0)
      histRows = histLegacy.map(function (r) {
        var row = { id: r.id }
        for (var i2 = 0; i2 < histFieldNames.length; i2++) {
          try {
            var v2 = r.get(histFieldNames[i2])
            if (v2 !== undefined && v2 !== null) row[histFieldNames[i2]] = v2
          } catch (e3) {}
        }
        return row
      })
    } catch (err3) {
      log('leitura de finance_history falhou: ' + err3)
    }
    try {
      var histOld = $app.findCollectionByNameOrId('finance_history')
      $app.delete(histOld)
    } catch (err4) {}
    var old = $app.findCollectionByNameOrId('finance_entries')
    $app.delete(old)
    log('finance_entries dropada')
    var clientsId = $app.findCollectionByNameOrId('clients').id
    var paymentMethodsId = $app.findCollectionByNameOrId('payment_methods').id
    var serviceOrdersId = $app.findCollectionByNameOrId('service_orders').id
    var usersId = $app.findCollectionByNameOrId('users').id
    var suppliersId = $app.findCollectionByNameOrId('suppliers').id
    var collection = new Collection({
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
    var persisted = hasFieldLocal('finance_entries', 'apply_fees')
    log('finance_entries recriada — apply_fees persistiu? ' + persisted)
    if (!persisted) {
      throw new Error('DROP+RECREATE NAO PERSISTIU apply_fees — ESCALAR AO SKIP CLOUD')
    }
    var col = $app.findCollectionByNameOrId('finance_entries')
    for (var j = 0; j < legacyRows.length; j++) {
      var row = legacyRows[j]
      var rec = new Record(col)
      rec.set('id', row.id)
      var keys = Object.keys(row)
      for (var k = 0; k < keys.length; k++) {
        if (keys[k] === 'id') continue
        rec.set(keys[k], row[keys[k]])
      }
      rec.set('apply_fees', true)
      $app.save(rec)
    }
    log('registros legados reinseridos com apply_fees=true: ' + legacyRows.length)
    var entriesId = $app.findCollectionByNameOrId('finance_entries').id
    var histCollection = new Collection({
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
    var histCol = $app.findCollectionByNameOrId('finance_history')
    for (var h = 0; h < histRows.length; h++) {
      var hrow = histRows[h]
      var hrec = new Record(histCol)
      hrec.set('id', hrow.id)
      var hkeys = Object.keys(hrow)
      for (var hk = 0; hk < hkeys.length; hk++) {
        if (hkeys[hk] === 'id') continue
        try {
          hrec.set(hkeys[hk], hrow[hkeys[hk]])
        } catch (eHist) {}
      }
      $app.save(hrec)
    }
    log('finance_history recriada e histórico reinserido: ' + histRows.length)
  }

  var auth = e.request.header.get('authorization')
  var token = $os.getenv('PB_SUPERUSER_TOKEN')
  if (!token || auth !== token) {
    return e.json(403, { success: false, message: 'ACESSO NEGADO (token de superusuário exigido)' })
  }
  var result = {
    apply_fees_present: false,
    fields_add_persisted: false,
    fields_add_error: '',
    recreated: false,
    recreate_error: '',
    backfilled: 0,
    fees_settings_ok: false,
  }
  try {
    $app.findFirstRecordByFilter('finance_fees_settings', "setting_key='default'")
    result.fees_settings_ok = true
  } catch (errRead) {
    var msg = String((errRead && errRead.message) || errRead)
    if (msg.indexOf('no rows') !== -1) {
      try {
        var colFees = $app.findCollectionByNameOrId('finance_fees_settings')
        var recFees = new Record(colFees)
        recFees.set('setting_key', 'default')
        recFees.set('multa_percent', 2)
        recFees.set('juros_percent_month', 1)
        recFees.set('updated_by', 'apply_fees_repair_pb (backfill legal 2%/1%)')
        $app.save(recFees)
        log('finance_fees_settings vazia — linha default 2%/1% semeada')
        result.fees_settings_ok = true
      } catch (errSeed) {
        log('ERRO ao semear linha default: ' + errSeed)
      }
    } else {
      log('finance_fees_settings ILEGIVEL por filtro (' + msg + ') — drop+recreate')
      try {
        var oldFees = $app.findCollectionByNameOrId('finance_fees_settings')
        $app.delete(oldFees)
      } catch (errDrop) {}
      var feesCollection = new Collection({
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
      $app.save(feesCollection)
      log(
        'finance_fees_settings recriada — persistiu? setting_key=' +
          hasFieldLocal('finance_fees_settings', 'setting_key') +
          ' multa_percent=' +
          hasFieldLocal('finance_fees_settings', 'multa_percent') +
          ' juros_percent_month=' +
          hasFieldLocal('finance_fees_settings', 'juros_percent_month'),
      )
      try {
        var colFees2 = $app.findCollectionByNameOrId('finance_fees_settings')
        var recFees2 = new Record(colFees2)
        recFees2.set('setting_key', 'default')
        recFees2.set('multa_percent', 2)
        recFees2.set('juros_percent_month', 1)
        recFees2.set('updated_by', 'apply_fees_repair_pb (drop+recreate 2%/1%)')
        $app.save(recFees2)
        log('linha default 2%/1% semeada pós-recreate')
        result.fees_settings_ok = true
      } catch (errSeed2) {
        log('ERRO ao semear linha default 2%/1%: ' + errSeed2)
      }
    }
  }
  if (hasFieldLocal('finance_entries', 'apply_fees')) {
    result.apply_fees_present = true
  } else {
    try {
      var finCol = $app.findCollectionByNameOrId('finance_entries')
      finCol.fields.add(new BoolField({ name: 'apply_fees' }))
      $app.save(finCol)
      var ok = hasFieldLocal('finance_entries', 'apply_fees')
      result.fields_add_persisted = ok
      if (ok) {
        result.apply_fees_present = true
        log('CAMINHO LEVE FUNCIONOU: fields.add PERSISTIU apply_fees')
      } else {
        result.fields_add_error = 'fields.add + save NAO persistiu (getByName falhou apos save)'
        log('CAUSA RAIZ CONFIRMADA: ' + result.fields_add_error)
      }
    } catch (errAdd) {
      result.fields_add_error = String((errAdd && errAdd.message) || errAdd)
      log('fields.add lançou: ' + result.fields_add_error)
    }
    if (!result.apply_fees_present) {
      try {
        recreateEntriesWithField()
        result.recreated = true
        result.apply_fees_present = hasFieldLocal('finance_entries', 'apply_fees')
      } catch (errRec) {
        result.recreate_error = String((errRec && errRec.message) || errRec)
        log('DROP+RECREATE falhou: ' + result.recreate_error)
      }
    }
  }
  if (result.apply_fees_present) {
    try {
      var entries = $app.findRecordsByFilter('finance_entries', '', '-created', 0, 0)
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].get('apply_fees') !== true) {
          entries[i].set('apply_fees', true)
          $app.save(entries[i])
          result.backfilled++
        }
      }
    } catch (errBack) {
      log('backfill falhou: ' + errBack)
    }
  }
  log(
    'resultado: apply_fees_present=' +
      result.apply_fees_present +
      ' fields_add_persisted=' +
      result.fields_add_persisted +
      ' recreated=' +
      result.recreated +
      ' backfilled=' +
      result.backfilled +
      ' fees_settings_ok=' +
      result.fees_settings_ok,
  )
  return e.json(200, { success: result.apply_fees_present, result: result })
})
