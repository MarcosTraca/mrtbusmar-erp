/**
 * [0.0.1344] PDF da FICHA DE COMPRA para ANEXO no envio do modal EDITAR REGISTRO
 * DE COMPRA (/compras). WhatsApp e e-mail passam a levar o MESMO documento do
 * botão GERAR PDF da listagem — cabeçalho institucional MRT (logo + razão social
 * + CNPJ/IE + endereço + contatos), caixa FICHA DE COMPRA (código/status/data),
 * bloco DADOS DA COMPRA (fornecedor/destino/solicitante), itens com
 * UNIT/TOTAL/IPI, somatório TOTAL PRODUTOS / TOTAL IPI / TOTAL GERAL e
 * observações (em NEGRITO quando o registro pede — 0.0.1338) — em vez do corpo
 * longo em texto (buildCompraWhatsAppBody continua no botão WhatsApp da
 * listagem, intocado).
 *
 * Entrega, no mesmo mecanismo dos envios com PDF da PS/OS (0.0.1273/0.0.1275,
 * withdrawalHistorySend.ts):
 *  - WhatsApp: Web Share nível 2 (mensagem + arquivo na MESMA folha); sem
 *    suporte, wa.me com o texto curto + PDF baixado para anexo manual.
 *  - E-mail: nenhum canal web anexa arquivo — composer preferido do usuário
 *    (EmailClientChoiceModal) com a mensagem curta + PDF baixado para anexo.
 */
import { SimplePdfDocument, loadImageAsRgbBytes } from '@/lib/simplePdfEngine'
import { openEmailComposer, getPreferredEmailClient } from '@/components/EmailClientChoiceModal'
import { wrapPdfText, measurePdfText } from '@/lib/pdfTextWrap'
import { formatDate2Digits } from '@/lib/formatters'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import type { CompraRecord, CompraItem } from '@/services/compras'
import { getCompraTotals, formatBRL, itemIpiValor } from '@/lib/comprasPrint'
import {
  deliverWithdrawalHistoryWhatsApp,
  downloadWithdrawalHistoryPdfBytes,
  type WithdrawalHistorySendResult,
} from '@/lib/withdrawalHistorySend'

type Rgb = [number, number, number]

// Cores canônicas dos impressos MRT (mesmas de listPdfExport/withdrawalHistoryPdf)
const COLOR_BLUE: Rgb = [0x20 / 255, 0x70 / 255, 0xa0 / 255]
const COLOR_DARK: Rgb = [0x13 / 255, 0x19 / 255, 0x12 / 255]
const COLOR_MUTED: Rgb = [0.42, 0.47, 0.41]
const COLOR_BORDER: Rgb = [0.86, 0.91, 0.84]
const COLOR_BG_LIGHT: Rgb = [0xeb / 255, 0xf3 / 255, 0xf8 / 255]
const COLOR_WHITE: Rgb = [1, 1, 1]

const CELL_PAD = 4

// 7 colunas da ficha, as mesmas do PDF da listagem (frações somam 1.0)
const COLUMNS: { label: string; frac: number; align: 'left' | 'center' | 'right' }[] = [
  { label: 'DESCRIÇÃO', frac: 0.34, align: 'left' },
  { label: 'QTD', frac: 0.06, align: 'center' },
  { label: 'UNID.', frac: 0.08, align: 'center' },
  { label: 'VALOR UNIT.', frac: 0.13, align: 'right' },
  { label: 'VALOR TOTAL', frac: 0.14, align: 'right' },
  { label: 'IPI %', frac: 0.11, align: 'center' },
  { label: 'IPI R$', frac: 0.14, align: 'right' },
]

