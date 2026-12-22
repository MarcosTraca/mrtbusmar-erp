/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1372 — Cartão de prévia (og:image) dos envios pelo WhatsApp.
 *
 * WhatsApp NÃO executa JavaScript: o cartão vem das tags estáticas do
 * index.html, que apontavam para a logo CRUA (retangular) — cortada nas
 * laterais no quadro quadrado do cartão ("MRT USMA").
 *
 * Solução: campo og_image (file, imagem 1200×630) no company_profile.
 * A migração:
 *  1. cria o campo `og_image` (file, single, image) se não existir;
 *  2. copia a LOGO ATUAL do registro (se houver) para og_image — via
 *     filesystem copy, sem reencodar — como ponto de partida. Quando a
 *     usuária gravar a logo em "Minha Empresa" com o app 0.0.1372, o hook
 *     onRecordUpdate gera a versão final 1200×630 contain-fit (logo inteira,
 *     sem corte, fundo branco).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('company_profile')
    let changed = false

    if (!col.fields.getByName('og_image')) {
      col.fields.add(
        new FileField({
          name: 'og_image',
          maxSelect: 1,
          maxSize: 5242880, // 5MB
          mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        }),
      )
      changed = true
    }

    // Garante que a logo aceite JPEG/PNG/WEBP (alguns bancos antigos restringem)
    try {
      const logoField = col.fields.getByName('logo')
      if (logoField && Array.isArray(logoField.mimeTypes) && logoField.mimeTypes.length > 0) {
        const wanted = ['image/jpeg', 'image/png', 'image/webp']
        const missing = wanted.filter((m) => logoField.mimeTypes.indexOf(m) === -1)
        if (missing.length > 0) {
          logoField.mimeTypes = logoField.mimeTypes.concat(missing)
          changed = true
        }
      }
    } catch (_) {
      // campo logo com outro formato — segue
    }

    if (changed) {
      app.save(col)
      console.log('[OG_CARD] campo og_image criado em company_profile')
    }

    // 2. Copia a logo atual para og_image (idempotente: só se og_image estiver vazio)
    const records = app.findRecordsByFilter('company_profile', '', '', 0, 0)
    records.forEach(function (rec) {
      var logo = String(rec.getString('logo') || '').trim()
      var og = String(rec.getString('og_image') || '').trim()
      if (!logo || og) return
      var src = null
      var dst = null
      try {
        // filesystem copy do arquivo original (a logo crua entra como cartão
        // provisório até o 1º re-save em "Minha Empresa", que regenera o
        // cartão com contain-fit). API do PocketBase: newFilesystem + copy.
        src = $filesystem.fileFromPath(
          $app.dataDir() + '/storage/' + col.id + '/' + rec.id + '/' + logo,
        )
        dst = $filesystem.fileFromPath(
          $app.dataDir() + '/storage/' + col.id + '/' + rec.id + '/og_' + logo,
        )
        src.copy(dst)
        rec.set('og_image', 'og_' + logo)
        app.save(rec)
        console.log('[OG_CARD] og_image inicial copiado da logo para ' + rec.id)
      } catch (err) {
        console.log('[OG_CARD] cópia inicial não foi possível (seguirá via hook): ' + err)
      } finally {
        if (src && src.close) src.close()
        if (dst && dst.close) dst.close()
      }
    })
  },
  (app) => {
    // down: remove o campo og_image (a logo original permanece intacta)
    try {
      const col = app.findCollectionByNameOrId('company_profile')
      const f = col.fields.getByName('og_image')
      if (f) {
        col.fields.removeByName('og_image')
        app.save(col)
      }
    } catch (e) {
      console.warn('[OG_CARD] down falhou: ' + e)
    }
  },
)
