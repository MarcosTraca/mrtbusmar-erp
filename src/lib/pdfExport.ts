import { SimplePdfDocument, loadImageAsRgbBytes } from './simplePdfEngine'
import { toUnifiedOrderStatus } from '@/lib/executionUnitStatus'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  formatProposalOfficialNumber,
  parseProposalItems,
  parseProposalInstallments,
  parseProposalInternalComments,
  parseValueComposition,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import {
  getProposalPrintDizeres,
  getDocumentTexts,
  isPrintOnlyDocumentText,
} from '@/services/documentTexts'
import {
  formatOrderOfficialNumber,
  parseOrderItems,
  parseOrderInstallments,
  parseOrderInternalComments,
  type OrderItemWithWithdrawals,
  type ServiceOrderModel,
  type ServiceOrderItem,
} from '@/services/serviceOrders'
import {
  getItemPieceCount,
  getWithdrawnQuantity,
  formatWithdrawalDateTime,
  type OsItemWithdrawal,
} from '@/lib/osItemWithdrawal'
export type { OsItemWithdrawal } from '@/lib/osItemWithdrawal'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatZeroPad,
  formatInstallmentLabel,
} from '@/lib/formatters'
import { wrapPdfText, measurePdfText } from '@/lib/pdfTextWrap'
import { displayPaymentTermLabel } from '@/lib/paymentTermLabel'

/**
 * Quebra de linha para textos do cabeçalho do PDF que podem ultrapassar a
 * largura disponível (ex.: razão social longa da empresa). Desenha a primeira
 * linha na posição original e as seguintes deslocadas para baixo (lineHeight).
 */
function drawTextWrapped(
  doc: SimplePdfDocument,
  text: string,
  opts: {
    x: number
    y: number
    maxWidth: number
    fontSize: number
    font?: 'F1' | 'F2'
    color?: [number, number, number]
    lineHeight?: number
    maxLines?: number
  },
): number {
  const { x, y, maxWidth, fontSize, font = 'F1', color, lineHeight = fontSize + 2, maxLines } = opts
  const lines = wrapPdfText(text, maxWidth, fontSize, font === 'F2', maxLines)
  lines.forEach((line, idx) => {
    doc.drawText({ text: line, x, y: y + idx * lineHeight, fontSize, font, color })
  })
  return lines.length
}

/**
 * Formata valor monetário garantindo "R$ " seguido do valor,
 * eliminando estritamente NBSP (\u00A0), espaços especiais e qualquer caractere corrompido ("Ã", "Â").
 */
function formatCurrencyPdf(value?: number | string | null): string {
  const formatted = formatCurrencyBRL(value)
  return formatted
    .replace(/[\u00A0\u202F\u2007\uFEFF]/g, ' ')
    .replace(/R\$\s*[\u00C2\u00C3\u00A0]?\s*/g, 'R$ ')
    .replace(/R\$\s*/g, 'R$ ')
    .trim()
}

/**
 * [0.0.1013] Localiza a entrada de composição de UM item em itemsComposition —
 * MESMA lógica da folha HTML (OrderPrintView.findCompForItem): casa por
 * itemIndex/itemId/nome e, na falta, pela posição; só aceita entradas com
 * dados reais (entradas vazias do legado caem no fallback da proposta).
 */
