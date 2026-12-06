import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type TicketPriority = 'Baixa' | 'Média' | 'Alta' | 'Urgente'
export type TicketStatus =
  | 'Aberto'
  | 'Em atendimento'
  | 'Aguardando solicitante'
  | 'Resolvido'
  | 'Fechado'
export type TicketCategory =
  | 'TI/Sistema'
  | 'Manutenção'
  | 'Administrativo'
  | 'Comercial'
  | 'Financeiro'
  | 'Produção'
  | 'Outros'

export type TicketOrigin = 'interno' | 'whatsapp' | 'email' | 'sistema'

export type ReplyType = 'text' | 'audio' | 'file' | 'system' | 'whatsapp_in' | 'whatsapp_out'

export type DeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read'

export function isWebdeskAdminUser(
  user:
    | {
        email?: string
        role?: string
        is_admin?: boolean
      }
    | null
    | undefined,
): boolean {
  if (!user) return false
  const email = (user.email || '').trim().toLowerCase()
  return (
    email === 'marcostraca@icloud.com' ||
    email === 'marcos@mrtbusmar.com.br' ||
    email.includes('admin') ||
    user.role === 'admin' ||
    user.role === 'ADMINISTRADOR' ||
    user.is_admin === true
  )
}

export interface WebdeskTicketModel extends RecordModel {
  ticket_number: string
  ticket_seq?: number
  title: string
  description?: string
  priority: TicketPriority
  category: TicketCategory
  status: TicketStatus
  origin?: TicketOrigin
  whatsapp_contact_phone?: string
  whatsapp_contact_name?: string
  target_type?: 'collaborator' | 'department' | 'group'
  target_collaborator?: string
  target_department?: string
  target_group?: string
  assigned_collaborator?: string
  assigned_user?: string
  assigned_name?: string
  created_by_user?: string
  created_by_name?: string
  created_by_email?: string
  participant_users?: string[]
  updated_by_user?: string
  updated_by_name?: string
  resolved_at?: string
  closed_at?: string
  expand?: {
    target_collaborator?: RecordModel
    target_department?: RecordModel
    target_group?: RecordModel
  }
}

export interface WebdeskReplyModel extends RecordModel {
  ticket: string
  message: string
  author_user?: string
  author_name: string
  author_email?: string
  is_internal_note?: boolean
  status_changed_to?: string
  attachments?: string | string[]
  reply_type?: ReplyType
  message_type?: string
  audio_file?: string
  audio_duration?: number
  quote_reply_id?: string
  quote_author?: string
  quote_message?: string
  reply_to_id?: string
  reply_to_author?: string
  reply_to_text?: string
  is_forwarded?: boolean
  forwarded?: boolean
  forwarded_from?: string
  delivery_status?: DeliveryStatus
  read_at?: string
  origin?: string
}

export interface WebdeskTicketInput {
  title: string
  description?: string
  priority: TicketPriority
  category: TicketCategory
  origin?: TicketOrigin
  whatsapp_contact_phone?: string
  whatsapp_contact_name?: string
  target_type?: 'collaborator' | 'department' | 'group'
  target_collaborator?: string
  target_department?: string
  target_group?: string
  assigned_collaborator?: string
  assigned_user?: string
  assigned_name?: string
  created_by_user?: string
  created_by_name?: string
  created_by_email?: string
  participant_users?: string[]
}

/**
 * [0.0.1128] Regra de privacidade do WebChat: conversa individual é visível
 * somente aos seus participantes (participant_users). Regras:
 * - Administrador: sem filtro, vê todas as conversas.
 * - Conversa legada com participant_users vazio: continua visível para todos
 *   (não somem conversas antigas).
 * - Conversa com participantes gravados: visível só se o usuário estiver na lista.
 * Aplicada em JavaScript (não em filter do PocketBase): relação múltipla vazia
 * não distingue "nunca preenchido" de "preenchido e removido" via filter,
 * e um 400 no filtro esconderia toda a lista.
 */
export function isWebdeskTicketVisibleToUser(
  ticket: Pick<WebdeskTicketModel, 'participant_users' | 'created_by_user' | 'assigned_user'>,
  currentUserId?: string,
  isAdmin = false,
): boolean {
  if (isAdmin) return true
  if (!currentUserId) return true
  const participants = Array.isArray(ticket.participant_users) ? ticket.participant_users : []
  // Legado: sem participantes gravados — mantém a visibilidade de sempre
  if (participants.length === 0) return true
  return participants.includes(currentUserId)
}

