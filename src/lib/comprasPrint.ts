/**
 * [0.0.1336] IMPRIMIR / GERAR PDF / WHATSAPP da ficha de COMPRA (/compras).
 * - Impressão e PDF usam o motor dos relatórios (src/lib/reportPrint.ts) →
 *   cabeçalho padrão MRT Busmar (logo + razão social do company_profile,
 *   faixa azul #2070A0) e somatório via summaryRows (padrão 0.0.1303).
 * - Itens: VALOR TOTAL ao lado do VALOR UNIT., IPI por item (% e R$) e
 *   somatório final em três linhas: TOTAL PRODUTOS / TOTAL IPI / TOTAL GERAL.
 *   O campo `valor_total` da compra continua sendo a soma dos produtos
 *   (sem IPI) para não alterar financeiro/patrimônio existentes.
 * - [0.0.1349] WhatsApp/e-mail da LISTAGEM usam o MESMO MODELO CURTO COM LINK
 *   do modal (buildCompraLinkMessage, em compraLinkMessage.ts) — sem texto
 *   corrido de itens/totais.
 */
import {
  printReport,
  exportReportToPdf,
  buildReportPdfBytes,
  type ReportPrintColumn,
  type ReportPrintSummaryRow,
} from '@/lib/reportPrint'
import type { CompraRecord, CompraItem } from '@/services/compras'
import { getCompanyProfile } from '@/services/companyProfile'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
import { formatDate2Digits } from '@/lib/formatters'
import { buildCompraLinkMessage, type CompraColaboradorAssinatura } from '@/lib/compraLinkMessage'
import pb from '@/lib/pocketbase/client'

export const formatBRL = (v?: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0)

/** Valor do IPI (R$) do item — fallback calcula a partir da % quando o item legado só tem `ipi`. */
export function itemIpiValor(it: CompraItem): number {
  if (typeof it.ipi_valor === 'number' && it.ipi_valor > 0) return it.ipi_valor
  const pct = Number(it.ipi) || 0
  if (pct <= 0) return 0
  return Math.round((((Number(it.valor_total) || 0) * pct) / 100) * 100) / 100
}

/** Totais da ficha: produtos (soma dos itens, sem IPI), IPI e geral. */
export function getCompraTotals(record: Pick<CompraRecord, 'itens'>): {
  produtos: number
  ipi: number
  geral: number
} {
  const itens = Array.isArray(record.itens) ? record.itens : []
  const produtos = itens.reduce((acc, it) => acc + (Number(it.valor_total) || 0), 0)
  const ipi = Math.round(itens.reduce((acc, it) => acc + itemIpiValor(it), 0) * 100) / 100
  return {
    produtos: Math.round(produtos * 100) / 100,
    ipi,
    geral: Math.round((produtos + ipi) * 100) / 100,
  }
}

/** Colunas do impresso/PDF/ordem: VALOR TOTAL ao lado do VALOR UNIT. + IPI por item. */
const FICHA_COLUMNS: ReportPrintColumn<CompraItem>[] = [
  { header: 'DESCRIÇÃO', width: 240, value: (it) => it.descricao },
  { header: 'QTD', width: 50, align: 'right', value: (it) => String(it.quantidade ?? '') },
  { header: 'UNID.', width: 45, value: (it) => it.unidade_medida || 'UN' },
  { header: 'VALOR UNIT.', width: 90, align: 'right', value: (it) => formatBRL(it.valor_unitario) },
  { header: 'VALOR TOTAL', width: 100, align: 'right', value: (it) => formatBRL(it.valor_total) },
  {
    header: 'IPI %',
    width: 50,
    align: 'right',
    value: (it) => ((Number(it.ipi) || 0) > 0 ? `${it.ipi}%` : '—'),
  },
  {
    header: 'IPI R$',
    width: 80,
    align: 'right',
    value: (it) => (itemIpiValor(it) > 0 ? formatBRL(itemIpiValor(it)) : '—'),
  },
]

function compraSubtitle(r: CompraRecord): string {
  const parts = [
    `CÓDIGO: ${r.codigo_sequencial || r.id.slice(0, 8)}`,
    `FORNECEDOR: ${r.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'}`,
    `DESTINO: ${r.unidade_destino}${r.setor_destino ? ' / ' + r.setor_destino : ''}`,
    `STATUS: ${r.status}`,
    `SOLICITANTE: ${r.solicitante_nome || '—'}`,
  ]
  if (r.numero_nf) parts.push(`NF: ${r.numero_nf}`)
  return parts.join('  ·  ')
}

