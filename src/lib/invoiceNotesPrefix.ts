// [0.0.975] Prefixo da Ordem de Compra (card 2) na observação do corpo da NF.
//
// Regra do usuário: na proposta, a observação gravada (invoice_notes — "Observação
// no corpo da nota fiscal") deve começar SEMPRE com o nº da Ordem de Compra
// (OC / PC) cadastrado no card 2, seguido do texto digitado. Se o campo OC
// estiver vazio, a observação sai sem prefixo. O prefixo é regenerado a cada
// salvamento: se o número da OC mudar, o antigo é substituído; nunca duplica.

const PREFIX_RE = /^\s*ORDEM\s+DE\s+COMPRA\s*N[.ºo°]?\s*:?\s*([^\n]*?)(?=\s*(?:;|$)|\s{2,}|$)/i

/** Monta a observação com o prefixo "ORDEM DE COMPRA Nº <oc>;" (idempotente). */
export function composeInvoiceNotesWithPurchaseOrder(
  notes: string | undefined | null,
  purchaseOrder: string | undefined | null,
): string {
  const po = (purchaseOrder || '').trim()
  const raw = (notes || '').replace(/\r\n/g, '\n')

  // Texto digitado SEM o prefixo (remove o que já existir)
  let body = raw
  const m = raw.match(PREFIX_RE)
  if (m) body = raw.slice(m[0].length)
  body = body.replace(/^[\s;]+/, '').replace(/[\s;]+$/, '')

  if (!po) return body // OC vazia: observação sem prefixo

  const prefix = `ORDEM DE COMPRA Nº ${po.toUpperCase()};`
  return body ? `${prefix} ${body}` : prefix
}
