// 0.0.1332 — Correção do rótulo da PS na notificação de MATERIAL FINALIZADO.
// O template 'os_finalizada_notificacao' (document_texts) usava {numero} nas duas
// linhas (Proposta de serviço e Ordem de Serviço), então a PS saía rotulada "OS nº".
// Este migration troca '*Proposta de serviço:* {numero}' por '*Proposta de serviço:* {numero_ps}'
// no registro live (id 8gvnbdqy353qa30) — {numero_ps} é resolvido client-side em
// buildOrderFinishedMessageBody (0.0.1331) como "PS nº X/YY" ou string vazia.
//
// CONDICIONAL/IDEMPOTENTE: só grava se o conteúdo ainda contiver o padrão antigo
// (o registro foi editado manualmente pelo usuário em 2026-10-19 — nunca sobrescrever
// às cegas). Sem o padrão, é no-op.
migrate(
  (app) => {
    const OLD_PATTERN = '*Proposta de serviço:* {numero}'
    const NEW_PATTERN = '*Proposta de serviço:* {numero_ps}'
    // Busca por KEY (não por id fixo): em uma cópia do projeto o registro pode
    // não existir com o mesmo id — ausente = no-op.
    let rec = null
    try {
      rec = app.findFirstRecordByFilter('document_texts', "key = 'os_finalizada_notificacao'", '')
    } catch (err) {
      rec = null
    }
    if (!rec) {
      console.log("document_texts 'os_finalizada_notificacao': registro não encontrado — no-op")
      return
    }
    const content = String(rec.getString('content') || '')
    if (!content.includes(OLD_PATTERN)) {
      console.log(
        "document_texts 'os_finalizada_notificacao': padrão antigo ausente — nada a fazer (registro já corrigido ou editado manualmente)",
      )
      return
    }
    rec.set('content', content.split(OLD_PATTERN).join(NEW_PATTERN))
    app.save(rec)
    console.log(
      "document_texts 'os_finalizada_notificacao': '{numero}' da linha Proposta de serviço trocado por '{numero_ps}'",
    )
  },
  (app) => {
    // down: restaura o padrão antigo apenas se o novo estiver presente
    try {
      const rec = app.findFirstRecordByFilter(
        'document_texts',
        "key = 'os_finalizada_notificacao'",
        '',
      )
      const content = String(rec.getString('content') || '')
      if (content.includes('*Proposta de serviço:* {numero_ps}')) {
        rec.set(
          'content',
          content
            .split('*Proposta de serviço:* {numero_ps}')
            .join('*Proposta de serviço:* {numero}'),
        )
        app.save(rec)
      }
    } catch (err) {
      console.log('document_texts: aviso ao reverter: ' + err)
    }
  },
)
