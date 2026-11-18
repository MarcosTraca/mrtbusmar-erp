/**
 * AGENTE — MENSAGENS PRONTAS (/agentes/mensagens).
 * Lista pendências por cliente (pós-venda, títulos a vencer e vencidos) com a
 * mensagem pronta (template de agent_config) e envio por WhatsApp/e-mail com
 * destinatário EDITÁVEL (PosVendaSendModal).
 * Acesso: Comercial (só pós-venda); Financeiro/Gerência/Administrador (tudo).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bot,
  Loader2,
  RefreshCw,
  MessageCircle,
  Mail,
  ShieldAlert,
  Clock3,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { PosVendaSendModal } from '@/components/PosVendaSendModal'
import { fetchPendenciasAgente, type PendenciaAgente } from '@/services/agentMessages'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import pb from '@/lib/pocketbase/client'
import { collectClientRecipients, type ClientRecipientOption } from '@/lib/clientRecipients'
import { type ClientModel } from '@/services/clients'

type Visao = 'todas' | 'pos_venda' | 'financeiro_a_vencer' | 'financeiro_vencido'

export function AgentMensagens() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [pendencias, setPendencias] = useState<PendenciaAgente[]>([])
  const [loading, setLoading] = useState(true)
  const [visao, setVisao] = useState<Visao>('todas')
  const podeFinanceiro = useMessagingPermission()
  const podeItem = useSendItemPermission('agente_mensagens')
  const [modal, setModal] = useState<{
    pendencia: PendenciaAgente
    canal: 'whatsapp' | 'email'
  } | null>(null)
  const [destEdit, setDestEdit] = useState<{ whatsapp: string; email: string } | null>(null)
  // Contatos do cadastro do cliente da pendência aberta (autopreenchimento 0.0.828)
  const [contactOptions, setContactOptions] = useState<ClientRecipientOption[]>([])

  /** Busca o cadastro do cliente da pendência para os contatos do autopreenchimento. */
  const carregarContatos = async (clientId: string) => {
    setContactOptions([])
    if (!clientId) return
    try {
      const c = await pb.collection('clients').getOne(clientId, { requestKey: null })
      setContactOptions(collectClientRecipients(c as unknown as ClientModel))
    } catch {
      /* cliente removido — modal segue com campo livre editável */
    }
  }

  const carregar = useCallback(async () => {
    setLoading(true)
    try {
      const nome = formatDisplayName(user)
      const res = await fetchPendenciasAgente(nome)
      setPendencias(res.pendencias)
    } catch {
      toast({ title: 'Erro ao carregar pendências', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [user, toast])

  useEffect(() => {
    carregar()
  }, [carregar])

  const lista = useMemo(
    () =>
      pendencias
        .filter((p) => (visao === 'todas' ? true : p.tipo === visao))
        .filter((p) => (podeFinanceiro ? true : p.tipo === 'pos_venda'))
        .sort((a, b) => a.clientName.localeCompare(b.clientName)),
    [pendencias, visao, podeFinanceiro],
  )

  const contagem = useMemo(
    () => ({
      pos_venda: pendencias.filter((p) => p.tipo === 'pos_venda').length,
      financeiro_a_vencer: pendencias.filter((p) => p.tipo === 'financeiro_a_vencer').length,
      financeiro_vencido: pendencias.filter((p) => p.tipo === 'financeiro_vencido').length,
    }),
    [pendencias],
  )

  const abrirEnvio = (p: PendenciaAgente, canal: 'whatsapp' | 'email') => {
    const dest =
      destEdit?.[canal] ||
      (canal === 'whatsapp' ? p.vars['{WHATSAPP}'] || '' : p.vars['{EMAIL}'] || '')
    setModal({ pendencia: p, canal })
    void carregarContatos(p.clientId)
  }

  const chips: {
    key: Visao
    label: string
    badge?: number
    icon: React.ComponentType<{ className?: string }>
  }[] = [
    { key: 'todas', label: 'TODAS', icon: MessageCircle },
    { key: 'pos_venda', label: 'PÓS-VENDA', badge: contagem.pos_venda, icon: Clock3 },
    {
      key: 'financeiro_a_vencer',
      label: 'A VENCER',
      badge: contagem.financeiro_a_vencer,
      icon: Clock3,
    },
    {
      key: 'financeiro_vencido',
      label: 'VENCIDOS',
      badge: contagem.financeiro_vencido,
      icon: AlertTriangle,
    },
  ]

  if (!podeItem) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <ShieldAlert className="h-10 w-10 text-red-600" />
        <h1 className="text-xl font-bold uppercase text-[#1B2A38] dark:text-white text-center">
          ACESSO RESTRITO
        </h1>
        <p className="text-sm text-[#5A6D80] dark:text-[#8EABC0] text-center max-w-md uppercase">
          SEU USUÁRIO NÃO TEM PERMISSÃO PARA MENSAGENS DO AGENTE. FALE COM A GERÊNCIA.
        </p>
      </div>
    )
  }

  if (!podeFinanceiro && visao !== 'todas' && visao !== 'pos_venda') {
    setVisao('pos_venda')
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] dark:bg-[#0D141D]">
      <div className="bg-[#2070A0] px-4 sm:px-6 py-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[rgba(255,255,255,0.12)] border border-white/40">
              <Bot className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-serif italic font-bold text-white uppercase">
                PÓS-VENDA & COBRANÇA — MENSAGENS PRONTAS
              </h1>
              <p className="text-xs text-white/90 uppercase">
                PENDÊNCIAS DO AGENTE COM MENSAGEM PRONTA POR CLIENTE (DESTINATÁRIO EDITÁVEL NO
                ENVIO)
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={carregar}
            disabled={loading}
            className={HEADER_BTN_CLASS}
            style={HEADER_BTN_STYLE}
            title="ATUALIZAR MENSAGENS"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-white" style={{ color: '#FFFFFF' }} />
            ) : (
              <RefreshCw className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
            )}
            <span className="text-white" style={{ color: '#FFFFFF' }}>
              ATUALIZAR
            </span>
          </Button>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-6 max-w-5xl mx-auto space-y-4">
        {/* Filtro por tipo */}
        <div className="flex flex-wrap gap-2">
          {chips.map((c) => {
            const Icon = c.icon
            const oculto = !podeFinanceiro && c.key !== 'todas' && c.key !== 'pos_venda'
            if (oculto) return null
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setVisao(c.key)}
                className={`h-8 px-3 rounded-full text-[11px] font-bold uppercase flex items-center gap-1.5 border transition-colors ${
                  visao === c.key
                    ? 'bg-[#2070A0] text-white border-[#2070A0]'
                    : 'bg-white dark:bg-[#111A24] text-[#5A6D80] dark:text-[#8EABC0] border-[#D6E3EE] dark:border-[#203144] hover:border-[#2070A0]'
                }`}
              >
                {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
                {c.label}
                {typeof c.badge === 'number' && c.badge > 0 ? (
                  <span
                    className={`ml-1 px-1.5 rounded-full text-[10px] ${
                      visao === c.key
                        ? 'bg-white/20 text-white'
                        : 'bg-[#E3EEF7] dark:bg-[#1B2A3A] text-[#2070A0] dark:text-[#6DB8E8]'
                    }`}
                  >
                    {c.badge}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5A6D80] uppercase">
            <Loader2 className="h-4 w-4 animate-spin" /> COLETANDO PENDÊNCIAS...
          </div>
        ) : lista.length === 0 ? (
          <div className="rounded-2xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] p-10 text-center">
            <Bot className="h-10 w-10 mx-auto text-[#2070A0] dark:text-[#6DB8E8]" />
            <p className="mt-3 text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
              NENHUMA PENDÊNCIA NO MOMENTO
            </p>
            <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
              OS AGENDAMENTOS SEGUIEM OS DIAS DEFINIDOS EM CONFIGURAÇÃO DO AGENTE.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {lista.map((p) => (
              <div
                key={p.chave}
                className="rounded-2xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
                      {p.clientName}
                    </span>
                    <span className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      {p.refLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => abrirEnvio(p, 'whatsapp')}
                      className="h-8 px-3 rounded-lg bg-[#25D366] hover:bg-[#1EB855] text-white text-[11px] font-bold uppercase flex items-center gap-1.5"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WHATSAPP
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => abrirEnvio(p, 'email')}
                      className="h-8 px-3 rounded-lg text-[11px] font-bold uppercase flex items-center gap-1.5"
                    >
                      <Mail className="h-3.5 w-3.5" /> E-MAIL
                    </Button>
                  </div>
                </div>
                {p.template ? (
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#E3EEF7] dark:bg-[#1B2A3A] text-[10px] font-bold text-[#2070A0] dark:text-[#6DB8E8] uppercase">
                    {p.template.nome}
                  </span>
                ) : null}
                <pre className="whitespace-pre-wrap text-xs text-[#1B2A38] dark:text-[#E1EAF2] bg-[#F8FBFD] dark:bg-[#0D141D] rounded-xl p-3 border border-[#D6E3EE] dark:border-[#203144] font-sans">
                  {p.mensagem}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal && (
        <PosVendaSendModal
          open
          onClose={() => setModal(null)}
          destinatarioInicial={
            modal.canal === 'whatsapp'
              ? destEdit?.whatsapp || modal.pendencia.vars['{WHATSAPP}'] || ''
              : destEdit?.email || modal.pendencia.vars['{EMAIL}'] || ''
          }
          assunto={modal.pendencia.assunto}
          mensagem={modal.pendencia.mensagem}
          contexto={`${modal.canal}:${modal.pendencia.refId}`}
          clientRecipients={contactOptions}
        />
      )}
    </div>
  )
}