function cellValue(it: CompraItem, c: number): string {
  switch (c) {
    case 1:
      return String(it.quantidade ?? '')
    case 2:
      return String(it.unidade_medida || 'UN').toUpperCase()
    case 3:
      return formatBRL(it.valor_unitario)
    case 4:
      return formatBRL(it.valor_total)
    case 5:
      return (Number(it.ipi) || 0) > 0 ? `${it.ipi}%` : '—'
    case 6:
      return itemIpiValor(it) > 0 ? formatBRL(itemIpiValor(it)) : '—'
    default:
      return ''
  }
}

/** x de desenho do texto alinhado dentro da coluna (largura MEDIDA). */
function alignX(
  align: 'left' | 'center' | 'right',
  colX: number,
  colW: number,
  text: string,
  fontSize: number,
  bold = false,
): number {
  if (align === 'left') return colX + CELL_PAD
  const w = measurePdfText(text, fontSize, bold)
  if (align === 'right') return colX + colW - CELL_PAD - w
  return colX + (colW - w) / 2
}

/**
 * Gera o PDF da FICHA DE COMPRA (mesmo documento do GERAR PDF) e devolve os
 * BYTES puros + nome de arquivo — o consumidor anexa/compartilha/baixa.
 * Erros sobem para o consumidor tratar (toast).
 */
