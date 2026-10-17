/// <reference types="vite/client" />

/**
 * Migration 0032:
 * Adiciona o campo `is_default` (bool, não-obrigatório) na coleção 'banks'.
 * Permite marcar um banco como padrão da empresa.
 */
migrate(
  (app) => {
    let banksCol
    try {
      banksCol = app.findCollectionByNameOrId('banks')
    } catch (_) {
      return
    }

    if (!banksCol.fields.getByName('is_default')) {
      banksCol.fields.add(
        new BoolField({
          name: 'is_default',
          required: false,
        }),
      )
      app.save(banksCol)
    }
  },
  (app) => {
    try {
      const banksCol = app.findCollectionByNameOrId('banks')
      const field = banksCol.fields.getByName('is_default')
      if (field) {
        banksCol.fields.removeByName('is_default')
        app.save(banksCol)
      }
    } catch (_) {}
  },
)
