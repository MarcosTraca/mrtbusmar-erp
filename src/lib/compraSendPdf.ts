/**
 * [0.0.1348] ENVIO DA FICHA DE COMPRA como LINK PÚBLICO (WhatsApp/e-mail) —
 * MESMO modelo da PS/OS: mensagem CURTA com saudação ao fornecedor, código
 * CMP-XXXX, ◆ link público da ficha e assinatura do colaborador logado.
 * SEM itens, SEM totais, SEM bloco de dados da ficha no texto — a ficha
 * completa fica na página /compra/:token (abre sem login). Sem PDF anexado:
 * o documento da ficha continua disponível em IMPRIMIR/GERAR PDF da listagem.
 *
 * Entrega reutiliza withdrawalHistorySend.ts (mesmo mecanismo dos envios da
 * PS/OS): WhatsApp via wa.me com o texto na URL; e-mail via composer
 * preferido (EmailClientChoiceModal) com o texto no corpo.
 */
import { openEmailComposer, getPreferredEmailClient } from '@/components/EmailClientChoiceModal'
import type { CompraRecord } from '@/services/compras'
import { ensureCompraShareToken } from '@/lib/compraPublicLink'
import {
  buildCompraWhatsAppLinkMessage,
  buildCompraEmailLinkMessage,
  type CompraColaboradorAssinatura,
} from '@/lib/compraLinkMessage'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
import {
  deliverWithdrawalHistoryWhatsApp,
  type WithdrawalHistorySendResult,
} from '@/lib/withdrawalHistorySend'

export interface CompraSendCopy {
  phone?: string
  email?: string
}

export interface CompraLinkSendOptions {
  channel: 'whatsapp' | 'email'
  phone?: string
  email?: string
  /** Cópias: cada destinatário recebe a MESMA mensagem curta com o MESMO link. */
  copies?: CompraSendCopy[]
  /** Assinatura do colaborador logado (nome + WhatsApp). */
  assinatura: CompraColaboradorAssinatura
}

export interface CompraLinkSendResult {
  channel: 'whatsapp' | 'email'
  token: string
  message: string
  delivery: WithdrawalHistorySendResult['delivery']
  channelOpened: boolean
}

/**
 * Resolve o texto da mensagem: WhatsApp com negrito (*...*), e-mail sem os
 * asteriscos. O token é resolvido por ensureCompraShareToken (idempotente —
 * o MESMO link a cada envio, nunca regenerado). Recebe o ID do registro.
 */
export function compraShortMessageForChannel(
  record: Pick<CompraRecord, 'codigo_sequencial' | 'fornecedor_nome'>,
  token: string,
  assinatura: CompraColaboradorAssinatura,
  channel: 'whatsapp' | 'email',
): string {
  const message =
    channel === 'whatsapp'
      ? buildCompraWhatsAppLinkMessage(record, token, assinatura)
      : buildCompraEmailLinkMessage(record, token, assinatura)
  return channel === 'whatsapp' ? sanitizeWhatsAppBody(message) : message
}

/** Abre o WhatsApp com a mensagem curta do link (wa.me). */
export function openCompraWhatsAppLink(message: string, phone: string): boolean {
  const tel = String(phone || '').replace(/\D/g, '')
  if (!tel) return false
  window.open(`https://wa.me/${tel}?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
  return true
}

/** Abre o composer de e-mail preferido com a mensagem curta no corpo. */
export function openCompraEmailLink(message: string, email: string, subject: string): boolean {
  const to = String(email || '').trim()
  if (!to) return false
  const preferred = getPreferredEmailClient()
  openEmailComposer(preferred || 'desktop', to, subject, message)
  return true
}

/**
 * Envia a ficha de compra por WhatsApp ou e-mail como LINK PÚBLICO — TODOS os
 * destinatários (principal e cópias) recebem a MESMA mensagem com o MESMO link.
 * O canal só é aberto uma vez (destinatário principal); as cópias ficam
 * registradas no resultado para o consumidor exibir/entregar em sequência.
 * `recordId` é o ID da compra JÁ GRAVADA (exigido por ensureCompraShareToken).
 */
export async function deliverCompraLink(
  record: CompraRecord,
  recordId: string,
  options: CompraLinkSendOptions,
): Promise<CompraLinkSendResult> {
  const token = await ensureCompraShareToken(recordId)
  const message = compraShortMessageForChannel(record, token, options.assinatura, options.channel)

  let channelOpened = false
  if (options.channel === 'whatsapp') {
    channelOpened = openCompraWhatsAppLink(message, options.phone || '')
  } else {
    channelOpened = openCompraEmailLink(
      message,
      options.email || '',
      `Ficha de Compra ${record.codigo_sequencial || ''} — MRT Busmar`,
    )
  }

  return {
    channel: options.channel,
    token,
    message,
    delivery: channelOpened ? 'shared' : 'downloaded',
    channelOpened,
  }
}
