/**
 * [0.0.838] Exportação em PDF e impressão do resultado FILTRADO das listas
 * (Ordens de Serviço e Propostas de Serviço / PS). Mesma engine de PDF pura
 * usada pela OS/Proposta individuais (SimplePdfDocument — pdfExport.ts) e
 * mesma janela de impressão usada pelo app (window.open + print).
 */
import { SimplePdfDocument, loadImageAsRgbBytes } from './simplePdfEngine'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  formatProposalOfficialNumber,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { formatOrderOfficialNumber, type ServiceOrderModel } from '@/services/serviceOrders'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { measurePdfText } from './pdfTextWrap'

// Cores canônicas (mesmas de pdfExport.ts)
const COLOR_BLUE: [number, number, number] = [0x20 / 255, 0x70 / 255, 0xa0 / 255] // #2070A0
const COLOR_DARK: [number, number, number] = [0x22 / 255, 0x30 / 255, 0x1e / 255]
const COLOR_MUTED: [number, number, number] = [0x6e / 255, 0x7a / 255, 0x68 / 255]
const COLOR_BORDER: [number, number, number] = [0xdc / 255, 0xe8 / 255, 0xd6 / 255]
const COLOR_BG_LIGHT: [number, number, number] = [0xf8 / 255, 0xfa / 255, 0xf7 / 255]

interface ListColumn<T> {
  header: string
  width: number
  align?: 'left' | 'right'
  value: (row: T) => string
  /** Linha acessória desenhada abaixo do valor (ex.: NF abaixo do nº da proposta) */
  subValue?: (row: T) => string | null | undefined
}

interface ListPdfSummaryRow {
  label: string
  value: string
  /** Índice da coluna onde o valor é desenhado (alinhado à coluna monetária) */
  colIndex: number
  align?: 'left' | 'right'
}

