/**
 * Normalização de descrições de recebíveis do Financeiro (0.0.715).
 *
 * Problema: os números oficiais já chegam com prefixo ("OS nº 1/26", "PS nº 1/26")
 * e a montagem das descrições adicionava o prefixo de novo, gerando duplicidade:
 *   "Recebimento OS OS nº 1/26 · Ref. PS nº 1/26 · NF 0001 · OS OS nº 1/26"
 *
 * Regras:
 * - buildReceivableDescription: monta a descrição na fonte, SEM prefixo dobrado —
 *   resultado correto: "Recebimento OS nº 1/26 (Parcela 1/2) · Ref. PS nº 1/26".
 * - composeFinanceDocLine: linha exibida no modal de documentos fiscais, sem
 *   repetir NF/OS que já estejam na descrição.
 * - normalizeFinanceDescription: colapsa duplicidades já gravadas no banco
 *   ("OS OS nº" → "OS nº", "PS PS nº" → "PS nº"), para cobrir registros antigos
 *   na exibição. Nunca altera dados: é só apresentação.
 */

/** Escapa caracteres especiais para uso em RegExp. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Colapsa prefixos duplicados de documento em textos já montados:
 * - "Recebimento OS OS nº 1/26"  → "Recebimento OS nº 1/26"
 * - "PS PS nº 3/26"              → "PS nº 3/26"
 * - "Ref. PS PS nº 3/26"         → "Ref. PS nº 3/26"
 */
export function normalizeFinanceDescription(text: string): string {
  if (!text) return text
  // Prefixo dobrado do MESMO documento: "OS OS nº 1/26" → "OS nº 1/26"
  // (o "OS"/"PS" repetido imediatamente antes do número é o prefixo duplicado)
  return text.replace(/\b(OS|PS)\s+(?=\1\s*n?[ºo°]?\s*\d)/gi, '').trim()
}

/** Concatena segmentos com " · ", ignorando vazios e repetidos (case-insensitive). */
function joinSegmentsWithSeparator(segments: (string | undefined | null)[]): string {
  const out: string[] = []
  for (const raw of segments) {
    const seg = (raw || '').trim()
    if (!seg) continue
    if (out.some((s) => s.toLowerCase() === seg.toLowerCase())) continue
    out.push(seg)
  }
  return out.join(' · ')
}

/** Concatena palavras com espaço, ignorando vazios e repetidos (case-insensitive). */
function joinSegmentsWithSpace(segments: (string | undefined | null)[]): string {
  const out: string[] = []
  for (const raw of segments) {
    const seg = (raw || '').trim()
    if (!seg) continue
    if (out.some((s) => s.toLowerCase() === seg.toLowerCase())) continue
    out.push(seg)
  }
  return out.join(' ')
}

export interface BuildReceivableDescriptionOptions {
  /** Prefixo do lançamento (ex.: "Recebimento"). Opcional. */
  prefix?: string
  /** Número oficial da OS — pode vir como "OS nº 1/26" ou "1/26". */
  orderNumber: string
  /** Complemento entre o número e a referência (ex.: "(Parcela 1/2)", "(Sinal 30%)"). */
  suffix?: string
  /** Número oficial da proposta de referência — pode vir como "PS nº 1/26" ou "1/26". */
  refProposalNumber?: string
}

/**
 * Monta a descrição de um recebível SEM duplicar o prefixo do documento:
 * buildReceivableDescription({ orderNumber: 'OS nº 1/26', refProposalNumber: 'PS nº 1/26' })
 *   → "Recebimento OS nº 1/26 · Ref. PS nº 1/26"
 * O número da OS já é gravado como badge oficial ("OS nº X/YY") — nunca "OS OS nº X/YY".
 */
export function buildReceivableDescription(opts: BuildReceivableDescriptionOptions): string {
  const prefix = (opts.prefix || '').trim()
  const order = normalizeFinanceDescription((opts.orderNumber || '').trim())
  const suffix = (opts.suffix || '').trim()
  const ref = (opts.refProposalNumber || '').trim()

  const head = joinSegmentsWithSpace([prefix, order, suffix])
  const segments: string[] = []
  if (head) segments.push(head)
  if (ref) {
    const refSeg = `Ref. ${ref}`
    // Só entra se a proposta ainda não foi citada no cabeçalho
    if (!head.toLowerCase().includes(ref.toLowerCase())) segments.push(refSeg)
  }

  return normalizeFinanceDescription(joinSegmentsWithSeparator(segments))
}

/**
 * Linha de descrição exibida no modal de documentos fiscais (Enviar NF / XML / Boleto):
 * junta descrição + NF + OS sem repetir o que já está citado.
 * composeFinanceDocLine('Recebimento OS nº 1/26 · Ref. PS nº 1/26', '0001', 'OS nº 1/26')
 *   → "Recebimento OS nº 1/26 · Ref. PS nº 1/26 · NF 0001"
 */
export function composeFinanceDocLine(
  description?: string,
  invoiceNumber?: string,
  orderNumber?: string,
): string {
  const base = normalizeFinanceDescription((description || '').trim())
  const segments: string[] = base ? [base] : []

  const nf = (invoiceNumber || '').trim()
  if (nf && !new RegExp(`\\bNF\\s*n?[ºo°]?\\s*${escapeRegExp(nf)}\\b`, 'i').test(base)) {
    segments.push(`NF ${nf}`)
  }

  const order = normalizeFinanceDescription((orderNumber || '').trim())
  if (order) {
    // Já citado na descrição (ex.: "Recebimento OS nº 1/26 ...")? Não repete.
    const m = order.match(/(\d+)\s*\/\s*(\d+)/)
    const alreadyQuoted = m
      ? new RegExp(
          `\\b(?:OS|PS)\\s*n?[ºo°]?\\s*${escapeRegExp(m[1])}\\s*\\/\\s*${escapeRegExp(m[2])}\\b`,
          'i',
        ).test(base)
      : base.toLowerCase().includes(order.toLowerCase())
    if (!alreadyQuoted) segments.push(order)
  }

  return joinSegmentsWithSeparator(segments)
}
