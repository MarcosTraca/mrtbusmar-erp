/**
 * [0.0.1089] Motor compartilhado de IMPRIMIR / GERAR PDF dos relatórios.
 * Replicação fiel do padrão do RelatorioAvaliacaoAtendimento:
 *  - PDF: exportFilteredListToPdf (SimplePdfDocument, folha A4, azul #2070A0)
 *  - Imprimir: janela nova com cabeçalho azul institucional (#2070A0, letra branca),
 *    título do relatório, período filtrado e a tabela como exibida.
 */
import { exportFilteredListToPdf } from '@/lib/listPdfExport'
import { getCompanyProfile, getCompanyLogoUrl } from '@/services/companyProfile'
import { formatDate2Digits } from '@/lib/formatters'

const escHtml = (s: string) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

export interface ReportPrintColumn<T> {
  header: string
  value: (row: T) => string
  align?: 'left' | 'right'
}

export interface ReportPrintSummaryRow {
  label: string
  value: string
  /** Índice da coluna onde o valor é desenhado no PDF (alinhado à coluna monetária) */
  colIndex?: number
}

export interface ReportPrintOptions<T> {
  title: string
  subtitle?: string
  filename: string
  rows: T[]
  columns: ReportPrintColumn<T>[]
  rowKey: (row: T, index: number) => string
  /** [0.0.1303] Linhas de somatório (TOTAL CONSOLIDADO) no PDF e na impressão */
  summaryRows?: ReportPrintSummaryRow[]
}

/** PDF da lista filtrada (mesma engine da Avaliação por Atendimento). */
export async function exportReportToPdf<T>(opts: ReportPrintOptions<T>): Promise<void> {
  await exportFilteredListToPdf<T>({
    title: opts.title,
    subtitle: opts.subtitle,
    filename: opts.filename,
    rows: opts.rows,
    rowKey: opts.rowKey,
    columns: opts.columns.map((c) => ({
      header: c.header,
      width: Math.max(40, c.header.length * 6 + (c.align === 'right' ? 40 : 90)),
      align: c.align,
      value: c.value,
    })),
    // [0.0.1303] somatório (TOTAL CONSOLIDADO) — mesmo total da tela
    summaryRows: opts.summaryRows?.map((s, i) => ({
      label: s.label,
      value: s.value,
      colIndex: s.colIndex ?? opts.columns.length - 1,
      align: opts.columns[s.colIndex ?? opts.columns.length - 1]?.align,
    })),
  })
}

/** Impressão A4 no padrão das folhas do sistema (cabeçalho azul #2070A0). */
export async function printReport<T>(opts: ReportPrintOptions<T>): Promise<void> {
  let logoSrc: string | null = null
  let legalName = 'MRT BUSMAR'
  try {
    const profile = await getCompanyProfile()
    logoSrc = getCompanyLogoUrl(profile)
    legalName = (profile?.legal_name || 'MRT BUSMAR').toUpperCase()
  } catch {
    logoSrc = null
  }

  const headHtml = opts.columns
    .map((c) => `<th style="text-align:${c.align || 'left'}">${escHtml(c.header)}</th>`)
    .join('')

  const bodyHtml = opts.rows
    .map(
      (row, rIdx) => `<tr class="${rIdx % 2 === 1 ? 'zebra' : ''}">
        ${opts.columns
          .map(
            (c) =>
              `<td style="text-align:${c.align || 'left'}">${escHtml(c.value(row) || '—')}</td>`,
          )
          .join('')}
      </tr>`,
    )
    .join('')

  const win = window.open('', '_blank', 'width=1200,height=800')
  if (!win) return
  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR" translate="no">
<head><meta charset="utf-8" /><title>${escHtml(opts.title)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1B2A38; margin: 0; }
  .head { background: #2070A0; color: #fff; padding: 10px 14px; display: flex; align-items: center; gap: 12px; }
  .head img { max-height: 42px; max-width: 130px; object-fit: contain; }
  .head h1 { font-size: 14px; margin: 0; text-transform: uppercase; }
  .head h2 { font-size: 11px; margin: 2px 0 0; text-transform: uppercase; opacity: 0.9; }
  .head .meta { font-size: 9px; opacity: 0.85; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; font-size: 9.5px; margin-top: 10px; }
  th { background: #2070A0; color: #fff; border: 1px solid #1B5A80; padding: 4px 6px; font-size: 9px; text-transform: uppercase; text-align: left; }
  td { border: 1px solid #D6E3EE; padding: 4px 6px; vertical-align: top; text-transform: uppercase; }
  tr.zebra td { background: #F1F7FB; }
  .empty { font-size: 11px; color: #5A6D80; padding: 16px 0; text-align: center; }
</style></head>
<body>
  <div class="head">
    ${logoSrc ? `<img src="${escHtml(logoSrc)}" alt="Logo" />` : ''}
    <div>
      <h1>${escHtml(legalName)}</h1>
      <h2>${escHtml(opts.title)}</h2>
      <div class="meta">${opts.subtitle ? escHtml(opts.subtitle) + ' &nbsp;·&nbsp; ' : ''}${opts.rows.length} REGISTRO(S) &nbsp;·&nbsp; EMITIDO EM ${formatDate2Digits(new Date().toISOString())}</div>
    </div>
  </div>
  ${
    bodyHtml
      ? `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody>${
          opts.summaryRows && opts.summaryRows.length > 0
            ? `<tfoot>${opts.summaryRows
                .map(
                  (s) =>
                    `<tr><td colspan="${opts.columns.length - 1}" style="text-align:right;background:#EBF3F8;font-weight:bold;border-top:2px solid #2070A0;">${escHtml(s.label)}</td>` +
                    `<td style="text-align:right;background:#EBF3F8;font-weight:bold;border-top:2px solid #2070A0;">${escHtml(s.value)}</td></tr>`,
                )
                .join('')}</tfoot>`
            : ''
        }</table>`
      : '<div class="empty">NENHUM REGISTRO ENCONTRADO PELOS FILTROS ATIVOS</div>'
  }
</body></html>`)
  win.document.close()
  win.focus()
  const images = Array.from(win.document.images)
  let printed = false
  const doPrint = () => {
    if (printed) return
    printed = true
    try {
      win.focus()
      win.print()
    } catch {
      /* janela fechada pelo usuário */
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
  setTimeout(doPrint, 1500)
  images.forEach((img) => {
    if (img.complete) settle()
    else {
      img.onload = settle
      img.onerror = settle
    }
  })
}
