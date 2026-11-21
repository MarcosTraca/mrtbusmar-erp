///
/// 0.0.879 — REPARO apply_fees (INCLUIR JUROS E MORA) EM finance_entries.
///
/// Histórico: 0.0.848→0.0.853 o padrão era MARCADO — hooks/migrations de então
/// (1750100065/0066/0068 e o cron `apply_fees_repair` em apply_fees_repair.pb.js)
/// fizeram BACKFILL de `apply_fees=true` em TODO receivable. O usuário pediu a
/// inversão: toggle default DESMARCADO, e o valor gravado vence o default — só
/// que esses true LEGADOS vencem o default na carga da OS. Esta migration grava
/// false onde o true é legado (não foi escolha do usuário).
///
/// Critério de legado (idempotente): todo receivable com apply_fees=true vira
/// false. As únicas gravações EXPLÍCITAS de true são via toggle da OS/Financeiro
/// (handleToggleApplyFees / updateFinanceEntry) — o usuário que marcar de novo
/// terá a escolha respeitada (a carga só considera true recente como escolha).
/// Receivables com apply_fees false/ausente já ficam false (no-op).
///
/// ATENÇÃO: o hook apply_fees_repair.pb.js (cron de 1 min) TEM backfill de
/// true — nesta rodada ele é REMOVIDO do hook (0.0.879) para não reverter este
/// reparo; esta migration grava false apenas UMA vez (idempotente: re-aplicar
/// não muda nada, pois após a primeira passada não existem true legados).
///
migrate(
  (app) => {
    let fixed = 0
    try {
      const entries = app.findRecordsByFilter(
        'finance_entries',
        "type='receivable' && apply_fees=true",
        '-updated',
        0,
        0,
      )
      for (const rec of entries) {
        rec.set('apply_fees', false)
        try {
          app.save(rec)
          fixed++
        } catch (errSave) {
          console.log('[0.0.879 apply_fees_repair] falha ao gravar ' + rec.id + ': ' + errSave)
        }
      }
    } catch (errFind) {
      console.log('[0.0.879 apply_fees_repair] leitura falhou (coleção ausente?): ' + errFind)
    }
    console.log('[0.0.879 apply_fees_repair] receivables apply_fees true→false: ' + fixed)
  },
  (app) => {
    // Down: no-op — não há como distinguir true legado de true escolhido
    // depois desta passada; o estado alvo (false) já é o default do toggle.
  },
)
