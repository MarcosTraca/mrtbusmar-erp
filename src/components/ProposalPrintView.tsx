import React, { useEffect, useState } from 'react'
import {
  formatProposalOfficialNumber,
  parseProposalItems,
  parseProposalInstallments,
  parseValueComposition,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { resolveCommercialStatus, getCommercialStatusStyle } from '@/services/commercialStatuses'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  formatInstallmentLabel,
} from '@/lib/formatters'

interface ProposalPrintViewProps {
  proposal: ServiceProposalModel
  hidePrices?: boolean
  hidePaymentTerms?: boolean
  showInstallments?: boolean
}

/**
 * Formata o endereço completo da empresa a partir do cadastro de Minha Empresa
 */
function formatCompanyAddress(profile?: CompanyProfileModel | null): string {
  if (!profile) return ''
  const parts: string[] = []

  // Logradouro, número e complemento
  let street = profile.address?.trim() || ''
  if (profile.number?.trim()) {
    street = street ? `${street}, ${profile.number.trim()}` : profile.number.trim()
  }
  if (profile.complement?.trim()) {
    street = street ? `${street} - ${profile.complement.trim()}` : profile.complement.trim()
  }
  if (street) parts.push(street)

  // Bairro
  if (profile.neighborhood?.trim()) {
    parts.push(profile.neighborhood.trim())
  }

  // Cidade - UF
  const cityState = [profile.city?.trim(), profile.state?.trim()].filter(Boolean).join(' - ')
  if (cityState) parts.push(cityState)

  // CEP
  if (profile.postal_code?.trim()) {
    parts.push(`CEP ${profile.postal_code.trim()}`)
  }

  return parts.join(' · ')
}

