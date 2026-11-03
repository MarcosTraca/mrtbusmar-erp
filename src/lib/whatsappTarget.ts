/**
 * HELPERS DE DESTINO DO ENVIO POR WHATSAPP
 * -----------------------------------------
 * Usados por PROPOSTA DE SERVIÇO e ORDEM DE SERVIÇO (formulário e listagem)
 * para descobrir o NÚMERO DE CADASTRO do cliente/contato e decidir se o fluxo
 * de envio pergunta "Nº DE CADASTRO x OUTRO NÚMERO" antes de abrir o WhatsApp.
 */

export interface WhatsAppPhoneSource {
  phone?: string
  whatsapp?: string
  purchase_phone?: string
  purchase_whatsapp?: string
  finance_phone?: string
  finance_whatsapp?: string
}

/** Mantém apenas dígitos (o mesmo formato esperado pelas URLs wa.me) */
export const keepWhatsAppDigits = (raw?: string | null): string => (raw || '').replace(/\D/g, '')

/**
 * NÚMERO DE CADASTRO do cliente: WhatsApp ou telefone dos setores de compras,
 * financeiro/faturamento e principal. Retorna o valor original (com máscara)
 * quando houver dígitos suficientes para uma URL de WhatsApp.
 */
export const getRegisteredWhatsAppNumber = (client?: WhatsAppPhoneSource | null): string => {
  if (!client) return ''
  const candidates: Array<string | undefined> = [
    client.whatsapp,
    client.phone,
    client.purchase_whatsapp,
    client.purchase_phone,
    client.finance_whatsapp,
    client.finance_phone,
  ]
  for (const candidate of candidates) {
    if (keepWhatsAppDigits(candidate).length >= 10) {
      return (candidate || '').trim()
    }
  }
  return ''
}
