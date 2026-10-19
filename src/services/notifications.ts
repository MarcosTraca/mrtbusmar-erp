import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type NotificationType =
  | 'proposal_viewed'
  | 'proposal_rated'
  | 'proposal_approved'
  | 'proposal_rejected'
  | 'proposal_sent_whatsapp'
  | 'proposal_sent_email'
  | 'order_sent_whatsapp'
  | 'order_sent_email'
  | 'credit_request'
  | 'credit_approved'
  | 'credit_rejected'
  | 'credit_analysis_requested'
  | 'credit_analysis_completed'
  | 'credit_release_requested'
  | 'system'

export interface NotificationModel extends RecordModel {
  title: string
  message: string
  type: NotificationType
  target_user?: string
  target_collaborator?: string
  service_proposal?: string
  service_order?: string
  link?: string
  read?: boolean
  metadata?: Record<string, any>
  created: string
  updated: string
  expand?: {
    target_user?: { id: string; name: string; email: string }
    target_collaborator?: { id: string; name: string; email: string }
    service_proposal?: { id: string; number: string; total: number }
    service_order?: { id: string; number: string; total: number }
  }
}

export interface CreateNotificationInput {
  title: string
  message: string
  type: NotificationType
  target_user?: string
  target_collaborator?: string
  service_proposal?: string
  service_order?: string
  link?: string
  metadata?: Record<string, any>
}

/**
 * Busca as notificações relevantes para o usuário atual (ou colaborador vinculado)
 */
export async function getNotifications(params?: {
  userId?: string
  collaboratorId?: string
  limit?: number
}): Promise<NotificationModel[]> {
  const limit = params?.limit || 30
  const filters: string[] = []

  if (params?.userId && params?.collaboratorId) {
    filters.push(
      `(target_user = '${params.userId}' || target_collaborator = '${params.collaboratorId}' || (target_user = '' && target_collaborator = ''))`,
    )
  } else if (params?.userId) {
    filters.push(
      `(target_user = '${params.userId}' || (target_user = '' && target_collaborator = ''))`,
    )
  } else if (params?.collaboratorId) {
    filters.push(
      `(target_collaborator = '${params.collaboratorId}' || (target_user = '' && target_collaborator = ''))`,
    )
  }

  // Retenção de 30 dias: filtra notificações criadas nos últimos 30 dias
  const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  filters.push(`created >= '${thirtyDaysAgoIso}'`)

  const filterString = filters.join(' && ')

  try {
    const list = await pb.collection('notifications').getList<NotificationModel>(1, limit, {
      filter: filterString || undefined,
      sort: '-created',
      expand: 'service_proposal,service_order,target_user,target_collaborator',
    })
    return list.items
  } catch (err) {
    console.warn('Erro ao buscar notificações:', err)
    return []
  }
}

/**
 * Cria uma nova notificação direcionada ao responsável
 */
export async function createNotification(
  input: CreateNotificationInput,
): Promise<NotificationModel | null> {
  try {
    return await pb.collection('notifications').create<NotificationModel>({
      ...input,
      read: false,
    })
  } catch (err) {
    console.warn('Falha ao criar notificação:', err)
    return null
  }
}

/**
 * Marca notificação individual como lida
 */
export async function markNotificationAsRead(id: string): Promise<boolean> {
  try {
    await pb.collection('notifications').update(id, { read: true })
    return true
  } catch (err) {
    console.warn('Falha ao marcar notificação como lida:', err)
    return false
  }
}

/**
 * Marca todas as notificações do usuário como lidas
 */
export async function markAllNotificationsAsRead(ids: string[]): Promise<boolean> {
  try {
    await Promise.all(
      ids.map((id) =>
        pb
          .collection('notifications')
          .update(id, { read: true })
          .catch(() => null),
      ),
    )

    // Limpeza de retenção: remove notificações antigas com mais de 30 dias
    try {
      const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
      const expired = await pb.collection('notifications').getFullList<NotificationModel>({
        filter: `created < '${thirtyDaysAgoIso}'`,
        requestKey: null,
      })
      if (expired.length > 0) {
        await Promise.all(
          expired.map((e) =>
            pb
              .collection('notifications')
              .delete(e.id)
              .catch(() => null),
          ),
        )
      }
    } catch (cleanErr) {
      console.warn('Aviso na limpeza de retenção do sino:', cleanErr)
    }

    return true
  } catch (err) {
    console.warn('Falha ao marcar notificações como lidas:', err)
    return false
  }
}
