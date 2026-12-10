import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
import { getProposalPrintDizeres } from '@/services/documentTexts'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'

interface ProposalPrintViewProps {
  proposal: ServiceProposalModel
  hidePrices?: boolean
  hidePaymentTerms?: boolean
  showInstallments?: boolean
  isPublicView?: boolean
  /**
   * [0.0.1049] Contato confirmado no envio pelo modal de destinatários
   * (SendRecipientModal): nome da pessoa + canal confirmado (WhatsApp ou e-mail).
   * Presente = a linha CONTATO do cabeçalho/topo da folha mostra esse nome e
   * esse contato. Ausente = comportamento atual (contato genérico do cadastro).
   */
  contact?: { name: string; whatsapp?: string; email?: string } | null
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
  (
    {
      proposal,
      hidePrices = false,
      hidePaymentTerms = false,
      showInstallments,
      isPublicView = false,
      contact,
    },
    ref,
  ) => {
    const client = proposal.expand?.client
    // [0.0.1060] O bloco DADOS DO CLIENTE não imprime mais CONTATO (saiu da folha).
    // O contato permanece APENAS no cabeçalho/topo da folha (fora do bloco).
    // [0.0.1059] Linha de endereço do cadastro (logradouro, nº, bairro, cidade-UF, CEP)
    // e linha de documentos (CNPJ · Inscrição Estadual), no padrão do cabeçalho.
    const clientAddressLine = [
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
    const clientDocLine = client?.cnpj?.trim()
      ? `CNPJ: ${client.cnpj.trim()}`
      : client?.cpf?.trim()
        ? `CPF: ${client.cpf.trim()}`
        : ''
    const clientStateReg = client?.state_registration?.trim()
      ? `INSC. ESTADUAL: ${client.state_registration.trim()}`
      : ''
    const items = parseProposalItems(proposal.items)
    const installments = parseProposalInstallments(proposal.installments_data)
    const shouldShowInstallments = true
    const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
    const [logoFailed, setLogoFailed] = useState(false)
    const [printDizeres, setPrintDizeres] = useState<string>('')

    // [0.0.796] RESPONSÁVEL do impresso = VENDEDOR que fez a proposta. O campo
    // order_responsible é o nome digitado no form; quando vazio, usa o campo
    // responsible (criador gravado no save, ex.: "Marcos Traça") — nunca o nome
    // da empresa.
    const printResponsible = (proposal.order_responsible || proposal.responsible || '').trim()

    useEffect(() => {
      getCompanyProfile()
        .then((cp) => setCompanyProfile(cp))
        .catch(() => null)

      getProposalPrintDizeres()
        .then((txt) => setPrintDizeres(txt))
        .catch(() => null)
    }, [])

    // [0.0.994] Correção do PDF/impressão em branco: quando a proposta tem link de
    // aprovação enviado ao cliente, a impressão saía em branco porque a visibilidade
    // do wrapper .proposal-print-portal dependia de uma classe externa no <body>
    // ("printing-proposal") que nem sempre era aplicada antes do print.
    // Aqui o próprio componente GARANTE a ativação por três caminhos:
    // (1) eventos nativos beforeprint/afterprint;
    // (2) matchMedia('print') — cobre o Chrome moderno, que pode não emitir beforeprint;
    // (3) estilo inline direto no wrapper, que vence a regra CSS display:none.
    const printPortalRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
      if (isPublicView) return
      const activate = () => {
        if (printPortalRef.current) printPortalRef.current.style.display = 'block'
      }
      const deactivate = () => {
        // Atraso curto: o Chrome pode montar o preview de impressão ainda durante o afterprint
        window.setTimeout(() => {
          if (!window.matchMedia('print').matches && printPortalRef.current) {
            printPortalRef.current.style.display = ''
          }
        }, 300)
      }

      window.addEventListener('beforeprint', activate)
      window.addEventListener('afterprint', deactivate)
      const cleanups: Array<() => void> = [
        () => window.removeEventListener('beforeprint', activate),
        () => window.removeEventListener('afterprint', deactivate),
      ]

      try {
        const mql = window.matchMedia('print')
        const onChange = (e: MediaQueryListEvent) => (e.matches ? activate() : deactivate())
        if (mql.addEventListener) {
          mql.addEventListener('change', onChange)
          cleanups.push(() => mql.removeEventListener('change', onChange))
        } else if ((mql as any).addListener) {
          ;(mql as any).addListener(onChange)
          cleanups.push(() => (mql as any).removeListener(onChange))
        }
      } catch {
        /* navegador sem matchMedia('print') — coberto por beforeprint/afterprint */
      }

      return () => {
        cleanups.forEach((fn) => fn())
        if (printPortalRef.current) printPortalRef.current.style.display = ''
      }
    }, [isPublicView])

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
      // Guarda: em registros antigos a description foi gravada igual ao nome do item
      // (fallback description=it.name); nesse caso não repetimos o balão de descrição.
      const itemNameTrim = (it.name || '').trim()
      const rawDescRaw = (it.description || '').trim()
      const rawDesc =
        itemNameTrim && rawDescRaw.toLowerCase() === itemNameTrim.toLowerCase() ? '' : rawDescRaw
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
                    <span className="font-medium break-words min-w-0">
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

