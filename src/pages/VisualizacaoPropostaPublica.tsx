import { useState, useEffect, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  getPublicServiceProposalByToken,
  formatProposalOfficialNumber,
  getProposalReviewUrl,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { ProposalPrintView } from '@/components/ProposalPrintView'
import { createNotification } from '@/services/notifications'
import { Button } from '@/components/ui/button'
import {
  Printer,
  FileText,
  Star,
  ExternalLink,
  Loader2,
  Calendar,
  Clock,
  ShieldCheck,
  Building,
} from 'lucide-react'

export default function VisualizacaoPropostaPublica() {
  const { token } = useParams<{ token: string }>()
  const [proposal, setProposal] = useState<ServiceProposalModel | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const printAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!token) {
      setLoading(false)
      setError('Link de proposta inválido.')
      return
    }

    getPublicServiceProposalByToken(token)
      .then((prop) => {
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
  }, [token])

  const handlePrint = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F8F2] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-10 w-10 animate-spin text-[#5B8C51] mb-3" />
        <p className="text-sm font-semibold text-[#22301E]">Carregando proposta em tempo real...</p>
        <p className="text-xs text-[#6E7A68] mt-1">MRT Busmar · Solução em Corte e Dobra</p>
      </div>
    )
  }

  if (error || !proposal) {
    return (
      <div className="min-h-screen bg-[#F4F8F2] flex flex-col items-center justify-center p-4">
        <div className="bg-white max-w-md w-full p-8 rounded-3xl border border-[#DCE8D6] shadow-[0_10px_35px_rgba(91,140,81,0.08)] text-center space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-[#FDF0EE] text-[#C76A5A] flex items-center justify-center mx-auto border border-[#F6C6C0]">
            <FileText className="h-7 w-7" />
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
      <div className="max-w-4xl mx-auto mb-4 print:hidden">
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
