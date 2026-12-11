/// <reference path="../pb_data/types.d.ts" />
// [0.0.1332 / Reparo 1797000002] Correção do rótulo da PS na notificação de
// MATERIAL FINALIZADO da OS — o template 'os_finalizada_notificacao'
// (document_texts) usava {numero} nas DUAS linhas, então a saída mostrava
// "Proposta de serviço: OS nº X/26" (rótulo trocado). O 0.0.1331 já entende
// {numero_ps} client-side em buildOrderFinishedMessageBody ("PS nº X/YY" ou
// string vazia quando a OS não tem proposta vinculada).
//
// Substituição CONDICIONAL por regex com whitespace flexível (\s+), tolerante a
// variações do texto editado manualmente pelo usuário em 2026-10-19. SÓ grava se
// o padrão antigo existir E o novo não — nunca sobrescreve às cegas.
// RASTRO na coleção migration_logs (padrão 0.0.1119/1767511203): migração pode
// rodar "applied" sem efeito e sem log legível — aqui deixa conferência por
// leitura via db_query: {"collection":"migration_logs","filter":"run_key ~ 'os-finalizada-ps-1797000002'"}
migrate(
  (app) => {
    const RUN_KEY = 'os-finalizada-ps-1797000002'
    const OLD_RE = /Proposta de serviço:\*?\s*\{\s*numero\s*\}/
    const NEW_TEXT = 'Proposta de serviço:* {numero_ps}'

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
        console.log('[1797000002] document_texts: registro não encontrado — no-op')
        return
      }
      const content = String(rec.getString('content') || '')
      if (!OLD_RE.test(content)) {
        addLog('noop', 'padrão antigo ausente — registro já corrigido ou editado manualmente')
        console.log('[1797000002] padrão antigo ausente — no-op')
        return
      }
      const replaced = content.replace(OLD_RE, NEW_TEXT)
      if (replaced === content) {
        addLog('noop', 'replace não alterou o conteúdo')
        return
      }
      rec.set('content', replaced)
      app.save(rec)
      addLog('ok', 'conteúdo atualizado; {numero} -> {numero_ps} na linha Proposta de serviço')
      console.log('[1797000002] document_texts atualizado com rastro')
    } catch (err) {
      addLog('error', String(err))
      throw err
    }
  },
  (app) => {
    // down: restaura {numero} na linha da PS só se {numero_ps} estiver presente
    try {
      const rec = app.findFirstRecordByFilter('document_texts', "key = 'os_finalizada_notificacao'")
      if (!rec) return
      const content = String(rec.getString('content') || '')
      if (!content.includes('{numero_ps}')) return
      rec.set(
        'content',
        content.replace(
          /Proposta de serviço:\*?\s*\{\s*numero_ps\s*\}/,
          'Proposta de serviço:* {numero}',
        ),
      )
      app.save(rec)
    } catch (_) {}
  },
)
