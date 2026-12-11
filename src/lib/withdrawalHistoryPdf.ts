/**
 * [0.0.1265] PDF dedicado do HISTÓRICO DE RETIRADAS da OS para ANEXO no
 * envio/reenvio (checkbox INCLUIR HISTÓRICO DE RETIRADA do SendRecipientModal).
 * Reusa o mesmo modelo de dados de osItemWithdrawal (withdrawals dentro do item)
 * e segue a MESMA identidade visual da folha de impressão validada
 * (WithdrawalHistoryPrintModal) e do cabeçalho da OS impressa (pdfExport):
 * logo + dados da empresa, caixa "ORDEM DE SERVIÇO" à direita, bloco DADOS DO
 * CLIENTE, barra "HISTORICO DE RETIRADAS" azul-claro e tabela com cabeçalho
 * azul institucional #2070A0/texto branco em maiúsculas.
 *
 * [0.0.1327] ORIENTAÇÃO PAISAGEM: a tabela tem 10 colunas e em A4 retrato os
 * textos saíam cortados/sobrepostos. O documento agora nasce em A4 PAISAGEM
 * (SimplePdfDocument('landscape'), 297×210mm) e as colunas foram redimensionadas
 * para a largura nova (frações de uma linha que somam 1.0). OBS.: nas linhas de
 * dados o CPF saía na coluna PLACA e as seguintes deslocadas — o array values
 * pulava o índice 4 (placa) na hora de montar os valores; corrigido.
 *
 * [0.0.1273] A entrega do PDF junto à mensagem (Web Share com arquivo / download
 * para anexo manual) vive em withdrawalHistorySend.ts: aqui o gerador expõe
 * buildOrderWithdrawalHistoryPdf (bytes puros) e, por compatibilidade com os
 * consumidores atuais, mantém exportOrderWithdrawalHistoryPdf (baixa o arquivo).
 *
 * [0.0.1274] Correção de compilação: buildOrderWithdrawalHistoryPdf volta a
 * DEVOLVER { bytes, filename } (o rodapé tinha ficado chamando o legacy
 * deliverPdfBytes, que devolve string) e exportOrderWithdrawalHistoryPdf é
 * reexportado daqui mesmo, como os consumidores importam.
 */
import { SimplePdfDocument, loadImageAsRgbBytes } from '@/lib/simplePdfEngine'
import { formatDateTime2Digits, formatDate2Digits } from '@/lib/formatters'
import type { OsItemWithdrawal } from '@/lib/osItemWithdrawal'
import type { ServiceOrderModel } from '@/services/serviceOrders'
import type { ClientModel } from '@/services/clients'
import type { CompanyProfileModel } from '@/services/companyProfile'
import { getCompanyLogoUrl } from '@/services/companyProfile'

export interface WithdrawalHistoryRow {
  itemLabel: string
  w: OsItemWithdrawal
}

/** Como o PDF chegou ao usuário: anexado por compartilhamento ou baixado. */
export type WithdrawalHistoryPdfDelivery = 'shared' | 'downloaded'

type Rgb = [number, number, number]

const COLOR_BLUE: Rgb = [0x20 / 255, 0x70 / 255, 0xa0 / 255]
// [0.0.1277] CORREÇÃO: COLOR_DARK estava em BYTES CRUS (0x13, 0x19, 0x12) — fora da
// escala 0..1 que o operador "rg" do PDF espera; todo valor > 1 é clampeado em 1.0,
// o que imprimia o nome/dados da MRT Busmar, o número da OS, os dados do cliente e
// o TOTAL DE PEÇAS em BRANCO sobre fundo branco. Agora dividido por 255.
const COLOR_DARK: Rgb = [0x13 / 255, 0x19 / 255, 0x12 / 255]
const COLOR_MUTED: Rgb = [0.42, 0.47, 0.41]
const COLOR_BORDER: Rgb = [0.86, 0.91, 0.84]
const COLOR_TOTAL_BG: Rgb = [0xeb / 255, 0xf3 / 255, 0xf8 / 255]