interface ListPdfOptions<T> {
  title: string
  subtitle?: string
  /** [0.0.1345] Opcional no modo BYTES: quem só gera os bytes pode nomear depois */
  filename?: string
  rows: T[]
  columns: ListColumn<T>[]
  rowKey: (row: T, index: number) => string
  /** Acessório opcional desenhado sob o número (ex.: NF na lista da PS) */
  subValue?: (row: T) => string
  /** [0.0.1303] Linhas de somatório (TOTAL CONSOLIDADO) desenhadas após a tabela */
  summaryRows?: ListPdfSummaryRow[]
  /** [0.0.1329] Nota de rodapé (legenda) desenhada após a tabela/somatório */
  footerNote?: string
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
 * Gera o PDF tabular da lista filtrada. Colunas com soma numérica detectável
 * recebem totalizador no rodapé da tabela (padrão dos relatórios do app).
 * [0.0.1303] summaryRows: linhas de somatório (TOTAL CONSOLIDADO) após a tabela.
 */
export async function exportFilteredListToPdf<T>(opts: ListPdfOptions<T>): Promise<void> {
  const pdfBytes = await buildFilteredListPdfBytes(opts)
  triggerDownload(pdfBytes, opts.filename!)
}

/**
 * [0.0.1345] Mesma engine do exportFilteredListToPdf, mas devolve os BYTES puros
 * + nome de arquivo em vez de baixar — usado pelo envio da ficha de compra
 * (compraSendPdf) para anexar EXATAMENTE o mesmo documento do GERAR PDF.
 */
export async function buildFilteredListPdfBytes<T>(opts: ListPdfOptions<T>): Promise<Uint8Array> {
  const doc = new SimplePdfDocument('landscape')
  const marginX = 32
  const contentWidth = doc.pageWidth - marginX * 2
  let currentY = 32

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
      logoObj = await loadImageAsRgbBytes(logoUrl, 120)
    } catch {
      logoObj = null
    }
  }

  const legalName = (companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()
  const headerHeight = 54
  doc.drawRect({
    x: marginX,
    y: currentY,
    width: contentWidth,
    height: headerHeight,
    fillColor: [1, 1, 1],
  })

  // Logo / badge (mesmo padrão do pdfExport)
  if (logoObj) {
    const boxW = 52
    const boxH = 42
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
    doc.drawRect({ x: marginX, y: currentY + 4, width: 38, height: 38, fillColor: COLOR_BLUE })
    doc.drawText({
      text: 'MB',
      x: marginX + 9,
      y: currentY + 28,
      fontSize: 14,
      font: 'F2',
      color: [1, 1, 1],
    })
  }

  const logoW = logoObj ? 60 : 46
  doc.drawText({
    text: legalName.slice(0, 60),
    x: marginX + logoW,
    y: currentY + 16,
    fontSize: 11,
    font: 'F2',
    color: COLOR_DARK,
  })
  doc.drawText({
    text: opts.title.toUpperCase().slice(0, 70),
    x: marginX + logoW,
    y: currentY + 29,
    fontSize: 9,
    font: 'F2',
    color: COLOR_BLUE,
  })
  const metaLine = [
    opts.subtitle ? opts.subtitle.toUpperCase() : '',
    `${opts.rows.length} REGISTRO(S)`,
    `EMITIDO EM ${formatDate2Digits(new Date().toISOString())}`,
  ]
    .filter(Boolean)
    .join('  ·  ')
    .slice(0, 95)
  doc.drawText({
    text: metaLine,
    x: marginX + logoW,
    y: currentY + 41,
    fontSize: 7,
    font: 'F1',
    color: COLOR_MUTED,
  })

  // Caixa do total de registros
  doc.drawRect({
    x: marginX + contentWidth - 96,
    y: currentY + 6,
    width: 92,
    height: 40,
    fillColor: COLOR_BG_LIGHT,
    strokeColor: COLOR_BLUE,
    lineWidth: 1,
  })
  doc.drawText({
    text: 'REGISTROS',
    x: marginX + contentWidth - 88,
    y: currentY + 20,
    fontSize: 7,
    font: 'F2',
    color: COLOR_BLUE,
  })
  doc.drawText({
    text: String(opts.rows.length),
    x: marginX + contentWidth - 88,
    y: currentY + 36,
    fontSize: 12,
    font: 'F2',
    color: COLOR_DARK,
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
  currentY += 14

  // Larguras proporcionais ao espaço disponível
  const totalW = opts.columns.reduce((acc, c) => acc + c.width, 0)
  const scale = contentWidth / totalW
  const colX: { x: number; w: number }[] = []
  let accX = marginX
  for (const c of opts.columns) {
    colX.push({ x: accX, w: c.width * scale })
    accX += c.width * scale
  }

  const drawTableHeader = () => {
    doc.drawRect({
      x: marginX,
      y: currentY,
      width: contentWidth,
      height: 18,
      fillColor: COLOR_BG_LIGHT,
      strokeColor: COLOR_BORDER,
      lineWidth: 0.5,
    })
    opts.columns.forEach((c, i) => {
      doc.drawText({
        text: c.header.slice(0, 40),
        x: colX[i].x + 4,
        y: currentY + 12,
        fontSize: 7.5,
        font: 'F2',
        color: COLOR_DARK,
      })
    })
    currentY += 18
  }

  drawTableHeader()

  // Zebra + paginacao manual
  const bottomLimit = doc.pageHeight - 40
  opts.rows.forEach((row, rIdx) => {
    if (currentY + 20 > bottomLimit) {
      doc.addPage()
      currentY = 36
      drawTableHeader()
    }
    if (rIdx % 2 === 1) {
      doc.drawRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: 17,
        fillColor: [0.965, 0.973, 0.98],
      })
    }
    doc.drawLine({
      x1: marginX,
      y1: currentY + 17,
      x2: marginX + contentWidth,
      y2: currentY + 17,
      color: COLOR_BORDER,
      lineWidth: 0.4,
    })
    opts.columns.forEach((c, i) => {
      const raw = (c.value(row) || '').toUpperCase()
      let text = raw.slice(0, 60)
      // Encolhe para caber na coluna (aproximação por caracteres)
      const maxChars = Math.max(6, Math.floor((colX[i].w - 8) / (7 * 0.5)))
      if (text.length > maxChars) text = `${text.slice(0, maxChars - 1)}…`
      // [0.0.1329] truncamento POR LARGURA REAL (measurePdfText), não por
      // contagem de caracteres — a aproximação antiga deixava texto passar
      // da borda da coluna e trepar no vizinho (CLIENTE → STATUS → UNIDADE).
      const cellMax = colX[i].w - 8
      let safe = text
      while (safe.length > 1 && measurePdfText(safe, 7, false) > cellMax) {
        safe = safe.slice(0, -1)
      }
      if (safe !== text) safe = `${safe.trimEnd()}…`
      doc.drawText({
        text: safe,
        x: colX[i].x + 4,
        y: currentY + 12,
        fontSize: 7,
        font: 'F1',
        color: COLOR_DARK,
      })
      // Linha acessória (ex.: NF abaixo do número — mesmo padrão da lista)
      if (i === 0 && opts.subValue) {
        const sub = (opts.subValue(row) || '').toUpperCase()
        if (sub) {
          doc.drawText({
            text: sub.slice(0, 40),
            x: colX[i].x + 4,
            y: currentY + 21,
            fontSize: 6.5,
            font: 'F2',
            color: COLOR_BLUE,
          })
        }
      }
    })
    currentY += opts.subValue ? 24 : 17
  })

  // [0.0.1303] Somatório (TOTAL CONSOLIDADO): linhas destacadas após a tabela,
  // mesmo padrão do <tfoot> da tela. Quebra página antes se não couber.
  // [0.0.1345] CADA linha de somatório em sua PRÓPRIA faixa de 20pt — antes,
  // todas eram desenhadas na MESMA coordenada Y (uma faixa única de 20pt) e os
  // textos de TOTAL PRODUTOS / TOTAL IPI / TOTAL GERAL ficavam sobrepostos.
  if (opts.summaryRows && opts.summaryRows.length > 0) {
    for (const s of opts.summaryRows) {
      if (currentY + 22 > bottomLimit) {
        doc.addPage()
        currentY = 36
      }
      doc.drawRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: 20,
        fillColor: COLOR_BG_LIGHT,
        strokeColor: COLOR_BLUE,
        lineWidth: 1,
      })
      doc.drawLine({
        x1: marginX,
        y1: currentY + 20,
        x2: marginX + contentWidth,
        y2: currentY + 20,
        color: COLOR_BLUE,
        lineWidth: 1.5,
      })
      const col = colX[Math.min(s.colIndex, colX.length - 1)]
      const isRight = (s.align || 'right') === 'right'
      const labelX = isRight ? marginX + 6 : col.x + 4
      doc.drawText({
        text: s.label.slice(0, 60),
        x: labelX,
        y: currentY + 13,
        fontSize: 8.5,
        font: 'F2',
        color: COLOR_DARK,
      })
      doc.drawText({
        text: s.value.slice(0, 40),
        x: isRight ? col.x + col.w - 6 - s.value.length * 4.2 : col.x + 4,
        y: currentY + 13,
        fontSize: 9,
        font: 'F2',
        color: COLOR_DARK,
      })
      currentY += 20
    }
  }

  // [0.0.1329] Nota de rodapé (legenda, ex.: "M = MATRIZ · F = FILIAL")
  if (opts.footerNote) {
    if (currentY + 14 > bottomLimit) {
      doc.addPage()
      currentY = 36
    }
    doc.drawText({
      text: opts.footerNote.toUpperCase().slice(0, 120),
      x: marginX,
      y: currentY + 10,
      fontSize: 6.5,
      font: 'F1',
      color: COLOR_MUTED,
    })
    currentY += 14
  }

  return doc.buildPdf()
}

