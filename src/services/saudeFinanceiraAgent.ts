import pb from '@/lib/pocketbase/client'
import {
  calcularSaudeFinanceira,
  defaultPeriodo,
  resumoParaAgente,
} from '@/services/saudeFinanceira'

/**
 * CHAT DO AGENTE NATIVO — SAÚDE FINANCEIRA
 * Padrão da plataforma (skill skip-agents): o agente nativo 'saude-financeira-mrt' é
 * definido em migration ($ai.agents.define) e invocado por um hook server-side
 * ($ai.agent(slug).chat) exposto em /backend/v1/mrt/saude-financeira/chat.
 * NUNCA chamar /api/skip/ai/agents/{slug}/chat — essa rota não existe na plataforma
 * (era a origem do 404 "The requested resource wasn't found").
 */

export interface AgentChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export const SAUDE_FINANCEIRA_AGENT_SLUG = 'saude-financeira-mrt'
export const SAUDE_FINANCEIRA_CHAT_ENDPOINT = '/backend/v1/mrt/saude-financeira/chat'

export function getSaudeFinanceiraAgentSlug(): string {
  return SAUDE_FINANCEIRA_AGENT_SLUG
}

export const SAUDE_FINANCEIRA_SUGESTOES: string[] = [
  'Como está a margem líquida do período e por quê?',
  'Qual o ponto de equilíbrio atual e o que ele significa?',
  'Quais categorias de custo pesam mais no resultado?',
  'A empresa está gerando capital de giro suficiente?',
  'Qual mês teve o melhor resultado e o que explica isso?',
]

export class AgentChatError extends Error {}

interface ChatApiResponse {
  content?: string
  error?: string
}

/**
 * Envia a pergunta ao agente nativo, com o resumo dos indicadores do período anexado
 * (as ferramentas de leitura do agente completam o resto). O histórico da conversa na
 * página vai junto para dar continuidade.
 */
export async function sendSaudeFinanceiraChat(
  question: string,
  history: AgentChatMessage[],
  contextText: string,
  _periodo?: { startDate: string; endDate: string },
): Promise<string> {
  try {
    const data = await pb.send<ChatApiResponse>(SAUDE_FINANCEIRA_CHAT_ENDPOINT, {
      method: 'POST',
      body: {
        question,
        history: history.map((m) => ({ role: m.role, content: m.content })),
        context: contextText,
      },
    })

    const answer = data?.content
    if (!answer || !answer.trim()) {
      throw new AgentChatError(data?.error || 'O assistente não retornou resposta.')
    }
    return answer.trim()
  } catch (err) {
    if (err instanceof AgentChatError) throw err
    throw new AgentChatError(
      err instanceof Error ? err.message : 'Falha de conexão com o assistente de IA.',
    )
  }
}

/** Carrega indicadores do período e devolve o resumo textual do contexto. */
export async function loadSaudeFinanceiraContext(periodo?: {
  startDate: string
  endDate: string
}): Promise<{ resumo: string; periodo: { startDate: string; endDate: string } }> {
  const p = periodo || defaultPeriodo()
  const resultado = await calcularSaudeFinanceira(p.startDate, p.endDate)
  return { resumo: resumoParaAgente(resultado), periodo: p }
}