/** Aceita items como array (modelo atual) ou string JSON (legado). */
function normalizeItems(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string' && raw.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

/** Linhas consolidadas de retirada (item + registro) a partir da OS. */
export function collectOrderWithdrawalRows(
  order: ServiceOrderModel | null | undefined,
): WithdrawalHistoryRow[] {
  if (!order) return []
  const rows: WithdrawalHistoryRow[] = []
  normalizeItems((order as any).items).forEach((it: any, idx: number) => {
    const label =
      String(
        it?.name || it?.description || `ITEM ${String(idx + 1).padStart(2, '0')}`,
      ).toUpperCase() || `ITEM ${String(idx + 1).padStart(2, '0')}`
    const withdrawals = Array.isArray(it?.withdrawals) ? it.withdrawals : []
    for (const w of withdrawals) {
      if (w && typeof w === 'object') rows.push({ itemLabel: label, w: w as OsItemWithdrawal })
    }
  })
  return rows
}

/** Quebra simples por número de caracteres (coluna estreita da tabela). */
function wrapSimple(text: string, maxChars: number, maxLines: number): string[] {
  const clean = String(text || '').trim()
  if (!clean) return ['—']
  const words = clean.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word
    if (next.length > maxChars && cur) {
      lines.push(cur)
      cur = word
      if (lines.length === maxLines) break
    } else {
      cur = next
    }
  }
  if (lines.length < maxLines && cur) lines.push(cur)
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1]
    if (last.length > maxChars)
      lines[maxLines - 1] = `${last.slice(0, Math.max(1, maxChars - 3))}...`
  }
  return lines
}

function truncate(text: string, maxChars: number): string {
  const clean = String(text || '').trim()
  if (!clean) return '—'
  return clean.length > maxChars ? `${clean.slice(0, Math.max(1, maxChars - 3))}...` : clean
}

function downloadPdfBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/**
 * [0.0.1272] Entrega o PDF como ANEXO da mesma mensagem quando possível
 * (Web Share API com arquivo — WhatsApp/app de e-mail recebem o PDF anexado);
 * sem suporte (ou cancelamento), baixa o arquivo para anexo manual.
 *
 * [0.0.1273] deprecated: a entrega JUNTO à mensagem (Web Share nível 2 com o
 * texto) vive em withdrawalHistorySend.ts; esta função ficou só para os
 * consumidores legados que baixam o arquivo direto.
 */
async function deliverPdfBytes(
  bytes: Uint8Array,
  filename: string,
  title: string,
): Promise<WithdrawalHistoryPdfDelivery> {
  try {
    const file = new File([bytes as BlobPart], filename, { type: 'application/pdf' })
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean
      share?: (data?: ShareData) => Promise<void>
    }
    if (
      typeof nav.share === 'function' &&
      typeof nav.canShare === 'function' &&
      nav.canShare({ files: [file] })
    ) {
      await nav.share({ files: [file], title })
      return 'shared'
    }
  } catch (err: any) {
    // Usuário cancelou a folha de compartilhamento — cai para o download.
    if (err?.name === 'AbortError') {
      downloadPdfBytes(bytes, filename)
      return 'downloaded'
    }
    console.warn('Compartilhamento do PDF do histórico falhou, baixando arquivo:', err)
  }
  downloadPdfBytes(bytes, filename)
  return 'downloaded'
}

