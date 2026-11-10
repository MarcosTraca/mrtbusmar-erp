import { buildWhatsAppLink } from '@/services/whatsappLines'
import type { WebdeskTicketModel, WebdeskReplyModel } from '@/services/webdesk'
import { createWebdeskTicket, addTicketReply } from '@/services/webdesk'

export interface WhatsAppImportParams {
  senderName: string
  senderPhone: string
  message: string
  departmentId?: string
  collaboratorId?: string
  priority?: 'Baixa' | 'Média' | 'Alta' | 'Urgente'
  category?:
    | 'Comercial'
    | 'TI/Sistema'
    | 'Manutenção'
    | 'Administrativo'
    | 'Financeiro'
    | 'Produção'
    | 'Outros'
  createdByName?: string
  createdByEmail?: string
}

/**
 * Cria um atendimento no Webdesk a partir de uma mensagem recebida via WhatsApp.
 */
export async function convertWhatsAppMessageToTicket(
  params: WhatsAppImportParams,
): Promise<{ ticket: WebdeskTicketModel; reply: WebdeskReplyModel }> {
  const cleanPhone = (params.senderPhone || '').replace(/\D/g, '')
  const contactName = (params.senderName || 'Cliente WhatsApp').trim()
  const snippet = (params.message || '').slice(0, 50).trim()
  const title = `WhatsApp: ${contactName} - ${snippet ? `"${snippet}..."` : 'Nova Mensagem'}`

  const ticket = await createWebdeskTicket({
    title,
    description: `Atendimento iniciado via WhatsApp por ${contactName} (${params.senderPhone}).\n\nMensagem inicial:\n${params.message}`,
    priority: params.priority || 'Média',
    category: params.category || 'Comercial',
    origin: 'whatsapp',
    whatsapp_contact_name: contactName,
    whatsapp_contact_phone: cleanPhone,
    target_type: params.collaboratorId
      ? 'collaborator'
      : params.departmentId
        ? 'department'
        : undefined,
    target_collaborator: params.collaboratorId,
    target_department: params.departmentId,
    created_by_name: params.createdByName || `WhatsApp: ${contactName}`,
    created_by_email: params.createdByEmail || '',
  })

  // Adiciona a primeira mensagem na conversa
  const reply = await addTicketReply({
    ticket: ticket.id,
    message: params.message,
    author_name: contactName,
    author_email: '',
    reply_type: 'whatsapp_in',
    delivery_status: 'delivered',
  })

  return { ticket, reply }
}

/**
 * Monta o texto de uma mensagem ou de toda a conversa para envio no WhatsApp
 */
export function formatConversationForWhatsApp(
  ticket: WebdeskTicketModel,
  replies: WebdeskReplyModel[],
  singleReply?: WebdeskReplyModel,
): string {
  if (singleReply) {
    const isAudio = singleReply.reply_type === 'audio'
    const audioNote = isAudio ? ' [Áudio gravado no Webdesk]' : ''
    return `*MRT BUSMAR - Atendimento ${ticket.ticket_number}*\n\n_${singleReply.author_name}_:${audioNote}\n${singleReply.message}`
  }

  const lines: string[] = []
  lines.push(`*MRT BUSMAR - Atendimento ${ticket.ticket_number}*`)
  lines.push(`*Assunto:* ${ticket.title}`)
  lines.push(`*Status:* ${ticket.status}`)
  lines.push('-----------------------------')

  const lastReplies = replies.slice(-8)
  for (const r of lastReplies) {
    const isAudio = r.reply_type === 'audio'
    const audioTag = isAudio ? ' [Áudio]' : ''
    lines.push(`*${r.author_name}*${audioTag}: ${r.message || '(anexo)'}`)
  }

  lines.push('-----------------------------')
  lines.push(`_Enviado via Webdesk MRT Busmar_`)
  return lines.join('\n')
}

/**
 * Abre o WhatsApp via deep-link wa.me com a mensagem formatada para o número do contato
 */
export function sendToWhatsApp(
  recipientPhone: string,
  ticket: WebdeskTicketModel,
  replies: WebdeskReplyModel[],
  singleReply?: WebdeskReplyModel,
): string {
  const text = formatConversationForWhatsApp(ticket, replies, singleReply)
  const url = buildWhatsAppLink(recipientPhone, text)
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
  return url
}