    const printContent = (
      <div
        ref={ref}
        id="proposal-print-area"
        data-testid="proposal-print-area"
        className="proposal-print-root print-root bg-white text-black p-5 sm:p-6 font-sans max-w-4xl mx-auto print:p-0 print:max-w-none text-xs leading-normal print:leading-snug"
      >
        {/* CABEÇALHO DA EMPRESA (Equalizado ao padrão do PDF exportado com azul #2070A0).
            [0.0.1078] MOBILE: em telas <640px o badge PROPOSTA COMERCIAL desce para
            a linha de baixo (flex-col) e o logo encolhe — a razão social e o
            endereço fluem em linhas normais em toda a largura (antes quebravam
            uma palavra por linha porque o badge shrink-0 espremia o texto).
            Na impressão/PDF a largura da folha (≥794px) mantém o layout sm: atual. */}
        <div className="border-b-2 border-[#2070A0] pb-2.5 mb-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3">
          <div className="flex items-start gap-2.5 sm:gap-3 flex-1 min-w-0">
            {/* Logo em tamanho compacto para economia de folha A4 */}
            {(() => {
              const logoUrl = getCompanyLogoUrl(companyProfile)
              if (logoUrl && !logoFailed) {
                return (
                  <div className="h-12 w-[4.5rem] sm:h-16 sm:w-28 bg-white rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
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
                <div className="h-14 w-14 rounded-lg bg-[#2070A0] text-white flex items-center justify-center font-bold text-xl print:border print:border-black shrink-0 shadow-2xs">
                  MB
                </div>
              )
            })()}

            <div className="space-y-0.5 min-w-0 flex-1">
              <h1
                className="font-bold text-base sm:text-xl text-[#22301E] tracking-tight uppercase leading-tight sm:leading-none break-words"
                style={{ fontFamily: "'Montserrat', sans-serif" }}
              >
                {companyProfile?.legal_name || 'MRT BUSMAR'}
              </h1>
              <p className="text-xs text-[#2070A0] leading-tight font-medium uppercase tracking-wider">
                SOLUÇÃO EM CORTE E DOBRA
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
                    {companyAddress && <p className="text-gray-600 uppercase">{companyAddress}</p>}
                    {(companyWhatsApp || companyEmail) && (
                      <p className="text-gray-600 flex flex-wrap items-center gap-x-2 uppercase">
                        {companyWhatsApp && (
                          <span>
                            <span className="font-semibold text-gray-700">WHATSAPP:</span>{' '}
                            {companyWhatsApp}
                          </span>
                        )}
                        {companyWhatsApp && companyEmail && (
                          <span className="text-gray-400">·</span>
                        )}
                        {companyEmail && (
                          <span>
                            <span className="font-semibold text-gray-700">E-MAIL:</span>{' '}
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

          <div className="text-left sm:text-right shrink-0 sm:text-right">
            <div className="inline-block px-3 py-1.5 bg-[#F8FAF7] border border-[#2070A0] rounded-lg text-left sm:text-right">
              {/* Título unificado e limpo: PROPOSTA COMERCIAL com azul #2070A0 */}
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#2070A0] block">
                PROPOSTA COMERCIAL
              </span>
              <span className="font-mono font-bold text-sm text-[#22301E] block leading-tight">
                {officialNum}
              </span>
            </div>
            {(() => {
              const commStatus = resolveCommercialStatus(proposal)
              const style = getCommercialStatusStyle(commStatus)
              return (
                <div className="mt-1 flex justify-start sm:justify-end">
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
            <p className="text-[9.5px] text-gray-500 mt-0.5 font-medium uppercase">
              EMISSÃO: {formatDateBR(proposal.issue_date || proposal.created)}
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

        {/* DADOS DO CLIENTE & PROPOSTA (LAYOUT EQUALIZADO AO PDF COM AZUL #2070A0) */}
        <div className="grid grid-cols-1 min-[430px]:grid-cols-2 gap-3 bg-[#F8FAF7] p-2.5 rounded-xl border border-[#DCE8D6] mb-3 break-inside-avoid">
          <div className="space-y-0.5 min-w-0">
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
            {/* [0.0.1060] Endereço completo em UMA linha e CNPJ/Insc. Estadual na
                linha de baixo (igual ao PDF). O CONTATO sai do bloco — segue
                apenas no cabeçalho/topo da folha. */}
            {clientAddressLine && (
              <p className="text-[10px] text-gray-700 leading-tight uppercase">
                {clientAddressLine}
              </p>
            )}
            {(clientDocLine || clientStateReg) && (
              <p className="text-[10px] text-gray-700 leading-tight uppercase">
                {[clientDocLine, clientStateReg].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <div className="space-y-0.5 text-right min-w-0">
            <h3 className="font-bold text-[10px] text-[#2070A0] uppercase tracking-wider mb-0.5">
              PARÂMETROS DA PROPOSTA
            </h3>
            <p className="text-[10px] text-gray-700 leading-tight uppercase">
              <strong className="text-gray-900">PRAZO DE EXECUÇÃO:</strong>{' '}
              {(proposal.execution_deadline || '02 A 04 DIAS ÚTEIS').toUpperCase()}
            </p>
            <p className="text-[10px] text-gray-700 leading-tight uppercase">
              <strong className="text-gray-900">VALIDADE DA PROPOSTA:</strong>{' '}
              {proposal.valid_until ? formatDateBR(proposal.valid_until) : '15 DIAS'}
            </p>
            <p className="text-[10px] text-gray-700 leading-tight uppercase">
              <strong className="text-gray-900">RESPONSÁVEL:</strong>{' '}
              {(printResponsible || 'MRT BUSMAR').toUpperCase()}
            </p>
            <div className="text-[10px] text-gray-700 leading-tight uppercase">
              <strong className="text-gray-900">TRANSPORTE / FRETE:</strong>{' '}
              {(proposal.frete || 'FOB').toUpperCase()}
            </div>
            {proposal.local_execucao && (
              <p className="text-[10px] text-gray-700 leading-tight uppercase">
                <strong className="text-gray-900">LOCAL:</strong>{' '}
                {proposal.local_execucao.toUpperCase()}
                {proposal.local_execucao === 'Terceirizado' && proposal.fornecedor_terceirizado
                  ? ` (${proposal.fornecedor_terceirizado.toUpperCase()})`
                  : ''}
              </p>
            )}
            {proposal.ref_order_number && (
              <p className="text-[10px] text-gray-700 leading-tight uppercase">
                <strong className="text-gray-900">REF. OS Nº:</strong>{' '}
                {proposal.ref_order_number.toUpperCase()}
              </p>
            )}
            {proposal.purchase_order_number && (
              <p className="text-[10px] text-gray-700 leading-tight uppercase">
                <strong className="text-gray-900">ORDEM DE COMPRA:</strong>{' '}
                {proposal.purchase_order_number.toUpperCase()}
              </p>
            )}
          </div>
        </div>

        {/* TABELA DE ITENS (PADDINGS E CORES EQUALIZADOS AO PDF, SEM NÚMERO/COLUNA DE ITEM).
            0.0.1069: na PS, SEM VALORES mantém VALOR UNIT., SUBTOTAL e VALOR TOTAL;
            só o R$ das tags de serviço fica escondido (regra da 0.0.1058). */}
        {(() => {
          const hasAnyCode = items.some((it) => !!(it.code && it.code.trim()))
          const baseCols = 5
          const totalCols = hasAnyCode ? baseCols + 1 : baseCols

          return (
            /* [0.0.1203] SEM break-inside-avoid no bloco INTEIRO: com a tabela
               longa, o wrapper não cabia no restante da folha 1 e ia inteiro
               para a folha 2, deixando quase uma página em branco após os dados
               do cliente. A tabela agora flui e pagina LINHA a LINHA (o
               break-inside:avoid global em tr/td — regra de impressão em
               main.css — continua impedindo o corte de um item no meio). */
            <div className="mb-3">
              <h3 className="font-bold text-[11px] text-[#2070A0] uppercase tracking-wider mb-1.5 pb-0.5">
                PRODUTOS E SERVIÇOS
              </h3>
              {/* [0.0.1078] MOBILE: em telas <640px a tabela comprime (fonte/paddings
                  menores, colunas de valor estreitas, descrição com quebra de
                  palavra) para caber em ~360px sem cortar VALOR UNIT./SUBTOTAL.
                  Na impressão/PDF a folha (≥640px de largura) mantém o layout sm: atual. */}
              <table className="ps-items-table w-full table-fixed text-left border-collapse border border-[#DCE8D6] text-[9.5px] sm:text-[10.5px]">
                {/* 0.0.1057: cabeçalho SEMPRE azul institucional com letra branca
                    (legível nos dois modos, com e sem valores) */}
                <thead>
                  <tr className="bg-[#2070A0] text-white font-semibold border-b border-[#2070A0]">
                    {hasAnyCode && (
                      <th className="border border-[#2070A0] py-1.5 px-2 sm:px-3 w-16 sm:w-28 text-center uppercase text-[8.5px] sm:text-[9.5px]">
                        CÓDIGO
                      </th>
                    )}
                    <th className="border border-[#2070A0] py-1.5 px-1.5 sm:px-2.5 uppercase text-[8.5px] sm:text-[9.5px]">
                      DESCRIÇÃO DOS SERVIÇOS / PEÇAS
                    </th>
                    <th className="border border-[#2070A0] py-1.5 px-1 sm:px-2 w-[3.75rem] sm:w-24 text-center uppercase text-[8.5px] sm:text-[9.5px]">
                      QTD
                    </th>
                    <th className="border border-[#2070A0] py-1.5 px-1 sm:px-2.5 w-[4.25rem] sm:w-28 text-right uppercase text-[8.5px] sm:text-[9.5px]">
                      VALOR UNIT.
                    </th>
                    <th className="border border-[#2070A0] py-1.5 px-1 sm:px-2.5 w-[4.25rem] sm:w-28 text-right uppercase text-[8.5px] sm:text-[9.5px]">
                      SUBTOTAL
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.length === 0 ? (
                    <tr>
                      <td
                        colSpan={totalCols}
                        className="border border-[#DCE8D6] p-3 text-center text-gray-500 italic uppercase"
                      >
                        Nenhum item discriminado na proposta.
                      </td>
                    </tr>
                  ) : (
                    items.map((it, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-[#DCE8D6] align-middle even:bg-[#FDFEFC]"
                      >
                        {hasAnyCode && (
                          <td className="border border-[#DCE8D6] py-1.5 px-2 sm:px-3 text-center font-mono font-medium text-gray-700 whitespace-nowrap uppercase">
                            {it.code || '-'}
                          </td>
                        )}
                        <td className="border border-[#DCE8D6] py-1.5 px-1.5 sm:px-2.5 break-words min-w-0">
                          <div className="font-bold text-[#22301E] leading-snug uppercase break-words">
                            {it.name}
                          </div>
                          {renderItemDescription(it, idx)}
                        </td>
                        <td className="border border-[#DCE8D6] py-1.5 px-1 sm:px-2 text-center font-mono text-gray-800 whitespace-nowrap uppercase text-[9px] sm:text-[10.5px]">
                          {formatQty(it.quantity)} {it.unit || 'UN'}
                        </td>
                        <td className="border border-[#DCE8D6] py-1.5 px-1 sm:px-2.5 text-right font-mono text-gray-800 whitespace-nowrap text-[9px] sm:text-[10.5px]">
                          {formatBRL(it.unitPrice)}
                        </td>
                        <td className="border border-[#DCE8D6] py-1.5 px-1 sm:px-2.5 text-right font-mono font-bold text-gray-900 whitespace-nowrap text-[9px] sm:text-[10.5px]">
                          {formatBRL(it.subtotal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              {/* VALOR TOTAL ALINHADO À DIREITA NO RODAPÉ DA TABELA (COM ESTILO EQUALIZADO AO PDF).
                  Vale nos dois modos (COM e SEM VALORES) na PS. */}
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5 pt-2 pb-1 px-3 mt-1.5 bg-[#F8FAF7] border border-[#2070A0] rounded-lg">
                <span className="font-bold text-[11px] uppercase text-[#22301E] tracking-wide">
                  VALOR TOTAL DA PROPOSTA:
                </span>
                <span className="font-mono font-bold text-sm text-[#2E7D32] whitespace-nowrap">
                  {formatBRL(proposal.total)}
                </span>
              </div>
            </div>
          )
        })()}

        {/* CONDIÇÃO DE PAGAMENTO & PARCELAMENTO (EQUALIZADO AO PADRÃO DO PDF) */}
        {!hidePaymentTerms && (
          <div className="mb-3 bg-[#F8FAF7] p-2.5 rounded-xl border border-[#DCE8D6] break-inside-avoid">
            <h3 className="font-bold text-[11px] text-[#2070A0] uppercase tracking-wider mb-1">
              CONDIÇÕES COMERCIAIS & PAGAMENTO
            </h3>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-700 mb-1.5 uppercase">
              <p>
                <strong>CONDIÇÃO ACORDADA:</strong>{' '}
                {displayPaymentTermLabel(proposal.payment_term || 'À VISTA INTEGRAL').toUpperCase()}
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
                // [0.0.1230] Sem fallback inventado: mostra EXATAMENTE o valor
                // gravado no campo condição de faturamento da PS; campo vazio
                // sai como traço (nunca "Autorizado à Vista" por omissão).
                const authSt = (proposal.authorization_status || '').trim()
                if (!authSt) {
                  return (
                    <p>
                      <strong>Condição de Faturamento:</strong> <span>—</span>
                    </p>
                  )
                }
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
                            {hidePrices ? '—' : formatBRL(inst.amount)}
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

        {/* OBSERVAÇÕES (INSTRUÇÕES COMPLEMENTARES) — [0.0.791] só sai na impressão se print_observacoes !== false (mesmo gate do PDF) */}
        {(proposal as any).print_observacoes !== false &&
          proposal.notes &&
          proposal.notes.trim() && (
            <div className="mb-3 text-[10.5px] text-gray-700 break-inside-avoid">
              <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6]">
                <strong className="block text-[#2070A0] uppercase text-[9.5px] font-bold tracking-wider mb-1">
                  OBSERVAÇÕES (INSTRUÇÕES COMPLEMENTARES)
                </strong>
                <p className="whitespace-pre-line text-gray-800 text-[10px] uppercase leading-relaxed font-sans">
                  {proposal.notes.trim()}
                </p>
              </div>
            </div>
          )}

        {/* OBSERVAÇÕES DO CLIENTE — card "Observações Cliente": só sai na impressão
            se print_client_observations !== false (mesmo mecanismo do toggle
            print_observacoes acima). Texto puro — hidePrices não afeta. */}
        {(proposal as any).print_client_observations !== false &&
          (proposal as any).client_observations &&
          String((proposal as any).client_observations).trim() && (
            <div className="mb-3 text-[10.5px] text-gray-700 break-inside-avoid">
              <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6]">
                <strong className="block text-[#2070A0] uppercase text-[9.5px] font-bold tracking-wider mb-1">
                  OBSERVAÇÕES DO CLIENTE
                </strong>
                <p className="whitespace-pre-line text-gray-800 text-[10px] uppercase leading-relaxed font-sans">
                  {String((proposal as any).client_observations).trim()}
                </p>
              </div>
            </div>
          )}

        {/* COMENTÁRIOS INTERNOS — 0.0.1067: NÃO saem MAIS na impressão/PDF da PS
            (nem na OS), em nenhum modo: são internos. print_comentarios foi
            descontinuado — o bloco foi removido da folha. */}

        {/* DIZERES PADRÃO IMPRESSOS DA PROPOSTA (DESTINO IMPRESSÃO/PDF) */}
        {printDizeres && printDizeres.trim() && (
          <div className="mb-3 text-[10.5px] text-gray-700 break-inside-avoid">
            <div className="bg-white p-2.5 rounded-xl border border-[#DCE8D6]">
              <strong className="block text-[#2070A0] uppercase text-[9.5px] font-bold tracking-wider mb-1">
                NOTAS
              </strong>
              <p className="whitespace-pre-line text-gray-800 text-[9.5px] uppercase leading-relaxed font-sans">
                {printDizeres.trim()}
              </p>
            </div>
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

    // Na visualização pública (/proposta-publica/:token), renderiza no fluxo normal da página
    if (isPublicView) {
      return printContent
    }

    // No sistema interno, renderiza diretamente em document.body via Portal para isolamento
    // total contra qualquer elemento do Layout do app (header, sidebar, footer, topbar).
    // O wrapper .proposal-print-portal mantém o impresso INVISÍVEL EM TELA (regra em main.css),
    // aparecendo apenas durante a impressão (@media print) — nunca no fim do formulário.
    if (typeof document !== 'undefined') {
      return createPortal(
        <div ref={printPortalRef} className="proposal-print-portal">
          {printContent}
        </div>,
        document.body,
      )
    }

    return printContent
  },
)

ProposalPrintView.displayName = 'ProposalPrintView'