export const ProposalPrintView = React.forwardRef<HTMLDivElement, ProposalPrintViewProps>(
  ({ proposal, hidePrices = false, hidePaymentTerms = false, showInstallments }, ref) => {
    const client = proposal.expand?.client
    const items = parseProposalItems(proposal.items)
    const installments = parseProposalInstallments(proposal.installments_data)
    const shouldShowInstallments = true
    const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
    const [logoFailed, setLogoFailed] = useState(false)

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

    const formatDateBR = (iso?: string) => formatDate2Digits(iso)

    const formatBRL = (val?: number) => formatCurrencyBRL(val)

    const formatQty = (val?: number) => {
      const num = val || 0
      return num.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4,
      })
    }

    // Composição de valores salva na proposta (padronizado com parseValueComposition)
    const valueCompositionData = parseValueComposition(proposal.value_composition)

    const renderItemDescription = (it: any, idx: number) => {
      // 1. Busca composição deste item (serviços vinculados, quantidades e valores)
      const itemComp =
        valueCompositionData?.itemsComposition?.find(
          (c: any) =>
            c.itemIndex === idx || c.itemId === it.itemId || (c.itemName && c.itemName === it.name),
        ) ||
        valueCompositionData?.itemsComposition?.[idx] ||
        null

      const svcValuesMap = itemComp?.serviceValues || valueCompositionData?.serviceValues || {}
      const svcQtysMap = itemComp?.serviceQuantities || {}

      // Tipos de serviço do item: prioriza it.serviceTypes; fallback para chaves de svcValuesMap / svcQtysMap
      const rawTypes =
        Array.isArray(it.serviceTypes) && it.serviceTypes.length > 0
          ? it.serviceTypes
          : Array.from(new Set([...Object.keys(svcValuesMap), ...Object.keys(svcQtysMap)]))

      const serviceList = rawTypes.map((s: any) => String(s).trim()).filter(Boolean)

      // Descrição textual do item (sem poluição com valores de R$)
      const rawDesc = (it.description || '').trim()
      const cleanDesc = rawDesc
        ? rawDesc
            .replace(/R\$\s*[\d.,]+/gi, '')
            .replace(/\s*-\s*;/g, ';')
            .trim()
        : ''

      // Se não há serviços vinculados nem descrição textual, não renderiza bloco
      if (serviceList.length === 0 && !cleanDesc) return null

      return (
        <div className="mt-1 space-y-1">
          {/* Descrição textual pura do item */}
          {cleanDesc && (
            <div className="text-[9.5px] text-gray-600 whitespace-pre-line bg-gray-50/70 p-1.5 rounded border border-gray-200">
              {cleanDesc}
            </div>
          )}

          {/* ITENS DO SERVIÇO VINCULADOS AO ITEM (visíveis COM e SEM VALORES) */}
          {serviceList.length > 0 && (
            <div className="text-[9.5px] bg-gray-50/80 p-1.5 rounded border border-gray-200 space-y-0.5">
              <span className="text-[8.5px] font-bold uppercase tracking-wider text-gray-500 block mb-0.5">
                Itens do Serviço:
              </span>
              {serviceList.map((svcName: string, sIdx: number) => {
                const sLower = svcName.toLowerCase()
                const foundKey = Object.keys(svcValuesMap).find((k) => k.toLowerCase() === sLower)
                const unitVal = foundKey ? Number(svcValuesMap[foundKey]) : undefined

                const foundQtyKey = Object.keys(svcQtysMap).find((k) => k.toLowerCase() === sLower)
                const rawQty = foundQtyKey ? Number(svcQtysMap[foundQtyKey]) : 1
                const qty = rawQty > 0 ? rawQty : 1

                // Na variante SEM VALORES: nenhum R$ aparece na linha de cada serviço.
                // Na variante COM VALORES: exibe o valor unitário e total do serviço se houver valor > 0.
                let valDisplay = ''
                if (!hidePrices && unitVal !== undefined && !isNaN(unitVal) && unitVal > 0) {
                  const subVal = unitVal * qty
                  valDisplay =
                    qty > 1
                      ? ` - ${formatBRL(unitVal)} un = ${formatBRL(subVal)}`
                      : ` - ${formatBRL(unitVal)}`
                }

                return (
                  <div
                    key={sIdx}
                    className="text-gray-800 flex items-center justify-between gap-1 leading-snug"
                  >
                    <span className="font-medium truncate">
                      • {svcName}
                      {qty > 1 ? ` (${qty}x)` : ''}
                    </span>
                    {valDisplay && (
                      <span className="font-semibold text-gray-900 shrink-0 font-mono text-[9px]">
                        {valDisplay}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    return (
      <div
        ref={ref}
        id="proposal-print-area"
        className="bg-white text-black p-5 sm:p-6 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-normal print:leading-snug"
      >
        {/* CABEÇALHO DA EMPRESA */}
        <div className="border-b-2 border-[#3F6B37] pb-2.5 mb-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {/* Logo em tamanho compacto para economia de folha A4 */}
            {(() => {
              const logoUrl = getCompanyLogoUrl(companyProfile)
              if (logoUrl && !logoFailed) {
                return (
                  <div className="h-14 w-24 max-w-[110px] bg-white rounded-lg flex items-center justify-center shrink-0 pt-0.5 overflow-hidden">
                    <img
                      src={logoUrl}
                      alt={companyProfile?.legal_name || 'MRT BUSMAR'}
                      onError={() => setLogoFailed(true)}
                      className="max-h-14 max-w-full w-auto h-auto object-contain bg-white"
                    />
                  </div>
                )
              }
              return (
                <div className="h-14 w-14 rounded-lg bg-[#5B8C51] text-white flex items-center justify-center font-serif italic font-bold text-xl print:border print:border-black shrink-0 shadow-2xs">
                  MB
                </div>
              )
            })()}

            <div className="space-y-0.5 min-w-0">
              <h1
                className="font-bold text-xl text-[#22301E] tracking-tight uppercase leading-none"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {companyProfile?.legal_name || 'MRT BUSMAR'}
              </h1>
              <p
                className="text-xs text-[#3F6B37] leading-tight font-medium"
                style={{
                  fontFamily:
                    "'Monotype Corsiva', 'Apple Chancery', 'URW Chancery L', cursive, italic",
                  fontStyle: 'italic',
                }}
              >
                Solução em Corte e Dobra
              </p>

              {/* Endereço, WhatsApp e E-mail da Empresa (dados cadastrados em Minha Empresa) */}
              {(() => {
                const companyAddress = formatCompanyAddress(companyProfile)
                const companyWhatsApp =
                  companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || ''
                const companyEmail = companyProfile?.email?.trim() || ''

                if (!companyAddress && !companyWhatsApp && !companyEmail) return null

                return (
                  <div className="pt-0.5 space-y-0.5 text-[10px] text-gray-600 leading-tight">
                    {companyAddress && (
                      <p className="text-gray-600">
                        <span className="font-semibold text-gray-700">Endereço:</span>{' '}
                        {companyAddress}
                      </p>
                    )}
                    {(companyWhatsApp || companyEmail) && (
                      <p className="text-gray-600 flex flex-wrap items-center gap-x-2">
                        {companyWhatsApp && (
                          <span>
                            <span className="font-semibold text-gray-700">WhatsApp:</span>{' '}
                            {companyWhatsApp}
                          </span>
                        )}
                        {companyWhatsApp && companyEmail && (
                          <span className="text-gray-400">·</span>
                        )}
                        {companyEmail && (
                          <span>
                            <span className="font-semibold text-gray-700">E-mail:</span>{' '}
                            {companyEmail}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                )
              })()}
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-block px-3 py-1 bg-[#EDF4E9] border border-[#8FB887] rounded-lg text-right">
              {/* Título unificado e limpo sem sufixos de versão: sempre "Proposta Comercial" */}
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#3F6B37] block">
                Proposta Comercial
              </span>
              <span className="font-mono font-bold text-sm text-[#22301E] block leading-tight">
                {officialNum}
              </span>
            </div>
            {(() => {
              const commStatus = resolveCommercialStatus(proposal)
              const style = getCommercialStatusStyle(commStatus)
              return (
                <div className="mt-1 flex justify-end">
                  <span
                    className="inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border print:border-gray-400"
                    style={{
                      backgroundColor: style.bg,
                      borderColor: style.border,
                      color: style.text,
                    }}
                  >
                    {commStatus}
                  </span>
                </div>
              )
            })()}
            <p className="text-[9.5px] text-gray-500 mt-0.5 font-medium">
              Emissão: {formatDateBR(proposal.issue_date || proposal.created)}
            </p>
          </div>
        </div>

        {/* CAIXA DESTACADA SE A PROPOSTA ESTIVER CANCELADA */}
        {(proposal.status === 'cancelada' ||
          proposal.commercial_status === 'Cancelada' ||
          proposal.cancel_reason) && (
          <div className="mb-3 p-3 rounded-xl border-2 border-red-500 bg-red-50/90 text-red-950 break-inside-avoid print:border-red-600">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-600 shrink-0" />
              <strong className="text-xs uppercase font-extrabold tracking-wider text-red-900">
                CANCELADA EM{' '}
                {proposal.updated ? formatDateBR(proposal.updated) : formatDateBR(proposal.created)}
              </strong>
            </div>
            <div className="text-[10.5px] leading-relaxed space-y-0.5 pl-4">
              <p>
                <strong className="font-semibold text-red-900">Motivo:</strong>{' '}
                <span className="italic">{proposal.cancel_reason || 'Não informado'}</span>
              </p>
              {(proposal.authorized_by_name ||
                proposal.cancelled_authorized_by ||
                proposal.cancelled_by_name) && (
                <p>
                  <strong className="font-semibold text-red-900">Autorizada por:</strong>{' '}
                  <span className="font-medium">
                    {proposal.authorized_by_name ||
                      proposal.cancelled_authorized_by ||
                      proposal.cancelled_by_name}
                  </span>
                  {proposal.cancelled_by_name &&
                    (proposal.authorized_by_name || proposal.cancelled_authorized_by) &&
                    proposal.cancelled_by_name !==
                      (proposal.authorized_by_name || proposal.cancelled_authorized_by) && (
                      <span className="text-red-800 text-[10px]">
                        {' '}
                        (Solicitada por vendedor: {proposal.cancelled_by_name})
                      </span>
                    )}
                </p>
              )}
            </div>
          </div>
        )}

        {/* DADOS DO CLIENTE & PROPOSTA (LAYOUT COMPACTO E DENSO) */}
        <div className="grid grid-cols-2 gap-3 bg-gray-50 p-2.5 rounded-xl border border-gray-200 mb-3 break-inside-avoid">
          <div className="space-y-0.5">
            <h3 className="font-bold text-[10px] text-[#3F6B37] uppercase tracking-wider mb-0.5">
              Dados do Cliente
            </h3>
            <p className="font-bold text-xs text-gray-900 leading-tight">
              {client?.name || 'Cliente Avulso'}
            </p>
            {client?.cnpj && (
              <p className="text-[10px] text-gray-700 leading-tight">CNPJ: {client.cnpj}</p>
            )}
            {client?.cpf && (
              <p className="text-[10px] text-gray-700 leading-tight">CPF: {client.cpf}</p>
            )}
            {client?.address && (
              <p className="text-[10px] text-gray-700 leading-tight">
                {client.address}
                {client.number ? `, ${client.number}` : ''}
                {client.neighborhood ? ` - ${client.neighborhood}` : ''}
              </p>
            )}
            {(client?.city || client?.state) && (
              <p className="text-[10px] text-gray-700 leading-tight">
                Local: {client.city || 'Rio de Janeiro'} - {client.state || 'RJ'}
              </p>
            )}
            {(client?.phone || client?.whatsapp) && (
              <p className="text-[10px] text-gray-700 leading-tight">
                Contato: {client.phone || client.whatsapp} {client.email ? `· ${client.email}` : ''}
              </p>
            )}
          </div>

          <div className="space-y-0.5 text-right">
            <h3 className="font-bold text-[10px] text-[#3F6B37] uppercase tracking-wider mb-0.5">
              Parâmetros da Proposta
            </h3>
            <p className="text-[10px] text-gray-700 leading-tight">
              <strong className="text-gray-900">Local de Execução:</strong>{' '}
              {proposal.local_execucao || 'Matriz'}
              {proposal.local_execucao === 'Terceirizado' && proposal.fornecedor_terceirizado
                ? ` (${proposal.fornecedor_terceirizado})`
                : ''}
            </p>
            <p className="text-[10px] text-gray-700 leading-tight">
              <strong className="text-gray-900">Prazo de Execução:</strong>{' '}
              {proposal.execution_deadline || '02 a 04 dias úteis'}
            </p>
            <p className="text-[10px] text-gray-700 leading-tight">
              <strong className="text-gray-900">Validade da Proposta:</strong>{' '}
              {formatDateBR(proposal.valid_until)}
            </p>
            {proposal.service_type && (
              <p className="text-[10px] text-gray-700 leading-tight">
                <strong className="text-gray-900">Tipo de Produção:</strong> {proposal.service_type}
              </p>
            )}
            {proposal.ref_order_number && (
              <p className="text-[10px] text-gray-700 leading-tight">
                <strong className="text-gray-900">Ref. OS nº:</strong> {proposal.ref_order_number}
              </p>
            )}
            {proposal.purchase_order_number && (
              <p className="text-[10px] text-gray-700 leading-tight">
                <strong className="text-gray-900">Ordem de Compra:</strong>{' '}
                {proposal.purchase_order_number}
              </p>
            )}
            {proposal.order_responsible && (
              <p className="text-[10px] text-gray-700 leading-tight">
                <strong className="text-gray-900">Resp. pela Proposta:</strong>{' '}
                {proposal.order_responsible}
              </p>
            )}
            {proposal.requester_name && (
              <p className="text-[10px] text-gray-700 leading-tight">
                <strong className="text-gray-900">Solicitante:</strong> {proposal.requester_name}
                {proposal.requester_phone ? ` (${proposal.requester_phone})` : ''}
              </p>
            )}
            <div className="text-[10px] text-gray-700 leading-tight">
              <strong className="text-gray-900">Transporte / Frete:</strong>{' '}
              {proposal.frete === 'SEM FRETE'
                ? 'SEM FRETE — RETIRA NO BALCÃO'
                : proposal.frete === 'CIF'
                  ? 'CIF — POR CONTA DA CONTRATADA'
                  : proposal.frete === 'TERCEIRIZADO'
                    ? 'TERCEIRIZADO — VIA PARCEIRO'
                    : 'FOB — POR CONTA DO CONTRATANTE (CLIENTE)'}
              {proposal.frete === 'TERCEIRIZADO' && (
                <div className="text-[9.5px] text-gray-600 mt-0.5 space-y-0.5">
                  {proposal.frete_tipo_terceirizado && (
                    <div>
                      Tipo:{' '}
                      <span className="font-medium text-gray-800">
                        {proposal.frete_tipo_terceirizado}
                      </span>
                    </div>
                  )}
                  {proposal.frete_terceirizado_nome && (
                    <div>
                      Transporte:{' '}
                      <span className="font-medium text-gray-800">
                        {proposal.frete_terceirizado_nome}
                      </span>
                    </div>
                  )}
                  {proposal.frete_terceirizado_placa && (
                    <div>
                      Placa:{' '}
                      <span className="font-medium text-gray-800">
                        {proposal.frete_terceirizado_placa}
                      </span>
                    </div>
                  )}
                  {proposal.frete_terceirizado_cpf && (
                    <div>
                      CPF:{' '}
                      <span className="font-medium text-gray-800">
                        {proposal.frete_terceirizado_cpf}
                      </span>
                    </div>
                  )}
                  {proposal.frete_terceirizado_telefone && (
                    <div>
                      Telefone:{' '}
                      <span className="font-medium text-gray-800">
                        {proposal.frete_terceirizado_telefone}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* TABELA DE ITENS (PADDINGS OTIMIZADOS PARA A4) */}
        {(() => {
          const hasAnyCode = items.some((it) => !!(it.code && it.code.trim()))
          const baseCols = 5
          const totalCols = hasAnyCode ? baseCols + 1 : baseCols

          return (
            <div className="mb-3 break-inside-avoid">
              <h3 className="font-bold text-[11px] text-[#22301E] uppercase tracking-wider mb-1.5 border-b border-gray-300 pb-1">
                3. PRODUTOS E SERVIÇOS
              </h3>
              <table className="w-full text-left border-collapse border border-gray-300 text-[10.5px]">
                <thead>
                  <tr className="bg-gray-50 text-gray-800 font-semibold border-b border-gray-300">
                    <th className="border border-gray-300 py-1.5 px-2 w-10 text-center">Item</th>
                    <th className="border border-gray-300 py-1.5 px-2.5">
                      Descrição dos Serviços / Peças
                    </th>
                    {hasAnyCode && (
                      <th className="border border-gray-300 py-1.5 px-3 w-36 text-center">
                        Código
                      </th>
                    )}
                    <th className="border border-gray-300 py-1.5 px-2 w-24 text-center">
                      Quantidade
                    </th>
                    <th className="border border-gray-300 py-1.5 px-2.5 w-28 text-right">
                      Valor Unitário
                    </th>
                    <th className="border border-gray-300 py-1.5 px-2.5 w-28 text-right">
                      Subtotal
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={totalCols}
                        className="border border-gray-300 p-3 text-center text-gray-500 italic"
                      >
                        Nenhum item discriminado na proposta.
                      </td>
                    </tr>
                  ) : (
                    items.map((it, idx) => (
                      <tr key={idx} className="border-b border-gray-300 align-middle">
                        <td className="border border-gray-300 py-1.5 px-2 text-center font-mono font-bold text-gray-900">
                          {formatZeroPad(idx + 1, 2)}
                        </td>
                        <td className="border border-gray-300 py-1.5 px-2.5">
                          <div className="font-semibold text-gray-900 leading-snug">{it.name}</div>
                          {renderItemDescription(it, idx)}
                        </td>
                        {hasAnyCode && (
                          <td className="border border-gray-300 py-1.5 px-3 text-center font-mono font-medium text-gray-700 whitespace-nowrap">
                            {it.code || '-'}
                          </td>
                        )}
                        <td className="border border-gray-300 py-1.5 px-2 text-center font-mono text-gray-800 whitespace-nowrap">
                          {formatQty(it.quantity)} {it.unit || 'un'}
                        </td>
                        <td className="border border-gray-300 py-1.5 px-2.5 text-right font-mono text-gray-800 whitespace-nowrap">
                          {formatBRL(it.unitPrice)}
                        </td>
                        <td className="border border-gray-300 py-1.5 px-2.5 text-right font-mono font-bold text-gray-900 whitespace-nowrap">
                          {formatBRL(it.subtotal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* VALOR TOTAL ALINHADO À DIREITA NO RODAPÉ DA TABELA (PERMANECE EXIBIDO TANTO COM QUANTO SEM VALORES) */}
              <div className="flex items-center justify-end gap-3 pt-1.5 pb-0.5 px-1">
                <span className="font-bold text-[11px] uppercase text-gray-900 tracking-wide">
                  VALOR TOTAL DA PROPOSTA:
                </span>
                <span className="font-mono font-bold text-sm text-[#2E7D32]">
                  {formatBRL(proposal.total)}
                </span>
              </div>
            </div>
          )
        })()}

        {/* CONDIÇÃO DE PAGAMENTO & PARCELAMENTO (exibido tanto com valor quanto sem valor se houver parcelas configuradas) */}
        {!hidePaymentTerms && (
          <div className="mb-3 bg-gray-50 p-2.5 rounded-xl border border-gray-200 break-inside-avoid">
            <h3 className="font-bold text-[11px] text-[#22301E] uppercase tracking-wider mb-1">
              Condições Comerciais e Pagamento
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-700 mb-1.5 uppercase">
              <p>
                <strong>CONDIÇÃO ACORDADA:</strong>{' '}
                {(proposal.payment_term || 'À VISTA').toUpperCase()}
                {proposal.payment_modality && (
                  <span className="ml-1 font-semibold text-[#2070A0]">
                    · MODALIDADE:{' '}
                    {proposal.payment_modality === 'CREDITO'
                      ? 'CRÉDITO'
                      : proposal.payment_modality === 'DEBITO'
                        ? 'DÉBITO'
                        : proposal.payment_modality === 'TRANSFERENCIA'
                          ? 'TRANSFERÊNCIA BANCÁRIA'
                          : proposal.payment_modality}
                  </span>
                )}
                {proposal.card_brand && (
                  <span className="ml-1 font-semibold text-[#2070A0]">
                    · BANDEIRA: {proposal.card_brand.toUpperCase()}
                  </span>
                )}
              </p>
              {/* Semáforo da Condição de Faturamento visível no documento impresso */}
              {(() => {
                const authSt = proposal.authorization_status || 'Autorizado à Vista'
                const isGreen = authSt === 'Autorizado à Vista' || authSt === 'Faturamento Liberado'
                const isAmber =
                  authSt === 'Enviado para Análise de Crédito' || authSt === 'Aguardando Financeiro'
                const isRed = authSt === 'Bloqueado por Débito'
                const semColor = isRed
                  ? { bg: '#FEE2E2', border: '#F87171', text: '#991B1B', dot: '#DC2626' }
                  : isAmber
                    ? { bg: '#FEF3C7', border: '#FBBF24', text: '#92400E', dot: '#D97706' }
                    : { bg: '#DCFCE7', border: '#86EFAC', text: '#166534', dot: '#16A34A' }

                return (
                  <p className="flex items-center gap-1.5">
                    <strong>Condição de Faturamento:</strong>
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold border print:border-gray-400"
                      style={{
                        backgroundColor: semColor.bg,
                        borderColor: semColor.border,
                        color: semColor.text,
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: semColor.dot }}
                      />
                      <span>{authSt}</span>
                    </span>
                  </p>
                )
              })()}
            </div>
            {shouldShowInstallments && installments.length > 0 && (
              <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
                <table className="w-full text-left text-[10px] border-collapse">
                  <thead>
                    <tr className="bg-gray-100/80 text-gray-700 font-semibold border-b border-gray-200">
                      <th className="py-1 px-2.5 w-1/3">Parcela</th>
                      <th className="py-1 px-2.5 w-1/3">Vencimento</th>
                      <th className="py-1 px-2.5 text-right w-1/3">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {installments.map((inst, idx) => {
                      const labelText =
                        inst.label && inst.label.includes('Parcela') && installments.length > 1
                          ? formatInstallmentLabel(idx, installments.length)
                          : inst.label || `Parcela ${formatZeroPad(idx + 1, 2)}`
                      const rawDue = inst.dueDate || inst.vencimento
                      const dueText = rawDue ? formatDateBR(rawDue) : 'À vista'

                      return (
                        <tr key={idx} className="even:bg-gray-50/50">
                          <td className="py-1 px-2.5 font-medium text-gray-800 font-mono">
                            {labelText}
                          </td>
                          <td className="py-1 px-2.5 font-mono text-gray-700">
                            <span className="inline-flex items-center gap-1 font-semibold text-[#2E7D32]">
                              venc. {dueText}
                            </span>
                          </td>
                          <td className="py-1 px-2.5 text-right font-mono font-bold text-gray-900">
                            {formatBRL(inst.amount)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* DADOS FISCAIS SE HOUVER */}
        {(proposal.invoice_number || proposal.invoice_type || proposal.invoice_notes) && (
          <div className="mb-3 text-[10.5px] text-gray-700 bg-gray-50 p-2 rounded-lg border border-gray-200 break-inside-avoid space-y-1">
            {(proposal.invoice_number || proposal.invoice_type) && (
              <div>
                <strong>Dados Fiscais de Faturamento:</strong>{' '}
                {proposal.invoice_number ? `NF nº ${proposal.invoice_number} · ` : ''}
                {proposal.invoice_type ? `Tipo: ${proposal.invoice_type}` : ''}
              </div>
            )}
            {proposal.invoice_notes && (
              <div>
                <strong className="block text-[10px] text-gray-800">
                  Observação no corpo da nota fiscal:
                </strong>
                <p className="whitespace-pre-line text-gray-700 mt-0.5">{proposal.invoice_notes}</p>
              </div>
            )}
          </div>
        )}

        {/* RESPOSTA DO CLIENTE / MOTIVO DA NÃO APROVAÇÃO */}
        {proposal.client_response && (
          <div
            className={`mb-3 text-[10.5px] p-2 rounded-lg border break-inside-avoid ${
              proposal.client_response === 'Aprovado' || proposal.client_response === 'Aprovada'
                ? 'bg-green-50/70 border-green-300 text-green-900'
                : 'bg-red-50/70 border-red-300 text-red-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <strong className="block uppercase text-[9.5px] font-bold tracking-wider">
                {proposal.client_response === 'Aprovado' || proposal.client_response === 'Aprovada'
                  ? proposal.client_response_channel
                    ? `✓ Autorizado por ${proposal.client_response_channel}`
                    : '✓ Proposta Aprovada pelo Cliente'
                  : '✕ Motivo da Não Aprovação (Registrado pelo Cliente)'}
              </strong>
              {proposal.client_response_date && (
                <span className="text-[9.5px] opacity-75">
                  {(proposal.client_response === 'Aprovado' ||
                    proposal.client_response === 'Aprovada') &&
                  proposal.client_response_channel
                    ? `em ${new Date(proposal.client_response_date).toLocaleDateString('pt-BR')} às ${new Date(proposal.client_response_date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                    : new Date(proposal.client_response_date).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                </span>
              )}
            </div>
            {(proposal.client_response === 'Não Aprovado' ||
              proposal.client_response === 'Não Aprovada') &&
              proposal.rejection_reason && (
                <p className="mt-1 italic text-gray-800 font-medium">
                  "{proposal.rejection_reason}"
                </p>
              )}
            {(proposal.client_response === 'Aprovado' || proposal.client_response === 'Aprovada') &&
              proposal.ref_order_number && (
                <p className="mt-0.5 text-green-800 text-[9.5px]">
                  Ordem de Serviço gerada:{' '}
                  <strong className="font-mono">{proposal.ref_order_number}</strong>
                </p>
              )}
          </div>
        )}

        {/* OBSERVAÇÕES */}
        {proposal.notes && (
          <div className="mb-3 text-[10.5px] text-gray-700 break-inside-avoid">
            <strong className="block text-gray-900 uppercase text-[9.5px]">Observações:</strong>
            <p className="whitespace-pre-line mt-0.5 bg-gray-50 p-2 rounded-lg border border-gray-200">
              {proposal.notes}
            </p>
          </div>
        )}

        {/* ASSINATURA NEUTRA (manual à caneta ou eletrônica) */}
        <div className="pt-4 mt-3 border-t border-gray-300 text-center break-inside-avoid">
          <div className="max-w-md mx-auto">
            <div className="border-b-2 border-gray-500 mb-1.5 h-7 flex items-end justify-center">
              {/* Linha única neutra para assinatura eletrônica ou à caneta */}
            </div>
            <p className="text-[10px] font-semibold text-gray-700 tracking-wide uppercase">
              Assinatura do Responsável / De Acordo
            </p>
            <p className="text-[8.5px] text-gray-500 mt-0.5">
              (Documento válido com assinatura física ou eletrônica)
            </p>
          </div>
        </div>
      </div>
    )
  },
)

ProposalPrintView.displayName = 'ProposalPrintView'