function findCompForItem(data: any, item: any, idx: number): any | null {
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

// Cores canônicas em RGB 0..1
const COLOR_BLUE: [number, number, number] = [0x20 / 255, 0x70 / 255, 0xa0 / 255] // #2070A0
const COLOR_DARK: [number, number, number] = [0x22 / 255, 0x30 / 255, 0x1e / 255]
// 0.0.1058: texto branco do cabeçalho azul da tabela de itens (PS e OS)
const HEADER_TEXT_WHITE: [number, number, number] = [1, 1, 1]
const COLOR_MUTED: [number, number, number] = [0x6e / 255, 0x7a / 255, 0x68 / 255]
const COLOR_BORDER: [number, number, number] = [0xdc / 255, 0xe8 / 255, 0xd6 / 255]
const COLOR_BG_LIGHT: [number, number, number] = [0xf8 / 255, 0xfa / 255, 0xf7 / 255]
const COLOR_GREEN: [number, number, number] = [0x2e / 255, 0x7d / 255, 0x32 / 255]

function formatAddress(profile?: CompanyProfileModel | null): string {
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
  if (profile.neighborhood?.trim()) parts.push(profile.neighborhood.trim())
  const cityState = [profile.city?.trim(), profile.state?.trim()].filter(Boolean).join(' - ')
  if (cityState) parts.push(cityState)
  if (profile.postal_code?.trim()) parts.push(`CEP ${profile.postal_code.trim()}`)
  return parts.join(' · ').toUpperCase()
}

function triggerDownload(pdfBytes: Uint8Array, filename: string): void {
  const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

/**
 * EXPORTAR PROPOSTA PARA PDF
 * Nome do arquivo: PROPOSTA-<numero>.pdf
 */
export interface ExportProposalPdfOptions {
  hidePrices?: boolean
  /**
   * [0.0.1049] Contato confirmado no envio pelo modal de destinatários
   * (nome da pessoa + canal). Presente = a linha CONTATO do PDF mostra esse
   * nome e contato; ausente = comportamento atual (contato genérico do cadastro).
   */
  contact?: { name: string; whatsapp?: string; email?: string } | null
}

export async function exportProposalToPdf(
  proposal: ServiceProposalModel,
  options?: ExportProposalPdfOptions,
): Promise<void> {
  const hidePrices = Boolean(options?.hidePrices)
  // [0.0.1060] o bloco DADOS DO CLIENTE não imprime mais contato; o parâmetro
  // "contact" segue aceito (compat) e agora é usado só pelo CONTATO do TOPO da folha.
  const doc = new SimplePdfDocument()
  const marginX = 36 // ~12.7 mm
  const contentWidth = doc.pageWidth - marginX * 2
  let currentY = 36

  // Dados da empresa sempre de company_profile
  let companyProfile: CompanyProfileModel | null = null
  try {
    companyProfile = await getCompanyProfile()
  } catch (err) {
    console.warn('Não foi possível carregar company_profile:', err)
  }

  // Tenta carregar logo da empresa
  let logoObj: { rgbBytes: Uint8Array; width: number; height: number } | null = null
  const logoUrl = getCompanyLogoUrl(companyProfile)
  if (logoUrl) {
    try {
      logoObj = await loadImageAsRgbBytes(logoUrl, 160)
    } catch {
      logoObj = null
    }
  }

  const officialNum = formatProposalOfficialNumber(
    proposal.number,
    proposal.proposal_seq,
    proposal.proposal_year,
  ).toUpperCase()

  const safeNumber = (officialNum.replace(/[^a-zA-Z0-9_-]/g, '_') || 'PROPOSTA').toUpperCase()
  const suffix = hidePrices ? '-SEM_VALORES' : ''
  const filename = `PROPOSTA-${safeNumber}${suffix}.pdf`

  // [0.0.843] Paginação da proposta: contador de páginas + cabeçalho de
  // continuação (págs 2+) com logo/empresa e "PROPOSTA COMERCIAL <nº> — PÁG. N",
  // SEM dados do cliente/condições/prazos.
  let pdfPageNum = 1
  const drawContinuationHeader = () => {
    pdfPageNum++
    doc.addPage()
    const contH = 50
    doc.drawRect({ x: marginX, y: 24, width: contentWidth, height: contH, fillColor: [1, 1, 1] })
    if (logoObj) {
      const targetW = 40
      const targetH = (logoObj.height / logoObj.width) * targetW
      doc.drawImage({
        x: marginX,
        y: 26,
        width: targetW,
        height: Math.min(targetH, 36),
        imgWidth: logoObj.width,
        imgHeight: logoObj.height,
        rgbBytes: logoObj.rgbBytes,
      })
    } else {
      doc.drawRect({ x: marginX, y: 26, width: 32, height: 32, fillColor: COLOR_BLUE })
      doc.drawText({
        text: 'MB',
        x: marginX + 8,
        y: 47,
        fontSize: 12,
        font: 'F2',
        color: [1, 1, 1],
      })
    }
    const contTextX = marginX + (logoObj ? 48 : 40)
    doc.drawText({
      text: legalName,
      x: contTextX,
      y: 40,
      fontSize: 11,
      font: 'F2',
      color: COLOR_DARK,
    })
    doc.drawText({
      text: 'SOLUÇÃO EM CORTE E DOBRA',
      x: contTextX,
      y: 51,
      fontSize: 7,
      font: 'F1',
      color: COLOR_BLUE,
    })
    doc.drawText({
      text: `PROPOSTA COMERCIAL ${officialNum} — PÁG. ${pdfPageNum}`,
      x: marginX + contentWidth - 215,
      y: 40,
      fontSize: 9.5,
      font: 'F2',
      color: COLOR_DARK,
    })
    doc.drawLine({
      x1: marginX,
      y1: 24 + contH,
      x2: marginX + contentWidth,
      y2: 24 + contH,
      color: COLOR_BLUE,
      lineWidth: 1.5,
    })
    currentY = 24 + contH + 10
  }

  // 1. CABEÇALHO COM LOGO, DADOS DA EMPRESA E NÚMERO
  // 0.0.784: ALTURA DINÂMICA — a razão social longa ("MRT BUSMAR IND. COM. E
  // SERVICOS LTDA", PS 2/26) quebra em 2 linhas na fonte 13pt bold e a 2ª linha
  // colidia com o slogan/endereço (texto trepando o cabeçalho). As linhas
  // seguintes descem junto (nameExtra) e o cabeçalho cresce o necessário.
  const rightBoxW = 145
  const rightBoxX = marginX + contentWidth - rightBoxW
  const textStartX = marginX + (logoObj ? 68 : 52)
  const legalName = (companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()
  const nameLineCount = wrapPdfText(legalName, rightBoxX - 6 - textStartX, 13, true, 3).length
  const nameExtra = Math.max(0, nameLineCount - 1) * 15
  const headerHeight = 65 + nameExtra
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: headerHeight,
    fillColor: [1, 1, 1],
  })

  // Desenha logo ou badge MRT
  if (logoObj) {
    // Logo inteira dentro de uma caixa 60x48pt, preservando a proporção (contain, sem corte)
    const boxW = 60
    const boxH = 48
    const scale = Math.min(boxW / logoObj.width, boxH / logoObj.height)
    const targetW = logoObj.width * scale
    const targetH = logoObj.height * scale
    doc.drawImage({
      x: marginX,
      y: currentY + 2 + (boxH - targetH) / 2,
      width: targetW,
      height: targetH,
      imgWidth: logoObj.width,
      imgHeight: logoObj.height,
      rgbBytes: logoObj.rgbBytes,
    })
  } else {
    doc.drawRect({
      x: marginX,
      y: currentY + 2,
      width: 44,
      height: 44,
      fillColor: COLOR_BLUE,
    })
    doc.drawText({
      text: 'MB',
      x: marginX + 11,
      y: currentY + 30,
      fontSize: 16,
      font: 'F2',
      color: [1, 1, 1],
    })
  }

  // Nome da empresa (quebra já medida acima p/ altura do cabeçalho)
  drawTextWrapped(doc, legalName, {
    x: textStartX,
    y: currentY + 14,
    maxWidth: rightBoxX - 6 - textStartX,
    fontSize: 13,
    font: 'F2',
    color: COLOR_DARK,
    lineHeight: 15,
    maxLines: 3,
  })

  // Slogan
  doc.drawText({
    text: 'SOLUÇÃO EM CORTE E DOBRA',
    x: textStartX,
    y: currentY + 26 + nameExtra,
    fontSize: 8.5,
    font: 'F1',
    color: COLOR_BLUE,
  })

  // Endereço e contatos da empresa
  const addr = formatAddress(companyProfile)
  if (addr) {
    doc.drawText({
      text: addr.slice(0, 85),
      x: textStartX,
      y: currentY + 38 + nameExtra,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }

  const companyPhone = companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || ''
  const companyEmail = companyProfile?.email?.trim() || ''
  const contactLine = [
    companyPhone ? `WHATSAPP: ${companyPhone}` : '',
    companyEmail ? `E-MAIL: ${companyEmail}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase()

  if (contactLine) {
    doc.drawText({
      text: contactLine.slice(0, 85),
      x: textStartX,
      y: currentY + 48 + nameExtra,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }

  doc.drawRect({
    x: rightBoxX,
    y: currentY + 2,
    width: rightBoxW,
    height: 44,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 1,
  })

  doc.drawText({
    text: 'PROPOSTA COMERCIAL',
    x: rightBoxX + 10,
    y: currentY + 16,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  doc.drawText({
    text: officialNum,
    x: rightBoxX + 10,
    y: currentY + 30,
    fontSize: 11,
    font: 'F2',
    color: COLOR_DARK,
  })

  const issueDateStr = formatDate2Digits(proposal.issue_date || proposal.created)
  doc.drawText({
    text: `EMISSÃO: ${issueDateStr}`,
    x: rightBoxX + 10,
    y: currentY + 41,
    fontSize: 7.5,
    font: 'F1',
    color: COLOR_MUTED,
  })

  // Linha azul divisória do cabeçalho
  currentY += headerHeight
  doc.drawLine({
    x1: marginX,
    y1: currentY,
    x2: marginX + contentWidth,
    y2: currentY,
    color: COLOR_BLUE,
    lineWidth: 1.5,
  })
  currentY += 8

  // 2. DADOS DO CLIENTE & PARÂMETROS DA PROPOSTA
  // 0.0.784: LOCAL / REF. OS Nº / ORDEM DE COMPRA também no PDF (mesmos
  // parâmetros do impresso ProposalPrintView) — PDF e impressão no MESMO PADRÃO.
  const extraParamLines = [
    proposal.local_execucao
      ? `LOCAL: ${
          proposal.local_execucao === 'Terceirizado' && proposal.fornecedor_terceirizado
            ? `${proposal.local_execucao} (${proposal.fornecedor_terceirizado})`
            : proposal.local_execucao
        }`.toUpperCase()
      : '',
    proposal.ref_order_number ? `REF. OS Nº: ${proposal.ref_order_number}`.toUpperCase() : '',
    proposal.purchase_order_number
      ? `ORDEM DE COMPRA: ${proposal.purchase_order_number}`.toUpperCase()
      : '',
  ].filter(Boolean)
  // [0.0.840] balão NF cliente não existe no PDF da proposta; declarado para o
  // cálculo do currentY abaixo (mesma fórmula do PDF da OS, onde o balão existe).
  let balBottom = -1
  const clientBoxH = 70 + extraParamLines.length * 11
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: clientBoxH,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BORDER,
    lineWidth: 0.5,
  })

  const client = proposal.expand?.client
  const halfW = contentWidth / 2

  // Coluna Esquerda: Cliente
  doc.drawText({
    text: 'DADOS DO CLIENTE',
    x: marginX + 8,
    y: currentY + 13,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  // [0.0.899] Mesmo mecanismo da OS (0.0.898): nome/razão social limitado à
  // largura da coluna esquerda (metade da caixa): quebra em até 2 linhas e, se
  // ainda não couber, reticências — nunca trepa sobre a coluna direita
  // (PARÂMETROS DA PROPOSTA). CNPJ/endereço/contato descem só o necessário.
  const clientColMaxW = halfW - 16 // de marginX+8 até marginX+halfW-8

  const clientName = (client?.name || 'CLIENTE NÃO INFORMADO').toUpperCase()
  const clientNameLineH = 9
  const clientNameLines = wrapPdfText(clientName, clientColMaxW, 9, true, 2)
  clientNameLines.forEach((line, idx) => {
    doc.drawText({
      text: line,
      x: marginX + 8,
      y: currentY + 25 + idx * clientNameLineH,
      fontSize: 9,
      font: 'F2',
      color: COLOR_DARK,
    })
  })
  // [0.0.1082] Nome fantasia abaixo da razão social (azul do sistema), só quando houver
  const tradeName = (client?.trade_name || '').trim().toUpperCase()
  let tradeNameShift = 0
  if (tradeName) {
    doc.drawText({
      text: tradeName,
      x: marginX + 8,
      y: currentY + 25 + clientNameLines.length * clientNameLineH,
      fontSize: 7.5,
      font: 'F2',
      color: COLOR_BLUE,
    })
    tradeNameShift = clientNameLineH
  }
  // Linhas abaixo descem só o necessário quando o nome ocupa duas linhas
  const clientNameShift = (clientNameLines.length - 1) * clientNameLineH + tradeNameShift

  const clientDoc = client?.cnpj ? `CNPJ: ${client.cnpj}` : client?.cpf ? `CPF: ${client.cpf}` : ''
  // [0.0.1059] INSC. ESTADUAL na mesma linha do CNPJ (quando houver espaço) —
  // senão em linha própria logo abaixo.
  const clientStateReg = client?.state_registration
    ? `INSC. ESTADUAL: ${client.state_registration}`
    : ''
  const clientDocLine = [clientDoc, clientStateReg].filter(Boolean).join(' · ')
  const clientDocY = currentY + 36 + clientNameShift
  if (clientDocLine) {
    drawTextWrapped(doc, clientDocLine.toUpperCase(), {
      x: marginX + 8,
      y: clientDocY,
      maxWidth: clientColMaxW,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_DARK,
      lineHeight: 9,
      maxLines: 1,
    })
  }

  // [0.0.1060] Bloco DADOS DO CLIENTE = apenas nome, endereço e CNPJ/Inscrição
  // Estadual — o CONTATO saiu do bloco (segue apenas no topo da folha).
  // [0.0.1059] Endereço completo (logradouro, nº, bairro, cidade-UF, CEP) na linha
  // logo abaixo do nome — padrão do cabeçalho da empresa na folha.
  const clientAddress = [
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
    .toUpperCase()

  if (clientAddress) {
    drawTextWrapped(doc, clientAddress, {
      x: marginX + 8,
      y: currentY + 47 + clientNameShift,
      maxWidth: clientColMaxW,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
      lineHeight: 9,
      maxLines: 1,
    })
  }

  // Coluna Direita: Parâmetros
  const colRightX = marginX + halfW + 8
  doc.drawText({
    text: 'PARÂMETROS DA PROPOSTA',
    x: colRightX,
    y: currentY + 13,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  const prazoStr = (proposal.execution_deadline || '02 A 04 DIAS ÚTEIS').toUpperCase()
  doc.drawText({
    text: `PRAZO DE EXECUÇÃO: ${prazoStr}`.slice(0, 48),
    x: colRightX,
    y: currentY + 25,
    fontSize: 7.5,
    font: 'F1',
    color: COLOR_DARK,
  })

  const validUntilStr = proposal.valid_until ? formatDate2Digits(proposal.valid_until) : '15 DIAS'
  doc.drawText({
    text: `VALIDADE DA PROPOSTA: ${validUntilStr}`.toUpperCase(),
    x: colRightX,
    y: currentY + 36,
    fontSize: 7.5,
    font: 'F1',
    color: COLOR_DARK,
  })

  // [0.0.796] RESPONSÁVEL = vendedor que fez a proposta: order_responsible digitado
  // no form; quando vazio, o campo responsible (criador gravado no save).
  const respStr = (proposal.order_responsible || proposal.responsible || 'MRT BUSMAR').toUpperCase()
  doc.drawText({
    text: `RESPONSÁVEL: ${respStr}`.slice(0, 48),
    x: colRightX,
    y: currentY + 47,
    fontSize: 7.5,
    font: 'F1',
    color: COLOR_DARK,
  })

  const freteStr = (proposal.frete || 'FOB').toUpperCase()
  doc.drawText({
    text: `TRANSPORTE / FRETE: ${freteStr}`,
    x: colRightX,
    y: currentY + 58,
    fontSize: 7.5,
    font: 'F2',
    color: COLOR_DARK,
  })

  // Linhas extras de parâmetros (LOCAL / REF. OS / ORDEM DE COMPRA)
  let extraParamY = currentY + 69
  for (const extraLine of extraParamLines) {
    doc.drawText({
      text: extraLine.slice(0, 48),
      x: colRightX,
      y: extraParamY,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_DARK,
    })
    extraParamY += 11
  }

  // O balão pode ultrapassar a caixa do cliente (fica abaixo dela na coluna direita):
  // a tabela de itens começa depois do mais baixo dos dois blocos
  currentY = Math.max(currentY + clientBoxH, balBottom) + 10

  // 3. TABELA DE PRODUTOS E SERVIÇOS
  doc.drawText({
    text: 'PRODUTOS E SERVIÇOS',
    x: marginX,
    y: currentY + 8,
    fontSize: 9,
    font: 'F2',
    color: COLOR_BLUE,
  })
  currentY += 12

  // Cabeçalho da tabela
  const rowHeight = 16

  // [0.0.1070] PROPOSTA: SEM VALORES esconde APENAS o R$ das tags de serviço —
  // as colunas VALOR UNIT. e SUBTOTAL voltam a sair (regra da 0.0.1058 restaurada;
  // a 0.0.1068 as escondia na PS por engano — isso vale só para a OS).
  // SEM COLUNA DE ITEM (Número do item removido conforme aceitação e regras)
  const colX = {
    codigo: marginX + 8,
    desc: marginX + 68,
    qtd: marginX + 320,
    unit: marginX + 380,
    total: marginX + 450,
  }

  // 0.0.786: cabeçalho da tabela em função própria — reutilizado ao quebrar página
  // para que as colunas (CÓDIGO/DESCRIÇÃO/QTD/VALOR UNIT./SUBTOTAL) reapareçam no
  // topo de cada nova página.
  // 0.0.1057: cabeçalho SEMPRE azul institucional (#2070A0) com letra branca,
  // nos dois modos (COM e SEM VALORES) — não depende mais de hidePrices.
  const drawItemsTableHeader = () => {
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: rowHeight,
      fillColor: COLOR_BLUE,
      strokeColor: COLOR_BLUE,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'CÓDIGO',
      x: colX.codigo,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'DESCRIÇÃO DOS SERVIÇOS / PEÇAS',
      x: colX.desc,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'QTD',
      x: colX.qtd,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'VALOR UNIT.',
      x: colX.unit,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'SUBTOTAL',
      x: colX.total,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
  }

  drawItemsTableHeader()

  currentY += rowHeight

  const items = parseProposalItems(proposal.items)
  const valueCompositionData = parseValueComposition(proposal.value_composition)

  if (items.length === 0) {
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: rowHeight,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'NENHUM ITEM DISCRIMINADO NA PROPOSTA.',
      x: marginX + 10,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
    currentY += rowHeight
  } else {
    for (let i = 0; i < items.length; i++) {
      const it = items[i]

      // Composição de serviços do item
      const itemComp =
        valueCompositionData?.itemsComposition?.find(
          (c: any) =>
            c.itemIndex === i || c.itemId === it.itemId || (c.itemName && c.itemName === it.name),
        ) ||
        valueCompositionData?.itemsComposition?.[i] ||
        null

      const svcValuesMap = itemComp?.serviceValues || valueCompositionData?.serviceValues || {}
      const svcQtysMap = itemComp?.serviceQuantities || {}

      const rawTypes =
        Array.isArray(it.serviceTypes) && it.serviceTypes.length > 0
          ? it.serviceTypes
          : Array.from(new Set([...Object.keys(svcValuesMap), ...Object.keys(svcQtysMap)]))

      const serviceList = rawTypes.map((s: any) => String(s).trim()).filter(Boolean)

      // Descrição limpa
      const rawDesc = (it.description || '').trim()
      const cleanDesc = rawDesc
        ? rawDesc
            .replace(/R\$\s*[\d.,]+/gi, '')
            .replace(/\s*-\s*;/g, ';')
            .trim()
        : ''

      // Monta as linhas de serviços a exibir no item
      const serviceDisplayLines: string[] = serviceList.map((svcName) => {
        const sLower = svcName.toLowerCase()
        const foundKey = Object.keys(svcValuesMap).find((k) => k.toLowerCase() === sLower)
        const unitVal = foundKey ? Number(svcValuesMap[foundKey]) : undefined

        const foundQtyKey = Object.keys(svcQtysMap).find((k) => k.toLowerCase() === sLower)
        const rawQty = foundQtyKey ? Number(svcQtysMap[foundQtyKey]) : 1
        const qty = rawQty > 0 ? rawQty : 1

        // [0.0.1070] SEM VALORES (hidePrices): esconde APENAS o R$ das tags de
        // serviço — VALOR UNIT./SUBTOTAL das linhas e o VALOR TOTAL permanecem
        // (regra da 0.0.1058).
        let valStr = ''
        if (!hidePrices && unitVal !== undefined && !isNaN(unitVal) && unitVal > 0) {
          const subVal = unitVal * qty
          valStr =
            qty > 1
              ? ` - ${formatCurrencyPdf(unitVal)} un = ${formatCurrencyPdf(subVal)}`
              : ` - ${formatCurrencyPdf(unitVal)}`
        }

        const qtySuffix = qty > 1 ? ` (${qty}x)` : ''
        return `• ${svcName}${qtySuffix}${valStr}`.toUpperCase()
      })

      // Cálculo de altura dinâmica da linha da tabela
      // Base: 16 (título do item) + 8 por linha de descrição + 8 por serviço + padding 4
      const extraLinesCount = (cleanDesc ? 1 : 0) + serviceDisplayLines.length
      const itH = Math.max(18, 16 + extraLinesCount * 8 + 4)

      // Quebra de página se passar da margem inferior
      if (currentY + itH > doc.pageHeight - 80) {
        doc.addPage()
        currentY = 36
        // 0.0.786: o cabeçalho da tabela É redesenhado no topo da nova página
        drawItemsTableHeader()
        currentY += rowHeight
      }

      doc.drawRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: itH,
        fillColor: i % 2 === 0 ? [1, 1, 1] : [0.98, 0.99, 0.98],
        strokeColor: COLOR_BORDER,
        lineWidth: 0.5,
      })

      // Código
      doc.drawText({
        text: (it.code || '-').toUpperCase().slice(0, 10),
        x: colX.codigo,
        y: currentY + 11,
        fontSize: 7,
        font: 'F1',
        color: COLOR_MUTED,
      })
      // Nome do item
      const maxDescChars = 50
      doc.drawText({
        text: (it.name || 'ITEM').toUpperCase().slice(0, maxDescChars),
        x: colX.desc,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F2',
        color: COLOR_DARK,
      })

      // Descrição textual e itens de serviço logo abaixo
      let subLineY = currentY + 19
      if (cleanDesc) {
        doc.drawText({
          text: cleanDesc.toUpperCase().slice(0, 52),
          x: colX.desc,
          y: subLineY,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_MUTED,
        })
        subLineY += 8
      }

      for (const sLine of serviceDisplayLines) {
        doc.drawText({
          text: sLine.slice(0, 52),
          x: colX.desc,
          y: subLineY,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_DARK,
        })
        subLineY += 8
      }

      // Qtd
      const qtdStr = `${it.quantity || 1} ${it.unit || 'UN'}`.toUpperCase()
      doc.drawText({
        text: qtdStr,
        x: colX.qtd,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F1',
        color: COLOR_DARK,
      })

      // [0.0.1070] PROPOSTA: VALOR UNIT. e SUBTOTAL do item SEMPRE saem na PS
      // (mesmo na variante SEM VALORES — regra da 0.0.1058 restaurada).
      doc.drawText({
        text: formatCurrencyPdf(it.unitPrice),
        x: colX.unit,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F1',
        color: COLOR_DARK,
      })
      doc.drawText({
        text: formatCurrencyPdf(it.subtotal),
        x: colX.total,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F2',
        color: COLOR_DARK,
      })

      currentY += itH
    }
  }

  // TOTAL DA PROPOSTA (permanece exibido tanto COM quanto SEM VALORES)
  // 0.0.785: guarda de quebra de página ANTES da barra de total — quando a
  // tabela termina rente à margem inferior, a barra (e o texto) era desenhada
  // passando do limite e "trepava" no cabeçalho da página seguinte no visual
  // do documento. Também repetimos o cabeçalho da tabela nas novas páginas.
  const totalBarH = 22
  if (currentY + totalBarH + 10 > doc.pageHeight - 60) {
    drawContinuationHeader()
  }
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: totalBarH,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 1,
  })

  // [0.0.1070] PROPOSTA: o VALOR TOTAL da PS SEMPRE sai (mesmo na variante SEM
  // VALORES — regra da 0.0.1058 restaurada; a 0.0.1068 o escondia por engano).
  doc.drawText({
    text: 'VALOR TOTAL DA PROPOSTA:',
    x: marginX + contentWidth - 240,
    y: currentY + 14,
    fontSize: 9,
    font: 'F2',
    color: COLOR_DARK,
  })

  doc.drawText({
    text: formatCurrencyPdf(proposal.total || 0),
    x: marginX + contentWidth - 85,
    y: currentY + 15,
    fontSize: 11,
    font: 'F2',
    color: COLOR_GREEN,
  })

  currentY += totalBarH + 10

  // 4. CONDIÇÕES COMERCIAIS E PAGAMENTO & PARCELAS
  if (currentY + 90 > doc.pageHeight - 60) {
    drawContinuationHeader()
  }

  // [0.0.943] REVERTE: o gate SEM VALORES era só para a OS — na PROPOSTA nada muda.
  // 0.0.760: legado 'À VISTA' exibido como 'À VISTA INTEGRAL'
  const payTerm = displayPaymentTermLabel(proposal.payment_term || 'À VISTA INTEGRAL').toUpperCase()
  const modality = proposal.payment_modality ? ` · MODALIDADE: ${proposal.payment_modality}` : ''
  const brand = proposal.card_brand ? ` · BANDEIRA: ${proposal.card_brand}` : ''
  const fullPayDesc = `${payTerm}${modality}${brand}`.toUpperCase()

  const installments = parseProposalInstallments(proposal.installments_data)
  const payBoxH = installments.length > 0 ? 32 + installments.length * 14 : 32

  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: payBoxH,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BORDER,
    lineWidth: 0.5,
  })

  doc.drawText({
    text: 'CONDIÇÕES COMERCIAIS & PAGAMENTO',
    x: marginX + 8,
    y: currentY + 12,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  doc.drawText({
    text: `CONDIÇÃO ACORDADA: ${fullPayDesc}`.slice(0, 95),
    x: marginX + 8,
    y: currentY + 23,
    fontSize: 7.5,
    font: 'F1',
    color: COLOR_DARK,
  })

  // [0.0.1230] CONDIÇÃO DE FATURAMENTO no mesmo balão do impresso
  // (ProposalPrintView): mostra EXATAMENTE o valor gravado na PS; campo vazio
  // sai como traço — nunca um valor inventado por omissão.
  const authStatusPdf = (proposal.authorization_status || '').trim().toUpperCase()
  if (authStatusPdf) {
    doc.drawText({
      text: `CONDIÇÃO DE FATURAMENTO: ${authStatusPdf}`.slice(0, 95),
      x: marginX + contentWidth - 200,
      y: currentY + 23,
      fontSize: 7.5,
      font: 'F2',
      color: COLOR_DARK,
    })
  }

  if (installments.length > 0) {
    let instY = currentY + 34
    for (let idx = 0; idx < installments.length; idx++) {
      const inst = installments[idx]
      const lbl = (
        inst.label && inst.label.includes('Parcela') && installments.length > 1
          ? formatInstallmentLabel(idx, installments.length)
          : inst.label || `PARCELA ${formatZeroPad(idx + 1, 2)}`
      ).toUpperCase()
      const rawDue = inst.dueDate || inst.vencimento
      const dueStr = rawDue ? formatDate2Digits(rawDue) : 'À VISTA'
      const valPart = ` — VALOR: ${formatCurrencyPdf(inst.amount ?? inst.valor ?? 0)}`

      doc.drawText({
        text: `• ${lbl} — VENCIMENTO: ${dueStr}${valPart}`,
        x: marginX + 16,
        y: instY,
        fontSize: 7,
        font: 'F2',
        color: COLOR_DARK,
      })
      instY += 14
    }
  }

  currentY += payBoxH + 10

  // 5. OBSERVAÇÕES (INSTRUÇÕES COMPLEMENTARES)
  // [0.0.790] só sai na impressão se print_observacoes !== false (default: sai)
  const showObservacoes = (proposal as any).print_observacoes !== false
  if (showObservacoes && proposal.notes && proposal.notes.trim()) {
    const rawNotes = proposal.notes.trim().toUpperCase()
    // Quebra o texto em linhas de até ~85 caracteres para exibir observações completas
    const noteLines: string[] = []
    const words = rawNotes.split(/\s+/)
    let currentLine = ''
    for (const w of words) {
      if ((currentLine + ' ' + w).trim().length <= 85) {
        currentLine = (currentLine + ' ' + w).trim()
      } else {
        if (currentLine) noteLines.push(currentLine)
        currentLine = w
      }
    }
    if (currentLine) noteLines.push(currentLine)

    const boxH = Math.max(38, 22 + noteLines.length * 11)

    if (currentY + boxH > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: boxH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'OBSERVAÇÕES (INSTRUÇÕES COMPLEMENTARES)',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    let lineY = currentY + 24
    for (const nLine of noteLines) {
      doc.drawText({
        text: nLine,
        x: marginX + 8,
        y: lineY,
        fontSize: 7,
        font: 'F1',
        color: COLOR_DARK,
      })
      lineY += 11
    }
    currentY += boxH + 8
  }

  // 5.0.x OBSERVAÇÕES DO CLIENTE — card "Observações Cliente": só sai no PDF se
  // print_client_observations !== false (mesmo mecanismo do toggle
  // print_observacoes do bloco acima). Texto puro — hidePrices não afeta.
  const showClientObservacoes =
    (proposal as any).print_client_observations !== false &&
    String((proposal as any).client_observations || '').trim().length > 0
  if (showClientObservacoes) {
    const rawClient = String((proposal as any).client_observations)
      .trim()
      .toUpperCase()
    const clientLines: string[] = []
    const words = rawClient.split(/\s+/)
    let curLine = ''
    for (const w of words) {
      if ((curLine + ' ' + w).trim().length <= 85) {
        curLine = (curLine + ' ' + w).trim()
      } else {
        if (curLine) clientLines.push(curLine)
        curLine = w
      }
    }
    if (curLine) clientLines.push(curLine)

    const clientBoxH = Math.max(38, 22 + clientLines.length * 11)

    if (currentY + clientBoxH > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: clientBoxH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'OBSERVAÇÕES DO CLIENTE',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    let lineY = currentY + 24
    for (const cLine of clientLines) {
      doc.drawText({
        text: cLine,
        x: marginX + 8,
        y: lineY,
        fontSize: 7,
        font: 'F1',
        color: COLOR_DARK,
      })
      lineY += 11
    }
    currentY += clientBoxH + 8
  }

  // 5.1. PADRÃO IMPRESSOS DA PROPOSTA (DESTINO IMPRESSÃO/PDF)
  let printDizeres = ''
  try {
    printDizeres = await getProposalPrintDizeres()
  } catch {
    printDizeres = ''
  }

  if (printDizeres && printDizeres.trim()) {
    const rawPrint = printDizeres.trim().toUpperCase()
    const dizerLines: string[] = []
    const words = rawPrint.split(/\s+/)
    let curLine = ''
    for (const w of words) {
      if ((curLine + ' ' + w).trim().length <= 85) {
        curLine = (curLine + ' ' + w).trim()
      } else {
        if (curLine) dizerLines.push(curLine)
        curLine = w
      }
    }
    if (curLine) dizerLines.push(curLine)

    const boxH = Math.max(38, 22 + dizerLines.length * 11)

    if (currentY + boxH > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: boxH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'NOTAS',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    let lineY = currentY + 24
    for (const dLine of dizerLines) {
      doc.drawText({
        text: dLine,
        x: marginX + 8,
        y: lineY,
        fontSize: 7,
        font: 'F1',
        color: COLOR_DARK,
      })
      lineY += 11
    }
    currentY += boxH + 8
  }

  // 5.2. COMENTÁRIOS INTERNOS — [0.0.1067] REMOVIDO: comentários internos não
  // saem mais na impressão/PDF (nem na PS nem na OS), em nenhum modo.
  const commentsList = parseProposalInternalComments((proposal as any).internal_comments)
  const showComentarios = false
  if (showComentarios && commentsList.length > 0) {
    const commentLines: string[] = []
    for (const c of commentsList) {
      // Nunca imprimir placeholders do tipo [-- · ---]: parte vazia simplesmente sai do header
      const cDate = String(c.created_at || '').trim()
      const cAuthor = String(c.author_name || '')
        .trim()
        .toUpperCase()
      const datePart = cDate ? formatDate2Digits(cDate) : ''
      const header =
        datePart && cAuthor
          ? `[${datePart} · ${cAuthor}]`
          : datePart || cAuthor
            ? `[${datePart || cAuthor}]`
            : ''
      const text = `${header} ${(c.content || '').trim().toUpperCase()}`
      const words = text.split(/\s+/)
      let curLine = ''
      for (const w of words) {
        if ((curLine + ' ' + w).trim().length <= 85) {
          curLine = (curLine + ' ' + w).trim()
        } else {
          if (curLine) commentLines.push(curLine)
          curLine = w
        }
      }
      if (curLine) commentLines.push(curLine)
      commentLines.push('')
    }
    if (commentLines.length > 0 && commentLines[commentLines.length - 1] === '') commentLines.pop()

    const boxH = Math.max(38, 22 + commentLines.length * 11)

    if (currentY + boxH > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: boxH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'COMENTÁRIOS INTERNOS',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    let lineY = currentY + 24
    for (const cLine of commentLines) {
      if (cLine) {
        doc.drawText({
          text: cLine,
          x: marginX + 8,
          y: lineY,
          fontSize: 7,
          font: 'F1',
          color: COLOR_DARK,
        })
      }
      lineY += 11
    }
    currentY += boxH + 8
  }

  // 6. CAMPO DE ASSINATURA
  if (currentY + 45 > doc.pageHeight - 40) {
    drawContinuationHeader()
  }

  const signLineY = currentY + 28
  const signStartX = marginX + contentWidth / 2 - 100
  const signEndX = marginX + contentWidth / 2 + 100

  doc.drawLine({
    x1: signStartX,
    y1: signLineY,
    x2: signEndX,
    y2: signLineY,
    color: COLOR_DARK,
    lineWidth: 1,
  })

  doc.drawText({
    text: 'ASSINATURA DO RESPONSÁVEL / DE ACORDO',
    x: signStartX + 12,
    y: signLineY + 12,
    fontSize: 7.5,
    font: 'F2',
    color: COLOR_DARK,
  })
  doc.drawText({
    text: '(DOCUMENTO VÁLIDO COM ASSINATURA FÍSICA OU ELETRÔNICA)',
    x: signStartX + 2,
    y: signLineY + 22,
    fontSize: 6.5,
    font: 'F1',
    color: COLOR_MUTED,
  })

  const pdfBytes = doc.buildPdf()
  triggerDownload(pdfBytes, filename)
}

/**
 * EXPORTAR ORDEM DE SERVIÇO PARA PDF
 * Nome do arquivo: OS-<numero>.pdf
 */
export async function exportOrderToPdf(
  order: ServiceOrderModel,
  options?: { hidePrices?: boolean },
): Promise<void> {
  // [0.0.939] Impressão da OS em duas variantes: COM valor (default, tudo sai)
  // e SEM valor (hidePrices). 0.0.1057: na variante SEM valor saem APENAS os
  // valores dentro das tags de serviço — as colunas VALOR UNIT./SUBTOTAL e a
  // barra VALOR TOTAL DA OS PERMANECEM (mesma regra da PS).
  const hidePrices = Boolean(options?.hidePrices)
  const doc = new SimplePdfDocument()
  const marginX = 36
  const contentWidth = doc.pageWidth - marginX * 2
  let currentY = 36

  // [0.0.1325] MARCA D'ÁGUA RETRABALHO no PDF — MESMO critério da impressão HTML
  // (OrderPrintView, 0.0.1324): toUnifiedOrderStatus(order.status) === 'retrabalho'.
  // Vale para as DUAS variantes (COM e SEM VALORES) porque o desenho acontece
  // dentro do buildPdf, nos dois pontos de download (early-return e final).
  if (toUnifiedOrderStatus(order.status).toLowerCase() === 'retrabalho') {
    doc.setWatermark({
      text: 'RETRABALHO',
      fontSize: 46,
      color: [0.55, 0.55, 0.55],
      rotationDeg: 45,
    })
  }

  let companyProfile: CompanyProfileModel | null = null
  try {
    companyProfile = await getCompanyProfile()
  } catch (err) {
    console.warn('Não foi possível carregar company_profile:', err)
  }

  let logoObj: { rgbBytes: Uint8Array; width: number; height: number } | null = null
  const logoUrl = getCompanyLogoUrl(companyProfile)
  if (logoUrl) {
    try {
      logoObj = await loadImageAsRgbBytes(logoUrl, 160)
    } catch {
      logoObj = null
    }
  }

  const officialNum = formatOrderOfficialNumber(
    order.number,
    order.order_seq,
    order.order_year,
  ).toUpperCase()

  const safeNumber = (officialNum.replace(/[^a-zA-Z0-9_-]/g, '_') || 'OS').toUpperCase()
  const suffix = hidePrices ? '-SEM_VALORES' : ''
  const filename = `OS-${safeNumber}${suffix}.pdf`

  // [0.0.842] Paginação: contador de páginas + cabeçalho de continuação (págs 2+)
  // com logo e "ORDEM DE SERVIÇO <nº> — PÁG. N", SEM dados do cliente/condições/prazos.
  let pdfPageNum = 1
  const drawContinuationHeader = () => {
    pdfPageNum++
    doc.addPage()
    const contH = 50
    doc.drawRect({ x: marginX, y: 24, width: contentWidth, height: contH, fillColor: [1, 1, 1] })
    if (logoObj) {
      const targetW = 40
      const targetH = (logoObj.height / logoObj.width) * targetW
      doc.drawImage({
        x: marginX,
        y: 26,
        width: targetW,
        height: Math.min(targetH, 36),
        imgWidth: logoObj.width,
        imgHeight: logoObj.height,
        rgbBytes: logoObj.rgbBytes,
      })
    } else {
      doc.drawRect({ x: marginX, y: 26, width: 32, height: 32, fillColor: COLOR_BLUE })
      doc.drawText({
        text: 'MB',
        x: marginX + 8,
        y: 47,
        fontSize: 12,
        font: 'F2',
        color: [1, 1, 1],
      })
    }
    const contTextX = marginX + (logoObj ? 48 : 40)
    doc.drawText({
      text: legalName,
      x: contTextX,
      y: 40,
      fontSize: 11,
      font: 'F2',
      color: COLOR_DARK,
    })
    doc.drawText({
      text: 'SOLUÇÃO EM CORTE E DOBRA',
      x: contTextX,
      y: 51,
      fontSize: 7,
      font: 'F1',
      color: COLOR_BLUE,
    })
    // [0.0.877] Direita igual à folha 1: "OS nº X" grande + "ORDEM DE SERVIÇO (OS)"
    // + "PÁG. N" — versão compacta do cabeçalho completo, alinhado à direita.
    const rightAlignX = (text: string, fontSize: number, isBold: boolean, y = 40) => {
      const w = measurePdfText(text, fontSize, isBold)
      doc.drawText({
        text,
        x: marginX + contentWidth - w,
        y,
        fontSize,
        font: isBold ? 'F2' : 'F1',
        color: COLOR_DARK,
      })
    }
    rightAlignX(officialNum, 12, true, 40)
    rightAlignX('ORDEM DE SERVIÇO (OS)', 7, true, 52)
    rightAlignX(`PÁG. ${pdfPageNum}`, 7, false, 62)
    doc.drawLine({
      x1: marginX,
      y1: 24 + contH,
      x2: marginX + contentWidth,
      y2: 24 + contH,
      color: COLOR_BLUE,
      lineWidth: 1.5,
    })
    currentY = 24 + contH + 10
  }

  // 1. CABEÇALHO
  // 0.0.784: ALTURA DINÂMICA — razão social longa quebra em 2 linhas e a 2ª
  // linha colidia com o slogan/endereço (texto trepando o cabeçalho).
  const rightBoxW = 145
  const rightBoxX = marginX + contentWidth - rightBoxW
  const textStartX = marginX + (logoObj ? 68 : 52)
  const legalName = (companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()
  const nameLineCount = wrapPdfText(legalName, rightBoxX - 6 - textStartX, 13, true, 3).length
  const nameExtra = Math.max(0, nameLineCount - 1) * 15
  const headerHeight = 65 + nameExtra
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: headerHeight,
    fillColor: [1, 1, 1],
  })

  if (logoObj) {
    const targetW = 60
    const targetH = (logoObj.height / logoObj.width) * targetW
    doc.drawImage({
      x: marginX,
      y: currentY + 2,
      width: targetW,
      height: Math.min(targetH, 48),
      imgWidth: logoObj.width,
      imgHeight: logoObj.height,
      rgbBytes: logoObj.rgbBytes,
    })
  } else {
    doc.drawRect({
      x: marginX,
      y: currentY + 2,
      width: 44,
      height: 44,
      fillColor: COLOR_BLUE,
    })
    doc.drawText({
      text: 'MB',
      x: marginX + 11,
      y: currentY + 30,
      fontSize: 16,
      font: 'F2',
      color: [1, 1, 1],
    })
  }

  // Nome da empresa (quebra já medida acima p/ altura do cabeçalho)
  drawTextWrapped(doc, legalName, {
    x: textStartX,
    y: currentY + 14,
    maxWidth: rightBoxX - 6 - textStartX,
    fontSize: 13,
    font: 'F2',
    color: COLOR_DARK,
    lineHeight: 15,
    maxLines: 3,
  })

  doc.drawText({
    text: 'SOLUÇÃO EM CORTE E DOBRA',
    x: textStartX,
    y: currentY + 26 + nameExtra,
    fontSize: 8.5,
    font: 'F1',
    color: COLOR_BLUE,
  })

  const addr = formatAddress(companyProfile)
  if (addr) {
    doc.drawText({
      text: addr.slice(0, 85),
      x: textStartX,
      y: currentY + 38 + nameExtra,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }

  const companyPhone = companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || ''
  const companyEmail = companyProfile?.email?.trim() || ''
  const contactLine = [
    companyPhone ? `WHATSAPP: ${companyPhone}` : '',
    companyEmail ? `E-MAIL: ${companyEmail}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase()

  if (contactLine) {
    doc.drawText({
      text: contactLine.slice(0, 85),
      x: textStartX,
      y: currentY + 48 + nameExtra,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }

  // Caixa lateral: OS e Data
  doc.drawRect({
    x: rightBoxX,
    y: currentY + 2,
    width: rightBoxW,
    height: 44,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 1,
  })

  doc.drawText({
    text: 'ORDEM DE SERVIÇO',
    x: rightBoxX + 10,
    y: currentY + 16,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  doc.drawText({
    text: officialNum,
    x: rightBoxX + 10,
    y: currentY + 30,
    fontSize: 11,
    font: 'F2',
    color: COLOR_DARK,
  })

  const issueDateStr = formatDate2Digits(order.issue_date || order.created)
  doc.drawText({
    text: `DATA: ${issueDateStr}`,
    x: rightBoxX + 10,
    y: currentY + 41,
    fontSize: 7.5,
    font: 'F1',
    color: COLOR_MUTED,
  })

  currentY += headerHeight
  doc.drawLine({
    x1: marginX,
    y1: currentY,
    x2: marginX + contentWidth,
    y2: currentY,
    color: COLOR_BLUE,
    lineWidth: 1.5,
  })
  currentY += 8

  // 2. DADOS DO CLIENTE & CONDIÇÕES DA OS
  // [0.0.1256] a caixa real é desenhada DEPOIS de medir as duas colunas
  // (condBoxH = max(55, coluna direita, coluna esquerda)) — proporcional ao
  // texto: pouco texto = caixa compacta. AQUI SÓ MEDIMOS: os textos abaixo são
  // gravados em listas (texts/rects do engine) e o rect preenchido NÃO é
  // desenhado antes deles — o rect final da linha 1854 viria POR CIMA do
  // conteúdo. Nenhum rect é emitido neste ponto.
  const condBoxTopY = currentY

  const client = order.expand?.client
  const halfW = contentWidth / 2

  doc.drawText({
    text: 'DADOS DO CLIENTE',
    x: marginX + 8,
    y: currentY + 13,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  // [0.0.898] Nome/razão social limitado à largura da coluna esquerda (metade da
  // caixa): quebra em até 2 linhas e, se ainda não couber, reticências — nunca
  // trepa sobre a coluna direita (CONDIÇÕES/PRAZO/RESPONSÁVEL/TRANSPORTE).
  const clientColMaxW = halfW - 16 // de marginX+8 até marginX+halfW-8

  const clientName = (client?.name || 'CLIENTE NÃO INFORMADO').toUpperCase()
  const clientNameLineH = 9
  const clientNameLines = wrapPdfText(clientName, clientColMaxW, 9, true, 2)
  clientNameLines.forEach((line, idx) => {
    doc.drawText({
      text: line,
      x: marginX + 8,
      y: currentY + 25 + idx * clientNameLineH,
      fontSize: 9,
      font: 'F2',
      color: COLOR_DARK,
    })
  })
  // [0.0.1082] Nome fantasia abaixo da razão social (azul do sistema), só quando houver
  const tradeName = (client?.trade_name || '').trim().toUpperCase()
  let tradeNameShift = 0
  if (tradeName) {
    doc.drawText({
      text: tradeName,
      x: marginX + 8,
      y: currentY + 25 + clientNameLines.length * clientNameLineH,
      fontSize: 7.5,
      font: 'F2',
      color: COLOR_BLUE,
    })
    tradeNameShift = clientNameLineH
  }
  // Linhas abaixo descem só o necessário quando o nome ocupa duas linhas
  const clientNameShift = (clientNameLines.length - 1) * clientNameLineH + tradeNameShift

  // [0.0.1256] o CNPJ/INSC e o endereço (maxLines:1) podem sair do espaço da caixa
  // base quando o nome quebra em 2 linhas — passam a participar da altura mínima.
  const clientLeftNeeded = 36 + clientNameShift + 12
  const clientDoc = client?.cnpj ? `CNPJ: ${client.cnpj}` : client?.cpf ? `CPF: ${client.cpf}` : ''
  // [0.0.1059] INSC. ESTADUAL junto ao CNPJ na OS também (mesma regra da PS).
  const clientStateReg = client?.state_registration
    ? `INSC. ESTADUAL: ${client.state_registration}`
    : ''
  const clientDocLine = [clientDoc, clientStateReg].filter(Boolean).join(' · ')
  if (clientDocLine) {
    drawTextWrapped(doc, clientDocLine.toUpperCase(), {
      x: marginX + 8,
      y: currentY + 36 + clientNameShift,
      maxWidth: clientColMaxW,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_DARK,
      lineHeight: 9,
      maxLines: 1,
    })
  }

  // [0.0.1060] Bloco DADOS DO CLIENTE da OS = apenas nome, endereço e
  // CNPJ/Inscrição Estadual — o CONTATO saiu do bloco (segue apenas no topo).
  // [0.0.1059] Endereço completo (logradouro, nº, bairro, cidade-UF, CEP) — mesma
  // regra da PS, padrão do cabeçalho da empresa.
  const clientAddress = [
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
    .toUpperCase()

  if (clientAddress) {
    drawTextWrapped(doc, clientAddress, {
      x: marginX + 8,
      y: currentY + 47 + clientNameShift,
      maxWidth: clientColMaxW,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
      lineHeight: 9,
      maxLines: 1,
    })
  }

  // [0.0.842] NF cliente informada no formulário + campos do balão (para o balão)
  // [0.0.981] Número ÚNICO de NF do cliente: invoice_number com fallback para o
  // legado invoice_client_number — nunca os dois impressos no papel/PDF.
  const formInvoiceNum = (
    (order as any).invoice_number ||
    (order as any).invoice_client_number ||
    ''
  ).trim()
  const formInvoiceType = (order as any).invoice_type || ''
  const balInvNum = formInvoiceNum
  const balInvType = String((order as any).invoice_client_type ?? '').trim()
  const balInvCfop = String((order as any).invoice_client_cfop ?? '').trim()

  // Coluna Direita: Condições da OS
  // [0.0.1254] Correção do "trepando campos / saindo fora": a coluna direita
  // tinha largura implícita (halfW-8) mas os textos eram cortados por caractere
  // (.slice(0, 48)) em vez de QUEBRAR — linhas longas invadiam a margem e o
  // visual de sobreposição com a tabela de itens. Agora cada linha usa
  // drawTextWrapped (quebra real, largura = halfW - 16) e o bloco cresce para
  // baixo (condBoxH dinâmico), empurrando a tabela de itens.
  const colRightX = marginX + halfW + 8
  const colRightMaxW = marginX + contentWidth - colRightX - 8
  doc.drawText({
    text: 'CONDIÇÕES & PRAZOS DA OS',
    x: colRightX,
    y: currentY + 13,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })

  // Altura TOTAL necessária para a coluna direita (a partir do topo da caixa):
  // cada bloco atualiza com (condY - currentY + 4) e guardamos o maior valor.
  // [0.0.1256] a caixa final passa a ser max(55, condExtraH, clientLeftNeeded) —
  // ANTES era clientBoxH + condExtraH, o que somava a base 70 duas vezes e
  // deixava a caixa altíssima mesmo com pouco texto (relato do usuário).
  let condExtraH = 0
  // cursor Y da coluna direita — cada bloco avança a partir dele
  let condY = currentY + 25

  const drawCondLine = (
    label: string,
    value: string,
    opts?: { bold?: boolean; fontSize?: number },
  ) => {
    const fSize = opts?.fontSize ?? 7.5
    const bold = opts?.bold ?? false
    const text = `${label}: ${value}`.toUpperCase().trim()
    const lines = wrapPdfText(text, colRightMaxW, fSize, bold, 4)
    lines.forEach((line, li) => {
      doc.drawText({
        text: line,
        x: colRightX,
        y: condY + li * 10,
        fontSize: fSize,
        font: bold ? 'F2' : 'F1',
        color: COLOR_DARK,
      })
    })
    condY += lines.length * 10
    // garante que a caixa nunca seja menor que o conteúdo da coluna direita
    const needed = condY - currentY + 4
    if (needed > condExtraH) condExtraH = needed
  }

  if (order.ref_proposal_number) {
    drawCondLine('REF. PROPOSTA', String(order.ref_proposal_number))
  } else {
    const prazoStr = (order.execution_deadline || '02 A 04 DIAS ÚTEIS').toUpperCase()
    drawCondLine('PRAZO DE EXECUÇÃO', prazoStr)
  }

  // [0.0.978] OC (Pedido de Compra) da OS — vem da proposta no GERAR OS (card 2) ou
  // digitado direto na OS. Mesma ordem da impressão: Ref. Proposta → Pedido de
  // Compra → Prazo → Responsável → Frete. Ausente = nada é desenhado (sem linha vazia).
  const ocStr = String(order.purchase_order_number || '').trim()
  if (ocStr) {
    drawCondLine('ORDEM DE COMPRA', ocStr)
  }

  const orderPrazo = (order.execution_deadline || 'A COMBINAR').toUpperCase()
  drawCondLine('PRAZO', orderPrazo)

  // [0.0.895] RESPONSÁVEL = VENDEDOR: order_responsible gravado (proposta de origem
  // grava o VENDEDOR; OS direta grava o vendedor logado que criou) → responsible
  // (criador gravado no save) → usuário responsável expandido → '—' (NUNCA mais o
  // texto fixo 'MRT BUSMAR').
  const respStr = (
    order.order_responsible ||
    order.responsible ||
    order.expand?.responsible_user?.name ||
    '—'
  ).toUpperCase()
  drawCondLine('RESPONSÁVEL', respStr)

  // [0.0.981] Solicitante (espelho da PS) — linha única, acima do FRETE
  const reqStr = ((order as any).requester_name || '').toUpperCase().trim()
  if (reqStr) {
    drawCondLine('SOLICITANTE', reqStr)
  }
  // [0.0.982] Observação no corpo da nota (espelho da PS) — linha única abaixo do
  // SOLICITANTE, mesmo padrão: ausente = nada é desenhado e nada é deslocado.
  // [0.0.1012] A linha OBS. DA NOTA repete o SOLICITANTE (pedido do usuário,
  // espelho da folha HTML) e aparece mesmo com a observação vazia. Quando há
  // solicitante E observação gravada, a observação vai em 2ª linha (nada se perde).
  const reqUpper = reqStr
  const obsNotes = ((order as any).invoice_notes || '').toUpperCase().trim()
  const hasObsReq = !!reqUpper
  const hasObsNotes = !!obsNotes
  if (hasObsReq) {
    drawCondLine('OBS. DA NOTA: SOLICITANTE', reqUpper)
  } else if (hasObsNotes) {
    drawCondLine('OBS. DA NOTA', obsNotes)
  }
  if (hasObsReq && hasObsNotes) {
    // continuação da observação em 2ª linha (indentada, como antes)
    const contLines = wrapPdfText(obsNotes, colRightMaxW - 8, 7.5, false, 2)
    contLines.forEach((line, li) => {
      doc.drawText({
        text: line,
        x: colRightX + 8,
        y: condY + li * 10,
        fontSize: 7.5,
        font: 'F1',
        color: COLOR_DARK,
      })
    })
    condY += contLines.length * 10
    const needed2 = condY - currentY + 4
    if (needed2 > condExtraH) condExtraH = needed2
  }
  const freteStr = (order.frete || 'FOB').toUpperCase()
  {
    const freteText = `TRANSPORTE / FRETE: ${freteStr}`.toUpperCase()
    const freteLines = wrapPdfText(freteText, colRightMaxW, 7.5, true, 2)
    freteLines.forEach((line, li) => {
      doc.drawText({
        text: line,
        x: colRightX,
        y: condY + li * 10,
        fontSize: 7.5,
        font: 'F2',
        color: COLOR_DARK,
      })
    })
    condY += freteLines.length * 10
    const neededF = condY - currentY + 4
    if (neededF > condExtraH) condExtraH = neededF
  }

  // [0.0.1256] altura PROPORCIONAL ao conteúdo: condExtraH já é a altura total
  // necessária; a caixa vale o maior entre a base (70) e o necessário — com
  // dizeres curtos fica compacta, com texto longo cresce até caber. O conteúdo
  // da coluna ESQUERDA (nome em 2 linhas + nome fantasia) também participa do
  // mínimo: nenhuma das duas colunas estoura a caixa.
  // [0.0.1258] declarada AQUI (antes do balão, que usa condBoxH em balY) —
  // estava após o 1º uso e o typecheck falhava (TS2448).
  const condBoxH = Math.max(55, condExtraH, clientLeftNeeded)

  // [0.0.837/0.0.842] Balão NF CLIENTE (beneficiamento/remessa) — a linha
  // "Nota Fiscal: X (tipo)" do formulário entra DENTRO do balão (pedido do usuário)
  const clientInvoiceLines: Array<[string, string]> = []
  // [0.0.981] UM único número de NF do cliente: só a linha Nº DA NF CLIENTE
  // (a antiga 2ª linha "NOTA FISCAL: X" duplicava o mesmo número)
  if (balInvNum) clientInvoiceLines.push(['Nº DA NF CLIENTE', balInvNum])
  if (balInvType) clientInvoiceLines.push(['TIPO DE NF CLIENTE', balInvType])
  if (balInvCfop) clientInvoiceLines.push(['CFOP', balInvCfop])
  let balBottom = -1
  if (clientInvoiceLines.length > 0) {
    // [0.0.1254] o balão começa após a última linha de texto da coluna direita
    // [0.0.1256] e nunca dentro da caixa (altura real = condBoxH)
    const balY = Math.max(condBoxTopY + condBoxH, condY) + 6
    const balH = 18 + clientInvoiceLines.length * 11
    const colRightW = colRightMaxW
    balBottom = balY + balH
    doc.drawRect({
      x: colRightX,
      y: balY,
      width: colRightW,
      height: balH,
      fillColor: COLOR_BG_LIGHT,
      strokeColor: COLOR_BLUE,
      lineWidth: 0.8,
    })
    doc.drawText({
      text: 'NF CLIENTE (BENEFICIAMENTO / REMESSA)',
      x: colRightX + 6,
      y: balY + 11,
      fontSize: 7,
      font: 'F2',
      color: COLOR_BLUE,
    })
    clientInvoiceLines.forEach((line, li) => {
      doc.drawText({
        text: `${line[0]}: ${line[1]}`.slice(0, 55),
        x: colRightX + 6,
        y: balY + 24 + li * 11,
        fontSize: 7.5,
        font: 'F1',
        color: COLOR_DARK,
      })
    })
  }

  // O balão pode ultrapassar a caixa do cliente (fica abaixo dela na coluna direita):
  // a tabela de itens começa depois do mais baixo dos dois blocos.
  // [0.0.1254] a caixa cresce para comportar as linhas quebradas da coluna direita
  // (antes, texto quebrado "treipava" sobre a tabela de itens)
  // [0.0.1256] altura PROPORCIONAL ao conteúdo (condBoxH, declarada acima).
  doc.drawRect({
    x: marginX,
    y: condBoxTopY,
    width: contentWidth,
    height: condBoxH,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BORDER,
    lineWidth: 0.5,
  })
  currentY = Math.max(condBoxTopY + condBoxH, balBottom) + 10

  // 3. TABELA DE ITENS DA OS
  doc.drawText({
    text: '3. ITENS E SERVIÇOS DISCRIMINADOS',
    x: marginX,
    y: currentY + 8,
    fontSize: 9,
    font: 'F2',
    color: COLOR_BLUE,
  })
  currentY += 12

  const rowHeight = 16

  const colX = {
    item: marginX + 4,
    codigo: marginX + 32,
    desc: marginX + 85,
    qtd: marginX + 315,
    unit: marginX + 375,
    total: marginX + 445,
  }

  // 0.0.856: cabeçalho da tabela de itens em função própria — redesenhado no topo
  // de cada nova página (após o cabeçalho de continuação), espelhando a proposta (0.0.786).
  // 0.0.1057: cabeçalho SEMPRE azul institucional (#2070A0) com letra branca,
  // nos dois modos (COM e SEM VALORES) — não depende mais de hidePrices.
  const drawOrderItemsTableHeader = () => {
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: rowHeight,
      fillColor: COLOR_BLUE,
      strokeColor: COLOR_BLUE,
      lineWidth: 0.5,
    })

    doc.drawText({
      text: 'ITEM',
      x: colX.item,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'CÓDIGO',
      x: colX.codigo,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'DESCRIÇÃO DOS SERVIÇOS / PEÇAS',
      x: colX.desc,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    doc.drawText({
      text: 'QTD',
      x: colX.qtd,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: HEADER_TEXT_WHITE,
    })
    if (!hidePrices) {
      doc.drawText({
        text: 'VALOR UNIT.',
        x: colX.unit,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F2',
        color: HEADER_TEXT_WHITE,
      })
      doc.drawText({
        text: 'SUBTOTAL',
        x: colX.total,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F2',
        color: HEADER_TEXT_WHITE,
      })
    }
  }

  drawOrderItemsTableHeader()

  currentY += rowHeight

  const rawItems = parseOrderItems(order.items)
  if (rawItems.length === 0) {
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: rowHeight,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'NENHUM ITEM DISCRIMINADO NA OS.',
      x: marginX + 10,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
    currentY += rowHeight
  } else {
    for (let i = 0; i < rawItems.length; i++) {
      const it: ServiceOrderItem = rawItems[i]
      const unitVal = it.unit_price ?? it.unitPrice ?? 0
      const totalVal = it.total_price ?? it.subtotal ?? unitVal * (it.quantity || 1)
      const rawDescForH = String(it.description || '').trim()
      const hasRealDesc =
        rawDescForH &&
        rawDescForH.toLowerCase() !==
          String(it.name || '')
            .trim()
            .toLowerCase()
      const itH = hasRealDesc ? 24 : 18

      // [0.0.842] nunca corta item: se não couber inteiro, quebra a página antes
      // (o item inteiro vai para a próxima página, já sob o cabeçalho de continuação)
      if (currentY + itH > doc.pageHeight - 80) {
        drawContinuationHeader()
        // 0.0.856: o cabeçalho da tabela É redesenhado no topo da nova página
        drawOrderItemsTableHeader()
        currentY += rowHeight
      }

      doc.drawRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: itH,
        fillColor: i % 2 === 0 ? [1, 1, 1] : [0.98, 0.99, 0.98],
        strokeColor: COLOR_BORDER,
        lineWidth: 0.5,
      })

      doc.drawText({
        text: formatZeroPad(i + 1, 2),
        x: colX.item,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F2',
        color: COLOR_DARK,
      })
      doc.drawText({
        text: (it.code || '-').toUpperCase().slice(0, 10),
        x: colX.codigo,
        y: currentY + 11,
        fontSize: 7,
        font: 'F1',
        color: COLOR_MUTED,
      })
      doc.drawText({
        text: (it.name || 'ITEM').toUpperCase().slice(0, 45),
        x: colX.desc,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F2',
        color: COLOR_DARK,
      })
      // [0.0.857] A sublinha da descrição SÓ entra quando é um texto real
      // diferente do nome do item — antes, com o fallback legado
      // (description = nome do item), "PERFIL ACO CARB" saía duplicado
      // (nome na linha + sublinha cinza idêntica embaixo, como na PS)
      const rawDesc = rawDescForH
      if (hasRealDesc) {
        doc.drawText({
          text: rawDesc.toUpperCase().slice(0, 52),
          x: colX.desc,
          y: currentY + 20,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_MUTED,
        })
      }
      const qtdStr = `${it.quantity || 1} ${it.unit || 'UN'}`.toUpperCase()
      doc.drawText({
        text: qtdStr,
        x: colX.qtd,
        y: currentY + 11,
        fontSize: 7.5,
        font: 'F1',
        color: COLOR_DARK,
      })
      // [0.0.1067] VALOR UNIT. e SUBTOTAL do item NÃO saem na variante SEM
      // VALORES (impressão sem valores = sem valores monetários; QTD fica).
      if (!hidePrices) {
        doc.drawText({
          text: formatCurrencyPdf(unitVal),
          x: colX.unit,
          y: currentY + 11,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_DARK,
        })
        doc.drawText({
          text: formatCurrencyPdf(totalVal),
          x: colX.total,
          y: currentY + 11,
          fontSize: 7.5,
          font: 'F2',
          color: COLOR_DARK,
        })
      }

      // [0.0.966] Retiradas (parcial/total) deste item — linha compacta por registro,
      // logo abaixo das informações do item. Item sem retiradas: nada é desenhado.
      const itemAny = it as any
      const itemWithdrawals = (itemAny.withdrawals || []) as OsItemWithdrawal[]
      if (itemWithdrawals.length > 0) {
        const totalPecas = getItemPieceCount(itemAny)
        const retirado = getWithdrawnQuantity(itemAny)
        const subLines: string[] = [`RETIRADAS DO ITEM: ${retirado}/${totalPecas} PECAS`]
        let acumulado = 0
        for (const w of itemWithdrawals) {
          const wq = Number(w.quantity) || 0
          acumulado += wq
          const tipo = wq <= 0 || acumulado >= totalPecas ? 'TOTAL' : 'PARCIAL'
          const datePart = w.marked_at ? formatWithdrawalDateTime(w.marked_at) : ''
          const resp = String(w.picked_up_by || '')
            .trim()
            .toUpperCase()
          const cpf = String(w.picked_up_cpf || '').trim()
          const placa = String(w.picked_up_placa || '')
            .trim()
            .toUpperCase()
          const registradoPor = String(w.marked_by_name || w.marked_by || '')
            .trim()
            .toUpperCase()
          let line = `${datePart ? `${datePart} · ` : ''}${tipo} · ${wq > 0 ? wq : 'TOTAL'} ${wq === 1 ? 'PECA' : 'PECAS'}`
          if (resp) line += ` · RETIRADO POR: ${resp}`
          if (cpf) line += ` · CPF: ${cpf}`
          if (placa) line += ` · PLACA: ${placa}`
          if (registradoPor) line += ` · REGISTRADO POR: ${registradoPor}`
          subLines.push(line)
        }

        const subH = 14 + subLines.length * 10
        // nunca corta a sublinha do item: quebra a página antes se não couber
        if (currentY + itH + subH > doc.pageHeight - 80) {
          drawContinuationHeader()
          drawOrderItemsTableHeader()
          currentY += rowHeight
        }

        const subLineY = currentY + itH + 11
        doc.drawText({
          text: subLines[0],
          x: colX.desc,
          y: subLineY,
          fontSize: 6.5,
          font: 'F2',
          color: COLOR_BLUE,
        })
        let subY = subLineY + 10
        for (let s = 1; s < subLines.length; s++) {
          doc.drawText({
            text: subLines[s].slice(0, 110),
            x: colX.desc + 8,
            y: subY,
            fontSize: 6.5,
            font: 'F1',
            color: COLOR_DARK,
          })
          subY += 10
        }
        // traço separador discreto abaixo do bloco de retiradas
        doc.drawLine({
          x1: marginX + 4,
          y1: subY - 4,
          x2: marginX + contentWidth - 4,
          y2: subY - 4,
          color: COLOR_BORDER,
          lineWidth: 0.5,
        })

        currentY += itH + subH
      } else {
        currentY += itH
      }
    }
  }

  // [0.0.1013] COMPOSIÇÃO DO ITEM — MESMO bloco e MESMA regra de valores da folha
  // HTML (OrderPrintView, 0.0.1012): para cada item com composição detalhada,
  // MATERIAL = valor unitário do item − soma dos serviços (mínimo 0) e
  // TOTAL COMPOSIÇÃO = material + serviços. O materialValue GRAVADO não é usado
  // (pode estar defasado — era a causa do total inflado na tela).
  if (!hidePrices) {
    // Composição gravada na própria OS + fallback na proposta vinculada (igual à folha)
    const orderCompData = parseValueComposition((order as any).value_composition)
    let proposalCompData: any = null
    const refNum = String(order.ref_proposal_number || '').trim()
    if (refNum) {
      try {
        const pb = (await import('@/lib/pocketbase/client')).default
        const recs = await pb
          .collection('service_proposals')
          .getFullList({ filter: `number = '${refNum.replace(/'/g, "''")}'`, sort: '-created' })
        if (recs.length > 0) {
          proposalCompData = parseValueComposition((recs[0] as any).value_composition)
        }
      } catch {
        /* sem proposta vinculada: mantém apenas a composição da própria OS */
      }
    }

    for (let i = 0; i < rawItems.length; i++) {
      const item = rawItems[i]
      const itemComp =
        findCompForItem(orderCompData, item, i) || findCompForItem(proposalCompData, item, i)
      if (!itemComp) continue
      const svcVals = itemComp.serviceValues || {}
      const svcQtys = itemComp.serviceQuantities || {}
      const svcNames = Object.keys(svcVals).filter(
        (k) => svcVals[k] !== undefined && svcVals[k] !== null && !isNaN(Number(svcVals[k])),
      )
      if (svcNames.length === 0) continue

      const servicesTotal = svcNames.reduce((acc, sName) => {
        const uVal = Number(svcVals[sName]) || 0
        const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
        return acc + uVal * qty
      }, 0)
      // [0.0.1012] MESMA regra da folha: sempre derivado de unitPrice − serviços
      // (unit_price é o campo da OS; unitPrice o da proposta — como na tabela)
      const unitPriceItem = Number((item as any).unit_price ?? (item as any).unitPrice) || 0
      const materialVal = Math.max(0, unitPriceItem - servicesTotal)
      const compositionTotal = materialVal + servicesTotal

      const compLines: string[] = []
      compLines.push(`• MATERIAL (MATÉRIA-PRIMA): ${formatCurrencyPdf(materialVal)}`)
      svcNames.forEach((svc) => {
        const uVal = Number(svcVals[svc]) || 0
        const q = Number(svcQtys[svc]) > 0 ? Number(svcQtys[svc]) : 1
        compLines.push(
          `• ${svc.toUpperCase()}${q > 1 ? ` (${q}X ${formatCurrencyPdf(uVal)})` : ''}: ${formatCurrencyPdf(uVal * q)}`,
        )
      })
      compLines.push(`TOTAL COMPOSIÇÃO (UNITÁRIO): ${formatCurrencyPdf(compositionTotal)}`)

      const compBoxH = 20 + compLines.length * 11
      if (currentY + compBoxH > doc.pageHeight - 60) {
        drawContinuationHeader()
      }
      doc.drawRoundedRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: compBoxH,
        fillColor: [1, 1, 1],
        strokeColor: COLOR_BORDER,
        lineWidth: 0.5,
        radius: 6,
      })
      doc.drawText({
        text: `COMPOSIÇÃO DO ITEM ${formatZeroPad(i + 1, 2)} — ${(item.name || 'ITEM').toUpperCase().slice(0, 60)}`,
        x: marginX + 8,
        y: currentY + 12,
        fontSize: 8,
        font: 'F2',
        color: COLOR_BLUE,
      })
      compLines.forEach((line, li) => {
        const isTotal = li === compLines.length - 1
        doc.drawText({
          text: line,
          x: marginX + 8 + (isTotal ? 0 : 4),
          y: currentY + 24 + li * 11,
          fontSize: isTotal ? 8 : 7,
          font: isTotal ? 'F2' : 'F1',
          color: COLOR_DARK,
        })
      })
      currentY += compBoxH + 6
    }
  }

  // TOTAL DA OS
  // 0.0.786: mesma guarda da proposta (0.0.785) — quando a tabela termina rente
  // à margem inferior, a barra de total "trepava" no cabeçalho da página seguinte.
  const totalBarH = 22
  if (currentY + totalBarH + 10 > doc.pageHeight - 60) {
    drawContinuationHeader()
  }
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: totalBarH,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 1,
  })

  // [0.0.1067] o VALOR TOTAL da OS não sai na variante SEM VALORES.
  if (!hidePrices) {
    doc.drawText({
      text: 'VALOR TOTAL DA OS:',
      x: marginX + contentWidth - 210,
      y: currentY + 14,
      fontSize: 9,
      font: 'F2',
      color: COLOR_DARK,
    })

    doc.drawText({
      text: formatCurrencyPdf(order.total || 0),
      x: marginX + contentWidth - 85,
      y: currentY + 15,
      fontSize: 11,
      font: 'F2',
      color: COLOR_GREEN,
    })
  }

  currentY += totalBarH + 10

  // 4. CONDIÇÕES & PARCELAS — 0.0.856: quebra com cabeçalho de continuação
  if (currentY + 90 > doc.pageHeight - 60) {
    drawContinuationHeader()
  }

  // 0.0.760: legado 'À VISTA' exibido como 'À VISTA INTEGRAL'
  const payTerm = displayPaymentTermLabel(order.payment_term || 'À VISTA INTEGRAL').toUpperCase()
  const modality = order.payment_modality ? ` · MODALIDADE: ${order.payment_modality}` : ''
  const brand = order.card_brand ? ` · BANDEIRA: ${order.card_brand}` : ''
  const fullPayDesc = `${payTerm}${modality}${brand}`.toUpperCase()

  const installments = parseOrderInstallments(order.installments_data)
  // [0.0.943] Versão técnica (SEM VALORES): o bloco PROGRAMAÇÃO DE PAGAMENTO
  // inteiro sai do papel (pedido do usuário — versão com valor não muda).
  if (!hidePrices) {
    const payBoxH = installments.length > 0 ? 32 + installments.length * 14 : 32

    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: payBoxH,
      fillColor: COLOR_BG_LIGHT,
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })

    doc.drawText({
      text: 'CONDIÇÃO DE PAGAMENTO & PARCELAS',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })

    doc.drawText({
      text: `CONDIÇÃO ACORDADA: ${fullPayDesc}`.slice(0, 95),
      x: marginX + 8,
      y: currentY + 23,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_DARK,
    })

    if (installments.length > 0) {
      let instY = currentY + 34
      for (let idx = 0; idx < installments.length; idx++) {
        const inst = installments[idx]
        const lbl = (
          inst.label && inst.label.includes('Parcela') && installments.length > 1
            ? formatInstallmentLabel(idx, installments.length)
            : inst.label || `PARCELA ${formatZeroPad(idx + 1, 2)}`
        ).toUpperCase()
        const rawDue = inst.dueDate || inst.vencimento
        const dueStr = rawDue ? formatDate2Digits(rawDue) : 'À VISTA'
        // [0.0.943] installments_data da OS grava valor/vencimento (convenção da
        // OS); amount é o campo legado do parser da proposta — sem fallback o
        // VALOR saía R$ 0,00 em todas as parcelas.
        const parcelaValor = Number(inst.amount ?? inst.valor ?? 0) || 0
        const valStr = formatCurrencyPdf(parcelaValor)
        const instLine = hidePrices
          ? `• ${lbl} — VENCIMENTO: ${dueStr}`
          : `• ${lbl} — VENCIMENTO: ${dueStr} — VALOR: ${valStr}`

        doc.drawText({
          text: instLine,
          x: marginX + 16,
          y: instY,
          fontSize: 7,
          font: 'F2',
          color: COLOR_DARK,
        })
        instY += 14
      }
    }

    currentY += payBoxH + 10
  } // [0.0.943] fim do bloco CONDIÇÃO DE PAGAMENTO & PARCELAS (só na versão com valor)

  // 5. OBSERVAÇÕES
  // [0.0.791] só sai na impressão se print_observacoes !== false (default: sai) — mesmo gate da proposta
  const showOrderObservacoes = (order as any).print_observacoes !== false
  if (showOrderObservacoes && order.notes && order.notes.trim()) {
    if (currentY + 45 > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 38,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'OBSERVAÇÕES TÉCNICAS E DE PRODUÇÃO',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    doc.drawText({
      text: order.notes.trim().toUpperCase().slice(0, 100),
      x: marginX + 8,
      y: currentY + 25,
      fontSize: 7,
      font: 'F1',
      color: COLOR_DARK,
    })
    currentY += 46
  }

  // 5.0.x OBSERVAÇÕES DO CLIENTE — card "2.5. Observações do Cliente": só sai no
  // PDF se print_client_observations !== false (mesmo mecanismo do toggle
  // print_observacoes do bloco acima). Texto puro — hidePrices não afeta.
  const showOrderClientObservacoes =
    (order as any).print_client_observations !== false &&
    String((order as any).client_observations || '').trim().length > 0
  if (showOrderClientObservacoes) {
    const rawOrderClient = String((order as any).client_observations)
      .trim()
      .toUpperCase()
    const orderClientLines: string[] = []
    const ocWords = rawOrderClient.split(/\s+/)
    let ocCurLine = ''
    for (const w of ocWords) {
      if ((ocCurLine + ' ' + w).trim().length <= 85) {
        ocCurLine = (ocCurLine + ' ' + w).trim()
      } else {
        if (ocCurLine) orderClientLines.push(ocCurLine)
        ocCurLine = w
      }
    }
    if (ocCurLine) orderClientLines.push(ocCurLine)

    const ocBoxH = Math.max(38, 22 + orderClientLines.length * 11)

    if (currentY + ocBoxH > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: ocBoxH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'OBSERVAÇÕES DO CLIENTE',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    let ocLineY = currentY + 24
    for (const ocLine of orderClientLines) {
      doc.drawText({
        text: ocLine,
        x: marginX + 8,
        y: ocLineY,
        fontSize: 7,
        font: 'F1',
        color: COLOR_DARK,
      })
      ocLineY += 11
    }
    currentY += ocBoxH + 8
  }

  // [0.0.873] ORDEM DOS BLOCOS FINAIS: NOTAS PRIMEIRO, COMENTÁRIOS DEPOIS
  // (reforçado na 0.0.873: o usuário voltou a reportar comentários sobre as notas
  // e notas ausentes. Causa raiz encontrada: os DIZERES podem conter "Nº" SEM
  // espaço antes do numeral ("...PRAÇO Nº" / "Nº DE DIAS CORRIDOS...") e o
  // split /(?=\b\d{1,2}º\s)/ dividia as cláusulas no "Nº" do MEIO da frase —
  // mas isso NÃO pulava o bloco. O pulo real acontecia quando getProposalPrintDizeres()
  // falhava silenciosamente (catch engolindo) OU quando a chave dos dizeres não
  // é 'print_dizeres'. Agora: tenta TODAS as chaves conhecidas e loga falha.
  // 5.1. NOTAS — [0.0.869] MESMO MODELO DA IMAGENS DE REFERÊNCIA do usuário
  // ("modelo notas no pdf"): caixa ARREDONDADA, título "NOTAS" em azul e as
  // cláusulas numeradas 1º..12º COM A MESMA DISTRIBUIÇÃO de quebra de linha
  // do modelo (cada cláusula numerada começa em NOVA LINHA; dentro da
  // cláusula a quebra é por largura ~97 chars @ fontSize 7 — mais largo que
  // as antigas ~85 globais, batendo com a referência).
  let orderPrintDizeres = ''
  try {
    orderPrintDizeres = await getProposalPrintDizeres()
  } catch (err) {
    // [0.0.873] falha NÃO engolida em silêncio: sem os dizeres o bloco NOTAS
    // inteiro desaparece do PDF (queixa recorrente do usuário) — loga sempre.
    console.warn('[OS-PDF] Falha ao carregar dizeres (bloco NOTAS):', err)
    orderPrintDizeres = ''
  }
  // [0.0.873] Diagnóstico do "PDF sem notas": os dizeres vêm da coleção
  // document_texts (chave 'dizeres_gerais_proposta'). Se chegarem vazios aqui,
  // o problema é de DADOS, não de ordem dos blocos — o bloco 5.2 (comentários)
  // desenhado sozinho parecia "comentário em cima das notas".
  console.log(
    `[OS-PDF] bloco NOTAS da OS: ${orderPrintDizeres ? orderPrintDizeres.trim().length : 0} chars lidos de document_texts`,
  )
  if (!orderPrintDizeres || !orderPrintDizeres.trim()) {
    console.warn(
      '[OS-PDF] document_texts sem dizeres de impressão — bloco NOTAS não será desenhado',
    )
  }

  if (orderPrintDizeres && orderPrintDizeres.trim()) {
    const rawDizeres = orderPrintDizeres.trim().toUpperCase()
    // Cláusulas: corta ANTES de "Nº " (1º..12º) — cada uma começa nova linha
    const clauses = rawDizeres
      .split(/(?=\b\d{1,2}º\s)/)
      .map((s) => s.trim())
      .filter(Boolean)

    const dizerLines: string[] = []
    for (const clause of clauses) {
      const words = clause.split(/\s+/)
      let curLine = ''
      for (const w of words) {
        if ((curLine + ' ' + w).trim().length <= 97) {
          curLine = (curLine + ' ' + w).trim()
        } else {
          if (curLine) dizerLines.push(curLine)
          curLine = w
        }
      }
      if (curLine) dizerLines.push(curLine)
    }

    // [0.0.877] Caixa NOTAS pode ULTRAPASSAR a altura útil da página (12 cláusulas
    // + quebras): se a caixa inteira não couber, ela era desenhada de qualquer
    // jeito e o texto saía CORTADO/invisível — principal causa do "PDF sem
    // NOTAS". Agora o bloco renderiza linha a linha: cabeça no espaço restante,
    // fecha a caixa, chama drawContinuationHeader() e continua numa nova caixa
    // na página seguinte (sem elemento no fluxo HTML — sem folha fantasma).
    const maxBottom = doc.pageHeight - 60
    let dizerIdx = 0
    while (dizerIdx < dizerLines.length) {
      // [0.0.884] se o espaço restante na folha não comporta nem título + 1 linha,
      // abre a folha de continuação ANTES do chunk (antes: chunk desenhado abaixo
      // da área útil = primeira(s) cláusula(s) invisível(is) no papel).
      if (maxBottom - currentY < 60) {
        drawContinuationHeader()
      }
      const remaining = maxBottom - currentY
      const availableLines = Math.max(1, Math.floor((remaining - 24) / 11))
      const chunk = dizerLines.slice(dizerIdx, dizerIdx + availableLines)
      const chunkH = Math.max(38, 22 + chunk.length * 11)

      // Caixa ARREDONDADA (mesmo desenho do bloco NOTAS da referência)
      doc.drawRoundedRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: chunkH,
        fillColor: [1, 1, 1],
        strokeColor: COLOR_BORDER,
        lineWidth: 0.5,
        radius: 8,
      })
      doc.drawText({
        text: dizerIdx === 0 ? 'NOTAS' : 'NOTAS (CONTINUAÇÃO)',
        x: marginX + 8,
        y: currentY + 12,
        fontSize: 8,
        font: 'F2',
        color: COLOR_BLUE,
      })
      let lineY = currentY + 24
      for (const dLine of chunk) {
        doc.drawText({
          text: dLine,
          x: marginX + 8,
          y: lineY,
          fontSize: 7,
          font: 'F1',
          color: COLOR_DARK,
        })
        lineY += 11
      }
      dizerIdx += chunk.length
      currentY += chunkH + 8

      if (dizerIdx < dizerLines.length) {
        drawContinuationHeader()
      }
    }
  }

  // 5.2. COMENTÁRIOS INTERNOS — [0.0.1067] REMOVIDO: comentários internos não
  // saem mais na impressão/PDF (nem na PS nem na OS), em nenhum modo.
  const orderCommentsList = parseOrderInternalComments((order as any).internal_comments)
  const showOrderComentarios = false
  if (showOrderComentarios && orderCommentsList.length > 0) {
    const orderCommentLines: string[] = []
    for (const c of orderCommentsList) {
      // [0.0.842] OrdemServicoForm grava {content, author_name, created_at} —
      // ler esses campos (com fallback aos nomes antigos text/author/date).
      const cAny = c as any
      const commentText = String(cAny.content ?? cAny.text ?? cAny.comment ?? '').trim()
      const commentAuthor = String(cAny.author_name ?? cAny.author ?? cAny.autor ?? '').trim()
      const commentDate = String(cAny.created_at ?? cAny.date ?? cAny.created ?? '').trim()
      // Nunca imprimir placeholders do tipo [-- · ---]: parte vazia simplesmente sai do header
      const datePart = commentDate ? formatDate2Digits(commentDate) : ''
      const authorPart = commentAuthor.toUpperCase()
      const header =
        datePart && authorPart
          ? `[${datePart} · ${authorPart}]`
          : datePart || authorPart
            ? `[${datePart || authorPart}]`
            : ''
      const text = `${header} ${commentText.toUpperCase()}`
      const words = text.split(/\s+/)
      let curLine = ''
      for (const w of words) {
        if ((curLine + ' ' + w).trim().length <= 85) {
          curLine = (curLine + ' ' + w).trim()
        } else {
          if (curLine) orderCommentLines.push(curLine)
          curLine = w
        }
      }
      if (curLine) orderCommentLines.push(curLine)
      orderCommentLines.push('')
    }
    if (orderCommentLines.length > 0 && orderCommentLines[orderCommentLines.length - 1] === '')
      orderCommentLines.pop()

    const boxH = Math.max(38, 22 + orderCommentLines.length * 11)

    if (currentY + boxH > doc.pageHeight - 60) {
      drawContinuationHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: boxH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'COMENTÁRIOS INTERNOS',
      x: marginX + 8,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    let lineY = currentY + 24
    for (const cLine of orderCommentLines) {
      if (cLine) {
        doc.drawText({
          text: cLine,
          x: marginX + 8,
          y: lineY,
          fontSize: 7,
          font: 'F1',
          color: COLOR_DARK,
        })
      }
      lineY += 11
    }
    currentY += boxH + 8
  }

  // [0.0.966] 5.3. HISTÓRICO DE RETIRADAS — bloco separado REMOVIDO a pedido da
  // usuária: as retiradas saem ABAIXO DO PRÓPRIO ITEM na tabela de itens (3).
  // A impressão dedicada continua existindo (WithdrawalHistoryPrintModal).

  // 6. ASSINATURA — [0.0.943] não sai na versão técnica (SEM VALORES): early
  // return monta e baixa o PDF sem desenhar o campo de assinatura.
  if (hidePrices) {
    const pdfBytesEarly = doc.buildPdf()
    triggerDownload(pdfBytesEarly, filename)
    return
  }
  if (currentY + 45 > doc.pageHeight - 40) {
    drawContinuationHeader()
  }

  const signLineY = currentY + 28
  const signStartX = marginX + contentWidth / 2 - 100
  const signEndX = marginX + contentWidth / 2 + 100

  doc.drawLine({
    x1: signStartX,
    y1: signLineY,
    x2: signEndX,
    y2: signLineY,
    color: COLOR_DARK,
    lineWidth: 1,
  })

  doc.drawText({
    text: 'ASSINATURA DO RESPONSÁVEL / DE ACORDO',
    x: signStartX + 12,
    y: signLineY + 12,
    fontSize: 7.5,
    font: 'F2',
    color: COLOR_DARK,
  })
  doc.drawText({
    text: '(DOCUMENTO VÁLIDO COM ASSINATURA FÍSICA OU ELETRÔNICA)',
    x: signStartX + 2,
    y: signLineY + 22,
    fontSize: 6.5,
    font: 'F1',
    color: COLOR_MUTED,
  })

  const pdfBytes = doc.buildPdf()
  triggerDownload(pdfBytes, filename)
}
