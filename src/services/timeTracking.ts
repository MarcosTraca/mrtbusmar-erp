import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import { isUserAdmin } from '@/services/menuPermissions'

/**
 * Detecta privilégios de ADMINISTRADOR a partir do registro de autenticação do PocketBase.
 * Usado nos services para o bypass total do perfil administrador (padrão 0.0.610).
 */
export function isUserAdminRecord(model: RecordModel | null | undefined): boolean {
  if (!model) return false
  if (isUserAdmin(model as never)) return true
  return model.is_admin === true
}

/**
 * Monta o filtro de período do ponto (mesma semântica usada nas consultas de time_tracking).
 */
function buildTimeTrackingFilter(sellerId: string, startDate?: string, endDate?: string): string {
  const filters: string[] = [`seller = "${sellerId}"`]
  if (startDate) {
    filters.push(`date >= "${startDate} 00:00:00"`)
  }
  if (endDate) {
    filters.push(`date <= "${endDate} 23:59:59"`)
  }
  return filters.join(' && ')
}

export interface TimeTrackingModel extends RecordModel {
  seller: string
  date: string // "YYYY-MM-DD"
  entry_1?: string // "08:00"
  exit_1?: string // "12:00"
  entry_2?: string // "13:00"
  exit_2?: string // "17:00"
  entry_3?: string // hora extra entrada
  exit_3?: string // hora extra saída
  total_worked_minutes?: number
  overtime_minutes?: number
  delay_minutes?: number
  is_day_off?: boolean
  is_absent?: boolean
  notes?: string
  lunch_extended_min?: number
  unidade?: 'MATRIZ' | 'FILIAL'
  source?: string
  last_event?: string
  last_event_time?: string
  expand?: {
    seller?: RecordModel
  }
}

export interface OvertimeRequestModel extends RecordModel {
  seller: string
  requested_date: string // "YYYY-MM-DD"
  requested_minutes: number // até 60 min
  authorized_minutes?: number // até 60 min
  reason?: string
  status: 'pendente' | 'aprovada' | 'rejeitada'
  approved_by_name?: string
  approved_by_role?: string
  decision_at?: string
  decision_notes?: string
  expand?: {
    seller?: RecordModel
  }
}

/**
 * Converte "HH:MM" em minutos do dia.
 */
export function timeStringToMinutes(timeStr?: string): number | null {
  if (!timeStr || !timeStr.includes(':')) return null
  const [h, m] = timeStr.split(':').map(Number)
  if (isNaN(h) || isNaN(m)) return null
  return h * 60 + m
}

/**
 * Converte minutos em formato "Xh YYm" ou "HH:MM".
 */
