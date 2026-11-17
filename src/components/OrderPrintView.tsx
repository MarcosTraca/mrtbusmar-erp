import React, { forwardRef, useEffect, useState } from 'react'
import type { ServiceOrderModel } from '@/services/serviceOrders'
import { formatOrderOfficialNumber } from '@/services/serviceOrders'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  formatInstallmentLabel,
} from '@/lib/formatters'
import {
  parseProposalItems,
  parseProposalInstallments,
  parseValueComposition,
  type ProposalItem,
  type ProposalInstallment,
  type ValueCompositionData,
} from '@/services/serviceProposals'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'

interface OrderPrintViewProps {
  order: Partial<ServiceOrderModel> & {
    items?: any
    installments_data?: any
    expand?: {
      client?: any
    }
  }
  hidePrices?: boolean
  hidePaymentTerms?: boolean
}

function formatCompanyAddress(profile?: CompanyProfileModel | null): string {
  if (!profile) return ''
  const parts: string[] = []

  let street = profile.address?.trim() || ''
  if (profile.number?.trim()) {
    street = street ? `${street}, ${profile.number.trim()}` : profile.number.trim()
  }
  if (profile.complement?.trim()) {
    street = street ? `${street} - ${profile.complement.trim()}` : profile.complement.trim()
  }
  if (street) parts.push(street)

  if (profile.neighborhood?.trim()) {
    parts.push(profile.neighborhood.trim())
  }

  const cityState = [profile.city?.trim(), profile.state?.trim()].filter(Boolean).join(' - ')
  if (cityState) parts.push(cityState)

  if (profile.postal_code?.trim()) {
    parts.push(`CEP ${profile.postal_code.trim()}`)
  }

  return parts.join(' · ')
}