export async function getNextTicketNumber(): Promise<{ number: string; seq: number }> {
  try {
    const last = await pb.collection('webdesk_tickets').getList<WebdeskTicketModel>(1, 1, {
      sort: '-ticket_seq',
    })
    const lastSeq = last.items[0]?.ticket_seq || 0
    const nextSeq = lastSeq + 1
    const number = `WD-${String(nextSeq).padStart(4, '0')}`
    return { number, seq: nextSeq }
  } catch (_) {
    return { number: `WD-${Date.now().toString().slice(-4)}`, seq: 1 }
  }
}

export async function getWebdeskTickets(
  filter?: string,
  opts?: { currentUserId?: string; isAdmin?: boolean },
): Promise<WebdeskTicketModel[]> {
  try {
    const isAdmin = opts?.isAdmin ?? false
    const tickets = await pb.collection('webdesk_tickets').getFullList<WebdeskTicketModel>({
      filter: filter || '',
      sort: '-created',
      expand: 'target_collaborator,target_department,target_group',
      requestKey: null,
    })
    // [0.0.1128] Privacidade: conversa individual só aparece para seus participantes
    return tickets.filter((t) => isWebdeskTicketVisibleToUser(t, opts?.currentUserId, isAdmin))
  } catch (err) {
    console.error('Erro ao buscar chamados webdesk:', err)
    return []
  }
}

export async function getWebdeskTicketById(
  id: string,
  opts?: { currentUserId?: string; isAdmin?: boolean },
): Promise<WebdeskTicketModel | null> {
  try {
    const ticket = await pb.collection('webdesk_tickets').getOne<WebdeskTicketModel>(id, {
      expand: 'target_collaborator,target_department,target_group',
    })
    if (!isWebdeskTicketVisibleToUser(ticket, opts?.currentUserId, opts?.isAdmin ?? false)) {
      return null
    }
    return ticket
  } catch (err) {
    console.error('Erro ao buscar chamado:', err)
    return null
  }
}

export async function createWebdeskTicket(input: WebdeskTicketInput): Promise<WebdeskTicketModel> {
  const { number, seq } = await getNextTicketNumber()
  const data: Record<string, any> = {
    ticket_number: number,
    ticket_seq: seq,
    title: input.title,
    description: input.description,
    priority: input.priority,
    category: input.category,
    status: 'Aberto',
    origin: input.origin || 'interno',
    whatsapp_contact_phone: input.whatsapp_contact_phone || '',
    whatsapp_contact_name: input.whatsapp_contact_name || '',
    target_type: input.target_type,
    target_collaborator: input.target_collaborator || null,
    target_department: input.target_department || null,
    target_group: input.target_group || null,
    assigned_collaborator: input.assigned_collaborator || null,
    assigned_user: input.assigned_user || null,
    assigned_name: input.assigned_name || '',
    created_by_user: input.created_by_user || null,
    created_by_name: input.created_by_name || '',
    created_by_email: input.created_by_email || '',
    participant_users: input.participant_users || [],
  }
  return await pb.collection('webdesk_tickets').create<WebdeskTicketModel>(data)
}

export async function updateWebdeskTicket(
  id: string,
  data: Partial<WebdeskTicketModel>,
): Promise<WebdeskTicketModel> {
  return await pb.collection('webdesk_tickets').update<WebdeskTicketModel>(id, data)
}

export async function getTicketReplies(ticketId: string): Promise<WebdeskReplyModel[]> {
  try {
    return await pb.collection('webdesk_replies').getFullList<WebdeskReplyModel>({
      filter: `ticket = '${ticketId}'`,
      sort: 'created',
    })
  } catch (err) {
    console.error('Erro ao buscar respostas do chamado:', err)
    return []
  }
}

export interface AddTicketReplyParams {
  ticket: string
  message: string
  author_name: string
  author_email?: string
  author_user?: string
  status_changed_to?: string
  is_internal_note?: boolean
  reply_type?: ReplyType
  message_type?: string
  audio_duration?: number
  quote_reply_id?: string
  quote_author?: string
  quote_message?: string
  reply_to_id?: string
  reply_to_author?: string
  reply_to_text?: string
  is_forwarded?: boolean
  forwarded?: boolean
  forwarded_from?: string
  delivery_status?: DeliveryStatus
  files?: File[]
  audioFile?: File
}

