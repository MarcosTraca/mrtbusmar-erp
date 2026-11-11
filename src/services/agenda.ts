import pb from '@/lib/pocketbase/client'
import type { User } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { getUserCanonicalRole } from '@/services/rolePermissions'

export type AgendaEventType = 'reunião' | 'visita' | 'tarefa' | 'outro'
export type AgendaEventStatus = 'agendado' | 'realizado' | 'cancelado'
export type AgendaTargetMode = 'self' | 'departamento' | 'colaborador'

export interface AgendaEvent {
  id: string
  title: string
  description?: string
  event_date: string // YYYY-MM-DD
  start_time: string // HH:mm
  end_time: string // HH:mm
  type: AgendaEventType
  status: AgendaEventStatus
  video_link?: string
  target_mode: AgendaTargetMode
  target_role?: string
  target_users?: string[]
  created_by?: string
  created_by_name?: string
  repeat_weekly?: boolean
  created?: string
  updated?: string
  expand?: {
    created_by?: User
    target_users?: User[]
  }
}

export type AgendaEventFormData = Omit<AgendaEvent, 'id' | 'created' | 'updated' | 'expand'>

export const AGENDA_EVENT_TYPES: {
  value: AgendaEventType
  label: string
  color: string
  badgeBg: string
}[] = [
  {
    value: 'reunião',
    label: 'REUNIÃO',
    color: '#2070A0',
    badgeBg: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  {
    value: 'visita',
    label: 'VISITA',
    color: '#16a34a',
    badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  {
    value: 'tarefa',
    label: 'TAREFA',
    color: '#d97706',
    badgeBg: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  {
    value: 'outro',
    label: 'OUTRO',
    color: '#64748b',
    badgeBg: 'bg-slate-100 text-slate-800 border-slate-300',
  },
]

export const AGENDA_STATUS_OPTIONS: { value: AgendaEventStatus; label: string; badgeBg: string }[] =
  [
    { value: 'agendado', label: 'AGENDADO', badgeBg: 'bg-blue-100 text-blue-800 border-blue-300' },
    {
      value: 'realizado',
      label: 'REALIZADO',
      badgeBg: 'bg-green-100 text-green-800 border-green-300',
    },
    { value: 'cancelado', label: 'CANCELADO', badgeBg: 'bg-red-100 text-red-800 border-red-300' },
  ]

/**
 * Lista todos os eventos da agenda respeitando visibilidade:
 * - Administrador: vê todos os eventos
 * - Colaborador: vê eventos criados por ele, marcados para seu ID (target_users) ou para seu cargo/departamento
 */
export async function listAgendaEvents(currentUser?: User | null): Promise<AgendaEvent[]> {
  try {
    const isAdmin = currentUser ? isUserAdmin(currentUser) : false
    const userId = currentUser?.id || ''

    let filter = ''

    if (!isAdmin && userId) {
      const canonicalRole = currentUser ? await getUserCanonicalRole(currentUser) : ''
      const roleFilter =
        canonicalRole && canonicalRole !== 'ADMINISTRADOR'
          ? ` || (target_mode = 'departamento' && target_role = '${canonicalRole}')`
          : ''

      // Usuário vê se criou, ou se é self dele, ou se está em target_users, ou do departamento dele
      filter = `(created_by = '${userId}' || (target_mode = 'self' && created_by = '${userId}') || target_users ~ '${userId}'${roleFilter})`
    }

    const records = await pb.collection('agenda_events').getFullList<AgendaEvent>({
      filter: filter || undefined,
      sort: 'event_date,start_time',
      expand: 'created_by,target_users',
    })

    return records
  } catch (error) {
    console.error('Erro ao listar eventos da agenda:', error)
    return []
  }
}

/**
 * Cria novo evento da agenda
 */
export async function createAgendaEvent(
  data: AgendaEventFormData,
  currentUser?: User | null,
): Promise<AgendaEvent> {
  const payload: Partial<AgendaEvent> = {
    ...data,
    title: (data.title || '').trim().toUpperCase(),
    description: (data.description || '').trim().toUpperCase(),
    created_by: currentUser?.id,
    created_by_name: currentUser?.name || currentUser?.email || 'COLABORADOR',
  }

  const record = await pb.collection('agenda_events').create<AgendaEvent>(payload)
  return record
}

/**
 * Atualiza um evento existente
 */
export async function updateAgendaEvent(
  id: string,
  data: Partial<AgendaEventFormData>,
): Promise<AgendaEvent> {
  const payload: Partial<AgendaEvent> = {
    ...data,
  }
  if (payload.title) {
    payload.title = payload.title.trim().toUpperCase()
  }
  if (payload.description) {
    payload.description = payload.description.trim().toUpperCase()
  }

  const record = await pb.collection('agenda_events').update<AgendaEvent>(id, payload)
  return record
}

/**
 * Exclui um evento
 */
export async function deleteAgendaEvent(id: string): Promise<boolean> {
  try {
    await pb.collection('agenda_events').delete(id)
    return true
  } catch (error) {
    console.error('Erro ao excluir evento da agenda:', error)
    throw error
  }
}

/**
 * Verifica se um link é de videoconferência suportado (Zoom/Teams/Meet)
 */
export function isValidVideoMeetingLink(url?: string): boolean {
  if (!url) return false
  const lower = url.toLowerCase().trim()
  return (
    lower.includes('zoom.us') ||
    lower.includes('teams.microsoft.com') ||
    lower.includes('meet.google.com') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://')
  )
}

/**
 * Retorna a data de hoje (no fuso local do dispositivo, ex. America/Sao_Paulo)
 * no formato YYYY-MM-DD, sem passar por UTC (toISOString desloca o dia à noite).
 */
export function getLocalTodayStr(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Converte um Date para YYYY-MM-DD usando componentes LOCAIS (não UTC),
 * evitando que o dia avance um a mais após as 21h (fuso -3).
 */
export function toLocalDateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export const getLocalDateString = toLocalDateStr

/**
 * Formata um link caso o usuário não tenha digitado https://
 */
export function normalizeMeetingUrl(url?: string): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`
  }
  return trimmed
}

/**
 * Retorna se o evento está próximo de começar (dentro de 15 minutos ou em andamento)
 */
export function isMeetingImminentOrActive(
  eventDateStr: string,
  startTimeStr: string,
  endTimeStr: string,
): boolean {
  try {
    const [year, month, day] = eventDateStr.split('-').map(Number)
    const [startH, startM] = startTimeStr.split(':').map(Number)
    const [endH, endM] = endTimeStr.split(':').map(Number)

    const now = new Date()
    const start = new Date(year, month - 1, day, startH, startM)
    const end = new Date(year, month - 1, day, endH, endM)

    // 15 minutos antes do início
    const fifteenMinBefore = new Date(start.getTime() - 15 * 60 * 1000)

    return now >= fifteenMinBefore && now <= end
  } catch (_) {
    return false
  }
}
