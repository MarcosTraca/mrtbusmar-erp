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
  | 'order_viewed'
  | 'credit_request'
  | 'credit_approved'
  | 'credit_rejected'
  | 'credit_analysis_requested'
  | 'credit_analysis_completed'
  | 'credit_release_requested'
  | 'suggestion'
  | 'system'
  | 'maintenance_request'
  | 'hora_request'
  | 'hora_request_result'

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

export interface ProposalApprovalNotificationPayload {
  proposalId: string
  proposalNumber: string
  clientName: string
  total: number
  approvedAt?: string
  status: 'Aprovada' | 'Não Aprovada'
  rejectionReason?: string
  responsibleName?: string
  localExecucao?: string
  orderNumber?: string
  /** [0.0.1150] Regra do criador: usuário destinatário (criador da PS) — sem broadcast */
  targetUserId?: string
}

/**
 * Cria notificação específica de aprovação / não aprovação de proposta
 * SEM DUPLICATAS: verifica se já existe notificação do mesmo tipo para a proposta
 */
export async function createProposalApprovalNotification(
  payload: ProposalApprovalNotificationPayload,
): Promise<NotificationModel | null> {
  const isApproved = payload.status === 'Aprovada'
  const notifType: NotificationType = isApproved ? 'proposal_approved' : 'proposal_rejected'

  try {
    // 1. Previne duplicatas: busca se já existe notificação recente com o mesmo tipo e proposta
    const existing = await pb.collection('notifications').getList<NotificationModel>(1, 1, {
      filter: `service_proposal = '${payload.proposalId}' && type = '${notifType}'`,
      requestKey: null,
    })

    if (existing.items.length > 0) {
      // Já foi gerada notificação para esta aprovação/rejeição
      return existing.items[0]
    }
  } catch (err) {
    console.warn('Verificação de duplicidade de notificação falhou:', err)
  }

  const clientUpper = (payload.clientName || 'CLIENTE NÃO INFORMADO').trim().toUpperCase()
  const propNumUpper = (payload.proposalNumber || '').trim().toUpperCase()
  const dateIso = payload.approvedAt || new Date().toISOString()
  const formattedDate = new Date(dateIso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  let formattedTotal = ''
  try {
    formattedTotal = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(payload.total || 0)
  } catch {
    formattedTotal = `R$ ${(payload.total || 0).toFixed(2)}`
  }

  const title = isApproved
    ? `APROVAÇÃO: ${clientUpper} APROVOU A PROPOSTA ${propNumUpper}`
    : `NÃO APROVADA: ${clientUpper} NÃO APROVOU A PROPOSTA ${propNumUpper}`

  const message = isApproved
    ? `CLIENTE: ${clientUpper} | PROPOSTA: ${propNumUpper} | TOTAL: ${formattedTotal} | DATA: ${formattedDate}`
    : `CLIENTE: ${clientUpper} | PROPOSTA: ${propNumUpper}${
        payload.rejectionReason ? ` | MOTIVO: ${payload.rejectionReason.toUpperCase()}` : ''
      } | DATA: ${formattedDate}`

  // Dispara a criação da notificação com metadados estruturados
  // [0.0.1150] Regra do criador: com targetUserId preenchido a notificação vai SÓ
  // para o criador da PS (regra de visibilidade por target_user já existente no
  // getNotifications); sem o campo, mantém o comportamento de broadcast anterior.
  return await createNotification({
    title,
    message,
    type: notifType,
    service_proposal: payload.proposalId,
    link: `/propostas/${payload.proposalId}`,
    target_user: payload.targetUserId || undefined,
    metadata: {
      clientName: clientUpper,
      proposalNumber: propNumUpper,
      total: payload.total || 0,
      formattedTotal,
      approvedAt: dateIso,
      status: payload.status,
      rejectionReason: payload.rejectionReason,
      responsibleName: payload.responsibleName,
      localExecucao: payload.localExecucao || 'Matriz',
      orderNumber: payload.orderNumber,
      isCommercialFlow: true,
    },
  })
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

  // [0.0.1121] SEM filtro de data (created >=) e SEM expand: a comparação de data
  // explodiu o tempo da consulta (40.3s medidos nos logs de produção) e os expands
  // de proposta/OS/usuário não são usados pelo sino (o card lê só metadata/link).
  // A retenção de 30 dias é aplicada AQUI no cliente, mantendo o mesmo resultado.
  const cutoffMs = Date.now() - 30 * 24 * 60 * 60 * 1000
  const filterString = filters.join(' && ')

  try {
    const list = await pb.collection('notifications').getList<NotificationModel>(1, limit, {
      filter: filterString || undefined,
      sort: '-created',
      fields: '*,service_proposal,service_order,target_user,target_collaborator',
    })
    return list.items.filter((n) => {
      const createdMs = new Date(n.created).getTime()
      return !Number.isFinite(createdMs) || createdMs >= cutoffMs
    })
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
 * [0.0.819] Apaga UMA notificação do sino (ADMIN)
 */
export async function deleteNotification(id: string): Promise<boolean> {
  try {
    await pb.collection('notifications').delete(id)
    return true
  } catch (err) {
    console.warn('Falha ao apagar notificação:', err)
    return false
  }
}

/**
 * [0.0.819] Apaga TODAS as notificações do sino (ADMIN) — ids das notificações carregadas
 */
export async function deleteAllNotifications(ids: string[]): Promise<boolean> {
  try {
    await Promise.all(
      ids.map((id) =>
        pb
          .collection('notifications')
          .delete(id)
          .catch(() => null),
      ),
    )
    return true
  } catch (err) {
    console.warn('Falha ao apagar todas as notificações:', err)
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
