import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Send, Bot, Loader2, User } from 'lucide-react'
import {
  sendSaudeFinanceiraChat,
  SAUDE_FINANCEIRA_AGENT_SLUG,
  SAUDE_FINANCEIRA_SUGESTOES,
  type AgentChatMessage,
} from '@/services/saudeFinanceiraAgent'
import pb from '@/lib/pocketbase/client'

interface SaudeFinanceiraChatProps {
  contextText: string
  periodo: { startDate: string; endDate: string }
  className?: string
}

interface ChatResponse {
  content?: string
  reply?: string
  text?: string
}

/**
 * Chat do ASSISTENTE DE SAÚDE FINANCEIRA (agente nativo Skip Cloud).
 * Envia o resumo dos indicadores do período como contexto junto de cada pergunta.
 */
export function SaudeFinanceiraChat({ contextText, periodo, className }: SaudeFinanceiraChatProps) {
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const contextRef = useRef(contextText)
  contextRef.current = contextText

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [messages, loading])

  const ask = async (question: string) => {
    const q = question.trim()
    if (!q || loading) return
    setError(null)
    setInput('')
    const history = messages
    setMessages([...history, { role: 'user', content: q }])
    setLoading(true)
    try {
      const conteudo = [
        `PERGUNTA: ${q}`,
        '',
        'CONTEXTO DA PÁGINA — INDICADORES CALCULADOS DO FINANCEIRO (período selecionado pelo usuário):',
        contextRef.current,
      ].join('\n')

      const data = await pb.send<ChatResponse>(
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
        throw new Error('O assistente não retornou resposta.')
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: answer.trim() }])
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha de conexão com o assistente de IA.'
      setError(`${msg} Tente novamente em instantes.`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={`flex flex-col border border-[#D6E3EE] dark:border-[#203144] rounded-xl overflow-hidden bg-white dark:bg-[#141E2B] ${className || ''}`}
    >
      <div className="flex items-center gap-2 px-4 py-3 bg-[#2070A0] text-white">
        <Bot className="h-5 w-5" />
        <div>
          <p className="text-sm font-semibold uppercase">Assistente de IA — Saúde Financeira</p>
          <p className="text-xs opacity-80">Pergunte sobre os indicadores do período selecionado</p>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 min-h-[260px] max-h-[420px] overflow-y-auto px-4 py-3 space-y-3"
      >
        {messages.length === 0 && !loading && (
          <div className="space-y-2">
            <p className="text-xs text-[#5A6B7B] dark:text-[#8FA8BD] uppercase font-medium">
              Sugestões de perguntas
            </p>
            <div className="flex flex-wrap gap-2">
              {SAUDE_FINANCEIRA_SUGESTOES.map((s) => (
                <button
                  key={s}
                  onClick={() => ask(s)}
                  className="text-xs px-3 py-1.5 rounded-full border border-[#2070A0]/40 text-[#1B5E86] dark:text-[#6DB8E8] hover:bg-[#E3EEF6] dark:hover:bg-[#1B2838] transition-colors text-left"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {m.role === 'assistant' && (
              <div className="h-7 w-7 shrink-0 rounded-full bg-[#2070A0] text-white flex items-center justify-center">
                <Bot className="h-4 w-4" />
              </div>
            )}
            <div
              className={`max-w-[80%] px-3 py-2 rounded-xl text-sm whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#2070A0] text-white rounded-br-sm'
                  : 'bg-[#E3EEF6] dark:bg-[#1B2838] text-[#1B2A38] dark:text-[#E1EAF2] rounded-bl-sm'
              }`}
            >
              {m.role === 'user' && (
                <span className="flex items-center gap-1 text-xs opacity-80 mb-1">
                  <User className="h-3 w-3" /> Você
                </span>
              )}
              {m.content}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-2 items-center text-sm text-[#5A6B7B] dark:text-[#8FA8BD]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Assistente analisando os indicadores…
          </div>
        )}

        {error && (
          <div className="text-xs px-3 py-2 rounded-lg bg-red-50 text-red-700 border border-red-200">
            {error}
          </div>
        )}
      </div>

      <form
        className="flex items-center gap-2 border-t border-[#D6E3EE] dark:border-[#203144] px-3 py-2"
        onSubmit={(e) => {
          e.preventDefault()
          ask(input)
        }}
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex.: Como melhorar minha margem líquida?"
          disabled={loading}
          className="text-sm"
        />
        <Button
          type="submit"
          size="sm"
          disabled={loading || !input.trim()}
          className="bg-[#2070A0] hover:bg-[#1B5E86] text-white"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  )
}
