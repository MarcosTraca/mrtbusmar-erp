/// <reference path="../pb_data/types.d.ts" />
// 0.0.617 — Adiciona o tipo 'maintenance_request' ao select 'type' da coleção
// notifications, usado pelo novo aviso de CHAMADO DE MANUTENÇÃO (sino) para
// GERENTE e ADMINISTRADOR. O aviso é apenas visual (sem som novo).

migrate(
  (app) => {
    try {
      const notifCol = app.findCollectionByNameOrId('notifications')
      const typeField = notifCol.fields.getByName('type')
      if (typeField && typeField instanceof SelectField) {
        const existingValues = typeField.values || []
        if (!existingValues.includes('maintenance_request')) {
          existingValues.push('maintenance_request')
          typeField.values = existingValues
          app.save(notifCol)
        }
      }
    } catch (err) {
      console.log('[0.0.617] Erro ao adicionar tipo maintenance_request em notifications:', err)
    }
  },
  (app) => {
    try {
      const notifCol = app.findCollectionByNameOrId('notifications')
      const typeField = notifCol.fields.getByName('type')
      if (typeField && typeField instanceof SelectField) {
        typeField.values = (typeField.values || []).filter((v) => v !== 'maintenance_request')
        app.save(notifCol)
      }
    } catch (_) {}
  },
)