export async function buildCompraFichaPdf(
  record: CompraRecord,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const codigo = String(record.codigo_sequencial || record.id?.slice(0, 8) || 'CMP').trim()
  const filename = `COMPRA_${codigo.replace(/[^a-zA-Z0-9_-]/g, '_') || 'CMP'}.pdf`

  let companyProfile: CompanyProfileModel | null = null
  try {
    companyProfile = await getCompanyProfile()
  } catch {
    companyProfile = null
  }

  const doc = new SimplePdfDocument('portrait')
  const marginX = 36
  const contentWidth = doc.pageWidth - marginX * 2
  let currentY = 30

  // ── DADOS DA EMPRESA (mesmo cabeçalho dos impressos MRT) ──
  const companyTradeName = String(companyProfile?.trade_name || '')
    .trim()
    .toUpperCase()
  const companyLegalName = String(companyProfile?.legal_name || '')
    .trim()
    .toUpperCase()
  const companyName = companyTradeName || companyLegalName || 'MRT BUSMAR'
  const companyCnpj = String(companyProfile?.cnpj || '')
    .trim()
    .toUpperCase()
  const companyStateReg = String(companyProfile?.state_registration || '')
    .trim()
    .toUpperCase()
  const companyCityState = [companyProfile?.city, companyProfile?.state]
    .map((v) =>
      String(v || '')
        .trim()
        .toUpperCase(),
    )
    .filter(Boolean)
    .join(' - ')
  const companyAddressParts: string[] = []
  if (companyProfile?.address?.trim()) {
    let street = companyProfile.address.trim()
    if (companyProfile.number?.trim()) street += `, ${companyProfile.number.trim()}`
    if (companyProfile.complement?.trim()) street += ` - ${companyProfile.complement.trim()}`
    companyAddressParts.push(street.toUpperCase())
  }
  if (companyProfile?.neighborhood?.trim()) {
    companyAddressParts.push(companyProfile.neighborhood.trim().toUpperCase())
  }
  if (companyCityState) companyAddressParts.push(companyCityState)
  if (companyProfile?.postal_code?.trim()) {
    companyAddressParts.push(`CEP ${companyProfile.postal_code.trim().toUpperCase()}`)
  }
  const companyAddress = companyAddressParts.join(' · ')
  const companyContacts = [
    companyProfile?.phone ? `TEL: ${String(companyProfile.phone).trim().toUpperCase()}` : '',
    companyProfile?.whatsapp
      ? `WHATSAPP: ${String(companyProfile.whatsapp).trim().toUpperCase()}`
      : '',
    companyProfile?.email ? `E-MAIL: ${String(companyProfile.email).trim().toUpperCase()}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  // LOGO MRT Busmar (mesma fonte do PDF da OS impressa)
  let logoObj: { rgbBytes: Uint8Array; width: number; height: number } | null = null
  const logoUrl = getCompanyLogoUrl(companyProfile)
  if (logoUrl) {
    try {
      logoObj = await loadImageAsRgbBytes(logoUrl, 160)
    } catch {
      logoObj = null
    }
  }

  // ── CABEÇALHO INSTITUCIONAL (mesmo padrão do PDF da OS impressa) ──
  const headerHeight = 60
  const rightBoxW = 150
  const rightBoxX = marginX + contentWidth - rightBoxW
  const textStartX = marginX + (logoObj ? 68 : 52)
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: headerHeight,
    fillColor: COLOR_WHITE,
  })

  if (logoObj) {
    const targetW = 60
    const targetH = Math.min((logoObj.height / logoObj.width) * targetW, 48)
    doc.drawImage({
      x: marginX,
      y: currentY + 2,
      width: targetW,
      height: targetH,
      imgWidth: logoObj.width,
      imgHeight: logoObj.height,
      rgbBytes: logoObj.rgbBytes,
    })
  } else {
    doc.drawRect({ x: marginX, y: currentY + 2, width: 44, height: 44, fillColor: COLOR_BLUE })
    doc.drawText({
      text: 'MB',
      x: marginX + 11,
      y: currentY + 30,
      fontSize: 16,
      font: 'F2',
      color: COLOR_WHITE,
    })
  }

  // Nome da empresa + tagline + detalhes (quebra por LARGURA MEDIDA, sem cortar)
  const companyTextW = rightBoxX - textStartX - 10
  const companyTopLines = wrapPdfText(companyName, companyTextW, 13, true, 2)
  companyTopLines.forEach((line, li) => {
    doc.drawText({
      text: line,
      x: textStartX,
      y: currentY + 14 + li * 11,
      fontSize: 13,
      font: 'F2',
      color: COLOR_DARK,
    })
  })
  const companyTopUsed = companyTopLines.length * 11
  doc.drawText({
    text: 'SOLUÇÃO EM CORTE E DOBRA',
    x: textStartX,
    y: currentY + 14 + companyTopUsed,
    fontSize: 8.5,
    font: 'F1',
    color: COLOR_BLUE,
  })
  const companyDetailLines = [
    ...(companyLegalName && companyTradeName && companyLegalName !== companyTradeName
      ? [companyLegalName]
      : []),
    ...(companyCnpj || companyStateReg || companyCityState
      ? [
          [
            companyCnpj ? `CNPJ: ${companyCnpj}` : '',
            companyStateReg ? `INSC. ESTADUAL: ${companyStateReg}` : '',
            companyCityState,
          ]
            .filter(Boolean)
            .join(' · '),
        ]
      : []),
    ...(companyAddress ? [companyAddress] : []),
    ...(companyContacts ? [companyContacts] : []),
  ].filter(Boolean)
  let detailY = currentY + 26 + companyTopUsed
  companyDetailLines.forEach((line) => {
    const lines = wrapPdfText(line, companyTextW, 6.5, false, 2)
    lines.forEach((l, li) => {
      doc.drawText({
        text: l,
        x: textStartX,
        y: detailY + li * 8,
        fontSize: 6.5,
        font: 'F1',
        color: COLOR_MUTED,
      })
    })
    detailY += lines.length * 8
  })

  // Caixa lateral: FICHA DE COMPRA + código + status + data
  doc.drawRect({
    x: rightBoxX,
    y: currentY + 2,
    width: rightBoxW,
    height: 50,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 1,
  })
  doc.drawText({
    text: 'FICHA DE COMPRA',
    x: rightBoxX + 10,
    y: currentY + 15,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })
  doc.drawText({
    text: (codigo || 'CMP').slice(0, 24),
    x: rightBoxX + 10,
    y: currentY + 30,
    fontSize: 11,
    font: 'F2',
    color: COLOR_DARK,
  })
  doc.drawText({
    text: `STATUS: ${String(record.status || '—').toUpperCase()}`,
    x: rightBoxX + 10,
    y: currentY + 41,
    fontSize: 7,
    font: 'F1',
    color: COLOR_MUTED,
  })
  doc.drawText({
    text: `DATA: ${formatDate2Digits(record.data_solicitacao)}`,
    x: rightBoxX + 10,
    y: currentY + 50,
    fontSize: 7,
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
  currentY += 12

  // ── DADOS DA COMPRA (fornecedor / destino / solicitante) ──
  doc.drawText({
    text: 'DADOS DA COMPRA',
    x: marginX,
    y: currentY,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })
  currentY += 12

  const fornecedorNome = String(record.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO')
    .trim()
    .toUpperCase()
  const fornecedorLines = wrapPdfText(fornecedorNome, contentWidth, 9, true)
  fornecedorLines.forEach((line, li) => {
    doc.drawText({
      text: line,
      x: marginX,
      y: currentY + li * 10,
      fontSize: 9,
      font: 'F2',
      color: COLOR_DARK,
    })
  })
  currentY += fornecedorLines.length * 10

  const fornecedorDocLine = [
    record.fornecedor_cnpj ? `CNPJ: ${record.fornecedor_cnpj}` : '',
    record.fornecedor_contato ? `CONTATO: ${record.fornecedor_contato}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase()
  if (fornecedorDocLine) {
    wrapPdfText(fornecedorDocLine, contentWidth, 7.5, false).forEach((line, li) => {
      doc.drawText({
        text: line,
        x: marginX,
        y: currentY + li * 10,
        fontSize: 7.5,
        font: 'F1',
        color: COLOR_MUTED,
      })
    })
    currentY += 10
  }

  const destino = `${record.unidade_destino}${record.setor_destino ? ` / ${record.setor_destino}` : ''}`
  const infoLine = [
    `DESTINO: ${destino}`,
    `SOLICITANTE: ${record.solicitante_nome || '—'}`,
    `PRIORIDADE: ${record.prioridade}`,
  ]
    .join('  ·  ')
    .toUpperCase()
  wrapPdfText(infoLine, contentWidth, 7.5, false).forEach((line, li) => {
    doc.drawText({
      text: line,
      x: marginX,
      y: currentY + li * 10,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_DARK,
    })
  })
  currentY += 10

  const extrasLine = [
    record.forma_pagamento ? `FORMA DE PAGAMENTO: ${record.forma_pagamento}` : '',
    record.data_prevista ? `PREVISÃO DE ENTREGA: ${formatDate2Digits(record.data_prevista)}` : '',
    record.numero_nf ? `NF: ${record.numero_nf}` : '',
    `EMITIDO EM: ${formatDate2Digits(new Date())}`,
  ]
    .filter(Boolean)
    .join('  ·  ')
    .toUpperCase()
  wrapPdfText(extrasLine, contentWidth, 7, false).forEach((line, li) => {
    doc.drawText({
      text: line,
      x: marginX,
      y: currentY + li * 9,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
    })
  })
  currentY += 14

  // ── Faixa de título dos itens ──
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: 18,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 0.5,
  })
  doc.drawText({
    text: 'ITENS DA COMPRA',
    x: marginX + 8,
    y: currentY + 12,
    fontSize: 9.5,
    font: 'F2',
    color: COLOR_BLUE,
  })
  currentY += 26

  // ── TABELA DE ITENS (cabeçalho azul institucional + quebra de página) ──
  const colWidths = COLUMNS.map((c) => contentWidth * c.frac)

  const drawTableHeader = () => {
    const headerH = 18
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: headerH,
      fillColor: COLOR_BLUE,
    })
    COLUMNS.forEach((col, c) => {
      const colX = marginX + colWidths.slice(0, c).reduce((a, b) => a + b, 0)
      doc.drawText({
        text: col.label,
        x: alignX(col.align, colX, colWidths[c], col.label, 7, true),
        y: currentY + 12,
        fontSize: 7,
        font: 'F2',
        color: COLOR_WHITE,
      })
    })
    currentY += headerH
  }

  drawTableHeader()

  const itens = Array.isArray(record.itens) ? record.itens : []
  if (itens.length === 0) {
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 18,
      fillColor: COLOR_WHITE,
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'NENHUM ITEM DETALHADO',
      x: marginX + CELL_PAD,
      y: currentY + 12,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
    currentY += 18
  }

  for (const it of itens) {
    // Célula de descrição quebra por LARGURA MEDIDA; a linha cresce para caber.
    const descLines = wrapPdfText(
      String(it.descricao || '').toUpperCase(),
      colWidths[0] - CELL_PAD * 2,
      7.5,
      false,
    )
    const rowH = Math.max(18, descLines.length * 9 + 8)
    if (currentY + rowH > doc.pageHeight - 150) {
      doc.addPage()
      currentY = 36
      drawTableHeader()
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: rowH,
      fillColor: COLOR_WHITE,
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    let colX = marginX
    for (let c = 0; c < COLUMNS.length; c++) {
      if (c === 0) {
        descLines.forEach((line, li) => {
          doc.drawText({
            text: line,
            x: colX + CELL_PAD,
            y: currentY + 9 + li * 9,
            fontSize: 7.5,
            font: 'F1',
            color: COLOR_DARK,
          })
        })
      } else {
        const raw = cellValue(it, c)
        doc.drawText({
          text: raw,
          x: alignX(COLUMNS[c].align, colX, colWidths[c], raw, 7.5),
          y: currentY + 9,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_DARK,
        })
      }
      colX += colWidths[c]
    }
    currentY += rowH
  }

  // ── SOMATÓRIO: TOTAL PRODUTOS / TOTAL IPI / TOTAL GERAL ──
  const t = getCompraTotals(record)
  const summaryRows = [
    { label: 'TOTAL PRODUTOS', value: formatBRL(t.produtos), highlight: false },
    { label: 'TOTAL IPI', value: formatBRL(t.ipi), highlight: false },
    { label: 'TOTAL GERAL (PRODUTOS + IPI)', value: formatBRL(t.geral), highlight: true },
  ]
  for (const s of summaryRows) {
    if (currentY + 18 > doc.pageHeight - 90) {
      doc.addPage()
      currentY = 36
    }
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 18,
      fillColor: s.highlight ? COLOR_BG_LIGHT : COLOR_WHITE,
      strokeColor: s.highlight ? COLOR_BLUE : COLOR_BORDER,
      lineWidth: s.highlight ? 1 : 0.5,
    })
    doc.drawText({
      text: s.label,
      x: marginX + 6,
      y: currentY + 12,
      fontSize: 8,
      font: 'F2',
      color: COLOR_DARK,
    })
    const lastColX = marginX + colWidths.slice(0, 6).reduce((a, b) => a + b, 0)
    doc.drawText({
      text: s.value,
      x: alignX('right', lastColX, colWidths[6], s.value, 9, true),
      y: currentY + 12,
      fontSize: 9,
      font: 'F2',
      color: COLOR_DARK,
    })
    currentY += 18
  }

  // ── OBSERVAÇÕES (em NEGRITO quando o registro pede — 0.0.1338) ──
  if (record.observacoes) {
    if (currentY + 30 > doc.pageHeight - 70) {
      doc.addPage()
      currentY = 36
    }
    const obsBold = record.observacoes_negrito === true
    const obsFontSize = obsBold ? 8 : 7.5
    const obsLineH = obsBold ? 10 : 9
    doc.drawText({
      text: 'OBSERVAÇÕES',
      x: marginX,
      y: currentY,
      fontSize: 8,
      font: 'F2',
      color: COLOR_BLUE,
    })
    currentY += 12
    const obsLines = wrapPdfText(record.observacoes, contentWidth, obsFontSize, obsBold)
    obsLines.forEach((line, li) => {
      doc.drawText({
        text: line,
        x: marginX,
        y: currentY + li * obsLineH,
        fontSize: obsFontSize,
        font: obsBold ? 'F2' : 'F1',
        color: obsBold ? COLOR_DARK : COLOR_MUTED,
      })
    })
    currentY += obsLines.length * obsLineH + 8
  }

  // ── Rodapé de assinaturas ──
  if (currentY + 50 > doc.pageHeight - 40) {
    doc.addPage()
    currentY = 36
  }
  const signLineY = currentY + 34
  const signW = contentWidth * 0.38
  doc.drawLine({
    x1: marginX,
    y1: signLineY,
    x2: marginX + signW,
    y2: signLineY,
    color: COLOR_DARK,
    lineWidth: 0.8,
  })
  doc.drawText({
    text: 'SOLICITANTE',
    x: marginX + 4,
    y: signLineY + 10,
    fontSize: 7,
    font: 'F2',
    color: COLOR_DARK,
  })
  const sign2X = marginX + contentWidth - signW
  doc.drawLine({
    x1: sign2X,
    y1: signLineY,
    x2: marginX + contentWidth,
    y2: signLineY,
    color: COLOR_DARK,
    lineWidth: 0.8,
  })
  doc.drawText({
    text: 'APROVAÇÃO / RECEBIMENTO',
    x: sign2X + 4,
    y: signLineY + 10,
    fontSize: 7,
    font: 'F2',
    color: COLOR_DARK,
  })

  return { bytes: doc.buildPdf(), filename }
}

