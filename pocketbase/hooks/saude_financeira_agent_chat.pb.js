/// <reference path="../pb_data/types.d.ts" />
/**
 * saude_financeira_agent_chat.pb.js — chat do agente nativo 'saude-financeira-mrt'.
 *
 * Padrão da plataforma (skill skip-agents): agentes nativos são DEFINIDOS em migration
 * ($ai.agents.define) e INVOCADOS em hook via $ai.agent(slug).chat — o frontend NUNCA
 * fala com /api/skip/ai/agents/{slug}/chat (rota inexistente; era a origem do 404
 * "The requested resource wasn't found" no /saude-financeira).
 *
 * Contrato: POST /backend/v1/mrt/saude-financeira/chat
 *   body: { question: string, history?: [{role:'user'|'assistant', content:string}] }
 *   → 200 { content, conversation_id }
 * Respostas da IA em streaming não são necessárias aqui: a tela aguarda a resposta
 * completa (uma chamada por pergunta, sem conversa persistida no momento).
 */
routerAdd(
  'POST',
  '/backend/v1/mrt/saude-financeira/chat',
  (e) => {
    try {
      const userId = e.auth && e.auth.id
      if (!userId) return e.unauthorizedError('Sessão expirada. Faça login novamente.')

      const body = e.requestInfo().body || {}
      const question = String(body.question || '').trim() // JSON body → String() antes de trim (padrão Goja)
      if (!question) return e.badRequestError('Pergunta vazia.')

      // Histórico do turno (a própria conversa do agente persiste no runtime nativo)
      const history = Array.isArray(body.history) ? body.history : []
      const perguntasAnteriores = []
      for (let i = 0; i < history.length; i++) {
        const m = history[i] || {}
        const role = String(m.role || '')
        const content = String(m.content || '').trim()
        if (content && (role === 'user' || role === 'assistant')) {
          perguntasAnteriores.push(role.toUpperCase() + ': ' + content)
        }
      }

      // Contexto da página (indicadores calculados) — injetado no corpo da mensagem
      const contexto = String(body.context || '').trim()
      const prefixoContexto = contexto
        ? 'CONTEXTO DA PÁGINA — INDICADORES CALCULADOS DO FINANCEIRO (período selecionado pelo usuário):\n' +
          contexto +
          '\n\n'
        : ''

      const mensagensAnteriores =
        perguntasAnteriores.length > 0
          ? 'HISTÓRICO DA CONVERSA NESTA PÁGINA (para continuidade, não repita):\n' +
            perguntasAnteriores.join('\n') +
            '\n\n'
          : ''

      const mensagem = mensagensAnteriores + prefixoContexto + 'PERGUNTA: ' + question

      const result = $ai.agent('saude-financeira-mrt').chat({
        user_id: userId,
        message: mensagem,
      })

      const content = String((result && result.content) || '').trim()
      if (!content) {
        return e.json(502, { error: 'O assistente não retornou resposta. Tente novamente.' })
      }
      return e.json(200, {
        content: content,
        conversation_id: String((result && result.conversation_id) || ''),
      })
    } catch (err) {
      // Erros de config de IA → 503; demais → 500 genérico (sem vazar detalhe interno)
      if (typeof SkipAiConfigError !== 'undefined' && err instanceof SkipAiConfigError) {
        return e.json(503, {
          error: 'IA temporariamente indisponível. Tente novamente em instantes.',
        })
      }
      console.log('[saude-financeira-chat] erro: ' + err)
      return e.json(500, { error: 'Falha ao consultar o assistente de IA. Tente novamente.' })
    }
  },
  $apis.requireAuth(),
)
