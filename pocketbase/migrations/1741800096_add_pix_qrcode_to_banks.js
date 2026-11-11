/// <reference types="vite/client" />

/**
 * Migration 1741800096:
 * Adiciona à coleção 'banks' o campo pix_qrcode (file/imagem, maxSelect 1)
 * para armazenar a imagem do QR Code PIX do cadastro do banco.
 * pix_key (text) e pix_key_type (select) já existem desde a migração 0030.
 * Idempotente: só adiciona o campo se ele ainda não existir.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('banks')
    if (!col.fields.getByName('pix_qrcode')) {
      col.fields.add(
        new FileField({
          name: 'pix_qrcode',
          maxSelect: 1,
          maxSize: 5242880,
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'],
          thumbs: ['300x300'],
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('banks')
      if (col.fields.getByName('pix_qrcode')) {
        col.fields.removeByName('pix_qrcode')
        app.save(col)
      }
    } catch (_) {}
  },
)
