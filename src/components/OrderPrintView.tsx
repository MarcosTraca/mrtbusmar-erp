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
import { toUnifiedOrderStatus } from '@/lib/executionUnitStatus'
import {
  getItemPieceCount,
  getWithdrawnQuantity,
  formatWithdrawalDateTime,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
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
    // [0.0.1060] Endereço e documentos do cadastro para a folha da OS — mesmo
    // layout da PS (endereço em uma linha, CNPJ/Insc. Estadual). O bloco
    // DADOS DO CLIENTE não imprime mais CONTATO.
    const osClientAddressLine = [
      [client?.address?.trim(), client?.number?.trim() ? `Nº ${client.number.trim()}` : '']
        .filter(Boolean)
        .join(', '),
      client?.complement?.trim(),
      client?.neighborhood?.trim(),
      [client?.city?.trim() || 'RIO DE JANEIRO', client?.state?.trim() || 'RJ']
        .filter(Boolean)
        .join('/'),
      client?.postal_code?.trim() ? `CEP ${client.postal_code.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' - ')
    const osClientDocLine = client?.cnpj?.trim()
      ? `CNPJ: ${client.cnpj.trim()}`
      : client?.cpf?.trim()
        ? `CPF: ${client.cpf.trim()}`
        : ''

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
    // [0.0.1010] Proposta vinculada (registro completo) — alimenta o CARD de
    // "proposta aprovada pelo cliente" na impressão da OS, igual ao da PS.
    // Sem proposta vinculada (ou não aprovada): o card não é renderizado.
    const [linkedProposal, setLinkedProposal] = useState<any | null>(null)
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
            setLinkedProposal(recs[0] as any)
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

    // [0.0.1324] MARCA D'ÁGUA RETRABALHO — sai na impressão (com e sem valores)
    // SOMENTE quando o status unificado da OS for 'retrabalho' (mesmo critério
    // de status unificado usado na tela: toUnifiedOrderStatus).
    const isRetrabalho = toUnifiedOrderStatus(order.status).toLowerCase() === 'retrabalho'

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
        {/* [0.0.1329] Marca d'água RETRABALHO: diagonal ~45° pela página, cinza
            translúcido, pointer-events-none. "O RETRABALHO TEM QUE VIR NA FRENTE"
            (pedido do usuário): z-20 ACIMA do conteúdo (z-10) — em print o
            z-index mantém a ordem de pintura; o alpha 25% mantém os dados
            legíveis por baixo. */}
        {isRetrabalho && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center overflow-hidden print:fixed print:inset-0 print:z-20"
          >
            <span
              className="text-gray-500/25 font-bold uppercase tracking-[0.2em] whitespace-nowrap select-none"
              style={{
                fontSize: '72px',
                transform: 'rotate(-45deg)',
                letterSpacing: '0.15em',
              }}
            >
              RETRABALHO
            </span>
          </div>
        )}
        {/* [0.0.1329] Conteúdo — abaixo da marca d'água na ordem de pintura (z-10 < z-20) */}
        <div className="relative z-10 os-print-body flex flex-col">
          {/* [0.0.866/0.0.868] CORPO em flex-col para preencher a área útil da folha (a raiz
  ganha min-height apenas em @media print, via main.css): o spacer fica
  ENTRE o conteúdo (tabela de itens) e o rodapé (valores + assinatura),
  que fica ANCORADO AO RODAPÉ da última folha. Ecrã: idêntico ao anterior
  (spacer com altura 0 fora de @media print). NOTAS não saem mais aqui. */}
          <div className="os-print-body flex flex-col">
            {/* CABEÇALHO */}
            <div className="flex justify-between items-start border-b-2 border-[#2070A0] pb-3 mb-4">
              {/* [0.0.1010] flex-1 na coluna direita: a PS usa gap-3 com coluna esquerda
                flex-1 — mantém o número sempre no canto direito, sem estourar */}
              <div className="flex items-start gap-3 flex-1 min-w-0">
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
                {/* [0.0.1010] Caixa de número no padrão da PS (caixa com borda azul) */}
                <div className="inline-block px-3 py-1.5 bg-[#F8FAF7] border border-[#2070A0] rounded-lg text-right">
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[#2070A0] block">
                    ORDEM DE SERVIÇO
                  </span>
                  <span className="font-mono font-bold text-sm text-[#22301E] block leading-tight">
                    {officialNumber}
                  </span>
                </div>
                {hidePrices && (
                  <div className="mt-1 flex justify-end">
                    <span className="inline-block px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-300 rounded text-[9px] font-bold uppercase tracking-wider">
                      Versão Técnica (Sem Valores)
                    </span>
                  </div>
                )}
                <p className="text-[9.5px] text-gray-500 mt-0.5 font-medium uppercase">
                  EMISSÃO: {formattedDate}
                </p>
              </div>
            </div>

            {/* [0.0.1010] DADOS DO CLIENTE & DADOS TÉCNICOS — grade igual à da PS
              (bg-[#F8FAF7] border-[#DCE8D6] rounded-xl, títulos azuis #2070A0) */}
            <div className="grid grid-cols-2 gap-3 bg-[#F8FAF7] p-2.5 rounded-xl border border-[#DCE8D6] mb-3 break-inside-avoid">
              {/* Cliente */}
              <div className="space-y-0.5">
                <h3 className="font-bold text-[10px] text-[#2070A0] uppercase tracking-wider mb-0.5">
                  DADOS DO CLIENTE
                </h3>
                <p className="font-bold text-xs text-gray-900 leading-tight uppercase">
                  {client?.name || 'CLIENTE NÃO INFORMADO'}
                </p>
                {/* [0.0.1082] Nome fantasia abaixo da razão social (azul do sistema), só quando houver */}
                {client?.trade_name && (
                  <p className="text-[9px] font-semibold text-[#2070A0] leading-tight uppercase">
                    {client.trade_name}
                  </p>
                )}
                {/* [0.0.1060] Endereço completo em UMA linha e CNPJ/Insc. Estadual
                  logo abaixo do nome — SEM linha de CONTATO no bloco (o contato
                  segue apenas no topo da folha). */}
                {osClientAddressLine && (
                  <p className="text-[10px] text-gray-700 leading-tight uppercase">
                    {osClientAddressLine}
                  </p>
                )}
                {(osClientDocLine || client?.state_registration) && (
                  <p className="text-[10px] text-gray-700 leading-tight uppercase">
                    {[
                      osClientDocLine,
                      client?.state_registration
                        ? `INSC. ESTADUAL: ${client.state_registration}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>

              {/* Dados da OS */}
              <div className="space-y-0.5 text-right">
                <h3 className="font-bold text-[10px] text-[#2070A0] uppercase tracking-wider mb-0.5">
                  PARÂMETROS DA ORDEM DE SERVIÇO
                </h3>
                {order.execution_deadline && (
                  <p className="text-[10px] text-gray-700 leading-tight uppercase">
                    <strong className="text-gray-900">PRAZO DE EXECUÇÃO:</strong>{' '}
                    {order.execution_deadline.toUpperCase()}
                  </p>
                )}
                {order.ref_proposal_number && (
                  <p className="text-[10px] text-gray-700 leading-tight uppercase">
                    <strong className="text-gray-900">REF. PROPOSTA Nº:</strong>{' '}
                    {order.ref_proposal_number.toUpperCase()}
                  </p>
                )}
                {order.purchase_order_number && (
                  <p className="text-[10px] text-gray-700 leading-tight uppercase">
                    <strong className="text-gray-900">ORDEM DE COMPRA Nº (OC/PC):</strong>{' '}
                    {order.purchase_order_number.toUpperCase()}
                  </p>
                )}
                <p className="text-[10px] text-gray-700 leading-tight uppercase">
                  <strong className="text-gray-900">RESPONSÁVEL:</strong>{' '}
                  {(
                    order.order_responsible ||
                    order.responsible ||
                    order.expand?.responsible_user?.name ||
                    (pb.authStore.model as { name?: string } | null)?.name ||
                    '—'
                  ).toUpperCase()}
                </p>
                {(order as any).requester_name && (
                  <p className="text-[10px] text-gray-700 leading-tight uppercase">
                    <strong className="text-gray-900">SOLICITANTE:</strong>{' '}
                    {(order as any).requester_name.toUpperCase()}
                  </p>
                )}
                {(() => {
                  // [0.0.1013] Balão NF/CFOP desceu para a caixa de PARÂMETROS (mesma
                  // grade DADOS DO CLIENTE / PARÂMETROS): o espaço que ele
                  // ocupava antes da tabela agora é do balão de OBSERVAÇÃO (acima),
                  // que passou a vir antes dele a pedido do usuário.
                  const nfCliente = (
                    order.invoice_number ||
                    order.invoice_client_number ||
                    ''
                  ).trim()
                  if (!nfCliente && !order.invoice_client_type && !order.invoice_client_cfop)
                    return null
                  return (
                    <div className="mt-1 rounded-lg border-2 border-dashed border-[#2070A0]/60 bg-[#EFF6FA] px-3 py-1.5 text-left">
                      <div className="text-[9.5px] font-bold uppercase tracking-wider text-[#2070A0] mb-0.5">
                        NF Cliente (Beneficiamento / Remessa)
                      </div>
                      <div className="text-[10px] text-gray-700 uppercase leading-tight">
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
              </div>
            </div>

            {/* [0.0.1010] CONDIÇÃO DE PAGAMENTO — bloco igual ao da PS, APENAS na versão
              COM VALOR (a versão técnica já era sem condição de pagamento) */}
            {!hidePaymentTerms && (
              <div className="mb-3 bg-[#F8FAF7] p-2.5 rounded-xl border border-[#DCE8D6] break-inside-avoid">
                <h3 className="font-bold text-[11px] text-[#2070A0] uppercase tracking-wider mb-1">
                  CONDIÇÕES COMERCIAIS & PAGAMENTO
                </h3>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-700 mb-1.5 uppercase">
                  <p>
                    <strong>CONDIÇÃO ACORDADA:</strong>{' '}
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
                  <p>
                    <strong className="text-gray-900">FRETE:</strong>{' '}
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
            )}
            {/* [0.0.1012] Observação da nota fiscal repete o SOLICITANTE (pedido do
              usuário). Renderização apenas — nada é alterado no banco. A linha do
              solicitante aparece mesmo quando a observação está vazia.
              [0.0.1013] ORDEM TROCADA a pedido do usuário: o balão de OBSERVAÇÃO
              vem ANTES do balão de CFOP (que desce para dentro dos PARÂMETROS) e
              com MIN-HEIGHT 3× maior (min-h-[90px]) para o texto respirar. */}
            {(() => {
              const obsNotes = String((order as any).invoice_notes || '').trim()
              const obsRequester = String((order as any).requester_name || '')
                .trim()
                .toUpperCase()
              if (!obsNotes && !obsRequester) return null
              return (
                <div className="mb-3 text-[10.5px] text-gray-700 bg-gray-50 p-2 rounded-lg border border-gray-200 break-inside-avoid min-h-[90px] flex flex-col">
                  <strong className="block text-[10px] text-gray-800">
                    Observação no corpo da nota fiscal:
                  </strong>
                  {obsRequester && (
                    <p className="text-gray-800 font-semibold mt-0.5 uppercase">
                      SOLICITANTE: {obsRequester}
                    </p>
                  )}
                  {obsNotes && (
                    <p className="whitespace-pre-line text-gray-700 mt-0.5 uppercase">{obsNotes}</p>
                  )}
                </div>
              )
            })()}

            {/* [0.0.874] TABELA DE ITENS — sem break-inside-avoid no wrapper: ele tornava
             a tabela INTEIRA inquebrável e, com vários itens, a folha 1 saía só com o
             cabeçalho e a tabela inteira pulava para a folha 2. As linhas <tr> já têm
             break-inside-avoid, então cada item continua sem ser cortado ao meio. */}
            <div className="mb-5">
              {/* [0.0.1010] Título no padrão da PS (azul #2070A0, sem linha cinza) */}
              <div className="font-bold text-[11px] text-[#2070A0] uppercase tracking-wider mb-1.5 pb-0.5 flex justify-between items-center">
                <span>PRODUTOS E SERVIÇOS</span>
                <span className="text-gray-500 text-[9px] font-normal font-mono">
                  {items.length} {items.length === 1 ? 'item' : 'itens'}
                </span>
              </div>
              {/* [0.0.1010] Grade no padrão da PS (.ps-items-table + bordas #DCE8D6):
                herda a correção de impressão da borda QTD [0.0.1002] */}
              {/* 0.0.1058: cabeçalho SEMPRE azul institucional (#2070A0) com letra branca,
                e colunas QTD/VALOR UNIT./SUBTOTAL presentes nos dois modos (COM e SEM
                VALORES) — hidePrices esconde APENAS o R$ das tags de serviço. */}
              <table className="ps-items-table w-full text-left border-collapse border border-[#DCE8D6] text-[10.5px]">
                <thead>
                  <tr className="bg-[#2070A0] text-white font-semibold border-b border-[#2070A0] text-left">
                    <th className="border border-[#2070A0] py-1.5 px-2.5 w-12 text-center uppercase text-[9.5px]">
                      Item
                    </th>
                    <th className="border border-[#2070A0] py-1.5 px-2.5 w-24 text-center uppercase text-[9.5px]">
                      Código
                    </th>
                    <th className="border border-[#2070A0] py-1.5 px-2.5 uppercase text-[9.5px]">
                      Descrição dos Serviços / Peças
                    </th>
                    <th className="border border-[#2070A0] py-1.5 px-2 w-24 text-center uppercase text-[9.5px]">
                      Quantidade
                    </th>
                    {/* 0.0.1067: na variante SEM VALORES as colunas VALOR UNIT. e SUBTOTAL
                      NÃO saem mais (regra nova do usuário — antes 0.0.1058 mantinha).
                      A QUANTIDADE permanece. */}
                    {!hidePrices && (
                      <th className="border border-[#2070A0] py-1.5 px-2.5 w-28 text-right uppercase text-[9.5px]">
                        Valor Unitário
                      </th>
                    )}
                    {!hidePrices && (
                      <th className="border border-[#2070A0] py-1.5 px-2.5 w-28 text-right uppercase text-[9.5px]">
                        Subtotal
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={hidePrices ? 4 : 6}
                        className="border border-[#DCE8D6] p-4 text-center text-gray-500 italic"
                      >
                        Nenhum item discriminado.
                      </td>
                    </tr>
                  ) : (
                    items.map((item, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-[#DCE8D6] align-middle break-inside-avoid print:break-inside-avoid"
                        style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                      >
                        <td className="border border-[#DCE8D6] py-2 px-2 text-center text-gray-900 font-mono font-bold">
                          {formatZeroPad(idx + 1, 2)}
                        </td>
                        <td className="border border-[#DCE8D6] py-2 px-2 text-center font-mono text-[10px] text-gray-700">
                          {item.code || '-'}
                        </td>
                        <td className="border border-[#DCE8D6] py-2 px-3 font-medium text-gray-900">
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

                            // [0.0.1012] MATERIAL segue a MESMA regra da tela do formulário
                            // ("MATÉRIA-PRIMA AUTOMÁTICA: VALOR UNITÁRIO − SERVIÇOS; 0,00 SE
                            // SERVIÇOS ≥ UNITÁRIO"): SEMPRE derivado de unitPrice − serviços.
                            // Antes preferia o materialValue gravado na composição (podia estar
                            // defasado = valor unitário cheio) e o total saía inflado
                            // (240 + 20 = 260 em vez de 240).
                            const materialVal = Math.max(
                              0,
                              (Number(item.unitPrice) || 0) - servicesTotal,
                            )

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
                                        const q =
                                          Number(svcQtys[svc]) > 0 ? Number(svcQtys[svc]) : 1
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
                        <td className="border border-[#DCE8D6] py-2 px-3 text-center font-mono text-gray-800">
                          {item.quantity} {item.unit || 'un'}
                        </td>
                        {/* 0.0.1067: VALOR UNIT. e SUBTOTAL do item NÃO saem na variante
                          SEM VALORES (regra nova — a quantidade permanece) */}
                        {!hidePrices && (
                          <>
                            <td className="border border-[#DCE8D6] py-2 px-3 text-right font-mono text-gray-800">
                              {formatCurrencyBRL(item.unitPrice)}
                            </td>
                            <td className="border border-[#DCE8D6] py-2 px-3 text-right font-mono font-bold text-gray-900">
                              {formatCurrencyBRL(item.subtotal)}
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* VALOR TOTAL ALINHADO À DIREITA NO RODAPÉ DA TABELA (SEM LINHAS EXTRAS)
                [0.0.1010] Caixa de valor total no padrão da PS
                0.0.1067: o VALOR TOTAL da OS NÃO sai na variante SEM VALORES */}
              {!hidePrices && (
                <div className="flex items-center justify-end gap-3 pt-2 pb-1 px-3 mt-1.5 bg-[#F8FAF7] border border-[#2070A0] rounded-lg">
                  <span className="font-bold text-[11px] uppercase text-[#22301E] tracking-wide">
                    VALOR TOTAL DA OS:
                  </span>
                  <span className="font-mono font-bold text-sm text-[#2E7D32]">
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
              {/* [0.0.1010] CARD DE PROPOSTA APROVADA — mesmo card da impressão da PS,
                exibido quando a OS está vinculada a uma proposta APROVADA pelo
                cliente (client_response Aprovado/Aprovada). Sem proposta vinculada
                ou sem aprovação: nada é renderizado (impressão normal). */}
              {(() => {
                const resp = String(linkedProposal?.client_response || '')
                  .trim()
                  .toUpperCase()
                const aprovada = resp === 'APROVADO' || resp === 'APROVADA'
                if (!linkedProposal || !aprovada) return null
                const ch = String(linkedProposal.client_response_channel || '').trim()
                const dt = linkedProposal.client_response_date
                  ? new Date(linkedProposal.client_response_date)
                  : null
                return (
                  <div className="mb-5 text-[10.5px] p-2 rounded-lg border break-inside-avoid print:break-inside-avoid bg-green-50/70 border-green-300 text-green-900">
                    <div className="flex items-center justify-between">
                      <strong className="block uppercase text-[9.5px] font-bold tracking-wider">
                        {ch ? `✓ Autorizado por ${ch}` : '✓ Proposta Aprovada pelo Cliente'}
                      </strong>
                      {dt && !isNaN(dt.getTime()) && (
                        <span className="text-[9.5px] opacity-75">
                          {ch
                            ? `em ${dt.toLocaleDateString('pt-BR')} às ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                            : dt.toLocaleString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                        </span>
                      )}
                    </div>
                    {linkedProposal.number && (
                      <p className="mt-0.5 text-green-800 text-[9.5px]">
                        Proposta de Serviço origem:{' '}
                        <strong className="font-mono">{linkedProposal.number}</strong>
                      </p>
                    )}
                  </div>
                )
              })()}

              {/* PARCELAMENTO / FATURAMENTO — [0.0.943] sai APENAS na versão COM VALOR:
              a versão técnica (SEM VALORES) não exibe mais a programação de pagamento */}
              {!hidePaymentTerms &&
                !hidePrices &&
                installments.length > 0 &&
                displayPaymentTermLabel(order.payment_term) && (
                  <div className="mb-5">
                    {/* [0.0.1254] sem "& Recibos": a coluna RECIBO sai da impressão
                      (usuário marcou "RECIBO TOTAL" com X) */}
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#2070A0] mb-1.5">
                      Programação de Pagamento
                    </div>
                    {/* [0.0.1254] mesmas colunas do PDF exportado (Parcela/Vencimento/Valor) */}
                    <div className="border border-gray-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-[10px]">
                        <thead>
                          <tr className="bg-gray-100 text-gray-600 font-semibold border-b border-gray-200">
                            <th className="py-1 px-3">Parcela</th>
                            <th className="py-1 px-3">Vencimento</th>
                            {/* [0.0.1254] colunas STATUS e RECIBO removidas da impressão:
                              status gravado sai sempre em branco e o recibo não é
                              emitido por esta programação */}
                            {!hidePrices && <th className="py-1 px-3 text-right">Valor</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {installments.map((inst, i) => {
                            // [0.0.943] installments_data da OS grava valor/vencimento
                            // (convenção da OS); amount é o campo legado do parser da proposta
                            const parcelaValor = Number(inst.amount ?? inst.valor ?? 0) || 0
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

              {/* OBSERVAÇÕES — [0.0.791] só sai na impressão se print_observacoes !== false (mesmo gate do PDF)
                [0.0.1010] no mesmo card padrão da PS (borda #DCE8D6, título azul) */}
              {(order as any).print_observacoes !== false && order.notes && order.notes.trim() && (
                <div className="mb-5 text-[10.5px] text-gray-700 break-inside-avoid">
                  <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6]">
                    <strong className="block text-[#2070A0] uppercase text-[9.5px] font-bold tracking-wider mb-1">
                      OBSERVAÇÕES (INSTRUÇÕES COMPLEMENTARES)
                    </strong>
                    <p className="whitespace-pre-line text-gray-800 text-[10px] uppercase leading-relaxed font-sans">
                      {order.notes.trim()}
                    </p>
                  </div>
                </div>
              )}

              {/* OBSERVAÇÕES DO CLIENTE — card "2.5. Observações do Cliente": só sai na
                impressão se print_client_observations !== false (mesmo mecanismo do
                toggle print_observacoes acima). Texto puro — hidePrices não afeta. */}
              {(order as any).print_client_observations !== false &&
                (order as any).client_observations &&
                String((order as any).client_observations).trim() && (
                  <div className="mb-5 text-[10.5px] text-gray-700 break-inside-avoid">
                    <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6]">
                      <strong className="block text-[#2070A0] uppercase text-[9.5px] font-bold tracking-wider mb-1">
                        OBSERVAÇÕES DO CLIENTE
                      </strong>
                      <p className="whitespace-pre-line text-gray-800 text-[10px] uppercase leading-relaxed font-sans">
                        {String((order as any).client_observations).trim()}
                      </p>
                    </div>
                  </div>
                )}

              {/* COMENTÁRIOS INTERNOS — 0.0.1067: NÃO saem MAIS na impressão da OS
                (nem na PS), em nenhum modo: são internos. print_comentarios foi
                descontinuado — o bloco foi removido da folha. */}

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
          {/* /os-print-body (fechamento da div de conteúdo acima da marca d'água) */}
        </div>
      </div>
    )
  },
)

OrderPrintView.displayName = 'OrderPrintView'
