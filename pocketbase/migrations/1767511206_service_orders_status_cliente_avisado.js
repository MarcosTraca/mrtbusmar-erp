// 0.0.1290 — Renome do status "Avisado Cliente" -> "CLIENTE AVISADO" na OS.
// 1) Garante o valor novo `cliente_avisado` no select `status` de service_orders
//    (o antigo `avisado_cliente` sai apenas se nenhum registro mais o usar —
//    a sincronização automática de produção só grava aberta/em producao/pronta/entregue,
//    então remover é seguro; mantido por segurança enquanto houver registro legado).
// 2) Atualiza os registros gravados com `avisado_cliente` para `cliente_avisado`.
//
// Fonte dos rótulos: src/lib/executionUnitStatus.ts (lista unificada da OS/Distribuição).
//
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    const field = col.fields.getByName('status')
    if (!field) {
      throw new Error('service_orders: campo status não encontrado')
    }
    let values = (field.values || []).slice()
    let changed = false

    if (!values.includes('cliente_avisado')) {
      // Mantém a posição do status antigo na lista (ordem estável de exibição)
      const idx = values.indexOf('avisado_cliente')
      if (idx >= 0) {
        values[idx] = 'cliente_avisado'
      } else {
        values.push('cliente_avisado')
      }
      changed = true
    }

    if (changed) {
      field.values = values
      app.save(col)
      console.log('service_orders.status: valor cliente_avisado garantido no select')
    }

    // Backfill dos registros gravados com o valor antigo
    const old = app.findRecordsByFilter('service_orders', "status = 'avisado_cliente'", '', 0, 0)
    let updated = 0
    old.forEach((rec) => {
      rec.set('status', 'cliente_avisado')
      app.save(rec)
      updated++
    })
    if (updated > 0) {
      console.log('service_orders: registros atualizados para cliente_avisado: ' + updated)
    }

    // Remove o valor antigo do select quando nenhum registro mais o usa
    try {
      const stillOld = app.countRecords('service_orders', "status = 'avisado_cliente'")
      if (stillOld === 0) {
        const col2 = app.findCollectionByNameOrId('service_orders')
        const field2 = col2.fields.getByName('status')
        if (field2 && (field2.values || []).includes('avisado_cliente')) {
          field2.values = (field2.values || []).filter((v) => v !== 'avisado_cliente')
          app.save(col2)
          console.log('service_orders.status: valor legado avisado_cliente removido do select')
        }
      }
    } catch (err) {
      console.log('service_orders.status: aviso ao limpar valor legado: ' + err)
    }
  },
  (app) => {
    // down: devolve cliente_avisado -> avisado_cliente (nome antigo)
    const col = app.findCollectionByNameOrId('service_orders')
    const field = col.fields.getByName('status')
    if (!field) return
    let values = (field.values || []).slice()
    if (values.includes('cliente_avisado')) {
      const idx = values.indexOf('cliente_avisado')
      if (idx >= 0) values[idx] = 'avisado_cliente'
      else values.push('avisado_cliente')
      field.values = values
      app.save(col)
    }
    const rows = app.findRecordsByFilter('service_orders', "status = 'cliente_avisado'", '', 0, 0)
    rows.forEach((rec) => {
      rec.set('status', 'avisado_cliente')
      app.save(rec)
    })
  },
)