const COLUMNS = [
  // [0.0.1318] FATIA B parte 2 — 3 colunas novas do portador completo (mesma
  // referência do card 10 da OS / osItemWithdrawal.ts): COLABORADOR DA FILIAL,
  // AUTORIZADO POR (entrega_autorizacao.autorizador_nome) e OBSERVAÇÃO.
  // [0.0.1327] frações refeitas para A4 PAISAGEM (297mm úteis): ITEM e os
  // campos de texto longo ganham mais largura; soma = 1.0. Mesmas frações
  // do <colgroup> da folha de impressão (WithdrawalHistoryPrintModal).
  { label: 'ITEM', frac: 0.19, align: 'left' as const },
  { label: 'QTD', frac: 0.035, align: 'center' as const },
  { label: 'RESPONSÁVEL PELA RETIRADA', frac: 0.115, align: 'left' as const },
  { label: 'CPF', frac: 0.08, align: 'left' as const },
  { label: 'PLACA', frac: 0.05, align: 'left' as const },
  { label: 'RESP. PELA ENTREGA AO CLIENTE/PORTADOR', frac: 0.115, align: 'left' as const },
  { label: 'AUTORIZADO POR', frac: 0.085, align: 'left' as const },
  { label: 'OBSERVAÇÃO', frac: 0.13, align: 'left' as const },
  { label: 'MARCADO POR', frac: 0.09, align: 'left' as const },
  { label: 'DATA/HORA', frac: 0.1, align: 'left' as const },
]

/**
 * [0.0.1273] Gera o PDF do HISTÓRICO DE RETIRADAS da OS e devolve os BYTES puros
 * (para o consumidor anexar/compartilhar/baixar como quiser) + o nome de arquivo
 * seguro. Erros de geração sobem para o consumidor tratar (toast).
 */
