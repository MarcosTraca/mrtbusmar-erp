import { useState, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Star, CheckCircle2, MessageSquare, Building2, Loader2, ThumbsUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  getServiceProposalById,
  submitProposalReview,
  formatProposalOfficialNumber,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { createNotification } from '@/services/notifications'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'

export default function AvaliacaoProposta() {
  const { id } = useParams<{ id: string }>()
  const [proposal, setProposal] = useState<ServiceProposalModel | null>(null)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number>(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [logoFailed, setLogoFailed] = useState(false)

  useEffect(() => {
    getCompanyProfile()
      .then((cp) => setCompanyProfile(cp))
      .catch(() => null)

    if (!id) {
      setLoading(false)
      setError('Identificador da proposta inválido.')
      return
    }

    getServiceProposalById(id)
      .then((prop) => {
        setProposal(prop)
        if (prop.rating) {
          setRating(prop.rating)
          setComment(prop.rating_comment || '')
          setSubmitted(true)
        } else {
          // Registra notificação de visualização pública pelo cliente (apenas 1x por sessão de navegador)
          const sessionKey = `viewed_prop_${id}`
          if (!sessionStorage.getItem(sessionKey)) {
            sessionStorage.setItem(sessionKey, 'true')
            const officialNum = formatProposalOfficialNumber(
              prop.number,
              prop.proposal_seq,
              prop.proposal_year,
            )
            const clientName = prop.expand?.client?.name || 'Cliente'
            createNotification({
              title: `Proposta ${officialNum} visualizada`,
              message: `O cliente ${clientName} acessou a proposta/link de avaliação.`,
              type: 'proposal_viewed',
              service_proposal: prop.id,
              link: `/propostas/${prop.id}`,
              metadata: { proposalNumber: officialNum, clientName },
            }).catch(() => null)
          }
        }
      })
      .catch((err) => {
        console.error('Erro ao buscar proposta para avaliação:', err)
        setError('Não foi possível localizar esta proposta de serviço.')
      })
      .finally(() => setLoading(false))
  }, [id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id) return

    setSubmitting(true)
    setError('')
    try {
      await submitProposalReview(id, rating, comment.trim())
      setSubmitted(true)

      // Notificação para o vendedor/comercial sobre a avaliação recebida
      if (proposal) {
        const officialNum = formatProposalOfficialNumber(
          proposal.number,
          proposal.proposal_seq,
          proposal.proposal_year,
        )
        const clientName = proposal.expand?.client?.name || 'Cliente'
        await createNotification({
          title: `Avaliação recebida: Proposta ${officialNum}`,
          message: `${clientName} avaliou o atendimento com ${rating} estrela${rating > 1 ? 's' : ''}${comment.trim() ? `: "${comment.trim()}"` : '.'}`,
          type: 'proposal_rated',
          service_proposal: proposal.id,
          link: `/propostas/${proposal.id}`,
          metadata: { rating, comment: comment.trim(), proposalNumber: officialNum, clientName },
        }).catch(() => null)
      }
    } catch (err: any) {
      console.error('Erro ao enviar avaliação:', err)
      setError(err?.message || 'Falha ao salvar sua avaliação. Tente novamente.')
    } finally {
      setSubmitting(false)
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

  return (
    <div className="min-h-screen bg-[#F2F7FA] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 text-[#1B2A38]">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        {/* Logo MRT Busmar */}
        {(() => {
          const logoUrl = getCompanyLogoUrl(companyProfile)
          if (logoUrl && !logoFailed) {
            return (
              <div className="h-20 w-auto max-w-[220px] mx-auto rounded-2xl overflow-hidden bg-white flex items-center justify-center p-2 border border-[#DCE8D6] shadow-[0_6px_16px_rgba(91,140,81,0.12)] mb-3">
                <img
                  src={logoUrl}
                  alt={companyProfile?.legal_name || 'MRT Busmar'}
                  onError={() => setLogoFailed(true)}
                  className="max-h-16 max-w-full w-auto h-auto object-contain bg-white"
                />
              </div>
            )
          }
          return (
            <div className="h-16 w-16 mx-auto rounded-3xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-2xl shadow-[0_8px_20px_rgba(91,140,81,0.3)] border border-[#8FB887] mb-3">
              MB
            </div>
          )
        })()}
        <h1
          className="font-bold text-2xl sm:text-3xl text-[#22301E] tracking-tight"
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          MRT Busmar
        </h1>
        <p
          className="text-sm text-[#3F6B37] font-medium mt-0.5"
          style={{ fontFamily: "'Montserrat', sans-serif" }}
        >
          Solução em Corte e Dobra
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(91,140,81,0.08)]">
          {loading ? (
            <div className="py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#5B8C51] mx-auto mb-2" />
              <p className="text-xs text-[#6E7A68]">Carregando proposta...</p>
            </div>
          ) : error ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-sm text-[#C76A5A] font-semibold">{error}</p>
              <p className="text-xs text-[#6E7A68]">
                Verifique o link enviado pelo nosso comercial ou entre em contato com a equipe MRT.
              </p>
            </div>
          ) : submitted ? (
            <div className="text-center py-6 space-y-4">
              <div className="h-16 w-16 mx-auto rounded-full bg-[#E8F5E9] text-[#2E7D32] flex items-center justify-center border border-[#A5D6A7]">
                <CheckCircle2 className="h-10 w-10 stroke-[2.2]" />
              </div>

              <div>
                <h2 className="font-serif italic font-bold text-xl text-[#22301E]">
                  Avaliação Registrada com Sucesso!
                </h2>
                <p className="text-xs text-[#6E7A68] mt-1 max-w-sm mx-auto">
                  Agradecemos seu retorno! Sua nota foi vinculada à proposta{' '}
                  <strong className="text-[#22301E]">
                    {formatProposalOfficialNumber(
                      proposal?.number,
                      proposal?.proposal_seq,
                      proposal?.proposal_year,
                    )}
                  </strong>
                  .
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] inline-flex items-center gap-2 text-xs font-semibold text-[#3F6B37]">
                <div className="flex text-[#F59E0B]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-4 w-4 ${
                        i < rating ? 'fill-current text-[#F59E0B]' : 'text-gray-200'
                      }`}
                    />
                  ))}
                </div>
                <span>Nota {rating} de 5</span>
              </div>

              {comment && (
                <p className="text-xs italic text-[#445240] bg-[#FAFCF9] p-3 rounded-xl border border-[#EDF4E9]">
                  "{comment}"
                </p>
              )}

              <p className="text-[11px] text-[#6E7A68] pt-2">
                Você pode fechar esta página. A MRT Busmar está sempre à sua disposição.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="text-center border-b border-[#EDF4E9] pb-4">
                <span className="text-[11px] font-bold text-[#5B8C51] uppercase tracking-wider block">
                  Avaliação do Atendimento
                </span>
                <h2 className="font-serif italic font-bold text-xl text-[#22301E] mt-0.5">
                  Como foi nosso atendimento?
                </h2>
                <p className="text-xs text-[#6E7A68] mt-1">
                  Referente à{' '}
                  <strong className="text-[#22301E]">
                    {formatProposalOfficialNumber(
                      proposal?.number,
                      proposal?.proposal_seq,
                      proposal?.proposal_year,
                    )}
                  </strong>
                  {proposal?.expand?.client?.name ? ` · ${proposal.expand.client.name}` : ''}
                </p>
              </div>

              {/* Estrelas */}
              <div className="text-center space-y-2">
                <div className="flex justify-center items-center gap-2">
                  {[1, 2, 3, 4, 5].map((starVal) => {
                    const isFilled = starVal <= activeRating
                    return (
                      <button
                        type="button"
                        key={starVal}
                        onClick={() => setRating(starVal)}
                        onMouseEnter={() => setHoverRating(starVal)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-1 text-gray-300 hover:scale-110 transition-all focus:outline-none"
                        aria-label={`Nota ${starVal}`}
                      >
                        <Star
                          className={`h-9 w-9 sm:h-10 sm:w-10 ${
                            isFilled ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-gray-300'
                          }`}
                        />
                      </button>
                    )
                  })}
                </div>
                <p className="text-xs font-bold text-[#3F6B37]">
                  {ratingDescriptions[activeRating] || 'Selecione sua nota'}
                </p>
              </div>

              {/* Comentário opcional */}
              <div className="space-y-1.5">
                <label
                  htmlFor="review_comment"
                  className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#5B8C51]" />
                  Deixe seu comentário ou sugestão (opcional)
                </label>
                {/* [0.0.1094] Comentário em LETRAS MISTAS — sem a transformação de
                    caixa-alta do kit, que jogava o cursor para o fim. */}
                <Textarea
                  id="review_comment"
                  autoUpperCase={false}
                  rows={3}
                  placeholder="Conte-nos como foi a rapidez na cotação, clareza técnica ou o que podemos aprimorar..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="rounded-2xl border-[#DCE8D6] text-xs resize-none normal-case"
                />
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando Avaliação...
                  </>
                ) : (
                  <>
                    <ThumbsUp className="h-4 w-4" />
                    Enviar Avaliação do Atendimento
                  </>
                )}
              </Button>
            </form>
          )}
        </div>

        <div className="text-center mt-6 text-xs text-[#6E7A68]">
          <p>MRT Busmar · Rio de Janeiro, RJ · {new Date().getFullYear()}</p>
        </div>
      </div>
    </div>
  )
}
