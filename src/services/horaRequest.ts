import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { NotificationType } from '@/services/notifications'
import { clearRoleDetailedPermissionsCache } from '@/services/rolePermissions'

/**
 * FLUXO DE SOLICITAÇÃO DE HORA (0.0.1080)
 * Solicitação dirigida: o colaborador escolhe um responsável (administrador
 * ou gerência online) e a notificação hora_request sai SOMENTE para ele.
 * A decisão (liberar/não liberar) também é feita pelo sino.
 */

export interface OvertimeTargetOption {
  userId: string
  sellerId?: string
  name: string
  role: string
  isOnline: boolean
}

/** "Hoje" local em YYYY-MM-DD */
export function todayLocalDate(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function isGerenciaOrAdminRole(rawRole?: string): boolean {
  const r = (rawRole || '').trim().toUpperCase()
  if (!r) return false
  // Cargo canônico é GERÊNCIA (não existe "GERENTE" cadastrado)
  if (r === 'GERÊNCIA' || r === 'GERENCIA') return true
  if (r.includes('GERENC')) return true // cobre GERÊNCIA DE..., etc.
  if (r.includes('ADMIN') || r.includes('DIRETOR')) return true
  return false
}

/**
 * Online = registro do ponto de HOJE com ENTRADA e SEM SAÍDA.
 * Proxy decidido na 0.0.1079 (não existe coleção de presença/heartbeat).
 */
export async function getSellerIdsOnlineToday(): Promise<Set<string>> {
  const date = todayLocalDate()
  const online = new Set<string>()
  try {
    const rows = await pb.collection('time_tracking').getFullList<RecordModel>({
      filter: `date >= "${date} 00:00:00" && date <= "${date} 23:59:59"`,
      requestKey: null,
    })
    for (const row of rows) {
      const hasEntry = Boolean(row.entry_1 || row.entry_2)
      const hasExit = Boolean(row.exit_1 || row.exit_2)
      if (hasEntry && !hasExit) {
        online.add(String(row.seller))
      }
    }
  } catch (err) {
    console.warn('Falha ao consultar ponto online de hoje:', err)
  }
  return online
}

/**
 * Lista de administradores/gerência candidatas a receber a solicitação de hora.
 * Ordena ONLINE primeiro; o colaborador escolhe livremente (fallback completo).
 */
export async function listOvertimeTargets(): Promise<OvertimeTargetOption[]> {
  const [sellers, online] = await Promise.all([
    pb.collection('sellers').getFullList<RecordModel>({
      filter: `user_account != ""`,
      expand: 'user_account,department',
      requestKey: null,
    }),
    getSellerIdsOnlineToday(),
  ])

  const options: OvertimeTargetOption[] = []
  for (const s of sellers) {
    const role = String(s.role || '')
    if (!isGerenciaOrAdminRole(role)) continue
    const user = s.expand?.user_account as RecordModel | undefined
    if (!user) continue
    options.push({
      userId: String(user.id),
      sellerId: String(s.id),
      name: String(s.name || user.name || user.email || '').trim(),
      role: role,
      isOnline: online.has(String(s.id)),
    })
  }

  options.sort((a, b) => {
    if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1
    return a.name.localeCompare(b.name, 'pt-BR')
  })
  return options
}

export interface HoraRequestNotificationPayload {
  requestId: string
  sellerName: string
  requestedDate: string
  minutes: number
  reason?: string
}

/** Notificação dirigida SOMENTE ao responsável escolhido (target_user). */
export async function createHoraRequestNotification(
  targetUserId: string,
  payload: HoraRequestNotificationPayload,
): Promise<void> {
  const dateBr = payload.requestedDate?.split('-').reverse().join('/') || payload.requestedDate
  const title = 'SOLICITAÇÃO DE HORA EXTRA'
  const message =
    `COLABORADOR: ${payload.sellerName.toUpperCase()} | DATA: ${dateBr} | ` +
    `MINUTOS: ${payload.minutes} | MOTIVO: ${(payload.reason || '—').toUpperCase()}`
  try {
    await pb.collection('notifications').create({
      title,
      message,
      type: 'hora_request' as NotificationType,
      target_user: targetUserId,
      read: false,
      metadata: {
        overtime_request_id: payload.requestId,
        seller_name: payload.sellerName,
        requested_date: payload.requestedDate,
        minutes: payload.minutes,
        reason: payload.reason || '',
      },
    })
  } catch (err) {
    console.warn('Falha ao criar notificação de solicitação de hora:', err)
  }
}

/** Notificação de resultado para o COLABORADOR solicitante. */
export async function createHoraRequestResultNotification(params: {
  requesterUserId: string
  approved: boolean
  sellerName: string
  requestedDate: string
  minutes: number
  approverName: string
  decisionNotes?: string
}): Promise<void> {
  const dateBr = params.requestedDate?.split('-').reverse().join('/') || params.requestedDate
  const title = params.approved ? 'HORA EXTRA LIBERADA' : 'HORA EXTRA NÃO LIBERADA'
  const message =
    `SOLICITAÇÃO DE ${params.sellerName.toUpperCase()} | DATA: ${dateBr} | MINUTOS: ${params.minutes} | ` +
    `DECISÃO: ${params.approved ? 'LIBERADA' : 'NÃO LIBERADA'} POR ${params.approverName.toUpperCase()}` +
    (params.decisionNotes ? ` | OBSERVAÇÃO: ${params.decisionNotes.toUpperCase()}` : '')
  try {
    await pb.collection('notifications').create({
      title,
      message,
      type: 'hora_request_result' as NotificationType,
      target_user: params.requesterUserId,
      read: false,
      metadata: {
        approved: params.approved,
        seller_name: params.sellerName,
        requested_date: params.requestedDate,
        minutes: params.minutes,
        approver_name: params.approverName,
        decision_notes: params.decisionNotes || '',
      },
    })
  } catch (err) {
    console.warn('Falha ao criar notificação de resultado da hora:', err)
  }
}

/**
 * Permissão granular "LIBERAR HORA": lê can_release_overtime do cargo do usuário.
 * ADMINISTRADOR e DIRETOR sempre podem (padrão do sistema).
 */
export async function canUserReleaseOvertime(
  user: { id: string; email?: string; is_admin?: boolean } | null | undefined,
): Promise<boolean> {
  if (!user) return false
  if (user.is_admin === true) return true
  const email = (user.email || '').trim().toLowerCase()
  try {
    const list = await pb.collection('sellers').getFullList<RecordModel>({
      filter: `email = '${email}' || user_account = '${user.id}'`,
      limit: 1,
      requestKey: null,
    })
    // user.is_admin já foi avaliado acima (narrowing impede repetir a comparação)
    if (list.length === 0) return false
    const seller = list[0]
    const role = String(seller.role || '').toUpperCase()
    if (role.includes('ADMIN') || role.includes('DIRETOR')) return true
    const perms = await pb.collection('role_permissions').getFullList<RecordModel>({
      filter: `role = '${role}' && module_key = 'liberar_hora'`,
      limit: 1,
      requestKey: null,
    })
    return Boolean(perms[0]?.can_release_overtime)
  } catch (err) {
    console.warn('Falha ao avaliar permissão de liberar hora:', err)
    return false
  }
}

/**
 * Registra a decisão do responsável no registro da solicitação e
 * dispara a notificação de resultado ao colaborador solicitante.
 */
export async function decideOvertimeFromBell(params: {
  requestId: string
  approved: boolean
  approverUserId: string
  approverName: string
  approverRole?: string
  decisionNotes?: string
}): Promise<void> {
  const request = await pb.collection('overtime_requests').getOne<RecordModel>(params.requestId)
  const minutes = params.approved
    ? Math.min(60, Math.max(0, Number(request.requested_minutes) || 60))
    : 0

  await pb.collection('overtime_requests').update(params.requestId, {
    status: params.approved ? 'aprovada' : 'rejeitada',
    authorized_minutes: minutes,
    approved_by_name: params.approverName,
    approved_by_role: params.approverRole || 'Gestor Autorizado',
    decision_by_user: params.approverUserId,
    decision_at: new Date().toISOString(),
    decision_notes: params.decisionNotes || '',
  })

  // Notifica o colaborador solicitante (usuário vinculado ao seller)
  try {
    const seller = await pb.collection('sellers').getOne<RecordModel>(String(request.seller), {
      expand: 'user_account',
      requestKey: null,
    })
    const requesterUserId = String(
      (seller.expand?.user_account as RecordModel | undefined)?.id || '',
    )
    if (requesterUserId) {
      await createHoraRequestResultNotification({
        requesterUserId,
        approved: params.approved,
        sellerName: String(seller.name || ''),
        requestedDate: String(request.requested_date || ''),
        minutes,
        approverName: params.approverName,
        decisionNotes: params.decisionNotes,
      })
    }
  } catch (err) {
    console.warn('Falha ao notificar solicitante sobre a decisão:', err)
  }
}

export const LIBERAR_HORA_MODULE_KEY = 'liberar_hora'
export const LIBERAR_HORA_MODULE_NAME = 'LIBERAR HORA EXTRA'

/** Lê o estado atual do toggle "Pode liberar hora extra" de um cargo. */
export async function getRoleCanReleaseOvertime(role: string): Promise<boolean> {
  const normRole = (role || '').toUpperCase()
  if (!normRole) return false
  try {
    const perms = await pb.collection('role_permissions').getFullList<RecordModel>({
      filter: `role = "${normRole}" && module_key = "${LIBERAR_HORA_MODULE_KEY}"`,
      limit: 1,
      requestKey: null,
    })
    return Boolean(perms[0]?.can_release_overtime)
  } catch (err) {
    console.warn('Falha ao ler permissão liberar hora do cargo:', err)
    return false
  }
}

/**
 * Grava o toggle "Pode liberar hora extra" de um cargo em role_permissions
 * (module_key='liberar_hora', campo can_release_overtime) — caminho próprio,
 * fora do saveRolePermission (que grava can_view etc.).
 */
export async function saveRoleCanReleaseOvertime(role: string, canRelease: boolean): Promise<void> {
  const normRole = (role || '').toUpperCase()
  if (!normRole) throw new Error('Cargo inválido')
  clearRoleDetailedPermissionsCache()

  const existing = await pb.collection('role_permissions').getFullList<RecordModel>({
    filter: `role = "${normRole}" && module_key = "${LIBERAR_HORA_MODULE_KEY}"`,
    limit: 1,
    requestKey: null,
  })

  const payload = {
    role: normRole,
    module_key: LIBERAR_HORA_MODULE_KEY,
    module_name: LIBERAR_HORA_MODULE_NAME,
    can_view: false,
    can_release_overtime: canRelease,
  }

  if (existing.length > 0) {
    await pb.collection('role_permissions').update(existing[0].id, payload)
  } else {
    await pb.collection('role_permissions').create(payload)
  }
}

/** Marca a notificação hora_request como lida ao decidir. */
export async function dismissHoraRequestNotification(notificationId: string): Promise<void> {
  try {
    await pb.collection('notifications').update(notificationId, { read: true })
  } catch (err) {
    console.warn('Falha ao arquivar notificação de hora:', err)
  }
}