export async function buildOrderWithdrawalHistoryPdf(
  order: ServiceOrderModel | null | undefined,
  rows: WithdrawalHistoryRow[],
  client?: ClientModel | null,
  companyProfile?: CompanyProfileModel | null,
  officialNumberParam?: string,
): Promise<{ bytes: Uint8Array; filename: string }> {
  // [0.0.1327] A4 PAISAGEM: 297×210mm (841.89×595.28pt) — pedido do usuário,
  // 10 colunas não cabiam legíveis em retrato.
  const doc = new SimplePdfDocument('landscape')
  const marginX = 36
  const contentWidth = doc.pageWidth - marginX * 2
  let currentY = 30

  const officialNumber = String(
    officialNumberParam ||
      (order as any)?.order_number_text ||
      (order?.id ? `OS-${String(order.id).slice(0, 6).toUpperCase()}` : ''),
  )
  const safeNumber = officialNumber.replace(/[^a-zA-Z0-9_-]/g, '_') || 'OS'
  const filename = `HISTORICO-RETIRADAS-${safeNumber}.pdf`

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

  // DADOS DA EMPRESA (mesmo cabeçalho da impressão da OS)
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
  const companyPhone = String(companyProfile?.phone || '')
    .trim()
    .toUpperCase()
  const companyWhatsApp = String(companyProfile?.whatsapp || '')
    .trim()
    .toUpperCase()
  const companyEmail = String(companyProfile?.email || '')
    .trim()
    .toUpperCase()
  const companyContacts = [
    companyPhone ? `TEL: ${companyPhone}` : '',
    companyWhatsApp ? `WHATSAPP: ${companyWhatsApp}` : '',
    companyEmail ? `E-MAIL: ${companyEmail}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  // DADOS DO CLIENTE da OS (card 1 — mesmo bloco da impressão da OS)
  const clientName = String((client as any)?.trade_name || client?.name || '')
    .trim()
    .toUpperCase()
  const clientDoc = client?.cnpj ? `CNPJ: ${client.cnpj}` : client?.cpf ? `CPF: ${client.cpf}` : ''
  const clientStateReg = (client as any)?.state_registration
    ? `INSC. ESTADUAL: ${(client as any).state_registration}`
    : ''
  const clientDocLine = [clientDoc, clientStateReg].filter(Boolean).join(' · ').toUpperCase()
  const clientAddress = [
    [
      String(client?.address || '')
        .trim()
        .toUpperCase(),
      String((client as any)?.number || '').trim()
        ? `Nº ${String((client as any).number).trim()}`
        : '',
    ]
      .filter(Boolean)
      .join(', '),
    String((client as any)?.complement || '')
      .trim()
      .toUpperCase(),
    String((client as any)?.neighborhood || '')
      .trim()
      .toUpperCase(),
    [
      String(client?.city || '')
        .trim()
        .toUpperCase() || 'RIO DE JANEIRO',
      String(client?.state || '')
        .trim()
        .toUpperCase() || 'RJ',
    ]
      .filter(Boolean)
      .join('/'),
    String((client as any)?.postal_code || '').trim()
      ? `CEP ${String((client as any).postal_code).trim()}`
      : '',
  ]
    .filter(Boolean)
    .join(' - ')

  const printDate = formatDateTime2Digits(new Date())

  // ── CABEÇALHO INSTITUCIONAL (mesmo padrão do PDF da OS impressa) ──
  const headerHeight = 65
  const rightBoxW = 145
  const rightBoxX = marginX + contentWidth - rightBoxW
  const textStartX = marginX + (logoObj ? 68 : 52)
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: headerHeight,
    fillColor: [1, 1, 1],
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

  doc.drawText({
    text: truncate(companyName, 40),
    x: textStartX,
    y: currentY + 14,
    fontSize: 13,
    font: 'F2',
    color: COLOR_DARK,
  })
  doc.drawText({
    text: 'SOLUÇÃO EM CORTE E DOBRA',
    x: textStartX,
    y: currentY + 26,
    fontSize: 8.5,
    font: 'F1',
    color: COLOR_BLUE,
  })
  if (companyLegalName && companyTradeName && companyLegalName !== companyTradeName) {
    doc.drawText({
      text: truncate(companyLegalName, 60),
      x: textStartX,
      y: currentY + 35,
      fontSize: 6.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }
  if (companyCnpj || companyCityState) {
    doc.drawText({
      text: truncate(
        [companyCnpj ? `CNPJ: ${companyCnpj}` : '', companyCityState].filter(Boolean).join(' · '),
        60,
      ),
      x: textStartX,
      y: currentY + 43,
      fontSize: 6.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }
  if (companyAddress) {
    doc.drawText({
      text: truncate(companyAddress, 80),
      x: textStartX,
      y: currentY + 51,
      fontSize: 6.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }
  if (companyContacts) {
    doc.drawText({
      text: truncate(companyContacts, 80),
      x: textStartX,
      y: currentY + 59,
      fontSize: 6.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
  }

  // Caixa lateral: OS e Data (igual à OS impressa)
  doc.drawRect({
    x: rightBoxX,
    y: currentY + 2,
    width: rightBoxW,
    height: 44,
    fillColor: COLOR_TOTAL_BG,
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
    text: truncate(officialNumber || 'ORDEM DE SERVIÇO', 20),
    x: rightBoxX + 10,
    y: currentY + 30,
    fontSize: 11,
    font: 'F2',
    color: COLOR_DARK,
  })
  doc.drawText({
    text: `DATA: ${formatDate2Digits(new Date())}`,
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
  currentY += 12

  // ── DADOS DO CLIENTE (card 1 da OS, mesmo padrão da impressão) ──
  doc.drawText({
    text: 'DADOS DO CLIENTE',
    x: marginX,
    y: currentY,
    fontSize: 8,
    font: 'F2',
    color: COLOR_BLUE,
  })
  currentY += 12
  const clientNameLines = wrapSimple(clientName || 'CLIENTE NÃO INFORMADO', 70, 2)
  clientNameLines.forEach((line, li) => {
    doc.drawText({
      text: line,
      x: marginX,
      y: currentY + li * 10,
      fontSize: 9,
      font: 'F2',
      color: COLOR_DARK,
    })
  })
  currentY += clientNameLines.length * 10
  if (clientDocLine) {
    doc.drawText({
      text: truncate(clientDocLine, 95),
      x: marginX,
      y: currentY,
      fontSize: 7.5,
      font: 'F1',
      color: COLOR_DARK,
    })
    currentY += 10
  }
  if (clientAddress) {
    doc.drawText({
      text: truncate(clientAddress, 110),
      x: marginX,
      y: currentY,
      fontSize: 7,
      font: 'F1',
      color: COLOR_MUTED,
    })
    currentY += 10
  }
  doc.drawText({
    text: `EMITIDO EM: ${printDate}`,
    x: marginX,
    y: currentY,
    fontSize: 7,
    font: 'F1',
    color: COLOR_MUTED,
  })
  currentY += 16

  // Faixa de título (barra azul-claro, igual à folha de impressão)
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: 18,
    fillColor: COLOR_TOTAL_BG,
    strokeColor: COLOR_BLUE,
    lineWidth: 0.5,
  })
  doc.drawText({
    text: 'HISTORICO DE RETIRADAS',
    x: marginX + 8,
    y: currentY + 12,
    fontSize: 9.5,
    font: 'F2',
    color: COLOR_BLUE,
  })
  currentY += 26

  // [0.0.1327] Rótulos longos (RESP. PELA ENTREGA AO CLIENTE/PORTADOR etc.)
  // quebram em até 2 linhas dentro da própria coluna — em retrato eles se
  // sobrepunham aos vizinhos; na paisagem a largura nova resolve junto.
  const headerLinesByCol: string[][] = COLUMNS.map((col) => {
    const colW = contentWidth * col.frac
    const maxChars = Math.max(6, Math.floor((colW - 8) / 4.4))
    return wrapSimple(col.label, maxChars, 2)
  })

  const drawTableHeader = () => {
    const headerH = Math.max(16, Math.max(...headerLinesByCol.map((l) => l.length)) * 8 + 8)
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: headerH,
      fillColor: COLOR_BLUE,
    })
    let colX = marginX
    for (let c = 0; c < COLUMNS.length; c++) {
      const col = COLUMNS[c]
      const colW = contentWidth * col.frac
      const lines = headerLinesByCol[c]
      lines.forEach((line, li) => {
        const textW = line.length * 4.4
        const textX = col.align === 'center' ? colX + (colW - textW) / 2 : colX + 4
        doc.drawText({
          text: line,
          x: textX,
          y: currentY + 10 + li * 8,
          fontSize: 7,
          font: 'F2',
          color: [1, 1, 1],
        })
      })
      colX += colW
    }
    currentY += headerH
  }

  drawTableHeader()

  let totalPieces = 0
  for (const row of rows) {
    // [0.0.1318] COLABORADOR DA FILIAL / AUTORIZADO POR / OBSERVAÇÃO quebram
    // em até 2 linhas cada — altura da linha comporta o maior bloco
    // [0.0.1327] Larguras de wrap por caracteres redimensionadas para as colunas
    // da PAISAGEM (frac x ~770pt úteis ÷ ~4.2pt/char @7.5pt).
    const colFilialLines = wrapSimple(
      String((row.w as any).colaborador_filial || '').toUpperCase(),
      19,
      3,
    )
    const autorizadoPorLines = wrapSimple(
      String((row.w as any).entrega_autorizacao?.autorizador_nome || '').toUpperCase(),
      15,
      3,
    )
    const observacaoLines = wrapSimple(String((row.w as any).observacao || '').toUpperCase(), 22, 3)
    const itemLines = wrapSimple(row.itemLabel, 34, 4)
    const retiradaLines = wrapSimple(String(row.w.picked_up_by || '—').toUpperCase(), 14, 2)
    const qty = Number(row.w.quantity) || 0
    totalPieces += qty
    const wrapLinesMax = Math.max(
      itemLines.length,
      colFilialLines.length,
      autorizadoPorLines.length,
      observacaoLines.length,
      retiradaLines.length,
    )
    const rowH = Math.max(22, wrapLinesMax * 9 + 8)

    if (currentY + rowH > doc.pageHeight - 90) {
      doc.addPage()
      currentY = 36
      drawTableHeader()
    }

    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: rowH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })

    const values: string[] = [
      '',
      truncate(String(qty), 8),
      truncate(row.w.picked_up_by || '—', 20),
      truncate(row.w.picked_up_cpf || '—', 18),
      truncate(row.w.picked_up_placa || '—', 12),
      truncate((row.w as any).colaborador_filial || '—', 20),
      truncate((row.w as any).entrega_autorizacao?.autorizador_nome || '—', 18),
      truncate((row.w as any).observacao || '—', 22),
      truncate(row.w.marked_by_name || row.w.marked_by || '—', 18),
      truncate(formatDateTime2Digits(row.w.marked_at) || '—', 18),
    ]

    let colX = marginX
    for (let c = 0; c < COLUMNS.length; c++) {
      const col = COLUMNS[c]
      const colW = contentWidth * col.frac
      if (c === 0) {
        itemLines.forEach((line, li) => {
          doc.drawText({
            text: line,
            x: colX + 4,
            y: currentY + 9 + li * 9,
            fontSize: 7.5,
            font: 'F1',
            color: COLOR_DARK,
          })
        })
      } else if (c === 2) {
        // RESP. PELA RETIRADA também quebra (nomes longos, coluna de 14 chars)
        retiradaLines.forEach((line, li) => {
          doc.drawText({
            text: line,
            x: colX + 4,
            y: currentY + 9 + li * 9,
            fontSize: 7.5,
            font: 'F1',
            color: COLOR_MUTED,
          })
        })
      } else {
        const textW = values[c].length * 4.2
        const textX = col.align === 'center' ? colX + Math.max(2, (colW - textW) / 2) : colX + 4
        doc.drawText({
          text: values[c],
          x: textX,
          y: currentY + 9,
          fontSize: 7.5,
          font: 'F1',
          color: c === 1 ? COLOR_DARK : COLOR_MUTED,
        })
      }
      colX += colW
    }
    currentY += rowH
  }

  // Linha de total
  if (rows.length > 0) {
    const totalH = 16
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth * (COLUMNS[0].frac + COLUMNS[1].frac),
      height: totalH,
      fillColor: COLOR_TOTAL_BG,
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: 'TOTAL DE PEÇAS',
      x: marginX + 4,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: COLOR_DARK,
    })
    doc.drawRect({
      x: marginX + contentWidth * (COLUMNS[0].frac + COLUMNS[1].frac),
      y: currentY,
      width: contentWidth * (1 - COLUMNS[0].frac - COLUMNS[1].frac),
      height: totalH,
      fillColor: [1, 1, 1],
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    doc.drawText({
      text: String(totalPieces),
      x: marginX + contentWidth * (COLUMNS[0].frac + COLUMNS[1].frac) + 4,
      y: currentY + 11,
      fontSize: 7.5,
      font: 'F2',
      color: COLOR_DARK,
    })
    currentY += totalH
  }

  // Rodapé de assinaturas (mesmo padrão da folha de impressão)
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
    text: 'RESPONSÁVEL PELA ENTREGA',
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
    text: 'RESPONSÁVEL PELA RETIRADA',
    x: sign2X + 4,
    y: signLineY + 10,
    fontSize: 7,
    font: 'F2',
    color: COLOR_DARK,
  })

  return { bytes: doc.buildPdf(), filename }
}

/**
 * [0.0.1274] Compatibilidade com os consumidores atuais (ficha da OS e reenvio
 * da listagem): gera o PDF do histórico e BAIXA o arquivo (anexo prático do
 * envio), devolvendo também os bytes + filename para quem quiser anexar/
 * compartilhar por conta própria (withdrawalHistorySend.ts).
 */
export async function exportOrderWithdrawalHistoryPdf(
  order: ServiceOrderModel | null | undefined,
  rows: WithdrawalHistoryRow[],
  client?: ClientModel | null,
  companyProfile?: CompanyProfileModel | null,
  officialNumberParam?: string,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const built = await buildOrderWithdrawalHistoryPdf(
    order,
    rows,
    client,
    companyProfile,
    officialNumberParam,
  )
  downloadPdfBytes(built.bytes, built.filename)
  return built
}
