/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    // 1. Atualizar a coleção service_orders para aceitar 'Enviado a Produção' no campo status
    try {
      const col = app.findCollectionByNameOrId('service_orders')
      if (col) {
        const statusField = col.fields.getByName('status')
        if (statusField && statusField.values) {
          const values = statusField.values
          if (!values.includes('Enviado a Produção')) {
            values.push('Enviado a Produção')
          }
          if (!values.includes('enviado_a_producao')) {
            values.push('enviado_a_producao')
          }
          if (!values.includes('enviado a producao')) {
            values.push('enviado a producao')
          }
          statusField.values = values
          app.save(col)
        }
      }
    } catch (err) {
      console.log('Erro ao atualizar valores do campo status em service_orders:', err)
    }

    // 2. Atualizar registros existentes com status 'aberta' ou 'Aberta' para 'Enviado a Produção'
    try {
      const records = app.findRecordsByFilter(
        'service_orders',
        "status = 'aberta' || status = 'Aberta'",
        '',
        500,
        0,
      )
      for (let i = 0; i < records.length; i++) {
        const r = records[i]
        r.set('status', 'Enviado a Produção')
        app.save(r)
      }
    } catch (err) {
      console.log('Erro ao migrar registros de service_orders com status aberta:', err)
    }
  },
  (app) => {
    try {
      const records = app.findRecordsByFilter(
        'service_orders',
        "status = 'Enviado a Produção'",
        '',
        500,
        0,
      )
      for (let i = 0; i < records.length; i++) {
        const r = records[i]
        r.set('status', 'aberta')
        app.save(r)
      }
    } catch (_) {}
  },
)
