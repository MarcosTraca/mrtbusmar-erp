/**
 * HELPERS DE DESTINO DO ENVIO POR WHATSAPP
 * -----------------------------------------
 * Usados por PROPOSTA DE SERVIÇO e ORDEM DE SERVIÇO (formulário e listagem)
 * para descobrir o NÚMERO DE CADASTRO do cliente/contato e decidir se o fluxo
 * de envio pergunta "Nº DE CADASTRO x OUTRO NÚMERO" antes de abrir o WhatsApp.
 *
 * Também centraliza o fluxo de "OUTRO NÚMERO" acordado com o usuário:
 * como não é possível invocar o seletor de contatos interno do WhatsApp Web
 * por link externo, o sistema:
 *   1. Copia o texto da mensagem montada para a área de transferência;
 *   2. Abre https://web.whatsapp.com em nova aba;
 *   3. Exibe toast/aviso em caixa alta informando para escolher o contato e colar.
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

/**
 * Copia texto para a área de transferência usando navigator.clipboard com
 * fallback de textarea + execCommand para navegadores/contextos restritos.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* tenta fallback */
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      textarea.style.top = '-9999px'
      textarea.setAttribute('readonly', '')
      document.body.appendChild(textarea)
      textarea.select()
      const successful = document.execCommand('copy')
      document.body.removeChild(textarea)
      return successful
    }
  } catch {
    /* falha silenciosa */
  }
  return false
}

export const WHATSAPP_WEB_URL = 'https://web.whatsapp.com'

/**
 * Executa o fluxo de envio para "OUTRO NÚMERO":
 * 1. Copia a mensagem montada para a área de transferência;
 * 2. Abre https://web.whatsapp.com em nova aba com noopener;
 * 3. Retorna se a cópia para a área de transferência teve sucesso.
 */
export async function openWhatsAppWebWithCopiedMessage(message: string): Promise<boolean> {
  const copied = await copyTextToClipboard(message)
  if (typeof window !== 'undefined') {
    window.open(WHATSAPP_WEB_URL, '_blank', 'noopener,noreferrer')
  }
  return copied
}
