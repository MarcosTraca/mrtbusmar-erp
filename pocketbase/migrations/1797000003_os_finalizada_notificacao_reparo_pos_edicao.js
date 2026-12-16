/// <reference path="../pb_data/types.d.ts" />
// [0.0.1351 / Reparo 1797000003] O template 'os_finalizada_notificacao'
// (document_texts) foi REEDITADO manualmente pela equipe (~22:17) e saiu SEM o
// marcador {numero_ps} na linha da proposta — o aviso de OS finalizada passou a
// sair sem o número da PS (a OS 1181/26 também tem ref_proposal_number vazio,
// agravando). A migração 1797000002 era no-op nesse estado ("padrão antigo
// ausente"), então nada consertou.
//
// Reparo CONDICIONAL: reinsere a linha "Proposta de serviço:* {numero_ps}"
// imediatamente após a linha "Ordem de serviço", SOMENTE quando o conteúdo não
// tem {numero_ps} — preserva TODO o resto do texto reeditado pela equipe, nunca
// sobrescreve às cegas. Idempotente (segunda passada = no-op).
// RASTRO: migration_logs run_key 'os-finalizada-ps-1797000003' — conferir com
// db_query: {"collection":"migration_logs","filter":"run_key~'os-finalizada-ps-1797000003'"}
migrate(
  (app) => {
    const RUN_KEY = 'os-finalizada-ps-1797000003'
    const PS_LINE = 'Proposta de serviço:* {numero_ps}'

    let logsCol = null
    try {
      logsCol = app.findCollectionByNameOrId('migration_logs')
    } catch (_) {
      logsCol = null
    }
    function addLog(status, message) {
      if (!logsCol) return
      try {
        const r = new Record(logsCol)
        r.set('run_key', RUN_KEY)
        r.set('collection_name', 'document_texts')
        r.set('record_id', '')
        r.set('status', status)
        r.set('message', String(message).slice(0, 500))
        app.save(r)
      } catch (_) {}
    }

    try {
      const rec = app.findFirstRecordByFilter('document_texts', "key = 'os_finalizada_notificacao'")
      if (!rec) {
        addLog('noop', 'registro os_finalizada_notificacao não encontrado')
        return
      }
      const content = String(rec.getString('content') || '')
      if (/\{\s*numero_ps\s*\}/i.test(content)) {
        addLog('noop', '{numero_ps} já presente — nada a fazer')
        return
      }
      if (!/Ordem de serviço/i.test(content)) {
        addLog('noop', 'linha Ordem de serviço não localizada — reparo manual necessário')
        return
      }
      const replaced = content.replace(/(Ordem de serviço[^\n]*\n)/i, '$1' + PS_LINE + '\n')
      if (replaced === content) {
        addLog('noop', 'replace não alterou o conteúdo')
        return
      }
      rec.set('content', replaced)
      app.save(rec)
      addLog('ok', 'linha Proposta de serviço:* {numero_ps} reinserida após edição manual')
      console.log('[1797000003] document_texts: {numero_ps} reinsereido com rastro')
    } catch (err) {
      addLog('error', String(err))
      throw err
    }
  },
  (app) => {
    // down: remove a linha reinserida só se ela estiver exatamente como gravada
    try {
      const rec = app.findFirstRecordByFilter('document_texts', "key = 'os_finalizada_notificacao'")
      if (!rec) return
      const content = String(rec.getString('content') || '')
      const updated = content.replace(PS_LINE + '\n', '')
      if (updated !== content) {
        rec.set('content', updated)
        app.save(rec)
      }
    } catch (_) {}
  },
)