export function minutesToDisplay(minutes?: number | null): string {
  if (minutes === null || minutes === undefined || isNaN(minutes)) return '0h 00m'
  const isNegative = minutes < 0
  const abs = Math.abs(minutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `${isNegative ? '-' : ''}${h}h ${String(m).padStart(2, '0')}m`
}

/**
 * Calcula total trabalhado no dia a partir dos pares de horários.
 */
export function calculateDayWorkedMinutes(record: {
  entry_1?: string
  exit_1?: string
  entry_2?: string
  exit_2?: string
  entry_3?: string
  exit_3?: string
}): number {
  let total = 0

  const p1_start = timeStringToMinutes(record.entry_1)
  const p1_end = timeStringToMinutes(record.exit_1)
  if (p1_start !== null && p1_end !== null && p1_end > p1_start) {
    total += p1_end - p1_start
  }

  const p2_start = timeStringToMinutes(record.entry_2)
  const p2_end = timeStringToMinutes(record.exit_2)
  if (p2_start !== null && p2_end !== null && p2_end > p2_start) {
    total += p2_end - p2_start
  }

  const p3_start = timeStringToMinutes(record.entry_3)
  const p3_end = timeStringToMinutes(record.exit_3)
  if (p3_start !== null && p3_end !== null && p3_end > p3_start) {
    total += p3_end - p3_start
  }

  return total
}

export async function getTimeTrackingEntries(params: {
  sellerId: string
  startDate?: string // "YYYY-MM-01"
  endDate?: string // "YYYY-MM-31"
  userUnidade?: string // MATRIZ | FILIAL | null (se fornecido ou se não admin, filtra por unidade)
  isAdmin?: boolean
}): Promise<TimeTrackingModel[]> {
  const isAdm = params.isAdmin || isUserAdminRecord(pb.authStore.model)
  if (isAdm) {
    // ADMINISTRADOR: bypass total — ignora isolamento de unidade
    return await pb.collection('time_tracking').getFullList<TimeTrackingModel>({
      filter: buildTimeTrackingFilter(params.sellerId, params.startDate, params.endDate),
      sort: 'date',
    })
  }
  const filters: string[] = [`seller = "${params.sellerId}"`]
  if (params.startDate) {
    filters.push(`date >= "${params.startDate} 00:00:00"`)
  }
  if (params.endDate) {
    filters.push(`date <= "${params.endDate} 23:59:59"`)
  }

  // Isolamento de unidade: admin vê ambas; não-admin filtra pela sua unidade (fallback MATRIZ)
  if (!isAdm) {
    let targetUnidade = (params.userUnidade || '').toUpperCase()
    if (!targetUnidade && pb.authStore.model) {
      targetUnidade = String((pb.authStore.model as any).unidade || '').toUpperCase()
    }
    const u = targetUnidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'
    filters.push(`unidade = "${u}"`)
  }

  return await pb.collection('time_tracking').getFullList<TimeTrackingModel>({
    filter: filters.join(' && '),
    sort: 'date',
  })
}

export async function getAllTimeTrackingForMonth(
  monthStr: string,
  options?: { userUnidade?: string; isAdmin?: boolean },
): Promise<TimeTrackingModel[]> {
  // monthStr: "YYYY-MM"
  const isAdm = options?.isAdmin || isUserAdminRecord(pb.authStore.model)
  const start = `${monthStr}-01 00:00:00`
  const end = `${monthStr}-31 23:59:59`
  const filters: string[] = [`date >= "${start}" && date <= "${end}"`]

  // Isolamento de unidade: admin vê ambas; não-admin filtra pela sua unidade (fallback MATRIZ)
  if (!isAdm) {
    let targetUnidade = (options?.userUnidade || '').toUpperCase()
    if (!targetUnidade && pb.authStore.model) {
      targetUnidade = String((pb.authStore.model as any).unidade || '').toUpperCase()
    }
    const u = targetUnidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'
    filters.push(`unidade = "${u}"`)
  }

  return await pb.collection('time_tracking').getFullList<TimeTrackingModel>({
    filter: filters.join(' && '),
    sort: 'date',
    expand: 'seller,seller.department',
  })
}

export async function upsertTimeTracking(
  data: Partial<TimeTrackingModel> & { seller: string; date: string },
): Promise<TimeTrackingModel> {
  const dateStr = data.date.substring(0, 10)
  const existing = await pb.collection('time_tracking').getFullList<TimeTrackingModel>({
    filter: `seller = "${data.seller}" && date ~ "${dateStr}"`,
    limit: 1,
  })

  // Recalcula total de minutos se os campos foram passados
  const totalWorked = calculateDayWorkedMinutes(data)
  const payload = {
    ...data,
    total_worked_minutes: totalWorked,
  }

  if (existing.length > 0) {
    return await pb.collection('time_tracking').update<TimeTrackingModel>(existing[0].id, payload)
  }

  return await pb.collection('time_tracking').create<TimeTrackingModel>(payload)
}

export async function deleteTimeTracking(id: string): Promise<boolean> {
  return await pb.collection('time_tracking').delete(id)
}

export interface KioskColaboradorItem {
  id: string
  name: string
  role: string
  department: string
  unidade: 'MATRIZ' | 'FILIAL'
  hasPin: boolean
  pontoPorPin: boolean
  allowed_start?: string
  allowed_end?: string
  lunch_start?: string
  lunch_end?: string
  today?: {
    id: string
    entry_1?: string
    exit_1?: string
    entry_2?: string
    exit_2?: string
    unidade?: string
    last_event?: string
    last_event_time?: string
  } | null
}

export interface KioskColaboradoresResponse {
  success: boolean
  unidade: 'MATRIZ' | 'FILIAL'
  date: string
  serverTime: string
  colaboradores: KioskColaboradorItem[]
}

export async function getKioskColaboradores(
  unidade: 'MATRIZ' | 'FILIAL' = 'MATRIZ',
): Promise<KioskColaboradoresResponse> {
  const url = `${pb.baseUrl}/backend/v1/mrt/kiosk-colaboradores?unidade=${encodeURIComponent(unidade)}`
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`FALHA AO CARREGAR COLABORADORES DO QUIOSQUE (STATUS ${res.status})`)
  }
  return await res.json()
}

export interface KioskRegistrarPontoResult {
  success: boolean
  event: 'ENTRADA' | 'SAIDA_ALMOCO' | 'VOLTA_ALMOCO' | 'SAIDA'
  eventLabel: string
  time: string
  collabName: string
  unidade: 'MATRIZ' | 'FILIAL'
  message: string
  today: {
    id: string
    entry_1?: string
    exit_1?: string
    entry_2?: string
    exit_2?: string
    total_worked_minutes?: number
    unidade?: string
    last_event?: string
    last_event_time?: string
  }
}

/**
 * PONTO AUTOMÁTICO NO LOGIN (0.0.605+): chama o endpoint login-registrar-ponto
 * com o token do usuário autenticado — o colaborador é identificado pelo e-mail
 * do login (sem PIN) e as MESMAS regras do quiosque são aplicadas no servidor.
 * Silencioso por design: qualquer falha/recusa só é logada no console.
 */
