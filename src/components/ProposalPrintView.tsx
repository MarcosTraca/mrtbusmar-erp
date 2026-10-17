import React, { useEffect, useState } from 'react'
import {
  formatProposalOfficialNumber,
  parseProposalItems,
  parseProposalInstallments,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'

interface ProposalPrintViewProps {
  proposal: ServiceProposalModel
  hidePrices?: boolean
  hidePaymentTerms?: boolean
}

export const ProposalPrintView = React.forwardRef<HTMLDivElement, ProposalPrintViewProps>(
  ({ proposal, hidePrices = false, hidePaymentTerms = false }, ref) => {
    const client = proposal.expand?.client
    const items = parseProposalItems(proposal.items)
    const installments = parseProposalInstallments(proposal.installments_data)
    const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)

    useEffect(() => {
      getCompanyProfile()
        .then((cp) => setCompanyProfile(cp))
        .catch(() => null)
    }, [])

    const officialNum = formatProposalOfficialNumber(
      proposal.number,
      proposal.proposal_seq,
      proposal.proposal_year,
    )

    const formatDateBR = (iso?: string) => {
      if (!iso) return '-'
      try {
        const parts = iso.split('T')[0].split('-')
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
        return new Date(iso).toLocaleDateString('pt-BR')
      } catch {
        return iso
      }
    }

    const formatBRL = (val?: number) =>
      (val || 0).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })

    const formatQty = (val?: number) => {
      const num = val || 0
      return num.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      })
    }

    return (
      <div
        ref={ref}
        id="proposal-print-area"
        className="bg-white text-black p-8 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-relaxed"
      >
        {/* CABEÇALHO DA EMPRESA */}
        <div className="border-b-2 border-[#3F6B37] pb-4 mb-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Logo em tamanho médio (real da empresa ou fallback MB) */}
            {companyProfile?.logo ? (
              <div className="h-16 w-28 max-w-[140px] flex items-center justify-center">
                <img
                  src={getCompanyLogoUrl(companyProfile) || ''}
                  alt={companyProfile.legal_name || 'MRT BUSMAR'}
                  className="max-h-16 max-w-full w-auto h-auto object-contain"
                />
              </div>
            ) : (
              <div className="h-16 w-16 rounded-xl bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-2xl print:border print:border-black shrink-0">
                MB
              </div>
            )}

            <div>
              <h1
                className="font-bold text-2xl text-[#22301E] tracking-tight uppercase"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                MRT BUSMAR
              </h1>
              <p
                className="text-base text-[#3F6B37] leading-tight"
                style={{
                  fontFamily:
                    "'Monotype Corsiva', 'Apple Chancery', 'URW Chancery L', cursive, italic",
                  fontStyle: 'italic',
                }}
              >
                Solução em Corte e Dobra
              </p>
              <p className="text-[10px] text-gray-600 mt-0.5">
                Laser · Plasma HD · Hidrojato · Guilhotina · Dobra CNC · Calandra · Solda
              </p>
            </div>
          </div>

          <div className="text-right">
            <div className="inline-block px-3 py-1 bg-[#EDF4E9] border border-[#8FB887] rounded-lg">
              <span className="text-[10px] uppercase font-bold text-[#3F6B37] block">
                {hidePrices ? 'Proposta Técnica (Sem Valores)' : 'Proposta Comercial (Com Valores)'}
              </span>
              <span className="font-mono font-bold text-base text-[#22301E]">{officialNum}</span>
            </div>
            <p className="text-[10px] text-gray-500 mt-1">
              Emissão: {formatDateBR(proposal.issue_date || proposal.created)}
            </p>
          </div>
        </div>

        {/* DADOS DO CLIENTE & PROPOSTA */}
        <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200 mb-5">
          <div className="space-y-1">
            <h3 className="font-bold text-[11px] text-[#3F6B37] uppercase tracking-wider">
              Dados do Cliente
            </h3>
            <p className="font-bold text-sm text-gray-900">{client?.name || 'Cliente Avulso'}</p>
            {client?.cnpj && <p className="text-[11px] text-gray-700">CNPJ: {client.cnpj}</p>}
            {client?.cpf && <p className="text-[11px] text-gray-700">CPF: {client.cpf}</p>}
            {client?.city && (
              <p className="text-[11px] text-gray-700">
                Local: {client.city} - {client.state || 'RJ'}
              </p>
            )}
            {(client?.phone || client?.whatsapp) && (
              <p className="text-[11px] text-gray-700">
                Contato: {client.phone || client.whatsapp} {client.email ? `· ${client.email}` : ''}
              </p>
            )}
          </div>

          <div className="space-y-1 text-right">
            <h3 className="font-bold text-[11px] text-[#3F6B37] uppercase tracking-wider">
              Parâmetros da Proposta
            </h3>
            <p className="text-[11px] text-gray-700">
              <strong className="text-gray-900">Prazo de Execução:</strong>{' '}
              {proposal.execution_deadline || '02 a 04 dias úteis'}
            </p>
            <p className="text-[11px] text-gray-700">
              <strong className="text-gray-900">Validade da Proposta:</strong>{' '}
              {formatDateBR(proposal.valid_until)}
            </p>
            {proposal.service_type && (
              <p className="text-[11px] text-gray-700">
                <strong className="text-gray-900">Tipo de Produção:</strong> {proposal.service_type}
              </p>
            )}
            {proposal.ref_order_number && (
              <p className="text-[11px] text-gray-700">
                <strong className="text-gray-900">Ref. OS nº:</strong> {proposal.ref_order_number}
              </p>
            )}
            {proposal.purchase_order_number && (
              <p className="text-[11px] text-gray-700">
                <strong className="text-gray-900">Ordem de Compra:</strong>{' '}
                {proposal.purchase_order_number}
              </p>
            )}
            {proposal.order_responsible && (
              <p className="text-[11px] text-gray-700">
                <strong className="text-gray-900">Resp. pelo Pedido:</strong>{' '}
                {proposal.order_responsible}
              </p>
            )}
            {proposal.requester_name && (
              <p className="text-[11px] text-gray-700">
                <strong className="text-gray-900">Solicitante:</strong> {proposal.requester_name}
                {proposal.requester_phone ? ` (${proposal.requester_phone})` : ''}
              </p>
            )}
            <p className="text-[11px] text-gray-700">
              <strong className="text-gray-900">Condição de Frete:</strong>{' '}
              {proposal.frete === 'CIF'
                ? 'CIF — Por conta da contratada'
                : 'FOB — Por conta do contratante (cliente)'}
            </p>
          </div>
        </div>

        {/* TABELA DE ITENS */}
        <div className="mb-5">
          <h3 className="font-bold text-xs text-[#22301E] uppercase tracking-wider mb-2 border-b border-gray-300 pb-1">
            Itens e Serviços Discriminados
          </h3>
          <table className="w-full text-left border-collapse border border-gray-300 text-[11px]">
            <thead>
              <tr className="bg-gray-100 text-gray-700">
                <th className="border border-gray-300 p-2 w-8 text-center">Item</th>
                <th className="border border-gray-300 p-2">Descrição dos Serviços / Peças</th>
                <th className="border border-gray-300 p-2 w-20 text-center">Quantidade</th>
                {!hidePrices && (
                  <>
                    <th className="border border-gray-300 p-2 w-28 text-right">Valor Unitário</th>
                    <th className="border border-gray-300 p-2 w-28 text-right">Subtotal</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={hidePrices ? 3 : 5} className="p-4 text-center text-gray-500 italic">
                    Nenhum item discriminado na proposta.
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => (
                  <tr key={idx} className="border-b border-gray-200 align-top">
                    <td className="border border-gray-300 p-2 text-center font-mono">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="border border-gray-300 p-2">
                      <div className="font-semibold text-gray-900">{it.name}</div>
                      {it.description && it.description.trim() && (
                        <div className="text-[10px] text-gray-600 mt-1 whitespace-pre-line bg-gray-50 p-1.5 rounded border border-gray-200">
                          {it.description}
                        </div>
                      )}
                    </td>
                    <td className="border border-gray-300 p-2 text-center font-mono">
                      {formatQty(it.quantity)} {it.unit || 'un'}
                    </td>
                    {!hidePrices && (
                      <>
                        <td className="border border-gray-300 p-2 text-right font-mono">
                          {formatBRL(it.unitPrice)}
                        </td>
                        <td className="border border-gray-300 p-2 text-right font-mono font-bold">
                          {formatBRL(it.subtotal)}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            {!hidePrices && (
              <tfoot>
                <tr className="bg-gray-100 font-bold">
                  <td
                    colSpan={4}
                    className="border border-gray-300 p-2 text-right uppercase text-xs"
                  >
                    Valor Total da Proposta:
                  </td>
                  <td className="border border-gray-300 p-2 text-right font-mono text-sm text-[#2E7D32]">
                    {formatBRL(proposal.total)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* CONDIÇÃO DE PAGAMENTO & PARCELAMENTO (somente na versão COM valor e com permissão) */}
        {!hidePrices && !hidePaymentTerms && (
          <div className="mb-5 bg-gray-50 p-4 rounded-xl border border-gray-200">
            <h3 className="font-bold text-xs text-[#22301E] uppercase tracking-wider mb-2">
              Condições Comerciais e Pagamento
            </h3>
            <p className="text-[11px] text-gray-700 mb-2">
              <strong>Condição Acordada:</strong> {proposal.payment_term || 'À Vista'}
            </p>
            {installments.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
                {installments.map((inst, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded bg-white border border-gray-200 text-[10px] space-y-0.5"
                  >
                    <span className="font-semibold text-gray-600 block">{inst.label}</span>
                    <span className="font-mono font-bold text-gray-900 block">
                      {formatBRL(inst.amount)}
                    </span>
                    <span className="text-gray-500 block">Venc: {formatDateBR(inst.dueDate)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* DADOS FISCAIS SE HOUVER */}
        {(proposal.invoice_number || proposal.invoice_type) && (
          <div className="mb-5 text-[11px] text-gray-700 bg-gray-50 p-3 rounded-lg border border-gray-200">
            <strong>Dados Fiscais de Faturamento:</strong>{' '}
            {proposal.invoice_number ? `NF nº ${proposal.invoice_number} · ` : ''}
            {proposal.invoice_type ? `Tipo: ${proposal.invoice_type}` : ''}
          </div>
        )}

        {/* OBSERVAÇÕES */}
        {proposal.notes && (
          <div className="mb-5 text-[11px] text-gray-700">
            <strong className="block text-gray-900 uppercase text-[10px]">Observações:</strong>
            <p className="whitespace-pre-line mt-1 bg-gray-50 p-3 rounded-lg border border-gray-200">
              {proposal.notes}
            </p>
          </div>
        )}

        {/* ASSINATURA NEUTRA (manual à caneta ou eletrônica) */}
        <div className="pt-10 mt-8 border-t border-gray-300 text-center">
          <div className="max-w-md mx-auto">
            <div className="border-b-2 border-gray-500 mb-2 h-10 flex items-end justify-center">
              {/* Linha única neutra para assinatura eletrônica ou à caneta */}
            </div>
            <p className="text-[11px] font-semibold text-gray-700 tracking-wide uppercase">
              Assinatura do Responsável / De Acordo
            </p>
            <p className="text-[9px] text-gray-500 mt-0.5">
              (Documento válido com assinatura física ou eletrônica)
            </p>
          </div>
        </div>
      </div>
    )
  },
)

ProposalPrintView.displayName = 'ProposalPrintView'
