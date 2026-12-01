/**
 * Utilitários de destinatário livre para os envios (WhatsApp × E-mail).
 * Regra da rodada: o destinatário é sempre EDITÁVEL — o número/e-mail do cliente
 * só pré-preenche o campo; o usuário pode digitar qualquer outro.
 */

/** Normaliza um número para o formato internacional do wa.me (DDI 55 opcional na entrada). */
export function normalizeWaNumber(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '')
  if (!digits) return ''
  // Já tem DDI (55 + 10/11 dígitos)
  if (digits.length >= 12 && digits.length <= 13) return digits
  // Sem DDI: assume Brasil (55)
  return digits.length <= 11 ? `55${digits}` : digits
}

/** Validação simples de e-mail (formato). */
export function isValidRecipientEmail(email: string): boolean {
  const trimmed = (email || '').trim()
  if (!trimmed) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
}

/** Validação do número de WhatsApp (com ou sem DDI; 10 a 15 dígitos após normalizar). */
export function isValidWaNumber(raw: string): boolean {
  const norm = normalizeWaNumber(raw)
  return norm.length >= 12 && norm.length <= 15
}

/**
 * Formata um contato do cadastro para o IMPRESSO/PDF ([0.0.1049]): número
 * brasileiro (10/11 dígitos) → máscara (00) 00000-0000; prefixo DDI 55 é
 * removido antes da máscara; +DDI internacional permanece como está.
 */
export function formatRecipientContactDisplay(raw?: string): string {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('+')) return trimmed
  let digits = trimmed.replace(/\D/g, '')
  if (digits.length >= 12 && digits.length <= 13 && digits.startsWith('55')) {
    digits = digits.slice(2)
  }
  if (digits.length <= 2) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`.trim()
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`
}

/**
 * Formata o número para exibição enquanto digita: mantém +DDI quando presente,
 * caso contrário aplica máscara brasileira (00) 00000-0000.
 */
export function formatWaDisplay(raw: string): string {
  const trimmed = (raw || '').trim()
  if (trimmed.startsWith('+')) {
    const digits = trimmed.replace(/\D/g, '')
    return digits ? `+${digits}` : ''
  }
  const digits = trimmed.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`
}
