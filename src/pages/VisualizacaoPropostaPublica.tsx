import { useState, useEffect, useRef } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import {
  getPublicServiceProposalByToken,
  formatProposalOfficialNumber,
  getProposalReviewUrl,
  approveProposalByClient,
  rejectProposalByClient,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { ProposalPrintView } from '@/components/ProposalPrintView'
import { createNotification } from '@/services/notifications'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Printer,
  FileText,
  Star,
  Loader2,
  ShieldCheck,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
} from 'lucide-react'

export default function VisualizacaoPropostaPublica() {
  const { token } = useParams<{ token: string }>()
  const [searchParams] = useSearchParams()
  const [proposal, setProposal] = useState<ServiceProposalModel | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const printAreaRef = useRef<HTMLDivElement>(null)

  // Estados de resposta do cliente
  const [responding, setResponding] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectError, setRejectError] = useState('')

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Link de proposta inválido.')
      return
    }

    getCompanyProfile()
      .then((cp) => setCompanyProfile(cp))
      .catch(() => null)

    getPublicServiceProposalByToken(token)
      .then(async (prop) => {
        setProposal(prop)
        const officialNum = formatProposalOfficialNumber(
          prop.number,
          prop.proposal_seq,
          prop.proposal_year,
        )

        // Atualiza título da aba do navegador
        document.title = `MRT BUSMAR - Prop. Serv nº ${officialNum}`

        // Notificação de visualização pública da proposta (apenas 1x por sessão de navegador)
        const sessionKey = `viewed_public_prop_${prop.id}`
        if (!sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, 'true')
          const clientName = prop.expand?.client?.name || 'Cliente'
          createNotification({
            title: `Proposta ${officialNum} visualizada via link`,
            message: `O cliente ${clientName} abriu a proposta pelo link compartilhável.`,
            type: 'proposal_viewed',
            service_proposal: prop.id,
            link: `/propostas/${prop.id}`,
            metadata: { proposalNumber: officialNum, clientName, viaPublicLink: true },
          }).catch(() => null)
        }

        // Se veio com query param de ação (ex: ?acao=aprovar ou ?acao=rejeitar) e ainda não foi respondida
        const acao = searchParams.get('acao')
        if (acao === 'aprovar' && !prop.client_response) {
          try {
            setResponding(true)
            const res = await approveProposalByClient(token)
            setProposal(res.proposal)
            setFeedbackMessage(
              'Resposta registrada com sucesso! Proposta Aprovada. Nossa equipe foi notificada.',
            )
          } catch (e: any) {
            console.error(e)
          } finally {
            setResponding(false)
          }
        } else if (acao === 'rejeitar' && !prop.client_response) {
          setShowRejectForm(true)
        }
      })
      .catch((err) => {
        console.error('Erro ao carregar proposta pública:', err)
        setError(
          'Não foi possível localizar esta proposta de serviço. O link pode ter expirado ou estar incorreto.',
        )
      })
      .finally(() => setLoading(false))

    return () => {
      document.title = 'MRT Busmar'
    }
  }, [token, searchParams])

  const handleApprove = async () => {
    if (!token || responding || proposal?.client_response) return
    setResponding(true)
    try {
      const res = await approveProposalByClient(token)
      setProposal(res.proposal)
      setFeedbackMessage('Resposta registrada com sucesso! Proposta Aprovada. Muito obrigado!')
      setShowRejectForm(false)
    } catch (err: any) {
      alert(err?.message || 'Falha ao registrar aprovação.')
    } finally {
      setResponding(false)
    }
  }

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!token || responding || proposal?.client_response) return
    const cleanReason = rejectReason.trim()
    if (!cleanReason) {
      setRejectError('Por favor, informe o motivo da não aprovação.')
      return
    }
    setRejectError('')
    setResponding(true)
    try {
      const res = await rejectProposalByClient(token, cleanReason)
      setProposal(res.proposal)
      setFeedbackMessage(
        'Resposta registrada. Agradecemos pelo feedback para aprimorarmos nosso atendimento.',
      )
      setShowRejectForm(false)
    } catch (err: any) {
      setRejectError(err?.message || 'Falha ao registrar não aprovação.')
    } finally {
      setResponding(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  const companyLogoUrl = getCompanyLogoUrl(companyProfile)

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F8F2] flex flex-col items-center justify-center p-4">
        {companyLogoUrl ? (
          <img src={companyLogoUrl} alt="MRT Busmar" className="h-12 w-auto object-contain mb-3" />
        ) : (
          <div className="h-12 w-12 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-lg mb-3">
            MB
          </div>
        )}
        <Loader2 className="h-8 w-8 animate-spin text-[#5B8C51] mb-2" />
        <p className="text-sm font-semibold text-[#22301E]">Carregando proposta em tempo real...</p>
        <p className="text-xs text-[#6E7A68] mt-1">MRT Busmar · Solução em Corte e Dobra</p>
      </div>
    )
  }

  if (error || !proposal) {
    return (
      <div className="min-h-screen bg-[#F4F8F2] flex flex-col items-center justify-center p-4">
        <div className="bg-white max-w-md w-full p-8 rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(91,140,81,0.08)] text-center space-y-4">
          {companyLogoUrl ? (
            <img
              src={companyLogoUrl}
              alt="MRT Busmar"
              className="h-12 w-auto object-contain mx-auto mb-2"
            />
          ) : (
            <div className="h-12 w-12 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-lg mx-auto mb-2">
              MB
            </div>
          )}
          <div className="h-12 w-12 rounded-2xl bg-[#FDF0EE] text-[#C76A5A] flex items-center justify-center mx-auto border border-[#F6C6C0]">
            <FileText className="h-6 w-6" />
          </div>
          <h1 className="font-serif italic font-bold text-xl text-[#22301E]">
            Proposta Não Encontrada
          </h1>
          <p className="text-xs text-[#6E7A68] leading-relaxed">
            {error || 'Não encontramos nenhuma proposta associada a este endereço.'}
          </p>
          <div className="pt-2 text-xs text-[#3F6B37] font-medium border-t border-[#EDF4E9]">
            Em caso de dúvidas, consulte nossa equipe de vendas: (21) 97993-0116
          </div>
        </div>
      </div>
    )
  }

  const officialNum = formatProposalOfficialNumber(
    proposal.number,
    proposal.proposal_seq,
    proposal.proposal_year,
  )
  const reviewUrl = getProposalReviewUrl(proposal.id)

  return (
    <div className="min-h-screen bg-[#F4F8F2] text-[#22301E] py-6 sm:py-10 px-3 sm:px-6">
      {/* Barra de Ações Superior (apenas em tela, oculta na impressão) */}
      <div className="max-w-4xl mx-auto mb-4 print:hidden space-y-3">
        {/* CABEÇALHO COM LOGO OFICIAL DA EMPRESA OU FALLBACK MB */}
        <div className="flex items-center justify-between px-2 pt-1 pb-1">
          <div className="flex items-center gap-3">
            {companyLogoUrl ? (
              <img
                src={companyLogoUrl}
                alt={companyProfile?.legal_name || 'MRT Busmar'}
                className="h-10 w-auto max-w-[150px] object-contain drop-shadow-xs"
              />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-lg shadow-sm">
                MB
              </div>
            )}
            <div>
              <h1 className="font-bold text-sm text-[#22301E] leading-tight">
                {companyProfile?.legal_name || 'MRT Busmar'}
              </h1>
              <p className="text-[11px] text-[#3F6B37] font-medium leading-none">
                Solução em Corte e Dobra RJ
              </p>
            </div>
          </div>

          <div className="text-right hidden sm:block">
            <span className="text-[11px] text-[#6E7A68]">Atendimento Comercial</span>
            <p className="text-xs font-bold text-[#22301E]">
              {companyProfile?.phone || companyProfile?.whatsapp || '(21) 97993-0116'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.06)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#5B8C51] animate-pulse" />
            <span className="text-xs font-bold text-[#22301E]">
              Proposta Atualizada em Tempo Real
            </span>
            <span className="text-xs text-[#6E7A68] hidden sm:inline">
              · Versão oficial MRT Busmar
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              onClick={handlePrint}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" />
              Imprimir / Salvar PDF
            </Button>

            <Link
              to={reviewUrl}
              className="h-9 px-3.5 rounded-xl border border-[#8FB887] text-[#2E7D32] hover:bg-[#E8F5E9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Star className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span className="hidden sm:inline">Avaliar Atendimento</span>
              <span className="sm:hidden">Avaliar</span>
            </Link>
          </div>
        </div>

        {/* FEEDBACK DE SUCESSO / REGISTRO */}
        {feedbackMessage && (
          <div className="p-4 rounded-2xl bg-[#E8F5E9] border border-[#A5D6A7] text-[#2E7D32] text-xs font-semibold flex items-center gap-2 shadow-xs animate-fade-in">
            <CheckCircle className="h-5 w-5 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {/* CARD PRINCIPAL DE INTERAÇÃO DO CLIENTE: APROVADO / NÃO APROVADO */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#DCE8D6] shadow-[0_6px_24px_rgba(91,140,81,0.08)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EDF4E9] pb-3">
            <div>
              <h2 className="font-serif italic font-bold text-base text-[#22301E] flex items-center gap-2">
                <span>Confirmação da Proposta de Serviço</span>
                <span className="font-mono text-xs not-italic font-bold text-[#5B8C51] bg-[#EDF4E9] px-2 py-0.5 rounded-md">
                  {officialNum}
                </span>
              </h2>
              <p className="text-xs text-[#6E7A68] mt-0.5">
                Responda com um clique para dar andamento ou registrar seu posicionamento
              </p>
            </div>

            {/* Estado já registrado se houver */}
            {proposal.client_response && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
                  proposal.client_response === 'Aprovado'
                    ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7]'
                    : 'bg-[#FDF0EE] text-[#C76A5A] border-[#F6C6C0]'
                }`}
              >
                {proposal.client_response === 'Aprovado' ? (
                  <CheckCircle className="h-3.5 w-3.5 stroke-[2.5]" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 stroke-[2.5]" />
                )}
                Resposta registrada: {proposal.client_response}
              </span>
            )}
          </div>

          {/* Se o cliente ainda NÃO respondeu: exibir botões de ação */}
          {!proposal.client_response ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  onClick={handleApprove}
                  disabled={responding}
                  className="h-11 px-6 rounded-2xl bg-[#2E7D32] hover:bg-[#205723] text-white font-bold text-xs shadow-[0_4px_14px_rgba(46,125,50,0.25)] flex items-center gap-2"
                >
                  {responding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle className="h-4 w-4" />
                  )}
                  <span>Aprovado</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRejectForm((v) => !v)}
                  disabled={responding}
                  className="h-11 px-6 rounded-2xl border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FDF0EE] font-bold text-xs flex items-center gap-2"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Não Aprovado</span>
                </Button>

                <span className="text-[11px] text-[#6E7A68]">
                  Se você não interagir agora, o status da proposta permanece inalterado.
                </span>
              </div>

              {/* Formulário de Motivo quando clica em Não Aprovado */}
              {showRejectForm && (
                <form
                  onSubmit={handleRejectSubmit}
                  className="p-4 rounded-2xl bg-[#FFFBFB] border border-[#F6C6C0] space-y-3 animate-fade-in"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#C76A5A]">
                    <AlertCircle className="h-4 w-4" />
                    <span>Informe o motivo da não aprovação (obrigatório):</span>
                  </div>

                  <Textarea
                    value={rejectReason}
                    onChange={(e) => {
                      setRejectReason(e.target.value)
                      if (rejectError) setRejectError('')
                    }}
                    placeholder="Ex: Preço acima do orçamento, prazo incompatível com a obra, alteração de projeto..."
                    rows={3}
                    className="w-full text-xs rounded-xl border-[#F6C6C0] focus:ring-[#C76A5A] bg-white"
                  />

                  {rejectError && (
                    <p className="text-[11px] text-[#C76A5A] font-semibold">{rejectError}</p>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="submit"
                      disabled={responding}
                      className="h-9 px-5 rounded-xl bg-[#C76A5A] hover:bg-[#A94C3D] text-white font-bold text-xs flex items-center gap-1.5"
                    >
                      {responding ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Enviando...</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Confirmar Não Aprovação</span>
                        </>
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => {
                        setShowRejectForm(false)
                        setRejectError('')
                      }}
                      className="h-9 px-3 rounded-xl text-xs text-[#6E7A68]"
                    >
                      Cancelar
                    </Button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* Estado já respondido */
            <div
              className={`p-4 rounded-2xl border ${
                proposal.client_response === 'Aprovado'
                  ? 'bg-[#F4F9F2] border-[#C8E6C9]'
                  : 'bg-[#FFF8F7] border-[#FFCDD2]'
              } space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#22301E]">
                  {proposal.client_response === 'Aprovado' ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-[#2E7D32]" />
                      <span className="text-[#2E7D32]">Proposta aprovada por você</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4 text-[#C76A5A]" />
                      <span className="text-[#C76A5A]">Proposta não aprovada por você</span>
                    </>
                  )}
                </div>

                {proposal.client_response_date && (
                  <span className="text-[11px] text-[#6E7A68] flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {new Date(proposal.client_response_date).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>

              {proposal.client_response === 'Aprovado' && proposal.ref_order_number && (
                <p className="text-xs text-[#2E7D32] font-medium">
                  Ordem de Serviço vinculada gerada:{' '}
                  <span className="font-bold font-mono">{proposal.ref_order_number}</span>. Nossa
                  produção já foi acionada.
                </p>
              )}

              {proposal.client_response === 'Não Aprovado' && proposal.rejection_reason && (
                <div className="pt-2 border-t border-[#F6C6C0]/50 text-xs text-[#22301E]">
                  <span className="font-bold text-[#C76A5A] block text-[11px] uppercase tracking-wider">
                    Motivo registrado:
                  </span>
                  <p className="italic text-[#445240] mt-0.5">"{proposal.rejection_reason}"</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Visualização Impressa e de Leitura Oficial */}
      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(91,140,81,0.08)] overflow-hidden print:border-0 print:shadow-none print:rounded-none">
        <ProposalPrintView
          ref={printAreaRef}
          proposal={proposal}
          hidePrices={false}
          hidePaymentTerms={false}
        />
      </div>

      {/* Rodapé Informativo */}
      <div className="max-w-4xl mx-auto text-center mt-6 text-xs text-[#6E7A68] space-y-1 print:hidden">
        <p className="flex items-center justify-center gap-1.5 font-medium">
          <ShieldCheck className="h-4 w-4 text-[#5B8C51]" />
          Visualização oficial protegida e auditada da MRT Busmar Corte e Dobra
        </p>
        <p className="text-[11px] text-[#8FB887]">
          Este documento reflete a versão mais recente cadastrada em nosso sistema.
        </p>
      </div>
    </div>
  )
}
