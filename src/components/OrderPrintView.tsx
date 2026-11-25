import React, { forwardRef, useEffect, useState } from 'react'
import type { ServiceOrderModel } from '@/services/serviceOrders'
import { formatOrderOfficialNumber } from '@/services/serviceOrders'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { getProposalPrintDizeres } from '@/services/documentTexts'
import {
  getItemPieceCount,
  getWithdrawnQuantity,
  formatWithdrawalDateTime,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
import {
  parseProposalItems,
  parseProposalInstallments,
  parseProposalInternalComments,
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
import pb from '@/lib/pocketbase/client'

// [0.0.866] WARM-UP do bloco NOTAS no escopo do módulo. Pela LISTA de OS a
// impressão monta este componente ~250ms antes do window.print() — a busca
// dentro do useEffect perdia a corrida e o bloco NOTAS saía VAZIO no papel
// (só aparecia no PDF). A promise é única e cacheada: módulo e efeito
// compartilham o mesmo resultado, resolvido bem antes do primeiro print.
//
// [0.0.881] CACHE COMPARTILHADO COM O PDF: este módulo exporta getDizeresForPdf,
// que resolve a MESMA promise do warm-up (uma única busca de document_texts por
// página) e expõe o texto resolvido para o exportador de PDF — mesmo se o
// exportador rodar ANTES de OrderPrintView montar. Rastro [OS-PDF] prova de
// onde o texto veio (cache aquecido ou fetch direto) e se saiu vazio.
let printDizeresPromise: Promise<string> | null = null
let printDizeresModuleValue = ''
let printDizeresModuleResolved = false
function ensurePrintDizeres(): Promise<string> {
  if (!printDizeresPromise) {
    printDizeresPromise = getProposalPrintDizeres()
      .then((txt) => {
        printDizeresModuleValue = (txt || '').trim()
        printDizeresModuleResolved = true
        console.log(
          `[OS-PDF] getDizeresForPdf: fetch document_texts concluído — ${printDizeresModuleValue ? printDizeresModuleValue.split('\n').length + ' linha(s)' : 'VAZIO'}`,
        )
        return printDizeresModuleValue
      })
      .catch((err) => {
        console.error('[OS-PDF] getDizeresForPdf: fetch document_texts FALHOU', err)
        return printDizeresModuleValue
      })
  }
  return printDizeresPromise
}
void ensurePrintDizeres()

/**
 * [0.0.881] Texto das NOTAS (dizeres) para o exportador de PDF. Resolve a
 * mesma promise cacheada do warm-up — se OrderPrintView ainda não montou,
 * dispara a busca aqui e aguarda (nunca devolve vazio por corrida).
 */
export async function getDizeresForPdf(): Promise<string> {
  await ensurePrintDizeres()
  console.log(
    `[OS-PDF] getDizeresForPdf: resolved=${printDizeresModuleResolved} len=${printDizeresModuleValue.length}`,
  )
  return printDizeresModuleValue
}

interface OrderPrintViewProps {
  order: Partial<ServiceOrderModel> & {
    items?: any
    installments_data?: any
    expand?: {
      client?: any
      responsible_user?: any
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

/**
 * [0.0.781] Localiza a entrada de composição de UM item em itemsComposition.
 * Antes o bloco "COMPOSIÇÃO DO ITEM" só aparecia no item 01 porque a busca
 * parava na primeira entrada (ou casava por índice de outra origem).
 * Retorna a entrada APENAS se ela tiver dados reais (material ou serviços);
 * entradas vazias (legado da geração da OS) devolvem null para o chamador
 * buscar na composição da proposta vinculada.
 */
function findCompForItem(data: ValueCompositionData | null, item: any, idx: number): any | null {
  const entries = data?.itemsComposition
  if (!Array.isArray(entries) || entries.length === 0) return null

  const matches = (c: any) =>
    c.itemIndex === idx ||
    (c.itemId && (c.itemId === item.itemId || c.itemId === item.code)) ||
    (c.itemName && c.itemName === item.name)

  const hasData = (c: any) =>
    !!c &&
    (c.materialValue !== undefined || (c.serviceValues && Object.keys(c.serviceValues).length > 0))

  const byMatch = entries.find((c: any) => matches(c))
  if (byMatch && hasData(byMatch)) return byMatch

  const byIndex = entries[idx]
  if (byIndex && hasData(byIndex)) return byIndex

  return null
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

    // [0.0.781] Fallback: composição por item gravada na PROPOSTA vinculada.
    // OS geradas antes da correção carregam itemsComposition só do item 01;
    // os demais itens buscam a composição na proposta de origem (PS ref.).
    const [proposalComp, setProposalComp] = useState<ValueCompositionData | null>(null)
    // [0.0.781] LOCAL do serviço por tag (cadastro de Tipos de Serviço: campo LOCAL/Execução)
    const [tagLocalMap, setTagLocalMap] = useState<Record<string, string>>({})
    // [0.0.868] O bloco NOTAS NÃO é mais renderizado na IMPRESSÃO HTML — o
    // usuário pediu: notas saem APENAS no PDF. O warm-up do módulo
    // (ensurePrintDizeres acima) permanece para o exportador de PDF.

    useEffect(() => {
      const refNum = String(order.ref_proposal_number || '').trim()
      if (!refNum) return
      let cancelled = false
      ;(async () => {
        try {
          const recs = await pb.collection('service_proposals').getFullList({
            filter: `number = '${refNum.replace(/'/g, "''")}'`,
            sort: '-created',
          })
          if (!cancelled && recs.length > 0) {
            setProposalComp(parseValueComposition((recs[0] as any).value_composition))
          }
        } catch {
          /* sem proposta vinculada: mantém apenas a composição da própria OS */
        }
      })()
      return () => {
        cancelled = true
      }
    }, [order.ref_proposal_number])

    useEffect(() => {
      let cancelled = false
      pb.collection('production_types')
        .getFullList({ sort: 'order,name' })
        .then((recs) => {
          if (cancelled) return
          const map: Record<string, string> = {}
          for (const r of recs) {
            const n = String(r.name || '')
              .trim()
              .toUpperCase()
            const l = String(r.execution || '')
              .trim()
              .toUpperCase()
            if (n && l) map[n] = l
          }
          setTagLocalMap(map)
        })
        .catch(() => null)
      return () => {
        cancelled = true
      }
    }, [])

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

    // [0.0.865] CABEÇALHO DE CONTINUAÇÃO (páginas 2+) NÃO é mais renderizado
    // aqui: sai do @page margin boxes (src/lib/orderPrintPageRule.ts), instalado
    // pelos disparos de impressão (OrdemServicoForm.handlePrint e
    // OrdensServico.handlePrintOrderFromList). Elementos de quebra no fluxo
    // criavam as folhas em branco da 0.0.857 (regressão). Este componente
    // renderiza APENAS conteúdo — a folha 1 abre com o cabeçalho completo.
    return (
      <div
        ref={ref}
        id="os-print-area"
        className="w-full bg-white text-gray-900 p-8 font-sans leading-relaxed text-xs print:p-6"
        data-os-print-fill="true"
      >
        {/* [0.0.866/0.0.868] CORPO em flex-col para preencher a área útil da folha (a raiz
  ganha min-height apenas em @media print, via main.css): o spacer fica
  ENTRE o conteúdo (tabela de itens) e o rodapé (valores + assinatura),
  que fica ANCORADO AO RODAPÉ da última folha. Ecrã: idêntico ao anterior
  (spacer com altura 0 fora de @media print). NOTAS não saem mais aqui. */}
        <div className="os-print-body flex flex-col">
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
              <div className="text-[10px] text-gray-500 mt-1 font-medium">
                Data: {formattedDate}
              </div>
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
                    <span className="font-semibold">Ref. Proposta:</span>{' '}
                    {order.ref_proposal_number}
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
                    {displayPaymentTermLabel(
                      order.payment_term || 'À VISTA INTEGRAL',
                    ).toUpperCase()}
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
                {/* [0.0.842] Balão NF CLIENTE (beneficiamento/remessa) — a linha
                  "Nota Fiscal: X (tipo)" do formulário entra DENTRO do balão */}
                {/* [0.0.981] Número ÚNICO de NF do cliente: invoice_number com fallback
                    para o legado invoice_client_number — nunca os dois impressos */}
                {(() => {
                  const nfCliente = (
                    order.invoice_number ||
                    order.invoice_client_number ||
                    ''
                  ).trim()
                  if (!nfCliente && !order.invoice_client_type && !order.invoice_client_cfop)
                    return null
                  return (
                    <div className="mt-2 rounded-lg border-2 border-dashed border-[#2070A0]/60 bg-[#EFF6FA] px-3 py-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-0.5">
                        NF Cliente (Beneficiamento / Remessa)
                      </div>
                      <div className="text-[11px] text-gray-700 uppercase">
                        {nfCliente && (
                          <p>
                            <span className="font-semibold">Nº da NF Cliente:</span> {nfCliente}
                          </p>
                        )}
                        {order.invoice_client_type && (
                          <p>
                            <span className="font-semibold">Tipo de NF Cliente:</span>{' '}
                            {order.invoice_client_type}
                          </p>
                        )}
                        {order.invoice_client_cfop && (
                          <p>
                            <span className="font-semibold">CFOP:</span> {order.invoice_client_cfop}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })()}
                <p className="text-gray-700">
                  {/* [0.0.895] Responsável = VENDEDOR gravado (proposta de origem grava o
                      VENDEDOR; OS direta grava o vendedor que criou) — nunca um texto
                      fixo de empresa; '—' quando nada foi gravado. */}
                  <span className="font-semibold">Responsável:</span>{' '}
                  {order.order_responsible ||
                    order.responsible ||
                    order.expand?.responsible_user?.name ||
                    (pb.authStore.model as { name?: string } | null)?.name ||
                    '—'}
                </p>
                {/* [0.0.981] Solicitante e observação no corpo da nota (espelho da PS) */}
                {(order as any).requester_name && (
                  <p className="text-gray-700">
                    <span className="font-semibold">Solicitante:</span>{' '}
                    {(order as any).requester_name}
                  </p>
                )}
                {(order as any).invoice_notes && (
                  <p className="text-gray-700">
                    <span className="font-semibold">Observação no corpo da nota:</span>{' '}
                    {(order as any).invoice_notes}
                  </p>
                )}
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

          {/* [0.0.874] TABELA DE ITENS — sem break-inside-avoid no wrapper: ele tornava
             a tabela INTEIRA inquebrável e, com vários itens, a folha 1 saía só com o
             cabeçalho e a tabela inteira pulava para a folha 2. As linhas <tr> já têm
             break-inside-avoid, então cada item continua sem ser cortado ao meio. */}
          <div className="mb-5">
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
                  <th className="border border-gray-300 py-2 px-3">
                    Descrição dos Serviços / Peças
                  </th>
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
                    <tr
                      key={idx}
                      className="border-b border-gray-300 align-middle break-inside-avoid print:break-inside-avoid"
                      style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                    >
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
                            .filter(
                              (s) => s.toUpperCase() !== (item.name || '').trim().toUpperCase(),
                            )

                          // [0.0.781] Composição de valores do item: busca em TODAS as
                          // entradas da OS e, se a entrada estiver vazia (legado), usa a
                          // composição da proposta vinculada — em todos os itens.
                          const itemComp =
                            findCompForItem(valueCompositionData, item, idx) ||
                            findCompForItem(proposalComp, item, idx)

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
                            (itemComp.materialValue !== undefined ||
                              Object.keys(svcVals).length > 0)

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

                              {/* [0.0.781] LOCAL de execução dos serviços do item (cadastro da tag) */}
                              {(() => {
                                const locals = Array.from(
                                  new Set(
                                    allServices
                                      .map((s) => tagLocalMap[String(s).trim().toUpperCase()])
                                      .filter(Boolean),
                                  ),
                                )
                                if (locals.length === 0) return null
                                return (
                                  <div className="mt-1 text-[9px] font-semibold uppercase tracking-wider text-gray-500">
                                    {locals.length === 1
                                      ? `LOCAL: ${locals[0]}`
                                      : `LOCAIS: ${allServices
                                          .map((s) => {
                                            const l = tagLocalMap[String(s).trim().toUpperCase()]
                                            return l ? `${s} — ${l}` : null
                                          })
                                          .filter(Boolean)
                                          .join(' · ')}`}
                                  </div>
                                )
                              })()}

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

                              {/* [0.0.781] Guarda: NÃO repetir a caixa de descrição quando ela
                                for idêntica ao nome do item (trim/caixa) — some do impresso */}
                              {(() => {
                                const nameKey = (item.name || '').trim().toLowerCase()
                                const rawDesc = (item.description || '').trim()
                                const showDesc = !!rawDesc && rawDesc.toLowerCase() !== nameKey
                                return showDesc ? (
                                  <div className="text-[10px] text-gray-600 mt-1 whitespace-pre-line bg-gray-50/70 p-1 rounded border border-gray-200">
                                    {item.description}
                                  </div>
                                ) : null
                              })()}

                              {/* [0.0.966] RETIRADAS DO ITEM — logo abaixo das informações
                                do item, uma linha compacta por registro de retirada
                                (quem buscou, quantidade, data/hora, parcial/total).
                                Item sem retiradas: nada é renderizado. */}
                              {(() => {
                                const withdrawals = Array.isArray((item as any).withdrawals)
                                  ? ((item as any).withdrawals as OsItemWithdrawal[]).filter(
                                      (w) => w && typeof w === 'object',
                                    )
                                  : []
                                if (withdrawals.length === 0) return null
                                const totalPecas = getItemPieceCount(item as any)
                                const retirado = getWithdrawnQuantity(item as any)
                                let acumulado = 0
                                return (
                                  <div className="mt-1.5 border border-gray-300 rounded bg-white px-2 py-1.5 space-y-0.5 break-inside-avoid print:break-inside-avoid">
                                    <div className="text-[8.5px] font-bold uppercase tracking-wider text-[#2070A0] border-b border-gray-200 pb-0.5 flex justify-between">
                                      <span>
                                        Retirada{withdrawals.length > 1 ? 's' : ''} do item
                                      </span>
                                      <span className="font-mono text-gray-600">
                                        {retirado}/{totalPecas} PEÇA{totalPecas === 1 ? '' : 'S'}
                                      </span>
                                    </div>
                                    {withdrawals.map((w, wIdx) => {
                                      const qtd = Number(w.quantity) || 0
                                      acumulado += qtd
                                      const tipo =
                                        qtd <= 0 || acumulado >= totalPecas ? 'TOTAL' : 'PARCIAL'
                                      const resp = String(w.picked_up_by || '').trim()
                                      const cpf = String(w.picked_up_cpf || '').trim()
                                      const placa = String(w.picked_up_placa || '').trim()
                                      const registradoPor = String(
                                        w.marked_by_name || w.marked_by || '',
                                      ).trim()
                                      const quando = w.marked_at
                                        ? formatWithdrawalDateTime(w.marked_at)
                                        : ''
                                      return (
                                        <p
                                          key={w.id || wIdx}
                                          className="text-[9.5px] text-gray-700 font-mono leading-snug"
                                        >
                                          {quando && (
                                            <span className="font-semibold">{quando} · </span>
                                          )}
                                          <span className="font-bold uppercase">{tipo}</span>
                                          <span>
                                            {' '}
                                            · {qtd > 0 ? qtd : 'TOTAL'}{' '}
                                            {qtd === 1 ? 'PEÇA' : 'PEÇAS'}
                                          </span>
                                          {resp && (
                                            <span> · RETIRADO POR: {resp.toUpperCase()}</span>
                                          )}
                                          {cpf && <span> · CPF: {cpf}</span>}
                                          {placa && <span> · PLACA: {placa.toUpperCase()}</span>}
                                          {registradoPor && (
                                            <span>
                                              {' '}
                                              · REGISTRADO POR: {registradoPor.toUpperCase()}
                                            </span>
                                          )}
                                        </p>
                                      )
                                    })}
                                  </div>
                                )
                              })()}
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

          {/* [0.0.866] Spacer flex: absorve o espaço em branco entre o conteúdo e os
            valores (altura 0 fora de @media print). Com o corpo em flex-col e a
            raiz com min-height da área útil da folha, tudo que vem DEPOIS deste
            ponto desce e fica ancorado ao rodapé da folha, igual à referência. */}
          <div className="os-print-fill-spacer" aria-hidden="true" />

          {/* [0.0.866/0.0.868] RODAPÉ DA FOLHA — valores, parcelamento, observações e
            assinatura. Vem depois do spacer: desce com a diferença e encosta no
            rodapé da área útil da folha 1 (fluxo normal — sem quebras forçadas,
            sem folhas em branco). NOTAS saem apenas no PDF (pdfExport.ts). */}
          <div className="os-print-tail">
            {/* PARCELAMENTO / FATURAMENTO — [0.0.943] sai APENAS na versão COM VALOR:
              a versão técnica (SEM VALORES) não exibe mais a programação de pagamento */}
            {!hidePaymentTerms &&
              !hidePrices &&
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
                        {installments.map((inst, i) => {
                          // [0.0.943] installments_data da OS grava valor/vencimento
                          // (convenção da OS); amount é o campo legado do parser da proposta
                          const parcelaValor = Number(inst.amount ?? inst.valor ?? 0) || 0
                          const statusTexto =
                            parcelaValor > 0
                              ? String(inst.status || '').replace(
                                  /R\$\s*0,00/g,
                                  formatCurrencyBRL(parcelaValor),
                                )
                              : String(inst.status || '')
                          return (
                            <tr key={i} className="even:bg-gray-50/40">
                              <td className="py-1 px-3 font-medium text-gray-800 font-mono">
                                {inst.label &&
                                inst.label.includes('Parcela') &&
                                installments.length > 1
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
                                    {formatCurrencyBRL(parcelaValor)}
                                  </td>
                                  <td className="py-1 px-3 text-center">
                                    <span className="px-1.5 py-0.2 rounded text-[9px] bg-gray-100 font-bold">
                                      {statusTexto}
                                    </span>
                                  </td>
                                  <td className="py-1 px-3 text-gray-700">
                                    {installments.length > 1
                                      ? `Recibo da Parcela (${formatCurrencyBRL(parcelaValor)})`
                                      : `Recibo Total (${formatCurrencyBRL(order.total || 0)})`}
                                  </td>
                                </>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

            {/* OBSERVAÇÕES — [0.0.791] só sai na impressão se print_observacoes !== false (mesmo gate do PDF) */}
            {(order as any).print_observacoes !== false && order.notes && (
              <div className="mb-6 border border-gray-200 rounded-lg p-3 bg-gray-50/30">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1">
                  Observações Técnicas e de Produção
                </div>
                <p className="text-gray-700 whitespace-pre-line text-[11px] leading-relaxed">
                  {order.notes}
                </p>
              </div>
            )}

            {/* COMENTÁRIOS INTERNOS — [0.0.791] só sai na impressão se print_comentarios === true (mesmo gate do PDF) */}
            {(() => {
              const printOrderComments = parseProposalInternalComments(
                (order as any).internal_comments,
              )
              if ((order as any).print_comentarios !== true || printOrderComments.length === 0)
                return null
              return (
                <div className="mb-6 border border-gray-200 rounded-lg p-3 bg-gray-50/30">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1">
                    Comentários Internos
                  </div>
                  <div className="space-y-1.5">
                    {printOrderComments.map((c) => (
                      <p
                        key={c.id}
                        className="text-gray-700 whitespace-pre-line text-[10.5px] leading-relaxed"
                      >
                        <span className="font-bold text-[#2070A0]">
                          [{formatDate2Digits(c.created_at || '')} ·{' '}
                          {(c.author_name || '').toUpperCase()}]
                        </span>{' '}
                        {c.content.trim()}
                        {c.attachments && c.attachments.length > 0 && (
                          <span className="block text-[9px] text-gray-500 mt-0.5">
                            ANEXOS: {c.attachments.map((a) => a.name).join(', ')}
                          </span>
                        )}
                      </p>
                    ))}
                  </div>
                </div>
              )
            })()}

            {/* [0.0.868] NOTAS removidas da IMPRESSÃO HTML — saem APENAS no PDF
            (src/lib/pdfExport.ts desenha o bloco "NOTAS" com as cláusulas). */}

            {/* ASSINATURA NEUTRA — [0.0.866] já está no rodapé da folha (rodapé ancorado
            após o espaçador); margem externa grande não é mais necessária.
            [0.0.943] Não sai na versão técnica (SEM VALORES). */}
            {!hidePrices && (
              <div className="pt-6 mt-2 border-t border-gray-300 text-center">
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
            )}
          </div>
          {/* /os-print-tail */}
        </div>
        {/* /os-print-body */}
      </div>
    )
  },
)

OrderPrintView.displayName = 'OrderPrintView'
