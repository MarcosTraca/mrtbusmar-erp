/// <reference path="../pb_data/types.d.ts" />
// 0.0.618 — Garante os tipos 'credit_analysis_requested' e 'maintenance_request'
// no select 'type' da coleção notifications (aviso no sino para o deptº
// FINANCEIRO em nova solicitação de análise de crédito, espelho do aviso de
// manutenção 0.0.617). Idempotente: só adiciona o valor se ainda não existir.

migrate(
  (app) => {
    try {
      const notifCol = app.findCollectionByNameOrId('notifications')
      const typeField = notifCol.fields.getByName('type')
      if (typeField && typeField instanceof SelectField) {
        const values = typeField.values || []
        let changed = false
        if (!values.includes('credit_analysis_requested')) {
          values.push('credit_analysis_requested')
          changed = true
        }
        if (!values.includes('maintenance_request')) {
          values.push('maintenance_request')
          changed = true
        }
        if (changed) {
          typeField.values = values
          app.save(notifCol)
        }
      }
    } catch (err) {
      console.log('[0.0.618] Erro ao adicionar tipos de crédito/manutenção em notifications:', err)
    }
  },
  (app) => {
    try {
      const notifCol = app.findCollectionByNameOrId('notifications')
      const typeField = notifCol.fields.getByName('type')
      if (typeField && typeField instanceof SelectField) {
        typeField.values = (typeField.values || []).filter((v) => v !== 'credit_analysis_requested')
        app.save(notifCol)
      }
    } catch (_) {}
  },
)
