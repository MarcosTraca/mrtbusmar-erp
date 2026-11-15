import pb from '@/lib/pocketbase/client'
import {
  calcularSaudeFinanceira,
  defaultPeriodo,
  resumoParaAgente,
} from '@/services/saudeFinanceira'

/**
 * CHAT DO AGENTE NATIVO — SAÚDE FINANCEIRA
 * Usa a Chat API nativa de agentes do Skip Cloud ($ai.agents.define), via pb.send.
 * Nenhum endpoint artesanal: a rota é a padrão /api/skip/ai/agents/{slug}/chat.
 */

export interface AgentChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export const SAUDE_FINANCEIRA_AGENT_SLUG = 'saude-financeira-mrt'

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
  reply?: string
  text?: string
}

/**
 * Envia o histórico + pergunta ao agente nativo, com o resumo dos indicadores
 * do período selecionado anexado (as ferramentas nativas completam o resto).
 */
export async function sendSaudeFinanceiraChat(
  question: string,
  history: AgentChatMessage[],
  contextText: string,
  periodo: { startDate: string; endDate: string },
): Promise<string> {
  const conteudo = [
    `PERGUNTA: ${question}`,
    '',
    'CONTEXTO DA PÁGINA — INDICADORES CALCULADOS DO FINANCEIRO (período selecionado pelo usuário):',
    contextText,
  ].join('\n')

  try {
    const data = await pb.send<ChatApiResponse>(
      `/api/skip/ai/agents/${SAUDE_FINANCEIRA_AGENT_SLUG}/chat`,
      {
        method: 'POST',
        body: {
          messages: [
            ...history.map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: conteudo },
          ],
          context: {
            modulo: 'saude-financeira',
            periodo,
          },
        },
      },
    )

    const answer = data?.content || data?.reply || data?.text
    if (!answer || !answer.trim()) {
      throw new AgentChatError('O assistente não retornou resposta.')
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
