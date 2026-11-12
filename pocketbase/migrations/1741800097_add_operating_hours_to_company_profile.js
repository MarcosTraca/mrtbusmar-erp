/// <reference types="vite/client" />

/**
 * Migration 1741800097:
 * Adiciona à coleção 'company_profile' o campo operating_hours (texto)
 * para o HORÁRIO DE FUNCIONAMENTO exibido no envio da proposta/OS.
 * Idempotente: só adiciona o campo se ele ainda não existir.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('company_profile')
    if (!col.fields.getByName('operating_hours')) {
      col.fields.add(new TextField({ name: 'operating_hours', max: 500 }))
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('company_profile')
      if (col.fields.getByName('operating_hours')) {
        col.fields.removeByName('operating_hours')
        app.save(col)
      }
    } catch (_) {}
  },
)
