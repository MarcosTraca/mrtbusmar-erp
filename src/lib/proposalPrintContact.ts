/**
 * proposalPrintContact.ts — [0.0.1055] Contato da linha CONTATO na impressão/PDF
 * da PS aberta pela LISTAGEM de propostas.
 *
 * Deriva o contato do destinatário confirmado no envio (SendRecipientModal) casando
 * o canal do registro `lastSentContact:${id}` (sessionStorage, gravado no
 * handleQuickSend do PropostaForm) com os contatos do cadastro — tolerante a DDI 55
 * (casamento por sufixo de 10+ dígitos, igual ao handleQuickSend). Quando a sessão
 * não tem registro (outro usuário/dispositivo), devolve o contato genérico do
 * cadastro FORMATADO por formatRecipientContactDisplay — nunca mais "(55) 211 - EMAIL".
 */
import type { ServiceProposalModel } from '@/services/serviceProposals'
import type { ClientModel } from '@/services/clients'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { formatRecipientContactDisplay } from '@/lib/recipientUtils'

export interface ProposalPrintContact {
  name: string
  whatsapp?: string
  email?: string
}

/** Só dígitos, sem DDI 55 (mesma regra do handleQuickSend do PropostaForm). */
const stripDdi = (phone: string): string => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length > 11 && digits.startsWith('55')) return digits.slice(2)
  return digits
}

/** Casamento tolerante: igual por sufixo de 10+ dígitos. */
const samePhone = (a: string, b: string): boolean => {
  const da = stripDdi(a)
  const db = stripDdi(b)
  if (!da || !db) return false
  if (da === db) return true
  const min = Math.min(da.length, db.length)
  if (min >= 10 && da.slice(-min) === db.slice(-min)) return true
  return false
}

const sameEmail = (a: string, b: string): boolean =>
  String(a || '')
    .trim()
    .toLowerCase() ===
    String(b || '')
      .trim()
      .toLowerCase() && Boolean(String(a || '').trim())

const sessionStorageKey = (proposalId: string) => `lastSentContact:${proposalId}`

/**
 * Lê o registro do último envio confirmado para a proposta (sessionStorage).
 * Público para o PropostaForm continuar usando a mesma chave.
 */
export function readLastSentContact(proposalId: string): ProposalPrintContact | null {
  try {
    const raw = sessionStorage.getItem(sessionStorageKey(proposalId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed.name === 'string' && parsed.name.trim()
      ? (parsed as ProposalPrintContact)
      : null
  } catch {
    return null
  }
}

/**
 * Contato do impresso da LISTAGEM:
 * 1. Registro do último envio (sessionStorage) casado com o cadastro — nome da
 *    pessoa + canal confirmado (WhatsApp/e-mail);
 * 2. Sem registro: contato genérico do cadastro FORMATADO (DDI removido, máscara).
 */
export function resolveProposalPrintContact(
  proposal: ServiceProposalModel,
  client?: ClientModel | null,
): ProposalPrintContact | null {
  const last = readLastSentContact(proposal.id)
  if (last) {
    const people = collectClientRecipients(client)
    const matched = people.find((p) => {
      const nameMatch = p.name.trim().toLowerCase() === last.name.trim().toLowerCase()
      const emailMatch = Boolean(last.email) && sameEmail(p.email, last.email)
      const phoneMatch =
        Boolean(last.whatsapp) &&
        Boolean(p.whatsapp || p.phone) &&
        (samePhone(p.whatsapp, last.whatsapp) || samePhone(p.phone, last.whatsapp))
      return nameMatch || emailMatch || phoneMatch
    })
    if (matched) {
      return {
        name: matched.name,
        whatsapp: (matched.whatsapp || matched.phone || last.whatsapp || '').trim() || undefined,
        email: (matched.email || last.email || '').trim() || undefined,
      }
    }
    // Registro existe mas não casa com o cadastro: usa o valor confirmado como veio.
    return { name: last.name, whatsapp: last.whatsapp, email: last.email }
  }

  // Fallback: contato genérico do cadastro, formatado (remove DDI 55 e mascara).
  const phone = (client?.phone || client?.whatsapp || '').trim()
  const email = (client?.email || '').trim()
  if (!phone && !email) return null
  return {
    name: '',
    whatsapp: phone ? formatRecipientContactDisplay(phone) : undefined,
    email: email || undefined,
  }
}
