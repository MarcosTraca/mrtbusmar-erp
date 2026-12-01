/**
 * cadastroPrintContact.ts — [0.0.1059] Contato do CADASTRO para a linha CONTATO
 * da folha (impressão HTML e PDF da PS e da OS).
 *
 * Problema corrigido: cadastros com telefone inválido/truncado (ex.: "(55) 211" —
 * DDI+DDD sem número) eram impressos cru, porque os fallbacks usam
 * `client.phone || client.whatsapp` e o primeiro valor presente sempre vencia.
 *
 * Regra: um telefone só entra se for ÚTIL (>= 8 dígitos após remover DDI 55).
 * Prioridade: whatsapp → phone → primeiro telefone das listas de pessoas
 * (company/purchase/finance contacts) → departamentos. Saída sempre pela
 * máscara de formatRecipientContactDisplay ("(21) 96946-9764"), nunca truncada.
 */
import type { ClientModel } from '@/services/clients'
import { parseClientContactList } from '@/services/clients'
import { formatRecipientContactDisplay } from '@/lib/recipientUtils'

const clean = (v?: string) => String(v || '').trim()

/**
 * Dígitos do telefone sem DDI 55 (55 + 10/11 dígitos). Ex.: "(55) 211" → "211"
 * (3 dígitos → inútil); "(21) 96946-9764" → "21969469764" (11 → útil).
 */
export function stripDdi55(raw?: string): string {
  let digits = clean(raw).replace(/\D/g, '')
  if (digits.length >= 12 && digits.length <= 13 && digits.startsWith('55')) {
    digits = digits.slice(2)
  }
  return digits
}

/** Telefone "útil": tem ao menos 8 dígitos além do DDI (não é lixo tipo "(55) 211"). */
export function isUsablePhone(raw?: string): boolean {
  const digits = stripDdi55(raw)
  return digits.length >= 8
}

/**
 * Escolhe o melhor telefone do cadastro e devolve já MASCARADO para a folha
 * ("(21) 96946-9764") — ou '' quando não há telefone útil. Nunca devolve um
 * contato truncado: valor inútil é descartado em favor do próximo da fila.
 */
export function getCadastroPrintPhone(client?: ClientModel | null): string {
  if (!client) return ''
  const candidates = [
    client.whatsapp,
    client.phone,
    ...parseClientContactList(client.company_contacts).map((c) => c.whatsapp || c.phone),
    ...parseClientContactList(client.finance_contacts).map((c) => c.whatsapp || c.phone),
    ...parseClientContactList(client.purchase_contacts).map((c) => c.whatsapp || c.phone),
    client.finance_whatsapp,
    client.finance_phone,
    client.purchase_whatsapp,
    client.purchase_phone,
  ]
  for (const cand of candidates) {
    if (isUsablePhone(cand)) return formatRecipientContactDisplay(clean(cand))
  }
  return ''
}

/** E-mail do cadastro para a linha CONTATO (o comum, senão o de NF/finanças). */
export function getCadastroPrintEmail(client?: ClientModel | null): string {
  if (!client) return ''
  const candidates = [
    client.email,
    ...parseClientContactList(client.company_contacts).map((c) => c.email),
    ...parseClientContactList(client.finance_contacts).map((c) => c.email || c.invoice_email),
    client.invoice_email,
    client.finance_email,
  ]
  return candidates.map(clean).find(Boolean) || ''
}

export interface CadastroPrintContact {
  phone: string
  email: string
}

/** Par telefone + e-mail do cadastro, prontos para a linha CONTATO da folha. */
export function getCadastroPrintContact(client?: ClientModel | null): CadastroPrintContact {
  return {
    phone: getCadastroPrintPhone(client),
    email: getCadastroPrintEmail(client),
  }
}

/**
 * Linha CONTATO da folha a partir do contato do CADASTRO: "NOME — (21) ... — EMAIL",
 * ou apenas um dos dois.
 */
export function buildCadastroContactLine(contact: CadastroPrintContact, name?: string): string {
  const cleanName = clean(name)
  const parts: string[] = []
  if (cleanName) parts.push(cleanName)
  if (contact.phone) parts.push(contact.phone)
  if (contact.email) parts.push(contact.email)
  return parts.join(' — ')
}

/**
 * Contato do cadastro no formato ProposalPrintContact (nome vazio = sem pessoa
 * confirmada no envio): telefone filtrado/mascarado + e-mail. Usado pelos
 * fallbacks de impressão/PDF da PS (listagem e form) — nunca imprime lixo tipo
 * "(55) 211".
 */
export function resolveCadastroPrintContact(client?: ClientModel | null) {
  const contact = getCadastroPrintContact(client)
  if (!contact.phone && !contact.email) return null
  return {
    name: '',
    whatsapp: contact.phone || undefined,
    email: contact.email || undefined,
  }
}