/**
 * Impressão do resultado filtrado: abre janela nova com tabela HTML no
 * mesmo estilo dos impressos do app (azul #2070A0, caixa alta, zebra).
 * [0.0.841] agora imprime com a LOGO da empresa (mesma do PDF), vinda do
 * company_profile — aguarda o carregamento da imagem antes do window.print.
 * [0.0.1303] summaryRows: linha de somatório (TOTAL CONSOLIDADO) após a tabela.
 */
export function printFilteredList<T>(opts: {
  title: string
  subtitle?: string
  rows: T[]
  columns: ListColumn<T>[]
  rowKey: (row: T, index: number) => string
  subValue?: (row: T) => string
  summaryRows?: {
    label: string
    value: string
    colSpan?: number
    colSpan2?: number
    colIndex?: number
  }[]
  /** [0.0.1329] Nota de rodapé (legenda) após a tabela */
  footerNote?: string
}): void {
  const esc = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')

  // [0.0.1329] larguras RELATIVAS via <colgroup> (mesmos números do width do
  // PDF) + table-layout fixed: sem isso o navegador distribuía igualmente e
  // textos longos trepavam para a coluna vizinha.
  const totalWidth = opts.columns.reduce((acc, c) => acc + c.width, 0)
  const colgroupHtml = opts.columns
    .map((c) => `<col style="width:${(((c.width || 100) / totalWidth) * 100).toFixed(2)}%" />`)
    .join('')
  const headHtml = opts.columns
    .map((c) => `<th style="text-align:${c.align || 'left'}">${esc(c.header)}</th>`)
    .join('')

  const bodyHtml = opts.rows
    .map(
      (row, rIdx) => `
      <tr class="${rIdx % 2 === 1 ? 'zebra' : ''}">
        ${opts.columns
          .map(
            (c, i) =>
              `<td style="text-align:${c.align || 'left'}"><div class="cell">${
                i === 0 && opts.subValue && opts.subValue(row)
                  ? `${esc((c.value(row) || '').toUpperCase())}<div class="sub">${esc(opts.subValue(row).toUpperCase())}</div>`
                  : esc((c.value(row) || '').toUpperCase())
              }</div></td>`,
          )
          .join('')}
      </tr>`,
    )
    .join('')

  const now = formatDate2Digits(new Date().toISOString())
  const subtitle = opts.subtitle ? esc(opts.subtitle.toUpperCase()) : ''

  // [0.0.841] carrega a logo da empresa (mesma fonte do PDF exportado).
  // A impressão só acontece depois da tentativa (com logo ou sem, nunca trava).
  void (async () => {
    let logoSrc: string | null = null
    let legalName = 'MRT BUSMAR'
    try {
      const profile = await getCompanyProfile()
      logoSrc = getCompanyLogoUrl(profile)
      legalName = (profile?.legal_name || 'MRT BUSMAR').toUpperCase()
    } catch {
      logoSrc = null
    }

    const win = window.open('', '_blank', 'width=1200,height=800')
    if (!win) return
    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head>
  <meta charset="utf-8" />
  <title>${esc(opts.title)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #22301E; margin: 0; }
    .brand { display: flex; align-items: center; gap: 12px; border-bottom: 2px solid #2070A0; padding-bottom: 8px; }
    .brand h1 { font-size: 14px; margin: 0; text-transform: uppercase; }
    .brand h2 { font-size: 11px; margin: 2px 0 0; color: #2070A0; text-transform: uppercase; }
    .brand .meta { font-size: 9px; color: #6E7A68; margin-top: 2px; }
    .count { margin-left: auto; border: 1px solid #2070A0; border-radius: 6px; padding: 6px 12px; text-align: center; }
    .count b { display: block; font-size: 16px; }
    .count span { font-size: 8px; color: #2070A0; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 10px; }
    th { background: #F8FAF7; border: 1px solid #DCE8D6; padding: 6px 6px; font-size: 9px; text-transform: uppercase; }
    td { border: 1px solid #DCE8D6; padding: 5px 6px; vertical-align: top; text-transform: uppercase; }
    tr.zebra td { background: #F6F9FC; }
    /* [0.0.1329] nada trepa: texto quebra dentro da própria célula */
    td .cell { overflow-wrap: anywhere; word-break: break-word; }
    table { table-layout: fixed; }
    .footnote { font-size: 8px; color: #6E7A68; margin-top: 6px; text-transform: uppercase; }
    td .sub { color: #2070A0; font-weight: bold; font-size: 8.5px; margin-top: 2px; }
    tfoot td { background: #F8FAF7; font-weight: bold; border-top: 2px solid #2070A0; color: #1B2A38; }
  </style>
</head>
<body>
  <div class="brand">
    ${logoSrc ? `<img src="${esc(logoSrc)}" alt="Logo" style="max-height:44px;max-width:130px;object-fit:contain;" />` : ''}
    <div>
      <h1>${esc(legalName)}</h1>
      <h2>${esc(opts.title)}</h2>
      <div class="meta">${subtitle ? subtitle + ' &nbsp;·&nbsp; ' : ''}${opts.rows.length} REGISTRO(S) &nbsp;·&nbsp; EMITIDO EM ${now}</div>
    </div>
    <div class="count"><span>REGISTROS</span><b>${opts.rows.length}</b></div>
  </div>
  <table>
    <colgroup>${colgroupHtml}</colgroup>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml || '<tr><td colspan="99">NENHUM REGISTRO ENCONTRADO PELOS FILTROS ATIVOS</td></tr>'}</tbody>
    ${
      opts.summaryRows && opts.summaryRows.length > 0
        ? `<tfoot>${opts.summaryRows
            .map(
              (s) => `
          <tr class="total-row">
            <td colspan="${s.colSpan ?? Math.max(1, opts.columns.length - 1)}" style="text-align:right">${esc(s.label)}</td>
            <td colspan="${s.colSpan2 ?? 1}" style="text-align:right">${esc(s.value)}</td>
          </tr>`,
            )
            .join('')}</tfoot>`
        : ''
    }
  </table>
  ${opts.footerNote ? `<div class="footnote">${esc(opts.footerNote)}</div>` : ''}
</body>
</html>`)
    win.document.close()
    win.focus()
    // Aguarda o paint E o carregamento da logo antes de chamar print
    // (senão a janela sai em branco ou sem a logo)
    const images = Array.from(win.document.images)
    let printed = false
    const doPrint = () => {
      if (printed) return
      printed = true
      try {
        win.focus()
        win.print()
      } catch {
        /* janela pode ter sido fechada pelo usuário */
      }
    }
    if (images.length === 0) {
      setTimeout(doPrint, 300)
      return
    }
    let pending = images.length
    const settle = () => {
      pending -= 1
      if (pending <= 0) doPrint()
    }
    // fallback: imprime mesmo se a imagem demorar/quebrar
    setTimeout(doPrint, 1500)
    images.forEach((img) => {
      if (img.complete) settle()
      else {
        img.onload = settle
        img.onerror = settle
      }
    })
  })()
}

/** Colunas padrão da lista de ORDENS DE SERVIÇO */
export function osListColumns(canViewValues: boolean): ListColumn<ServiceOrderModel>[] {
  const cols: ListColumn<ServiceOrderModel>[] = [
    {
      header: 'Nº OS',
      width: 70,
      value: (o) => formatOrderOfficialNumber(o.number, o.order_seq, o.order_year),
    },
    { header: 'PROPOSTA', width: 80, value: (o) => o.ref_proposal_number || '—' },
    {
      header: 'CLIENTE',
      width: 180,
      value: (o) => o.client_name || o.expand?.client?.name || 'NÃO INFORMADO',
    },
    {
      header: 'DATA',
      width: 60,
      value: (o) => formatDate2Digits(o.issue_date || (o as any).created),
    },
    { header: 'STATUS', width: 95, value: (o) => o.status || 'EM PRODUÇÃO' },
    {
      header: 'RESPONSÁVEL',
      width: 110,
      value: (o) => o.order_responsible || o.responsible || 'NÃO ATRIBUÍDO',
    },
  ]
  if (canViewValues) {
    cols.push({
      header: 'VALOR TOTAL (R$)',
      width: 90,
      align: 'right',
      value: (o) => (o.total ? formatCurrencyBRL(o.total) : 'R$ 0,00'),
    })
  }
  return cols
}

/** Colunas padrão da lista de PROPOSTAS DE SERVIÇO (PS) */
export function psListColumns(canViewValues: boolean): ListColumn<ServiceProposalModel>[] {
  const cols: ListColumn<ServiceProposalModel>[] = [
    {
      header: 'Nº PS',
      width: 70,
      value: (p) => formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year),
    },
    {
      header: 'CLIENTE',
      width: 180,
      value: (p) => p.client_name || p.expand?.client?.name || 'NÃO INFORMADO',
    },
    {
      header: 'DATA',
      width: 60,
      value: (p) => formatDate2Digits(p.issue_date || (p as any).created),
    },
    { header: 'STATUS', width: 110, value: (p) => p.commercial_status || p.status || '—' },
    {
      header: 'VENDEDOR',
      width: 110,
      value: (p) => p.order_responsible || p.responsible || 'NÃO ATRIBUÍDO',
    },
  ]
  if (canViewValues) {
    cols.push({
      header: 'VALOR TOTAL (R$)',
      width: 90,
      align: 'right',
      value: (p) => (p.total ? formatCurrencyBRL(p.total) : 'R$ 0,00'),
    })
  }
  return cols
}