function compraSummaryRows(record: CompraRecord): ReportPrintSummaryRow[] {
  const t = getCompraTotals(record)
  // colIndex 4 = VALOR TOTAL · colIndex 6 = IPI R$ (alinha o somatório às colunas monetárias)
  return [
    { label: 'TOTAL PRODUTOS', value: formatBRL(t.produtos), colIndex: 4 },
    { label: 'TOTAL IPI', value: formatBRL(t.ipi), colIndex: 6 },
    { label: 'TOTAL GERAL (PRODUTOS + IPI)', value: formatBRL(t.geral), colIndex: 6 },
  ]
}

function compraFooterNote(r: CompraRecord): string {
  const parts: string[] = []
  if (r.forma_pagamento) parts.push(`FORMA DE PAGAMENTO: ${r.forma_pagamento}`)
  if (r.data_prevista) parts.push(`PREVISÃO DE ENTREGA: ${formatDate2Digits(r.data_prevista)}`)
  if (r.observacoes) parts.push(`OBSERVAÇÕES: ${r.observacoes.slice(0, 300)}`)
  return parts.join('  ·  ')
}

/** Imprime a ficha da compra (janela de impressão, cabeçalho padrão MRT Busmar). */
export async function printCompraFicha(record: CompraRecord): Promise<void> {
  await printReport<CompraItem>(compraFichaPrintOptions(record))
}

/** [0.0.1345] Opções do impresso/PDF da FICHA — ÚNICA fonte dos 3 consumidores
 * (IMPRIMIR e GERAR PDF da listagem/cards e o PDF anexado no envio do modal de
 * edição, via compraSendPdf): o documento do envio é EXATAMENTE o do GERAR PDF. */
export function compraFichaPrintOptions(record: CompraRecord) {
  return {
    title: `FICHA DE COMPRA — ${record.codigo_sequencial || 'CMP'}`,
    subtitle: compraSubtitle(record),
    filename: `COMPRA_${(record.codigo_sequencial || 'CMP').replace(/[^\w-]/g, '')}`,
    rows: Array.isArray(record.itens) ? record.itens : [],
    rowKey: (it: CompraItem, i: number) => it.id || String(i),
    columns: FICHA_COLUMNS,
    summaryRows: compraSummaryRows(record),
    footerNote: compraFooterNote(record),
  }
}

/** Gera o PDF da ficha da compra (mesma engine do cabeçalho azul institucional). */
export async function pdfCompraFicha(record: CompraRecord): Promise<void> {
  await exportReportToPdf<CompraItem>(compraFichaPrintOptions(record))
}

/** [0.0.1345] PDF da ficha da compra como BYTES + nome de arquivo (para anexo
 * no envio do modal de edição) — MESMO documento do GERAR PDF da listagem. */
export async function buildCompraFichaPdfBytes(
  record: CompraRecord,
): Promise<{ bytes: Uint8Array; filename: string }> {
  const opts = compraFichaPrintOptions(record)
  const bytes = await buildReportPdfBytes<CompraItem>(opts)
  return { bytes, filename: `${opts.filename}.pdf` }
}

/** [0.0.1349] Fallback LEGADO (só usado se a montagem do link falhar): corpo
 * longo com itens/totais. Datas com formatDate2Digits — o PocketBase grava
 * "2026-12-15 00:00:00.000Z" com ESPAÇO e split('T') não recorta. */