/** Mensagem CURTA de acompanhamento do PDF (sem asteriscos de negrito). */
export function buildCompraSendShortMessage(record: CompraRecord): string {
  const codigo = String(record.codigo_sequencial || '').trim() || 'NOVA COMPRA'
  const destino = `${record.unidade_destino}${record.setor_destino ? ` / ${record.setor_destino}` : ''}`
  const t = getCompraTotals(record)
  return [
    `Segue ficha de compra ${codigo} em anexo (PDF).`,
    `Fornecedor: ${record.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'}`,
    `Destino: ${destino}`,
    `Data: ${formatDate2Digits(record.data_solicitacao)}`,
    `Total geral: ${formatBRL(t.geral)}`,
  ].join('\n')
}

/**
 * Entrega WhatsApp do PDF da ficha: mensagem + arquivo JUNTOS (Web Share nível
 * 2); fallback = wa.me com o texto curto + PDF baixado para anexo manual. Mesmo
 * mecanismo do HISTÓRICO DE RETIRADA dos envios de PS/OS.
 */
export function deliverCompraPdfWhatsApp(
  pdfBytes: Uint8Array,
  filename: string,
  message: string,
  recipient: string,
): Promise<WithdrawalHistorySendResult> {
  return deliverWithdrawalHistoryWhatsApp(pdfBytes, filename, message, recipient)
}

/**
 * Entrega e-mail do PDF da ficha: composer preferido do usuário com a mensagem
 * curta + PDF baixado para anexo manual (nenhum canal web anexa arquivo).
 */
export function deliverCompraPdfEmail(
  pdfBytes: Uint8Array,
  filename: string,
  subject: string,
  message: string,
  recipient: string,
): WithdrawalHistorySendResult {
  const preferred = getPreferredEmailClient()
  openEmailComposer(preferred || 'desktop', recipient, subject, message)
  downloadCompraFichaPdfBytes(pdfBytes, filename)
  return { delivery: 'downloaded', channelOpened: true }
}

/** Baixa o PDF da ficha (anexo manual na conversa/janela do e-mail). */
export function downloadCompraFichaPdfBytes(pdfBytes: Uint8Array, filename: string) {
  downloadWithdrawalHistoryPdfBytes(pdfBytes, filename)
}