export async function addTicketReply(data: AddTicketReplyParams): Promise<WebdeskReplyModel> {
  let reply: WebdeskReplyModel
  const deliveryStatus = data.delivery_status || 'delivered'
  const isForwarded =
    typeof data.is_forwarded === 'boolean' ? data.is_forwarded : Boolean(data.forwarded)
  const quoteId = data.quote_reply_id || data.reply_to_id
  const quoteAuthor = data.quote_author || data.reply_to_author
  const quoteText = data.quote_message || data.reply_to_text

  const allFiles = [...(data.files || [])]
  if (data.audioFile) {
    allFiles.push(data.audioFile)
  }

  if (allFiles.length > 0) {
    const formData = new FormData()
    formData.append('ticket', data.ticket)
    formData.append('message', data.message || '')
    formData.append('author_name', data.author_name)
    if (data.author_email) formData.append('author_email', data.author_email)
    if (data.author_user) formData.append('author_user', data.author_user)
    if (data.status_changed_to) formData.append('status_changed_to', data.status_changed_to)
    if (typeof data.is_internal_note === 'boolean') {
      formData.append('is_internal_note', String(data.is_internal_note))
    }
    const rType = data.reply_type || (data.message_type === 'audio' ? 'audio' : 'text')
    formData.append('reply_type', rType)
    if (data.message_type) formData.append('message_type', data.message_type)
    if (data.audio_duration !== undefined) {
      formData.append('audio_duration', String(data.audio_duration))
    }
    if (quoteId) {
      formData.append('quote_reply_id', quoteId)
      formData.append('reply_to_id', quoteId)
    }
    if (quoteAuthor) {
      formData.append('quote_author', quoteAuthor)
      formData.append('reply_to_author', quoteAuthor)
    }
    if (quoteText) {
      formData.append('quote_message', quoteText)
      formData.append('reply_to_text', quoteText)
    }
    formData.append('is_forwarded', String(isForwarded))
    formData.append('forwarded', String(isForwarded))
    if (data.forwarded_from) formData.append('forwarded_from', data.forwarded_from)
    formData.append('delivery_status', deliveryStatus)

    allFiles.forEach((file) => {
      formData.append('attachments', file)
    })
    reply = await pb.collection('webdesk_replies').create<WebdeskReplyModel>(formData)
  } else {
    reply = await pb.collection('webdesk_replies').create<WebdeskReplyModel>({
      ticket: data.ticket,
      message: data.message,
      author_name: data.author_name,
      author_email: data.author_email,
      author_user: data.author_user,
      status_changed_to: data.status_changed_to,
      is_internal_note: data.is_internal_note,
      reply_type: data.reply_type || (data.message_type === 'audio' ? 'audio' : 'text'),
      message_type: data.message_type || data.reply_type || 'text',
      audio_duration: data.audio_duration,
      quote_reply_id: quoteId,
      quote_author: quoteAuthor,
      quote_message: quoteText,
      reply_to_id: quoteId,
      reply_to_author: quoteAuthor,
      reply_to_text: quoteText,
      is_forwarded: isForwarded,
      forwarded: isForwarded,
      forwarded_from: data.forwarded_from,
      delivery_status: deliveryStatus,
    })
  }

  // Atualiza timestamp ou status do ticket
  const updatePayload: Record<string, any> = {
    updated_by_name: data.author_name,
    ...(data.author_user ? { updated_by_user: data.author_user } : {}),
  }
  if (data.status_changed_to) {
    updatePayload.status = data.status_changed_to
    if (data.status_changed_to === 'Resolvido') {
      updatePayload.resolved_at = new Date().toISOString()
    } else if (data.status_changed_to === 'Fechado') {
      updatePayload.closed_at = new Date().toISOString()
    }
  }
  try {
    await pb.collection('webdesk_tickets').update(data.ticket, updatePayload)
  } catch (err) {
    console.error('Erro ao atualizar ticket com status da resposta:', err)
  }
  return reply
}

export function getWebdeskAttachmentUrl(reply: WebdeskReplyModel, filename: string): string {
  if (!reply?.id || !filename) return ''
  try {
    return pb.files.getUrl(reply, filename)
  } catch {
    return `/api/files/webdesk_replies/${reply.id}/${encodeURIComponent(filename)}`
  }
}

export async function getAllRecentReplies(): Promise<WebdeskReplyModel[]> {
  try {
    return await pb.collection('webdesk_replies').getFullList<WebdeskReplyModel>({
      sort: '-created',
      requestKey: null,
    })
  } catch (err) {
    console.error('Erro ao buscar respostas gerais:', err)
    return []
  }
}

export async function markTicketRepliesAsRead(
  ticketId: string,
  currentUserEmail?: string,
  currentUserId?: string,
): Promise<void> {
  try {
    const unread = await pb.collection('webdesk_replies').getFullList<WebdeskReplyModel>({
      filter: `ticket = '${ticketId}' && delivery_status != 'read'`,
      sort: 'created',
      requestKey: null,
    })

    const now = new Date().toISOString()
    for (const item of unread) {
      const isFromMe =
        (currentUserId && item.author_user === currentUserId) ||
        (currentUserEmail &&
          item.author_email &&
          item.author_email.toLowerCase() === currentUserEmail.toLowerCase())
      // Se não foi enviada por mim, marca como lida
      if (!isFromMe) {
        await pb.collection('webdesk_replies').update(item.id, {
          delivery_status: 'read',
          read_at: now,
        })
      }
    }
  } catch (err) {
    console.warn('Erro ao marcar mensagens como lidas:', err)
  }
}

