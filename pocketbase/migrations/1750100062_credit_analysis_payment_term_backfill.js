///
/// 0.0.833 — Backfill da tela /financeiro/analise-credito:
/// todos os clientes que estão na lista de análise de crédito passam a ter
/// payment_term = "AVISTA 50% SINAL + 50% P/RETIRADA (2X)" — forma cadastrada
/// em FORMAS DE PAGAMENTO (família à vista com divisão sinal + retirada).
///
/// "Estão na análise" = cliente com qualquer rastro de crédito:
/// credit_analyzed_at OU credit_requested_at preenchidos.
/// Idempotente: só grava onde payment_term difere do alvo; no-op em banco vazio.
/// Não toca em clientes sem rastro de análise de crédito.
///
migrate(
  (app) => {
    const targetTerm = 'AVISTA 50% SINAL + 50% P/RETIRADA (2X)'
    const clients = app.findRecordsByFilter(
      'clients',
      "credit_analyzed_at != '' || credit_requested_at != ''",
      '-updated',
      0,
      0,
    )

    let updated = 0
    for (const client of clients) {
      const currentTerm = String(client.get('payment_term') || '').trim()
      if (currentTerm === targetTerm) {
        continue
      }
      client.set('payment_term', targetTerm)
      app.save(client)
      updated++
    }

    if (updated > 0) {
      console.log(
        `[0.0.833] payment_term atualizado para "${targetTerm}" em ${updated} cliente(s) da análise de crédito.`,
      )
    }
  },
  (app) => {
    // Down: no-op seguro — não há valor anterior único para restaurar
    // (os valores originais eram heterogêneos: vazio, FATURADO 28 DD etc.).
  },
)