export async function registrarPontoLogin(): Promise<void> {
  try {
    const token = pb.authStore.token
    if (!token) return
    const url = `${pb.baseUrl}/backend/v1/mrt/login-registrar-ponto`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token,
      },
      body: JSON.stringify({}),
    })
    const data = await res.json().catch(() => null)
    if (res.ok && data?.registered) {
      console.info(
        `[PONTO LOGIN] ${String(data.eventLabel || data.event || 'REGISTRO')} às ${String(data.time || '')}`,
      )
    } else if (!res.ok) {
      console.info(`[PONTO LOGIN] Ponto não registrado (${res.status}).`)
    }
  } catch (err) {
    console.info('[PONTO LOGIN] Ponto automático indisponível.', err)
  }
}

/**
 * SAÍDA AUTOMÁTICA NO LOGOUT (0.0.824): dispara o endpoint logout-registrar-ponto
 * ANTES do redirect. Como signOut() é síncrono e vários contextos redirecionam com
 * window.location.href logo em seguida (o que cancelaria um fetch comum em voo),
 * a requisição usa fetch com keepalive:true — o navegador a conclui mesmo após o
 * descarregamento da página — e, se o keepalive falhar, cai para navigator
 * .sendBeacon com o token no CORPO (beacon não envia headers; o hook aceita
 * body.token). Fire-and-forget: nunca bloqueia nem derruba o logout.
 */
export function registrarPontoLogout(): void {
  try {
    const token = pb.authStore.token
    if (!token) return
    const url = `${pb.baseUrl}/backend/v1/mrt/logout-registrar-ponto`
    const payload = JSON.stringify({ token })

    try {
      const res = fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token,
        },
        body: payload,
        keepalive: true,
      })
      // Log best-effort quando a resposta chegar (não bloqueia o logout)
      void res
        .then((r) => r.json().catch(() => null))
        .then((data) => {
          if (data?.registered) {
            console.info(
              `[PONTO LOGOUT] ${String(data.eventLabel || data.event || 'SAÍDA')} às ${String(data.time || '')}`,
            )
          }
        })
        .catch(() => {})
    } catch {
      // Fallback: sendBeacon com o token no corpo (o hook resolve auth por body.token)
      try {
        if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
          const blob = new Blob([payload], { type: 'application/json' })
          navigator.sendBeacon(url, blob)
        }
      } catch {
        /* silencioso: saída automática é best-effort */
      }
    }
  } catch (err) {
    console.info('[PONTO LOGOUT] Saída automática indisponível.', err)
  }
}

export async function registrarPontoKiosk(params: {
  sellerId: string
  pin: string
  kioskUnidade: 'MATRIZ' | 'FILIAL'
}): Promise<KioskRegistrarPontoResult> {
  const url = `${pb.baseUrl}/backend/v1/mrt/kiosk-registrar-ponto`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })

  let data: any = null
  try {
    data = await res.json()
  } catch (_) {
    data = null
  }

  if (!res.ok) {
    const errorMsg = data?.message || `FALHA AO REGISTRAR PONTO (STATUS ${res.status})`
    const err: any = new Error(String(errorMsg).toUpperCase())
    if (data?.remainingMinutes) err.remainingMinutes = data.remainingMinutes
    if (data?.exactReturnTime) err.exactReturnTime = data.exactReturnTime
    throw err
  }

  return data
}

// HORAS EXTRAS: Solicitação e Autorização (máx 60 min)
export async function getOvertimeRequests(params?: {
  sellerId?: string
  status?: 'pendente' | 'aprovada' | 'rejeitada'
  date?: string
}): Promise<OvertimeRequestModel[]> {
  const filters: string[] = []
  if (params?.sellerId) {
    filters.push(`seller = "${params.sellerId}"`)
  }
  if (params?.status) {
    filters.push(`status = "${params.status}"`)
  }
  if (params?.date) {
    filters.push(`requested_date ~ "${params.date}"`)
  }

  return await pb.collection('overtime_requests').getFullList<OvertimeRequestModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: '-created',
    expand: 'seller,seller.department',
  })
}

export async function createOvertimeRequest(data: {
  sellerId: string
  date: string
  minutes: number
  reason?: string
}): Promise<OvertimeRequestModel> {
  const boundedMinutes = Math.min(60, Math.max(1, data.minutes))
  return await pb.collection('overtime_requests').create<OvertimeRequestModel>({
    seller: data.sellerId,
    requested_date: data.date,
    requested_minutes: boundedMinutes,
    reason: data.reason || 'Necessidade operacional / continuidade de serviço',
    status: 'pendente',
  })
}

export async function decideOvertimeRequest(params: {
  requestId: string
  status: 'aprovada' | 'rejeitada'
  authorizedMinutes?: number
  approverName: string
  approverRole?: string
  decisionNotes?: string
}): Promise<OvertimeRequestModel> {
  const minutes =
    params.status === 'aprovada' ? Math.min(60, Math.max(0, params.authorizedMinutes ?? 60)) : 0

  return await pb.collection('overtime_requests').update<OvertimeRequestModel>(params.requestId, {
    status: params.status,
    authorized_minutes: minutes,
    approved_by_name: params.approverName,
    approved_by_role: params.approverRole || 'Gestor Autorizado',
    decision_at: new Date().toISOString(),
    decision_notes: params.decisionNotes || '',
  })
}
