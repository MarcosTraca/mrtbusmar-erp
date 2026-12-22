/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1372 — Cartão de prévia (og:image) dos envios pelo WhatsApp.
 *
 * Cartão = imagem 1200×630 com a LOGO DA EMPRESA INTEIRA (contain-fit,
 * sem corte, fundo branco) gerada a partir do campo `logo` do
 * company_profile e gravada no campo `og_image` do MESMO registro.
 *
 * Dispara em onCreate/onUpdate do company_profile: sempre que a logo mudar
 * em "Minha Empresa", o cartão é regenerado automaticamente (regra da
 * usuária: "adequar o tamanho para caber certo sem corte no quadro").
 *
 * O front (index.html + setOgMetaTags) serve esse arquivo como og:image —
 * o crawler do WhatsApp não roda JS, então o cartão é servido SEM depender
 * de execução de script na página pública.
 */
const registerOgCardGenerator = () => {
  const OG_W = 1200
  const OG_H = 630
  const PADDING = 60 // respiro ao redor da logo

  const needsRegen = (rec, oldLogo, newLogo) => {
    const og = String(rec.getString('og_image') || '').trim()
    if (!og) return true
    // logo trocada (nome do arquivo mudou) → regenera
    if (oldLogo && newLogo && oldLogo !== newLogo) return true
    // og_image ainda é a cópia provisória da logo crua (migração) → regenera
    return og.indexOf('og_') === 0
  }

  const buildCard = (app, col, rec, logoName) => {
    const src = $filesystem.fileFromPath(
      $app.dataDir() + '/storage/' + col.id + '/' + rec.id + '/' + logoName,
    )
    if (!src) return
    try {
      // PocketBase v0.23+: $filesystem.fileFromPath → typesystem File
      const dst = $filesystem.fileFromPath(
        $app.dataDir() +
          '/storage/' +
          col.id +
          '/' +
          rec.id +
          '/ogcard_' +
          rec.id +
          '_' +
          Date.now() +
          '.jpg',
      )
      try {
        const img = $os.img.open(src.reader())
        const iw = img.width()
        const ih = img.height()
        if (!iw || !ih) return
        // escala "contain": a logo INTEIRA dentro do quadro, sem corte
        const scale = Math.min((OG_W - PADDING * 2) / iw, (OG_H - PADDING * 2) / ih)
        const w = Math.max(1, Math.round(iw * scale))
        const h = Math.max(1, Math.round(ih * scale))
        const x = Math.round((OG_W - w) / 2)
        const y = Math.round((OG_H - h) / 2)

        const canvas = $os.img.new(OG_W, OG_H, '#ffffff')
        canvas.draw(img, x, y, w, h)
        canvas.save(dst.path(), 'jpg', 92)
        rec.set('og_image', dst.name())
        app.save(rec)
        console.log('[OG_CARD] cartão og_image regenerado p/ ' + rec.id)
      } finally {
        if (dst && dst.close) dst.close()
      }
    } finally {
      if (src && src.close) src.close()
    }
  }

  const handler = (e) => {
    try {
      const rec = e.record
      const col = rec.collection()
      if (col.name !== 'company_profile') return

      const newLogo = String(rec.getString('logo') || '').trim()
      let oldLogo = ''
      try {
        const orig = e.record.original()
        oldLogo = String(orig.getString('logo') || '').trim()
      } catch (_) {
        oldLogo = ''
      }

      if (!newLogo) return // sem logo → nada a gerar
      if (!needsRegen(rec, oldLogo, newLogo)) return

      buildCard($app, col, rec, newLogo)
    } catch (err) {
      // NUNCA bloqueia o save do perfil da empresa por falha no cartão
      console.log('[OG_CARD] falha ao gerar cartão (não bloqueia save): ' + err)
    }
  }

  onRecordAfterCreateSuccess('company_profile').add(handler)
  onRecordAfterUpdateSuccess('company_profile').add(handler)
}

registerOgCardGenerator()
