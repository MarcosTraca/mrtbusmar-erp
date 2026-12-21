/// <reference path="../pb_data/types.d.ts" />
/**
 * 0.0.1369 — Backfill IDEMPOTENTE da OC (purchase_order_number) nas OS antigas.
 *
 * OS geradas antes da correção do payload do GERAR OS nasceram com
 * purchase_order_number vazio; a OC existe só na proposta de origem
 * (ex.: OS 1217/26 → PS 2545/26 → OC 4553161016). Para cada OS com o campo
 * vazio e com ref_proposal_number preenchido ("PS nº 2545/26" ou "2545/26"),
 * casa a PS por proposal_seq/proposal_year e copia a OC. No-op em banco vazio
 * e em execuções repetidas (filtra purchase_order_number = '').
 */
migrate(
  (app) => {
    // map "seq/ano(normalizado)" → OC da PS
    var normYear = function (y) {
      return y >= 2000 ? y % 100 : y
    }
    var ocByPsKey = {}
    var proposals = app.findRecordsByFilter('service_proposals', "id != ''", '', 0, 0)
    proposals.forEach(function (p) {
      var seq = p.getInt('proposal_seq', 0)
      var year = p.getInt('proposal_year', 0)
      var oc = String(p.getString('purchase_order_number') || '').trim()
      if (!seq || !year || !oc) return
      ocByPsKey[seq + '/' + normYear(year)] = oc
    })

    var count = 0
    var orders = app.findRecordsByFilter('service_orders', "purchase_order_number = ''", '', 0, 0)
    orders.forEach(function (o) {
      var ref = String(o.getString('ref_proposal_number') || '').trim()
      // ref vem com prefixo ("PS nº 2545/26") — extrai "seq/ano" por regex
      var m = ref.match(/(\d+)\s*\/\s*(\d{2,4})/)
      var oc = ''
      if (m) {
        var key = parseInt(m[1], 10) + '/' + normYear(parseInt(m[2], 10))
        oc = ocByPsKey[key] || ''
      }
      if (!oc) return
      o.set('purchase_order_number', oc)
      app.save(o)
      count++
      console.log(
        '[OC_BACKFILL] OS ' + o.getString('number') + ' ← OC ' + oc + ' (ref ' + ref + ')',
      )
    })
    console.log('[OC_BACKFILL] OS atualizadas:', count)
  },
  (app) => {
    // down: nada — copiar a OC da PS vinculada é inofensivo e o app depende disso.
  },
)
