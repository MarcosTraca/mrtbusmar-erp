import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import {
  getPublicServiceOrderByToken,
  parseOrderItems,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  registerServiceOrderViewPublic,
  registerOrderLinkVisitedPublic,
  confirmOrderReceiptPublic,
} from '@/services/serviceOrders'
import { setOgMetaTags } from '@/lib/ogMetaTags'
import { getCompanyAtendimentoLink } from '@/lib/companyContact'
import { toUnifiedOrderStatus } from '@/lib/executionUnitStatus'
import { Loader2, FileText, Printer, Eye, PackageCheck, CheckCircle2 } from 'lucide-react'

/**
 * 0.0.803 — Página pública de visualização da OS pelo link /os/<token>
 * (mesmo modelo da VisualizacaoPropostaPublica, identidade azul #2070A0).
 * Ao montar, chama o endpoint público /backend/v1/mrt/os-view/:token — o hook
 * grava viewed_at na 1ª visualização, incrementa view_count e notifica
 * GERENTE/ADMIN (sino). Guard de sessão evita POST repetido na mesma aba.
 */

const AZUL = '#2070A0'

function formatCurrency(v?: number): string {
  return (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateBR(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return String(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function VisualizacaoOSPublica() {
  const { token } = useParams<{ token: string }>()
  const [order, setOrder] = useState<ServiceOrderModel | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)
  // [0.0.1294] Confirmação de recebimento do MATERIAL FINALIZADO (Parte D)
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [confirmError, setConfirmError] = useState('')

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Link de OS inválido.')
      return
    }

    getCompanyProfile()
      .then((cp) => setCompanyProfile(cp))
      .catch(() => null)

    getPublicServiceOrderByToken(token)
      .then(async (os) => {
        setOrder(os)
        const numero = String(os.number || '').trim()
        document.title = `MRT BUSMAR - OS nº ${numero}`

        const logoUrl = getCompanyLogoUrl(companyProfile)
        const ogClientName =
          (os as any).expand?.client?.name || (os as any).expand?.client?.trade_name || 'Cliente'
        setOgMetaTags({
          title: `MRT BUSMAR - Ordem de Serviço nº ${numero}`,
          description: `Ordem de Serviço nº ${numero} — ${ogClientName} · MRT Busmar`,
          logoUrl: logoUrl || undefined,
          fallbackImage: `${window.location.origin}/og-image.jpeg`,
        })

        // Registra a visualização no servidor (1x por sessão de navegador):
        // o hook grava viewed_at/view_count e notifica GERENTE/ADMIN na 1ª vez.
        const sessionKey = `viewed_public_os_${os.id}`
        if (!sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, 'true')
          registerServiceOrderViewPublic(token).catch(() => null)
        }

        // [0.0.1299] Ajuste 2: abertura do link público muda o status da OS para
        // CLIENTE AVISADO server-side (hook os-visited) — silenciosa, uma vez
        // por sessão de navegador, nunca bloqueia a renderização da página.
        registerOrderLinkVisitedPublic(token).catch(() => null)
      })
      .catch((err) => {
        console.error('Erro ao carregar OS pública:', err)
        setError(
          'Não foi possível localizar esta Ordem de Serviço. O link pode ter expirado ou estar incorreto.',
        )
      })
      .finally(() => setLoading(false))

    return () => {
      document.title = 'MRT Busmar'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  const handlePrint = () => {
    const originalTitle = document.title
    document.title = `OS ${order?.number || ''}`
    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(() => {
          document.title = originalTitle
        }, 1000)
      }
    }, 150)
  }

  const companyLogoUrl = getCompanyLogoUrl(companyProfile)
  const validLogoUrl = !logoFailed && companyLogoUrl ? companyLogoUrl : null

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F2F7FA] flex flex-col items-center justify-center p-4">
        {validLogoUrl ? (
          <div className="p-1.5 bg-white rounded-xl mb-3 shadow-2xs">
            <img
              src={validLogoUrl}
              alt="MRT Busmar"
              onError={() => setLogoFailed(true)}
              className="h-12 w-auto object-contain bg-white"
            />
          </div>
        ) : (
          <div
            className="h-12 w-12 rounded-2xl text-white flex items-center justify-center font-serif italic font-bold text-lg mb-3 shadow-sm"
            style={{ backgroundColor: AZUL }}
          >
            MB
          </div>
        )}
        <Loader2 className="h-8 w-8 animate-spin mb-2" style={{ color: AZUL }} />
        <p className="text-sm font-semibold text-[#22301E]">Carregando Ordem de Serviço...</p>
        <p className="text-xs text-[#6E7A68] mt-1">MRT Busmar · Solução em Corte e Dobra</p>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#F2F7FA] flex flex-col items-center justify-center p-4">
        <div className="bg-white max-w-md w-full p-8 rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(32,112,160,0.08)] text-center space-y-4">
          {validLogoUrl ? (
            <div className="p-1.5 bg-white rounded-xl inline-block mx-auto mb-2 shadow-2xs">
              <img
                src={validLogoUrl}
                alt="MRT Busmar"
                onError={() => setLogoFailed(true)}
                className="h-12 w-auto object-contain bg-white"
              />
            </div>
          ) : (
            <div
              className="h-12 w-12 rounded-2xl text-white flex items-center justify-center font-serif italic font-bold text-lg mx-auto mb-2 shadow-sm"
              style={{ backgroundColor: AZUL }}
            >
              MB
            </div>
          )}
          <div className="h-12 w-12 rounded-2xl bg-[#FDF0EE] text-[#C76A5A] flex items-center justify-center mx-auto border border-[#F6C6C0]">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic font-bold text-xl text-[#22301E]">
            Ordem de Serviço Não Encontrada
          </h1>
          <p className="text-xs text-[#6E7A68] leading-relaxed">
            {error || 'Não encontramos nenhuma OS associada a este endereço.'}
          </p>
          <div
            className="pt-2 text-xs font-medium border-t border-[#EDF4E9]"
            style={{ color: AZUL }}
          >
            Em caso de dúvidas, consulte nossa equipe de vendas:{' '}
            {(() => {
              const { telefone, href } = getCompanyAtendimentoLink(companyProfile)
              return href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline focus-visible:underline focus-visible:outline-none"
                >
                  {telefone}
                </a>
              ) : (
                telefone
              )
            })()}
          </div>
        </div>
      </div>
    )
  }

  const items = parseOrderItems(order.items)
  const client = (order as any).expand?.client
  const clientName = client?.name || client?.trade_name || order.solicitante || 'Cliente'
  const statusProducao = String(order.status || '').trim()

  // [0.0.1294] PARTE C — Gate do MATERIAL FINALIZADO: o conteúdo só é exposto
  // quando o status de execução da mercadoria é PRONTA/PRONTO (canônico 'pronta',
  // legados 'finalizada'/'finalizado' normalizados por toUnifiedOrderStatus).
  const isStatusPronta = toUnifiedOrderStatus(statusProducao) === 'pronta'
  // [0.0.1360] Status em que o material JÁ SAIU da produção (PRONTA, CLIENTE
  // AVISADO, ENTREGUE): o aviso "Seu material ainda está em produção" NÃO pode
  // aparecer — só fica visível enquanto a OS realmente está em produção.
  const isMaterialConcluded =
    isStatusPronta ||
    toUnifiedOrderStatus(statusProducao) === 'cliente_avisado' ||
    toUnifiedOrderStatus(statusProducao) === 'entregue'
  // [0.0.1294] PARTE D — Já confirmado (ou além)? Nunca reoferece o botão.
  const isAlreadyConfirmed =
    toUnifiedOrderStatus(statusProducao) === 'cliente_avisado' ||
    toUnifiedOrderStatus(statusProducao) === 'entregue'

  const handleConfirmReceipt = async () => {
    if (!token || confirming || confirmed) return
    setConfirming(true)
    setConfirmError('')
    try {
      const res = await confirmOrderReceiptPublic(token)
      if (res.changed) {
        setConfirmed(true)
        // Atualiza o status exibido no cabeçalho para CLIENTE AVISADO
        setOrder((prev) => (prev ? { ...prev, status: 'cliente_avisado' } : prev))
      } else if (res.reason === 'status_already_confirmed_or_beyond') {
        setConfirmed(true)
      } else {
        setConfirmError('Não foi possível confirmar agora. Tente novamente.')
      }
    } catch (_) {
      setConfirmError('Não foi possível confirmar agora. Tente novamente.')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F2F7FA] text-[#1B2A38] py-6 sm:py-10 px-3 sm:px-6 print:bg-white">
      {/* Barra de ações (oculta na impressão) */}
      <div className="max-w-4xl mx-auto mb-4 print:hidden space-y-3">
        <div className="flex items-center justify-between px-2 pt-1 pb-1">
          <div className="flex items-center gap-3">
            {validLogoUrl ? (
              <div className="p-1 bg-white rounded-xl shadow-2xs flex items-center justify-center">
                <img
                  src={validLogoUrl}
                  alt={companyProfile?.legal_name || 'MRT Busmar'}
                  onError={() => setLogoFailed(true)}
                  className="h-10 w-auto max-w-[150px] object-contain bg-white"
                />
              </div>
            ) : (
              <div
                className="h-10 w-10 rounded-xl text-white flex items-center justify-center font-serif italic font-bold text-lg shadow-sm"
                style={{ backgroundColor: AZUL }}
              >
                MB
              </div>
            )}
            <div>
              <h1 className="font-bold text-sm text-[#22301E] leading-tight">
                {companyProfile?.legal_name || 'MRT Busmar'}
              </h1>
              <p className="text-[11px] font-medium leading-none" style={{ color: AZUL }}>
                Solução em Corte e Dobra RJ
              </p>
            </div>
          </div>

          <div className="text-right hidden sm:block">
            <span className="text-[11px] text-[#6E7A68]">Atendimento Comercial</span>
            <p className="text-xs font-bold text-[#22301E]">
              {(() => {
                const { telefone, href } = getCompanyAtendimentoLink(companyProfile)
                return href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {telefone}
                  </a>
                ) : (
                  telefone
                )
              })()}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(32,112,160,0.06)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full animate-pulse"
              style={{ backgroundColor: AZUL }}
            />
            <span className="text-xs font-bold text-[#22301E]">
              Ordem de Serviço Atualizada em Tempo Real
            </span>
            <span className="text-xs text-[#6E7A68] hidden sm:inline">
              · Versão oficial MRT Busmar
            </span>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="h-9 px-4 rounded-xl text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: AZUL }}
          >
            <Printer className="h-4 w-4" />
            Imprimir / Salvar PDF
          </button>
        </div>
      </div>

      {/* [0.0.1009] Cabeçalho ONLY na impressão (print:block / hidden na tela):
          logo + dados da empresa na folha — na tela o cabeçalho segue sendo
          a barra superior (barra de ações), nada muda visualmente. */}
      <div className="max-w-4xl mx-auto hidden print:block mb-3">
        <div
          className="flex items-center justify-between gap-4 pb-2 border-b-2"
          style={{ borderColor: AZUL }}
        >
          <div className="flex items-center gap-3">
            {validLogoUrl ? (
              <img
                src={validLogoUrl}
                alt={companyProfile?.legal_name || 'MRT Busmar'}
                className="h-14 w-auto max-w-[180px] object-contain"
              />
            ) : (
              <div
                className="h-14 w-14 rounded-xl text-white flex items-center justify-center font-serif italic font-bold text-xl"
                style={{ backgroundColor: AZUL }}
              >
                MB
              </div>
            )}
            <div>
              <p className="font-bold text-sm text-[#22301E] leading-tight">
                {companyProfile?.legal_name || 'MRT Busmar'}
              </p>
              <p className="text-[11px] font-medium leading-tight" style={{ color: AZUL }}>
                Solução em Corte e Dobra RJ
              </p>
              <p className="text-[10px] text-[#6E7A68] leading-tight mt-0.5">
                {[
                  [companyProfile?.address, companyProfile?.number].filter(Boolean).join(', '),
                  companyProfile?.neighborhood,
                  [companyProfile?.city, companyProfile?.state].filter(Boolean).join(' - '),
                ]
                  .filter((p) => String(p || '').trim())
                  .join(' · ')}
              </p>
              <p className="text-[10px] text-[#6E7A68] leading-tight">
                {[
                  companyProfile?.cnpj ? `CNPJ: ${companyProfile.cnpj}` : '',
                  companyProfile?.phone ? `Fone: ${companyProfile.phone}` : '',
                  companyProfile?.email || '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: AZUL }}>
              Atendimento Comercial
            </p>
            <p className="text-xs font-bold text-[#22301E]">
              {(() => {
                const { telefone, href } = getCompanyAtendimentoLink(companyProfile)
                return href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {telefone}
                  </a>
                ) : (
                  telefone
                )
              })()}
            </p>
          </div>
        </div>
      </div>

      {/* Card principal da OS */}
      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(32,112,160,0.08)] overflow-hidden print:border-0 print:shadow-none print:rounded-none">
        {/* Cabeçalho azul institucional — [0.0.1078] padding reduzido no mobile */}
        <div className="text-white px-4 py-4 sm:px-6 sm:py-5" style={{ backgroundColor: AZUL }}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">
                Ordem de Serviço
              </p>
              {/* [0.0.1278] order.number já vem "OS nº 1192/26" — sem o prefixo duplo */}
              <h2 className="font-serif italic font-bold text-2xl leading-tight">
                {String(order.number || '').trim()}
              </h2>
              {order.ref_proposal_number && (
                <p className="text-[11px] text-white/80 mt-0.5">
                  Ref. Proposta nº {String(order.ref_proposal_number).trim()}
                </p>
              )}
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-white/80">Data de emissão</p>
              <p className="text-sm font-bold">{formatDateBR(order.issue_date)}</p>
              {statusProducao && (
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-white/15 border border-white/30 text-[11px] font-bold">
                  {statusProducao.toUpperCase()}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Dados do cliente — [0.0.1078] padding reduzido no mobile */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-[#EDF4E9] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: AZUL }}>
              Cliente
            </p>
            <p className="text-sm font-bold text-[#22301E] mt-0.5">{clientName}</p>
            {(client?.phone || client?.whatsapp) && (
              <p className="text-xs text-[#6E7A68] mt-0.5">{client.whatsapp || client.phone}</p>
            )}
          </div>
          <div className="sm:text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: AZUL }}>
              Prazo de execução
            </p>
            <p className="text-sm font-bold text-[#22301E] mt-0.5">
              {order.execution_deadline || '—'}
            </p>
            {order.due_date && (
              <p className="text-xs text-[#6E7A68] mt-0.5">
                Entrega: {formatDateBR(order.due_date)}
              </p>
            )}
          </div>
        </div>

        {/* Itens / descrição — [0.0.1078] padding reduzido no mobile */}
        <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-[#EDF4E9]">
          <p
            className="text-[11px] font-bold uppercase tracking-wider mb-3"
            style={{ color: AZUL }}
          >
            {items.length > 0 ? 'Itens da Ordem de Serviço' : 'Descrição do Serviço'}
          </p>

          {items.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-[11px] sm:text-xs">
                <thead>
                  <tr className="border-b border-[#DCE8D6] bg-[#2070A0] text-white">
                    <th className="text-left py-2 pr-2 sm:pr-3 text-white font-semibold">
                      Descrição
                    </th>
                    <th className="text-center py-2 px-1 sm:px-2 text-white font-semibold w-[3.5rem]">
                      Qtd.
                    </th>
                    {items.some((i) => i.unitPrice != null) && (
                      <th className="text-right py-2 px-1 sm:px-2 text-white font-semibold w-[4.5rem] sm:w-auto">
                        Unit.
                      </th>
                    )}
                    {items.some((i) => i.subtotal != null) && (
                      <th className="text-right py-2 pl-1 sm:pl-2 pr-1 sm:pr-2 text-white font-semibold w-[4.5rem] sm:w-auto">
                        Total
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, idx) => (
                    <tr key={it.id || idx} className="border-b border-[#F0F6FA] last:border-0">
                      <td className="py-2 pr-2 sm:pr-3 text-[#22301E] break-words min-w-0">
                        <span className="font-medium break-words">
                          {it.name || it.description || 'Item'}
                        </span>
                        {Array.isArray(it.serviceTypes) && it.serviceTypes.length > 0 && (
                          <span className="block text-[11px] text-[#6E7A68] mt-0.5">
                            {it.serviceTypes.join(' · ')}
                          </span>
                        )}
                        {it.material && (
                          <span className="block text-[11px] text-[#6E7A68]">
                            Material: {it.material}
                            {it.thickness ? ` — ${it.thickness}` : ''}
                          </span>
                        )}
                      </td>
                      <td className="text-center py-2 px-1 sm:px-2 text-[#22301E] whitespace-nowrap">
                        {it.quantity}
                      </td>
                      {items.some((i) => i.unitPrice != null) && (
                        <td className="text-right py-2 px-1 sm:px-2 text-[#22301E] whitespace-nowrap">
                          {formatCurrency(it.unitPrice)}
                        </td>
                      )}
                      {items.some((i) => i.subtotal != null) && (
                        <td className="text-right py-2 pl-1 sm:pl-2 pr-1 sm:pr-2 text-[#22301E] font-semibold whitespace-nowrap">
                          {formatCurrency(it.subtotal)}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[#22301E] whitespace-pre-line">{order.description || '—'}</p>
          )}

          {order.description && items.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[#F0F6FA]">
              <p
                className="text-[11px] font-bold uppercase tracking-wider mb-1"
                style={{ color: AZUL }}
              >
                Observações
              </p>
              <p className="text-xs text-[#22301E] whitespace-pre-line">{order.description}</p>
            </div>
          )}
        </div>

        {/* Valores + forma de pagamento */}
        {(Number(order.total) > 0 || order.payment_term) && (
          <div className="px-6 py-5 border-b border-[#EDF4E9] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: AZUL }}>
                Forma de pagamento
              </p>
              <p className="text-sm font-bold text-[#22301E] mt-0.5">
                {order.payment_term || '—'}
                {order.payment_modality ? ` — ${order.payment_modality}` : ''}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: AZUL }}>
                Valor total
              </p>
              <p className="text-xl font-bold" style={{ color: AZUL }}>
                {formatCurrency(Number(order.total))}
              </p>
            </div>
          </div>
        )}

        {/* Observações técnicas (notes) */}
        {order.notes && (
          <div className="px-6 py-5">
            <p
              className="text-[11px] font-bold uppercase tracking-wider mb-1"
              style={{ color: AZUL }}
            >
              Observações Técnicas &amp; Produção
            </p>
            <p className="text-xs text-[#22301E] whitespace-pre-line">{order.notes}</p>
          </div>
        )}

        {/* Observações do Cliente — só aparece quando print_client_observations !== false */}
        {(order as any).print_client_observations !== false &&
          order.client_observations?.trim() && (
            <div className="px-6 py-5">
              <p
                className="text-[11px] font-bold uppercase tracking-wider mb-1"
                style={{ color: AZUL }}
              >
                Observações do Cliente
              </p>
              <p className="text-xs text-[#22301E] whitespace-pre-line">
                {order.client_observations.trim()}
              </p>
            </div>
          )}

        {/* [0.0.1294] PARTE C — MATERIAL FINALIZADO: só com status PRONTA/PRONTO.
            Antes disso o cliente vê um aviso amigável ("material ainda em produção"). */}
        {isStatusPronta ? (
          <div className="px-6 py-5 border-t-2 border-emerald-500/60 bg-emerald-50/60 dark:bg-emerald-950/20">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 shrink-0">
                <PackageCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold uppercase text-[#1B2A38]">
                  Material Finalizado — Pronto para Retirada
                </p>
                <p className="text-xs text-[#4A5D6E] mt-1">
                  Seu material está finalizado e disponível para retirada ou despacho. Confirme o
                  recebimento abaixo quando estiver com o material em mãos.
                </p>
              </div>
            </div>
          </div>
        ) : !isMaterialConcluded ? (
          <div className="px-6 py-4 bg-[#F0F6FA] border-t border-[#EDF4E9] text-center text-[11px] text-[#6E7A68]">
            Seu material ainda está em produção — assim que ficar pronto, avisaremos por aqui.
          </div>
        ) : null}

        {/* [0.0.1294] PARTE D — Confirmação de recebimento: muda a OS para CLIENTE AVISADO */}
        {isStatusPronta && (
          <div className="px-6 py-5 border-t border-[#EDF4E9] print:hidden">
            {confirmed || isAlreadyConfirmed ? (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-500/50 bg-emerald-50 px-4 py-3 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                <span className="text-sm font-bold uppercase">
                  Recebimento confirmado — obrigado!
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleConfirmReceipt}
                  disabled={confirming}
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-bold uppercase shadow-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {confirming ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                  {confirming ? 'CONFIRMANDO…' : 'CONFIRMAR RECEBIMENTO DO MATERIAL'}
                </button>
                <p className="text-[11px] text-[#6E7A68] text-center">
                  Ao confirmar, sua Ordem de Serviço passa para o status CLIENTE AVISADO.
                </p>
                {confirmError && (
                  <p className="text-[11px] text-[#C76A5A] text-center font-semibold">
                    {confirmError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Rodapé */}
        <div className="px-6 py-4 bg-[#F0F6FA] text-center text-[11px] text-[#6E7A68] flex items-center justify-center gap-1.5">
          <Eye className="h-3.5 w-3.5" />
          Documento acompanhado em tempo real pela equipe MRT Busmar
        </div>
      </div>

      {/* Rodapé informativo */}
      <div className="max-w-4xl mx-auto text-center mt-6 text-xs text-[#6E7A68] space-y-1 print:hidden">
        <p className="flex items-center justify-center gap-1.5 font-medium">
          <Eye className="h-4 w-4" style={{ color: AZUL }} />
          Visualização oficial protegida e auditada da MRT Busmar
        </p>
        <p className="text-[11px]">
          Este documento reflete a versão mais recente cadastrada em nosso sistema.
        </p>
      </div>
    </div>
  )
}
