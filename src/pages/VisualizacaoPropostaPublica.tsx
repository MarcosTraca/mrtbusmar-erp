import { useState, useEffect, useRef } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import {
  getPublicServiceProposalByToken,
  formatProposalOfficialNumber,
  getProposalReviewUrl,
  approveProposalByClient,
  rejectProposalByClient,
  updateServiceProposal,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { ProposalPrintView } from '@/components/ProposalPrintView'
import { getCompanyAtendimentoLink } from '@/lib/companyContact'
import { createNotification } from '@/services/notifications'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  getGoogleReviewUrl,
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
  Check,
  X,
  MessageSquare,
  ThumbsUp,
} from 'lucide-react'
import { submitProposalReview } from '@/services/serviceProposals'
import { setOgMetaTags } from '@/lib/ogMetaTags'

export default function VisualizacaoPropostaPublica() {
  const { token } = useParams<{ token: string }>()
  const [searchParams] = useSearchParams()
  // 0.0.825: variante SEM VALORES do link público — query param ?valores=0
  // (gerado junto do link de compartilhamento em getProposalShareUrl)
  const hidePricesPublic = searchParams.get('valores') === '0'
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

  // Estados de avaliação de atendimento embutida
  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number>(0)
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewSuccess, setReviewSuccess] = useState(false)
  const [logoFailed, setLogoFailed] = useState(false)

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
        if (prop.rating) {
          setRating(prop.rating)
          setReviewComment(prop.rating_comment || '')
          setReviewSuccess(true)
        }
        const officialNum = formatProposalOfficialNumber(
          prop.number,
          prop.proposal_seq,
          prop.proposal_year,
        )

        // Atualiza título da aba do navegador
        document.title = `MRT BUSMAR - Prop. Serv nº ${officialNum}`

        // 0.0.714: og tags dinâmicas — cartão de prévia do WhatsApp com a logo INTEIRA
        const logoUrl = getCompanyLogoUrl(companyProfile)
        const ogClientName =
          prop.expand?.client?.name || prop.expand?.client?.trade_name || 'Cliente'
        setOgMetaTags({
          title: `MRT BUSMAR - Proposta de Serviço nº ${officialNum}`,
          description: `Proposta de Serviço nº ${officialNum} — ${ogClientName} · MRT Busmar`,
          logoUrl: logoUrl || undefined,
          fallbackImage: `${window.location.origin}/og-image.jpeg`,
        })

        // Notificação de visualização pública da proposta (apenas 1x por sessão de navegador)
        const sessionKey = `viewed_public_prop_${prop.id}`
        if (!sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, 'true')
          const nowIso = new Date().toISOString()
          const currentComm = (prop.commercial_status || '').trim().toLowerCase()
          // Nova etapa: "Visualizada" (apenas se estiver em "Enviada" ou "Enviada aguardando aprovação", nunca rebaixando status finais)
          // [0.0.992] client_response desatualizado é ignorado aqui da MESMA forma que em
          // getPublicServiceProposalByToken — evita piscar "Resposta registrada: Aprovada"
          // no instante em que o status comercial real não é mais Aprovada/Cancelada.
          const staleApprovedResponse =
            (prop.client_response || '').trim() === 'Aprovado' &&
            !!currentComm &&
            currentComm !== 'aprovada'
          const effectiveClientResponse = staleApprovedResponse
            ? ''
            : (prop.client_response || '').trim()

          const isEnviada =
            currentComm === 'enviada' ||
            currentComm === 'enviada aguardando aprovação' ||
            prop.status === 'enviada'
          const isFinal =
            currentComm.startsWith('aprovad') ||
            currentComm.startsWith('não aprovad') ||
            currentComm === 'recusada' ||
            currentComm === 'cancelada' ||
            prop.status === 'cancelada' ||
            prop.status === 'aceita' ||
            prop.status === 'recusada'

          if (isEnviada && !isFinal) {
            updateServiceProposal(prop.id, {
              commercial_status: 'Visualizada',
              read_at: prop.read_at || nowIso,
            })
              .then((up) => {
                setProposal((prev) =>
                  prev
                    ? { ...prev, commercial_status: 'Visualizada', read_at: up.read_at || nowIso }
                    : prev,
                )
              })
              .catch((err) => console.warn('Erro ao atualizar status para Visualizada:', err))
          } else if (!prop.read_at) {
            updateServiceProposal(prop.id, {
              read_at: nowIso,
            }).catch(() => null)
          }

          const clientName = prop.expand?.client?.name || 'Cliente'
          createNotification({
            title: `Proposta ${officialNum} visualizada pelo cliente`,
            message: `O cliente ${clientName} abriu a proposta pelo link compartilhável.`,
            type: 'proposal_viewed',
            service_proposal: prop.id,
            link: `/propostas/${prop.id}`,
            // [0.0.1150] Regra do criador: só o criador da PS recebe (não é broadcast)
            target_user: prop.responsible_user || undefined,
            metadata: { proposalNumber: officialNum, clientName, viaPublicLink: true },
          }).catch(() => null)
        }

        // Se veio com query param de ação (ex: ?acao=aprovar ou ?acao=rejeitar) e ainda não foi respondida
        // ([0.0.992] usando o client_response EFETIVO, com resposta desatualizada já invalidada)
        const acao = searchParams.get('acao')
        const canal = searchParams.get('canal') || undefined
        if (acao === 'aprovar' && !effectiveClientResponse) {
          try {
            setResponding(true)
            const res = await approveProposalByClient(token, canal)
            setProposal(res.proposal)
            setFeedbackMessage(
              'Resposta registrada com sucesso! Proposta Aprovada. Nossa equipe foi notificada.',
            )
          } catch (e: any) {
            console.error(e)
          } finally {
            setResponding(false)
          }
        } else if (acao === 'rejeitar' && !effectiveClientResponse) {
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

  // [0.0.992] Client_response EFETIVO para os handlers: resposta "Aprovado" desatualizada
  // (status comercial real não é mais "Aprovada") NÃO bloqueia nova resposta — a tela
  // volta a oferecer os botões, refletindo o status comercial real. Resposta não-aprovado
  // (cliente recusou) continua válida e mantém a tela bloqueada para nova resposta.
  const commNorm = (proposal?.commercial_status || '').trim().toLowerCase()
  const staleApproved =
    (proposal?.client_response || '').trim() === 'Aprovado' && !!commNorm && commNorm !== 'aprovada'
  const staleNotApproved =
    ((proposal?.client_response || '').trim() === 'Não Aprovado' ||
      (proposal?.client_response || '').trim() === 'Não Aprovada') &&
    !!commNorm &&
    commNorm.startsWith('aprovad')
  const effectiveClientResponse = proposal
    ? staleApproved || staleNotApproved
      ? ''
      : (proposal.client_response || '').trim()
    : ''

  const handleApprove = async () => {
    if (!token || responding || effectiveClientResponse) return
    setResponding(true)
    try {
      const canal = searchParams.get('canal') || undefined
      const res = await approveProposalByClient(token, canal)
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
    if (!token || responding || effectiveClientResponse) return
    const cleanReason = rejectReason.trim()
    if (!cleanReason) {
      setRejectError('Por favor, informe o motivo da não aprovação.')
      return
    }
    setRejectError('')
    setResponding(true)
    try {
      const canal = searchParams.get('canal') || undefined
      const res = await rejectProposalByClient(token, cleanReason, canal)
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
    const originalTitle = document.title
    document.title = `Prop. Comercial ${officialNum}`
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

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!proposal || submittingReview) return
    setSubmittingReview(true)
    try {
      const updated = await submitProposalReview(proposal.id, rating, reviewComment.trim())
      setProposal((prev) =>
        prev
          ? {
              ...prev,
              rating: updated.rating,
              rating_comment: updated.rating_comment,
              rating_date: updated.rating_date,
            }
          : updated,
      )
      setReviewSuccess(true)

      const officialNum = formatProposalOfficialNumber(
        proposal.number,
        proposal.proposal_seq,
        proposal.proposal_year,
      )
      const clientName = proposal.expand?.client?.name || 'Cliente'
      createNotification({
        title: `Avaliação recebida: Proposta ${officialNum}`,
        message: `${clientName} avaliou o atendimento com ${rating} estrela${rating > 1 ? 's' : ''}${reviewComment.trim() ? `: "${reviewComment.trim()}"` : '.'}`,
        type: 'proposal_rated',
        service_proposal: proposal.id,
        link: `/propostas/${proposal.id}`,
        // [0.0.1150] Regra do criador: só o criador da PS recebe (não é broadcast)
        target_user: proposal.responsible_user || undefined,
        metadata: {
          rating,
          comment: reviewComment.trim(),
          proposalNumber: officialNum,
          clientName,
        },
      }).catch(() => null)
    } catch (err: any) {
      alert(err?.message || 'Falha ao salvar avaliação.')
    } finally {
      setSubmittingReview(false)
    }
  }

  const ratingDescriptions: Record<number, string> = {
    1: 'Muito insatisfeito',
    2: 'Insatisfeito',
    3: 'Regular / Neutro',
    4: 'Bom atendimento',
    5: 'Excelente atendimento!',
  }

  const activeRating = hoverRating || rating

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
          <div className="h-12 w-12 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-lg mb-3 shadow-sm">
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
      <div className="min-h-screen bg-[#F2F7FA] flex flex-col items-center justify-center p-4">
        <div className="bg-white max-w-md w-full p-8 rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(91,140,81,0.08)] text-center space-y-4">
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
            <div className="h-12 w-12 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-lg mx-auto mb-2 shadow-sm">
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

  const officialNum = formatProposalOfficialNumber(
    proposal.number,
    proposal.proposal_seq,
    proposal.proposal_year,
  )
  const reviewUrl = getProposalReviewUrl(proposal.id)

  return (
    <div className="min-h-screen bg-[#F2F7FA] text-[#1B2A38] py-6 sm:py-10 px-3 sm:px-6">
      {/* Barra de Ações Superior (apenas em tela, oculta na impressão) */}
      <div className="max-w-4xl mx-auto mb-4 print:hidden space-y-3">
        {/* CABEÇALHO COM LOGO OFICIAL DA EMPRESA OU FALLBACK MB */}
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

            {/* Estado já registrado se houver — [0.0.992] usa o client_response EFETIVO
                (resposta Aprovado desatualizada perante o status comercial real não
                aparece como "Resposta registrada" e não bloqueia a aprovação) */}
            {effectiveClientResponse && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${
                  effectiveClientResponse === 'Aprovado' || effectiveClientResponse === 'Aprovada'
                    ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7]'
                    : 'bg-[#FDF0EE] text-[#C76A5A] border-[#F6C6C0]'
                }`}
              >
                {effectiveClientResponse === 'Aprovado' ||
                effectiveClientResponse === 'Aprovada' ? (
                  <CheckCircle className="h-3.5 w-3.5 stroke-[2.5]" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 stroke-[2.5]" />
                )}
                Resposta registrada:{' '}
                {effectiveClientResponse === 'Aprovado'
                  ? 'Aprovada'
                  : effectiveClientResponse === 'Não Aprovado'
                    ? 'Não Aprovada'
                    : effectiveClientResponse}
              </span>
            )}
          </div>

          {/* Se o cliente ainda NÃO respondeu: exibir botões de ação — [0.0.992]
              client_response EFETIVO (resposta desatualizada = botões voltam) */}
          {!effectiveClientResponse ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  onClick={handleApprove}
                  disabled={responding}
                  className="h-11 px-6 rounded-2xl bg-[#2E7D32] hover:bg-[#205723] text-white font-bold text-xs shadow-[0_4px_14px_rgba(46,125,50,0.3)] flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
                >
                  {responding ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <Check className="h-4 w-4 stroke-[3] text-white" />
                  )}
                  <span>APROVADO</span>
                </Button>

                <Button
                  type="button"
                  onClick={() => setShowRejectForm((v) => !v)}
                  disabled={responding}
                  className="h-11 px-6 rounded-2xl bg-[#C76A5A] hover:bg-[#A94C3D] text-white font-bold text-xs shadow-[0_4px_14px_rgba(199,106,90,0.3)] flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
                >
                  <X className="h-4 w-4 stroke-[3] text-white" />
                  <span>NÃO APROVADO</span>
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
                          <X className="h-3.5 w-3.5 stroke-[3]" />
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
                effectiveClientResponse === 'Aprovado' || effectiveClientResponse === 'Aprovada'
                  ? 'bg-[#F4F9F2] border-[#C8E6C9]'
                  : 'bg-[#FFF8F7] border-[#FFCDD2]'
              } space-y-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#22301E]">
                  {effectiveClientResponse === 'Aprovado' ||
                  effectiveClientResponse === 'Aprovada' ? (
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

              {(effectiveClientResponse === 'Aprovado' || effectiveClientResponse === 'Aprovada') &&
                proposal.ref_order_number && (
                  <p className="text-xs text-[#2E7D32] font-medium">
                    Ordem de Serviço vinculada gerada:{' '}
                    <span className="font-bold font-mono">{proposal.ref_order_number}</span>. Nossa
                    produção já foi acionada.
                  </p>
                )}

              {(effectiveClientResponse === 'Não Aprovado' ||
                effectiveClientResponse === 'Não Aprovada') &&
                proposal.rejection_reason && (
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

        {/* CARD DE AVALIAÇÃO DO ATENDIMENTO ABAIXO DA CONFIRMAÇÃO DA PROPOSTA (Requisitos 5 e 6) */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#DCE8D6] shadow-[0_6px_24px_rgba(91,140,81,0.08)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EDF4E9] pb-3">
            <div>
              <span className="text-[11px] font-bold text-[#5B8C51] uppercase tracking-wider block">
                Avaliação do Atendimento
              </span>
              <h2 className="font-serif italic font-bold text-base text-[#22301E] mt-0.5">
                Como foi nosso atendimento?
              </h2>
              <p className="text-xs text-[#6E7A68]">
                Sua avaliação nos ajuda a aprimorar nosso atendimento
              </p>
            </div>

            {/* Botão de Avaliação com link escondido (direciona para a tela completa /avaliacao/... sem URL crua) */}
            <Link
              to={reviewUrl}
              className="h-9 px-4 rounded-xl bg-[#EDF4E9] hover:bg-[#DCE8D6] border border-[#8FB887] text-[#2E7D32] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0"
              title="Abrir página dedicada de avaliação do atendimento"
            >
              <Star className="h-3.5 w-3.5 text-[#F59E0B] fill-[#F59E0B]" />
              <span>Avaliar Atendimento</span>
            </Link>
          </div>

          {reviewSuccess ? (
            <div className="p-4 rounded-2xl bg-[#E8F5E9] border border-[#A5D6A7] text-[#2E7D32] text-xs space-y-2 animate-fade-in">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle className="h-4 w-4" />
                <span>Obrigado pela sua avaliação!</span>
              </div>
              <div className="flex items-center gap-1 text-[#F59E0B]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${
                      i < rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-gray-300'
                    }`}
                  />
                ))}
                <span className="text-xs font-bold text-[#22301E] ml-1">Nota {rating} de 5</span>
              </div>
              {reviewComment && (
                <p className="italic text-[#445240] text-[11px]">"{reviewComment}"</p>
              )}
              {rating >= 4 && (
                <div className="pt-2 border-t border-[#A5D6A7]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-[11px] text-[#2E7D32]">
                    Que bom que gostou! Se puder, conte sua experiência no Google.
                  </span>
                  <a
                    href={getGoogleReviewUrl(companyProfile)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-10 px-4 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#DADCE0] text-[#3C4043] text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-sm w-full sm:w-auto shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2070A0] focus-visible:ring-offset-2"
                  >
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      <Star className="h-3.5 w-3.5 text-[#FBBC05] fill-[#FBBC05]" />
                      <Star className="h-3.5 w-3.5 text-[#EA4335] fill-[#EA4335]" />
                    </span>
                    <span>Avalie no Google</span>
                    <span className="sr-only">(abre em nova aba)</span>
                  </a>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {/* 5 Estrelas */}
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((starVal) => {
                    const isFilled = starVal <= activeRating
                    return (
                      <button
                        type="button"
                        key={starVal}
                        onClick={() => setRating(starVal)}
                        onMouseEnter={() => setHoverRating(starVal)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-1 text-gray-300 hover:scale-115 transition-all focus:outline-none cursor-pointer"
                        aria-label={`Nota ${starVal}`}
                      >
                        <Star
                          className={`h-7 w-7 sm:h-8 sm:w-8 ${
                            isFilled ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-gray-300'
                          }`}
                        />
                      </button>
                    )
                  })}
                </div>
                <span className="text-xs font-bold text-[#3F6B37]">
                  {ratingDescriptions[activeRating] || 'Selecione sua nota'}
                </span>
              </div>

              {/* [0.0.1094] Comentário opcional em LETRAS MISTAS — sem a
                  transformação de caixa-alta do kit, que regenerava o value do
                  campo controlado e jogava o cursor para o fim. */}
              <div className="space-y-1.5">
                <label
                  htmlFor="public_review_comment"
                  className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5 normal-case"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#5B8C51]" />
                  Comentário da avaliação (opcional)
                </label>
                <Textarea
                  id="public_review_comment"
                  autoUpperCase={false}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Deixe um comentário sobre a agilidade, qualidade ou atendimento (opcional)..."
                  rows={2}
                  className="rounded-xl border-[#DCE8D6] text-xs resize-none bg-[#FAFCF9] normal-case"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#6E7A68]">
                  Sua opinião é fundamental para a MRT Busmar.
                </span>
                <Button
                  type="submit"
                  disabled={submittingReview}
                  className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {submittingReview ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Gravando...</span>
                    </>
                  ) : (
                    <>
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>Confirmar Avaliação</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Visualização Impressa e de Leitura Oficial (Cliente não vê preços no link público) */}
      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(91,140,81,0.08)] overflow-hidden print:border-0 print:shadow-none print:rounded-none">
        <ProposalPrintView
          ref={printAreaRef}
          proposal={proposal}
          hidePrices={hidePricesPublic}
          // [0.0.1229] Bloco CONDIÇÕES COMERCIAIS & PAGAMENTO visível no link
          // público (igual à impressão): o gate era hard-coded true, que escondia
          // o balão do visualizador anônimo. O que continua escondido no link é
          // apenas o preço das tags (?valores=0 — hidePrices).
          hidePaymentTerms={false}
          isPublicView={true}
        />
      </div>

      {/* Rodapé Informativo */}
      <div className="max-w-4xl mx-auto text-center mt-6 text-xs text-[#6E7A68] space-y-1 print:hidden">
        <p className="flex items-center justify-center gap-1.5 font-medium">
          <ShieldCheck className="h-4 w-4 text-[#5B8C51]" />
          Visualização oficial protegida e auditada da MRT Busmar
        </p>
        <p className="text-[11px] text-[#8FB887]">
          Este documento reflete a versão mais recente cadastrada em nosso sistema.
        </p>
      </div>
    </div>
  )
}
