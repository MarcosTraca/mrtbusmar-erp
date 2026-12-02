// 0.0.1073 — Status "Avisado Cliente" da OS precisa ser gravável no campo select
// `status` de service_orders: o formulário da OS oferece o valor canônico
// `avisado_cliente` (lista unificada de src/lib/executionUnitStatus.ts), mas o select
// do PocketBase não tinha esse valor — o update rejeitava com 400 e o status manual
// alterado na OS "não gravava". Garantidos aqui: avisado_cliente, pausada, retrabalho.
//
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('service_orders')
    const field = col.fields.getByName('status')
    if (!field) {
      throw new Error('service_orders: campo status não encontrado')
    }
    const values = field.values || []
    const wanted = ['avisado_cliente', 'pausada', 'retrabalho']
    let changed = false
    wanted.forEach((v) => {
      if (!values.includes(v)) {
        values.push(v)
        changed = true
      } else {
        // Idempotente: garantir posição estável (sem reordenar os existentes)
      }
    })
    if (changed) {
      field.values = values
      app.save(col)
    }
  },
  (app) => {
    // down: apenas remove avisado_cliente (pausada/retrabalho já existiam antes)
    const col = app.findCollectionByNameOrId('service_orders')
    const field = col.fields.getByName('status')
    if (field) {
      const values = (field.values || []).filter((v) => v !== 'avisado_cliente')
      field.values = values
      app.save(col)
    }
  },
)
