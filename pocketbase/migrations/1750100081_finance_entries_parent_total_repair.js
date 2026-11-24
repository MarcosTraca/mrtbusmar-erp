/**
 * 0.0.945 — Reparo do TOTAL dos títulos PAI do contas a receber (finance_entries).
 *
 * Quando uma OS gera o contas a receber com múltiplas parcelas, fica no banco um
 * título PAI (o mais "rico": NF/anexos/notas próprias — mesma lógica de
 * deduplicação do reconcile do app) que carrega o TOTAL da OS, além das parcelas
 * FILHAS (Parcela N/N). O título pai da OS 7/26 (cliente Bawner) ficou com
 * R$ 103.908,75 (igual a uma parcela) quando o correto é R$ 207.817,50 — a soma
 * das 2 parcelas.
 *
 * Regra: para cada título pai (com parcelas filhas na mesma OS), o total passa a
 * ser a soma das parcelas — preservando o que já está QUITADO (soma das parcelas
 * quitadas + soma das em aberto = total; nada é reduzido abaixo do já recebido).
 *
 * Idempotente: só grava onde o total difere da soma; em banco vazio ou sem
 * divergência, no-op. Nunca toca em títulos pagos (paid_at preenchido).
 */
migrate(
  (app) => {
    const records = app.findRecordsByFilter(
      'finance_entries',
      "type = 'receivable'",
      '-created',
      0,
      0,
    )

    // Agrupa por OS (campo relation service_order; cai para order_number quando vazio)
    const byOrder = new Map()
    for (const rec of records) {
      const so = rec.getString('service_order')
      const on = rec.getString('order_number')
      const key = so || on
      if (!key) continue
      if (!byOrder.has(key)) byOrder.set(key, [])
      byOrder.get(key).push(rec)
    }

    for (const [, group] of byOrder) {
      if (group.length < 2) continue // pai + pelo menos 1 parcela

      // PAI: o mais rico (anexos > NF própria > notas próprias), igual ao reconcile
      const richness = (rec) => {
        let s = 0
        const att = rec.get('attachments')
        if (att && att.length > 0) s += 4
        if (rec.getString('invoice_number').trim()) s += 2
        const notes = rec.getString('notes').trim()
        if (notes && !notes.startsWith('Gerado automaticamente')) s += 1
        return s
      }

      let parent = null
      let best = 1 // exige score >= 2 (apply_fees sozinho não é pai)
      for (const rec of group) {
        const sc = richness(rec)
        if (sc > best) {
          best = sc
          parent = rec
        }
      }
      if (!parent) continue

      // Parcelas FILHAS (inclui a parcela 1 deduplicada dentro do pai — a soma é a mesma)
      const parcelas = group.filter((rec) => rec.id !== parent.id)
      if (parcelas.length === 0) continue

      const totalParcelas = parcelas.reduce((sum, rec) => sum + (rec.get('amount') || 0), 0)
      const totalPai = parent.get('amount') || 0

      // Nunca reduz abaixo do que já foi recebido (títulos pagos não são tocados:
      // o filtro abaixo exclui o pai quitado da correção)
      const pago = parent.getString('paid_at').trim()
      if (pago) continue
      if (Math.abs(totalPai - totalParcelas) < 0.005) continue // já correto

      parent.set('amount', Math.round(totalParcelas * 100) / 100)
      app.save(parent)
    }
  },
  (app) => {
    // Down: sem reversão de dados (o valor correto é a soma das parcelas; reverter
    // recomporia o erro original). No-op intencional.
  },
)