export async function buildCompraWhatsAppBody(record: CompraRecord): Promise<string> {
  let header = 'MRT BUSMAR'
  try {
    const profile = await getCompanyProfile()
    if (profile?.legal_name) header = profile.legal_name.toUpperCase()
  } catch {
    /* mantém o nome padrão */
  }

  const linha = '━━━━━━━━━━━━━━━━━━━━'
  const itens = Array.isArray(record.itens) ? record.itens : []
  const t = getCompraTotals(record)

  const lines: string[] = []
  lines.push(`*${header}*`)
  lines.push(`_FICHA DE COMPRA ${record.codigo_sequencial || ''}_`)
  lines.push(linha)
  lines.push(`*FORNECEDOR:* ${record.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'}`)
  if (record.fornecedor_cnpj) lines.push(`*CNPJ:* ${record.fornecedor_cnpj}`)
  lines.push(
    `*DESTINO:* ${record.unidade_destino}${record.setor_destino ? ` / ${record.setor_destino}` : ''}`,
  )
  lines.push(`*STATUS:* ${record.status} · *PRIORIDADE:* ${record.prioridade}`)
  lines.push(
    `*SOLICITANTE:* ${record.solicitante_nome || '—'}${
      record.data_solicitacao ? ` · *DATA:* ${formatDate2Digits(record.data_solicitacao)}` : ''
    }`,
  )
  if (record.forma_pagamento) lines.push(`*FORMA DE PAGAMENTO:* ${record.forma_pagamento}`)
  if (record.numero_nf) lines.push(`*NF:* ${record.numero_nf}`)
  lines.push(linha)
  lines.push('*ITENS:*')
  if (itens.length === 0) lines.push('NENHUM ITEM DETALHADO')
  itens.forEach((it, idx) => {
    lines.push(`${idx + 1}) ${it.quantidade} ${it.unidade_medida || 'UN'} — ${it.descricao}`)
    const parts = [`UNIT: ${formatBRL(it.valor_unitario)}`, `TOTAL: ${formatBRL(it.valor_total)}`]
    if ((Number(it.ipi) || 0) > 0) parts.push(`IPI: ${it.ipi}% (${formatBRL(itemIpiValor(it))})`)
    lines.push(`   ${parts.join(' · ')}`)
  })
  lines.push(linha)
  lines.push(`TOTAL PRODUTOS: ${formatBRL(t.produtos)}`)
  lines.push(`TOTAL IPI: ${formatBRL(t.ipi)}`)
  lines.push(`*TOTAL GERAL: ${formatBRL(t.geral)}*`)
  if (record.observacoes) lines.push('', `_${record.observacoes}_`)
  return lines.join('\n')
}

/** Normaliza telefone para wa.me: garante DDI 55 em números de 10/11 dígitos. */
export function normalizeWhatsPhone(raw: string): string {
  let d = String(raw || '').replace(/\D/g, '')
  if (!d) return ''
  if (d.length > 13) d = d.slice(-13)
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) return d
  if (d.length === 10 || d.length === 11) return `55${d}`
  return d
}

/** Extrai o primeiro número de telefone legível de um texto de contato livre. */
export function extractPhoneFromContact(contact: string): string {
  const m = String(contact || '').match(/\(?\d{2}\)?\s?-?\s?\d{4,5}\s?-?\s?\d{4}/)
  return m ? m[0] : ''
}

/**
 * [0.0.1349] Abre o WhatsApp (wa.me) da LISTAGEM com a MESMA mensagem curta
 * com link do modal (fonte única: buildCompraLinkMessage). Se a montagem do
 * link falhar (ex.: compra sem id gravado), cai no corpo legado completo.
 */
export async function openCompraWhatsApp(
  record: CompraRecord,
  phone: string,
  assinatura?: CompraColaboradorAssinatura,
): Promise<boolean> {
  const tel = normalizeWhatsPhone(phone)
  if (!tel) return false
  let body = ''
  try {
    const token = record.share_token || record.id
    body = await buildCompraLinkMessage(record, token, 'whatsapp', assinatura)
  } catch {
    // 0.0.1337: mesmo sanitizador dos envios de PS/OS — nunca deixa URL de logo/backend solta no corpo
    body = sanitizeWhatsAppBody(await buildCompraWhatsAppBody(record))
  }
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(body)}`, '_blank', 'noopener')
  return true
}

/** [0.0.1349] Assinatura (nome + WhatsApp) do colaborador logado pelo authStore. */
export async function getCompraAssinaturaLogado(): Promise<CompraColaboradorAssinatura> {
  const user = pb.authStore?.isValid
    ? (pb.authStore.record as { id?: string; email?: string; name?: string } | null)
    : null
  const { getCompraColaboradorAssinatura } = await import('@/lib/compraLinkMessage')
  return getCompraColaboradorAssinatura(user)
}