export const OrderPrintView = forwardRef<HTMLDivElement, OrderPrintViewProps>(
  ({ order, hidePrices = false, hidePaymentTerms = false }, ref) => {
    const items = parseProposalItems(order.items)
    const installments = parseProposalInstallments(order.installments_data)
    const client = order.expand?.client
    const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
    const [logoFailed, setLogoFailed] = useState(false)

    // Composição de valores salva na OS (padronizado com parseValueComposition)
    const valueCompositionData: ValueCompositionData | null = parseValueComposition(
      order.value_composition,
    )

    useEffect(() => {
      getCompanyProfile()
        .then((cp) => setCompanyProfile(cp))
        .catch(() => null)
    }, [])

    const formattedDate = order.issue_date
      ? formatDate2Digits(order.issue_date)
      : formatDate2Digits(new Date())

    const officialNumber = formatOrderOfficialNumber(
      order.number,
      order.order_seq,
      order.order_year,
    )

    const companyAddress = formatCompanyAddress(companyProfile)
    const companyWhatsApp = companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || ''
    const companyEmail = companyProfile?.email?.trim() || ''

    return (
      <div
        ref={ref}
        id="os-print-area"
        className="w-full bg-white text-gray-900 p-8 font-sans leading-relaxed text-xs print:p-6"
      >
        {/* CABEÇALHO */}
        <div className="flex justify-between items-start border-b-2 border-[#2070A0] pb-3 mb-4">
          <div className="flex items-start gap-4 flex-1 min-w-0">
            {(() => {
              const logoUrl = getCompanyLogoUrl(companyProfile)
              if (logoUrl && !logoFailed) {
                return (
                  <div className="h-16 w-28 bg-white rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={logoUrl}
                      alt={companyProfile?.legal_name || 'MRT BUSMAR'}
                      onError={() => setLogoFailed(true)}
                      className="h-full w-full object-contain bg-white"
                    />
                  </div>
                )
              }
              return (
                <div className="h-16 w-16 rounded-xl bg-[#2070A0] text-white flex items-center justify-center font-serif italic font-bold text-2xl print:border print:border-black shrink-0 shadow-2xs">
                  MB
                </div>
              )
            })()}

            <div className="space-y-0.5 min-w-0">
              <h1
                className="font-bold text-2xl text-[#22301E] tracking-tight uppercase leading-none"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                MRT BUSMAR
              </h1>
              <p
                className="text-sm text-[#2070A0] leading-tight font-medium"
                style={{
                  fontFamily:
                    "'Monotype Corsiva', 'Apple Chancery', 'URW Chancery L', cursive, italic",
                  fontStyle: 'italic',
                }}
              >
                Solução em Corte e Dobra
              </p>

              {(companyAddress || companyWhatsApp || companyEmail) && (
                <div className="pt-1 space-y-0.5 text-[10px] text-gray-600 leading-tight">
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
                      {companyWhatsApp && companyEmail && <span className="text-gray-400">·</span>}
                      {companyEmail && (
                        <span>
                          <span className="font-semibold text-gray-700">E-mail:</span>{' '}
                          {companyEmail}
                        </span>
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xl font-bold font-mono text-[#154C6D] leading-tight">
              {officialNumber}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mt-0.5">
              Ordem de Serviço (OS)
            </div>
            <div className="text-[10px] text-gray-500 mt-1 font-medium">Data: {formattedDate}</div>
            {hidePrices && (
              <span className="inline-block mt-1 px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-300 rounded text-[9px] font-bold uppercase">
                Versão Técnica (Sem Valores)
              </span>
            )}
          </div>
        </div>

        {/* DADOS DO CLIENTE & DADOS TÉCNICOS */}
        <div className="grid grid-cols-2 gap-4 mb-5">
          {/* Cliente */}
          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50/50">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1 border-b border-gray-200 pb-1">
              Dados do Cliente
            </div>
            <div className="space-y-0.5">
              <p className="font-bold text-gray-900 text-[11px]">{client?.name || 'Cliente'}</p>
              {client?.cnpj && <p className="text-gray-600">CNPJ: {client.cnpj}</p>}
              {client?.cpf && <p className="text-gray-600">CPF: {client.cpf}</p>}
              {client?.state_registration && (
                <p className="text-gray-600">Insc. Estadual: {client.state_registration}</p>
              )}
              {client?.address && (
                <p className="text-gray-600">
                  {client.address}
                  {client.number ? `, ${client.number}` : ''}
                  {client.neighborhood ? ` - ${client.neighborhood}` : ''}
                </p>
              )}
              {(client?.city || client?.state) && (
                <p className="text-gray-600">
                  {client.city || 'Rio de Janeiro'} - {client.state || 'RJ'}
                </p>
              )}
              <p className="text-gray-600">
                Contato: {client?.contact_person || 'Comercial'}{' '}
                {client?.phone || client?.whatsapp ? `· ${client.phone || client.whatsapp}` : ''}
              </p>
            </div>
          </div>

          {/* Dados da OS */}
          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50/50">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1 border-b border-gray-200 pb-1">
              Condições & Prazos da OS
            </div>
            <div className="space-y-0.5">
              {order.ref_proposal_number && (
                <p className="text-gray-700">
                  <span className="font-semibold">Ref. Proposta:</span> {order.ref_proposal_number}
                </p>
              )}
              {order.purchase_order_number && (
                <p className="text-gray-700">
                  <span className="font-semibold">Pedido de Compra:</span>{' '}
                  {order.purchase_order_number}
                </p>
              )}
              <p className="text-gray-700">
                <span className="font-semibold">Prazo de Execução:</span>{' '}
                {order.execution_deadline || order.due_date || 'A combinar'}
              </p>
              {!hidePaymentTerms && (
                <p className="text-gray-700 uppercase">
                  <span className="font-semibold">CONDIÇÃO DE PAGAMENTO:</span>{' '}
                  {displayPaymentTermLabel(order.payment_term || 'À VISTA INTEGRAL').toUpperCase()}
                  {order.payment_modality && (
                    <span className="ml-1 font-semibold text-[#2070A0]">
                      · MODALIDADE:{' '}
                      {order.payment_modality === 'CREDITO'
                        ? 'CRÉDITO'
                        : order.payment_modality === 'DEBITO'
                          ? 'DÉBITO'
                          : order.payment_modality === 'TRANSFERENCIA'
                            ? 'TRANSFERÊNCIA BANCÁRIA'
                            : order.payment_modality}
                    </span>
                  )}
                  {order.card_brand && (
                    <span className="ml-1 font-semibold text-[#2070A0]">
                      · BANDEIRA: {order.card_brand.toUpperCase()}
                    </span>
                  )}
                </p>
              )}
              {order.invoice_number && (
                <p className="text-gray-700">
                  <span className="font-semibold">Nota Fiscal:</span> {order.invoice_number} (
                  {order.invoice_type || 'Beneficiamento'})
                </p>
              )}
              <p className="text-gray-700">
                <span className="font-semibold">Responsável:</span>{' '}
                {order.order_responsible || order.responsible || 'MRT Busmar'}
              </p>
              <p className="text-gray-700">
                <span className="font-semibold">Frete:</span>{' '}
                {order.frete === 'SEM FRETE'
                  ? 'SEM FRETE — RETIRA NO BALCÃO'
                  : order.frete === 'RETIRADA NA FILIAL'
                    ? 'RETIRADA NA FILIAL'
                    : order.frete === 'CIF'
                      ? 'CIF — POR CONTA DA CONTRATADA'
                      : order.frete === 'TERCEIRIZADO'
                        ? 'TERCEIRIZADO — VIA PARCEIRO'
                        : 'FOB — POR CONTA DO CONTRATANTE (CLIENTE)'}
              </p>
            </div>
          </div>
        </div>

        {/* TABELA DE ITENS */}
        <div className="mb-5 break-inside-avoid">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1.5 flex justify-between items-center border-b border-gray-300 pb-1">
            <span>ITENS E SERVIÇOS DISCRIMINADOS</span>
            <span className="text-gray-500 text-[9px] font-normal font-mono">
              {items.length} {items.length === 1 ? 'item' : 'itens'}
            </span>
          </div>
          <table className="w-full border-collapse border border-gray-300 text-[11px]">
            <thead>
              <tr className="bg-gray-50 text-gray-800 font-semibold border-b border-gray-300 text-left">
                <th className="border border-gray-300 py-2 px-2.5 w-12 text-center">Item</th>
                <th className="border border-gray-300 py-2 px-2.5 w-24 text-center">Código</th>
                <th className="border border-gray-300 py-2 px-3">Descrição dos Serviços / Peças</th>
                <th className="border border-gray-300 py-2 px-3 w-24 text-center">Quantidade</th>
                {!hidePrices && (
                  <>
                    <th className="border border-gray-300 py-2 px-3 w-28 text-right">
                      Valor Unitário
                    </th>
                    <th className="border border-gray-300 py-2 px-3 w-28 text-right">Subtotal</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={hidePrices ? 4 : 6}
                    className="border border-gray-300 p-4 text-center text-gray-500 italic"
                  >
                    Nenhum item discriminado.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={idx} className="border-b border-gray-300 align-middle">
                    <td className="border border-gray-300 py-2 px-2 text-center text-gray-900 font-mono font-bold">
                      {formatZeroPad(idx + 1, 2)}
                    </td>
                    <td className="border border-gray-300 py-2 px-2 text-center font-mono text-[10px] text-gray-700">
                      {item.code || '-'}
                    </td>
                    <td className="border border-gray-300 py-2 px-3 font-medium text-gray-900">
                      {item.name}
                      {(() => {
                        // [0.0.779] A description NÃO entra mais como "serviço/tag":
                        // com o fallback antigo (description = nome do item) a descrição
                        // do item aparecia duplicada como tag fantasma com R$ 0,00.
                        // As TAGS vêm APENAS de serviceTypes (as cadastradas no item).
                        const descServices: string[] = []
                        const extraService = (item as any).service_type
                          ? String((item as any).service_type).trim()
                          : ''
                        const tagTypes = Array.isArray((item as any).serviceTypes)
                          ? (item as any).serviceTypes
                          : []
                        const allServices = Array.from(
                          new Set([...(extraService ? [extraService] : []), ...tagTypes]),
                        )
                          .map((s) => String(s).trim())
                          .filter(Boolean)
                          // Nunca repetir a descrição/nome do item como se fosse tag
                          .filter((s) => s.toUpperCase() !== (item.name || '').trim().toUpperCase())

                        // Composição de valores do item
                        const itemComp =
                          valueCompositionData?.itemsComposition?.find(
                            (c: any) =>
                              c.itemIndex === idx ||
                              (c.itemId && (c.itemId === item.itemId || c.itemId === item.code)) ||
                              (c.itemName && c.itemName === item.name),
                          ) ||
                          valueCompositionData?.itemsComposition?.[idx] ||
                          null

                        const svcVals = itemComp?.serviceValues || {}
                        const svcQtys = itemComp?.serviceQuantities || {}
                        // [0.0.779] Só entra tag cujo valor existe (>= 0) — descarta
                        // chaves "fantasma" (ex.: nome do item legado com R$ 0,00)
                        const realSvcNames = Object.keys(svcVals).filter(
                          (k) =>
                            svcVals[k] !== undefined &&
                            svcVals[k] !== null &&
                            !isNaN(Number(svcVals[k])),
                        )
                        const svcNames = allServices.length > 0 ? allServices : realSvcNames

                        const hasDetailedComp =
                          itemComp &&
                          !hidePrices &&
                          (itemComp.materialValue !== undefined || Object.keys(svcVals).length > 0)

                        const servicesTotal = svcNames.reduce((acc, sName) => {
                          const uVal = Number(svcVals[sName]) || 0
                          const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
                          return acc + uVal * qty
                        }, 0)

                        const materialVal =
                          itemComp?.materialValue !== undefined &&
                          !isNaN(Number(itemComp.materialValue))
                            ? Number(itemComp.materialValue)
                            : Math.max(0, (Number(item.unitPrice) || 0) - servicesTotal)

                        return (
                          <>
                            {allServices.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 mt-1">
                                {allServices.map((svc, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="inline-block px-1.5 py-0.2 rounded bg-[#EBF3F8] text-[#2070A0] border border-[#2070A0]/30 text-[9px] font-semibold"
                                  >
                                    {svc}
                                  </span>
                                ))}
                              </div>
                            )}

                            {/* Detalhamento da Composição de Valores (Material + Serviços com Qtd/Valores/Subtotais) */}
                            {hasDetailedComp && (
                              <div className="text-[9.5px] text-gray-700 mt-1.5 bg-gray-50/80 p-2 rounded border border-gray-200 space-y-1">
                                <div className="font-bold text-[9px] uppercase tracking-wider text-[#2070A0] border-b border-gray-200 pb-0.5">
                                  Composição do Item
                                </div>{' '}
                                <div className="space-y-0.5">
                                  <div className="flex items-center justify-between text-gray-700">
                                    <span>• Material (Matéria-prima):</span>
                                    <span className="font-mono font-semibold">
                                      {formatCurrencyBRL(materialVal)}
                                    </span>
                                  </div>
                                  {svcNames.map((svc) => {
                                    const uVal = Number(svcVals[svc]) || 0
                                    const q = Number(svcQtys[svc]) > 0 ? Number(svcQtys[svc]) : 1
                                    const sub = uVal * q
                                    return (
                                      <div
                                        key={svc}
                                        className="flex items-center justify-between text-gray-700 pl-1"
                                      >
                                        <span>
                                          • {svc}{' '}
                                          {q > 1 ? `(${q}x ${formatCurrencyBRL(uVal)})` : ''}:
                                        </span>
                                        <span className="font-mono font-semibold">
                                          {formatCurrencyBRL(sub)}
                                        </span>
                                      </div>
                                    )
                                  })}
                                  <div className="flex items-center justify-between pt-1 border-t border-gray-200 font-bold text-gray-900 text-[9.5px]">
                                    <span>Total Composição (Unitário):</span>
                                    <span className="font-mono text-[#2070A0]">
                                      {formatCurrencyBRL(materialVal + servicesTotal)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}

                            {item.description &&
                              item.description.trim() &&
                              !allServices.includes(item.description.trim()) && (
                                <div className="text-[10px] text-gray-600 mt-1 whitespace-pre-line bg-gray-50/70 p-1 rounded border border-gray-200">
                                  {item.description}
                                </div>
                              )}
                          </>
                        )
                      })()}
                    </td>
                    <td className="border border-gray-300 py-2 px-3 text-center font-mono text-gray-800">
                      {item.quantity} {item.unit || 'un'}
                    </td>
                    {!hidePrices && (
                      <>
                        <td className="border border-gray-300 py-2 px-3 text-right font-mono text-gray-800">
                          {formatCurrencyBRL(item.unitPrice)}
                        </td>
                        <td className="border border-gray-300 py-2 px-3 text-right font-mono font-bold text-gray-900">
                          {formatCurrencyBRL(item.subtotal)}
                        </td>
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {/* VALOR TOTAL ALINHADO À DIREITA NO RODAPÉ DA TABELA (SEM LINHAS EXTRAS) */}
          {!hidePrices && (
            <div className="flex items-center justify-end gap-3 pt-2 pb-1 px-1">
              <span className="font-bold text-xs uppercase text-gray-900 tracking-wide">
                Valor Total da OS:
              </span>
              <span className="font-mono font-bold text-base text-[#2E7D32]">
                {formatCurrencyBRL(order.total || 0)}
              </span>
            </div>
          )}
        </div>

        {/* PARCELAMENTO / FATURAMENTO (exibido tanto com valor quanto sem valor se houver parcelas configuradas) */}
        {!hidePaymentTerms &&
          installments.length > 0 &&
          displayPaymentTermLabel(order.payment_term) && (
            <div className="mb-5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1.5">
                Programação de Pagamento {!hidePrices ? '& Recibos' : ''}
              </div>
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-[10px]">
                  <thead>
                    <tr className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                      <th className="py-1 px-3">Parcela</th>
                      <th className="py-1 px-3">Vencimento</th>
                      {!hidePrices && <th className="py-1 px-3 text-right">Valor</th>}
                      {!hidePrices && <th className="py-1 px-3 text-center">Status</th>}
                      {!hidePrices && <th className="py-1 px-3">Recibo</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {installments.map((inst, i) => (
                      <tr key={i} className="even:bg-gray-50/40">
                        <td className="py-1 px-3 font-medium text-gray-800 font-mono">
                          {inst.label && inst.label.includes('Parcela') && installments.length > 1
                            ? formatInstallmentLabel(i, installments.length)
                            : inst.label}
                        </td>
                        <td className="py-1 px-3 font-mono text-gray-700 font-semibold text-[#2E7D32]">
                          venc.{' '}
                          {inst.dueDate || inst.vencimento
                            ? formatDate2Digits(inst.dueDate || inst.vencimento)
                            : 'À vista'}
                        </td>
                        {!hidePrices && (
                          <>
                            <td className="py-1 px-3 text-right font-mono font-bold text-gray-900">
                              {formatCurrencyBRL(inst.amount)}
                            </td>
                            <td className="py-1 px-3 text-center">
                              <span className="px-1.5 py-0.2 rounded text-[9px] bg-gray-100 font-bold">
                                {inst.status}
                              </span>
                            </td>
                            <td className="py-1 px-3 text-gray-700">
                              {installments.length > 1
                                ? `Recibo da Parcela (${formatCurrencyBRL(inst.amount)})`
                                : `Recibo Total (${formatCurrencyBRL(order.total || 0)})`}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        {/* OBSERVAÇÕES */}
        {order.notes && (
          <div className="mb-6 border border-gray-200 rounded-lg p-3 bg-gray-50/30">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1">
              Observações Técnicas e de Produção
            </div>
            <p className="text-gray-700 whitespace-pre-line text-[11px] leading-relaxed">
              {order.notes}
            </p>
          </div>
        )}

        {/* ASSINATURA NEUTRA */}
        <div className="pt-10 mt-8 border-t border-gray-300 text-center">
          <div className="max-w-md mx-auto">
            <div className="border-b-2 border-gray-500 mb-2 h-10 flex items-end justify-center"></div>
            <p className="text-[11px] font-semibold text-gray-700 tracking-wide uppercase">
              Assinatura do Responsável / De Acordo
            </p>
            <p className="text-[9px] text-gray-500 mt-0.5">
              (Documento de Ordem de Serviço válido com assinatura física ou eletrônica)
            </p>
          </div>
        </div>
      </div>
    )
  },
)

OrderPrintView.displayName = 'OrderPrintView'