export async function updateTicketReply(
  id: string,
  data: Partial<WebdeskReplyModel>,
): Promise<WebdeskReplyModel> {
  return await pb.collection('webdesk_replies').update<WebdeskReplyModel>(id, data)
}

export async function deleteTicketReply(id: string): Promise<boolean> {
  return await pb.collection('webdesk_replies').delete(id)
}

export interface DeleteSelectedRepliesResult {
  deleted: number
  failed: number
}

/**
 * [0.0.1225] Apaga SOMENTE as mensagens selecionadas (webdesk_replies),
 * preservando as conversas (webdesk_tickets) e as demais mensagens.
 * Mesmo endpoint e mesmo padrão em blocos (chunks) do "apagar tudo":
 * o PocketBase remove fisicamente os anexos gravados em campos de arquivo.
 */
export async function deleteSelectedWebdeskReplies(
  ids: string[],
): Promise<DeleteSelectedRepliesResult> {
  let deleted = 0
  let failed = 0

  const uniqueIds = Array.from(new Set(ids.filter(Boolean)))
  const chunkSize = 20
  for (let i = 0; i < uniqueIds.length; i += chunkSize) {
    const chunk = uniqueIds.slice(i, i + chunkSize)
    await Promise.all(
      chunk.map(async (id) => {
        try {
          await pb.collection('webdesk_replies').delete(id)
          deleted++
        } catch (e) {
          console.warn(`Erro ao excluir mensagem selecionada ${id}:`, e)
          failed++
        }
      }),
    )
  }

  return { deleted, failed }
}

export interface WebdeskStats {
  ticketsCount: number
  repliesCount: number
}

/**
 * Obtém contagem total de conversas (tickets) e mensagens (replies) do webdesk
 */
export async function getWebdeskStats(): Promise<WebdeskStats> {
  try {
    const [ticketsRes, repliesRes] = await Promise.all([
      pb.collection('webdesk_tickets').getList(1, 1),
      pb.collection('webdesk_replies').getList(1, 1),
    ])
    return {
      ticketsCount: ticketsRes.totalItems || 0,
      repliesCount: repliesRes.totalItems || 0,
    }
  } catch (err) {
    console.error('Erro ao obter estatísticas do webdesk:', err)
    return { ticketsCount: 0, repliesCount: 0 }
  }
}

export interface DeleteAllWebdeskResult {
  deletedTickets: number
  deletedReplies: number
}

/**
 * Apaga TODAS as conversas (webdesk_tickets) e mensagens com seus anexos (webdesk_replies).
 * O PocketBase remove automaticamente os arquivos físicos armazenados em campos de arquivo ao deletar os registros.
 */
export async function deleteAllWebdeskConversations(): Promise<DeleteAllWebdeskResult> {
  let deletedReplies = 0
  let deletedTickets = 0

  // 1. Excluir todas as mensagens e anexos em webdesk_replies
  try {
    const allReplies = await pb.collection('webdesk_replies').getFullList<{ id: string }>({
      fields: 'id',
      sort: '-created',
      requestKey: null,
    })

    const chunkSize = 20
    for (let i = 0; i < allReplies.length; i += chunkSize) {
      const chunk = allReplies.slice(i, i + chunkSize)
      await Promise.all(
        chunk.map(async (reply) => {
          try {
            await pb.collection('webdesk_replies').delete(reply.id)
            deletedReplies++
          } catch (e) {
            console.warn(`Erro ao excluir mensagem ${reply.id}:`, e)
          }
        }),
      )
    }
  } catch (err) {
    console.error('Erro ao listar/excluir webdesk_replies:', err)
    throw new Error('Falha ao excluir as mensagens do chat.')
  }

  // 2. Excluir todas as conversas/tickets em webdesk_tickets
  try {
    const allTickets = await pb.collection('webdesk_tickets').getFullList<{ id: string }>({
      fields: 'id',
      sort: '-created',
      requestKey: null,
    })

    const chunkSize = 20
    for (let i = 0; i < allTickets.length; i += chunkSize) {
      const chunk = allTickets.slice(i, i + chunkSize)
      await Promise.all(
        chunk.map(async (ticket) => {
          try {
            await pb.collection('webdesk_tickets').delete(ticket.id)
            deletedTickets++
          } catch (e) {
            console.warn(`Erro ao excluir conversa ${ticket.id}:`, e)
          }
        }),
      )
    }
  } catch (err) {
    console.error('Erro ao listar/excluir webdesk_tickets:', err)
    throw new Error('Falha ao excluir as conversas do chat.')
  }

  return {
    deletedTickets,
    deletedReplies,
  }
}
