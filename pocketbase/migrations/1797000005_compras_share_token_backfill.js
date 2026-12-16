/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1347 — Backfill IDEMPOTENTE de compras.share_token: gera token para toda
 * compra que ainda não tenha um. O app já gera o token no 1º envio
 * (ensureCompraShareToken); isto só preenche registros legados/existentes para
 * que o link público funcione imediatamente. No-op em banco vazio e em
 * execuções repetidas (filtra share_token = '').
 */
migrate(
  (app) => {
    const compras = app.findRecordsByFilter('compras', "share_token = ''", '', 0, 0)
    let count = 0
    compras.forEach((compra) => {
      compra.set('share_token', 'cmp_' + $security.randomString(32))
      app.save(compra)
      count++
    })
    console.log('[COMPRA_TOKEN_BACKFILL] tokens gerados:', count)
  },
  (app) => {
    // down: nada — tokens são inofensivos e a página pública depende deles.
  },
)
