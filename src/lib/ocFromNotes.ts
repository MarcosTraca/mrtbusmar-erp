// Parser do nº da Ordem de Compra (OC/PC) a partir da observação do corpo da NF.
// Contexto 0.0.1368: a OS antiga nasceu ANTES da correção do payload do GERAR OS
// (0.0.1366) — nasceu com purchase_order_number vazio e a OC (ex.: 4553161016) só
// existe na PS de origem. Como o relatório de OS não pode regravar a OS (a coleção
// só muda via fluxo próprio), a OC dessas OS antigas sai do texto de invoice_notes,
// onde o prefixo "ORDEM DE COMPRA Nº <oc>;" já é gravado automaticamente pelo
// composeInvoiceNotesWithPurchaseOrder (0.0.975, src/lib/invoiceNotesPrefix.ts).
// Extração apenar para EXIBIÇÃO (relatório) — nunca grava nada.
const OC_PREFIX_RE = /ORDEM\s+DE\s+COMPRA\s*N[.ºo°]?\s*:?\s*([^;\n]+)/i

/** Extrai o nº da OC do prefixo "ORDEM DE COMPRA Nº X;" de invoice_notes (ou ''). */
export function extractPurchaseOrderFromNotes(notes: string | undefined | null): string {
  const raw = String(notes || '')
  if (!raw) return ''
  const m = raw.match(OC_PREFIX_RE)
  if (!m) return ''
  const value = m[1]
    .replace(/\s{2,}/g, ' ')
    .replace(/[\s,;.]+$/, '')
    .trim()
  // guarda: texto muito longo é prosa, não um nº de OC
  return value.length > 0 && value.length <= 40 ? value : ''
}
