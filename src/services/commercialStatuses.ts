import pb from '@/lib/pocketbase/client'

export interface CommercialStatusModel {
  id: string
  name: string
  color?: string
  description?: string
  order?: number
  active?: boolean
  created?: string
  updated?: string
}

export type CommercialStatusInput = Partial<CommercialStatusModel>

/**
 * 7 Status Comerciais Canônicos oficiais do projeto MRT Busmar:
 * Em Digitação, Enviada, Visualizada (antiga "Lida"), Aprovada, Não Aprovada, Vencida, Cancelada
 */
export const CANONICAL_COMMERCIAL_STATUSES = [
  'Em Digitação',
  'Enviada',
  'Visualizada',
  'Aprovada',
  'Não Aprovada',
  'Vencida',
  'Cancelada',
] as const

export type CanonicalCommercialStatus = (typeof CANONICAL_COMMERCIAL_STATUSES)[number]

/**
 * Normaliza qualquer valor antigo/variante para o nome canônico correspondente:
 * - "Aprovado" -> "Aprovada"
 * - "Não Aprovado" / "Recusada" / "Recusado" -> "Não Aprovada"
 * - "Em Elaboração" -> "Em Digitação"
 * - "Enviada aguardando aprovação" -> "Enviada"
 * - "Vencido" -> "Vencida"
 * - "Cancelado" -> "Cancelada"
 */
export function normalizeCommercialStatusName(raw?: string | null): string {
  if (!raw || !raw.trim()) return 'Em Digitação'
  const trimmed = raw.trim()
  const lower = trimmed.toLowerCase()

  if (lower === 'aprovado' || lower === 'aprovada' || lower === 'aceita') {
    return 'Aprovada'
  }
  if (
    lower === 'não aprovado' ||
    lower === 'não aprovada' ||
    lower === 'nao aprovado' ||
    lower === 'nao aprovada' ||
    lower === 'recusada' ||
    lower === 'recusado'
  ) {
    return 'Não Aprovada'
  }
  if (
    lower === 'em elaboração' ||
    lower === 'em elaboracao' ||
    lower === 'em digitação' ||
    lower === 'em digitacao' ||
    lower === 'rascunho'
  ) {
    return 'Em Digitação'
  }
  if (
    lower === 'enviada aguardando aprovação' ||
    lower === 'enviada aguardando aprovacao' ||
    lower === 'enviada'
  ) {
    return 'Enviada'
  }
  if (lower === 'lida' || lower === 'lido' || lower === 'visualizada' || lower === 'visualizado') {
    return 'Visualizada'
  }
  if (lower === 'vencido' || lower === 'vencida') {
    return 'Vencida'
  }
  if (lower === 'cancelado' || lower === 'cancelada') {
    return 'Cancelada'
  }

  return trimmed
}

export const COMMERCIAL_STATUS_PALETTE: Record<
  string,
  {
    bg: string
    border: string
    text: string
    hex: string
    solidBg: string
    solidText: string
    badgeClass: string
    selectClass: string
  }
> = {
  'em digitação': {
    bg: '#F1F5F9',
    border: '#475569',
    text: '#475569',
    hex: '#64748B',
    solidBg: '#64748B',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#64748B] text-white border-[#475569] font-bold',
    selectClass: 'bg-slate-50 border-slate-300 text-slate-800',
  },
  'em elaboração': {
    bg: '#F1F5F9',
    border: '#475569',
    text: '#475569',
    hex: '#64748B',
    solidBg: '#64748B',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#64748B] text-white border-[#475569] font-bold',
    selectClass: 'bg-slate-50 border-slate-300 text-slate-800',
  },
  enviada: {
    bg: '#EFF6FF',
    border: '#1D4ED8',
    text: '#1D4ED8',
    hex: '#2563EB',
    solidBg: '#2563EB',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#2563EB] text-white border-[#1D4ED8] font-bold',
    selectClass: 'bg-blue-50 border-blue-300 text-blue-900',
  },
  'enviada aguardando aprovação': {
    bg: '#EFF6FF',
    border: '#1D4ED8',
    text: '#1D4ED8',
    hex: '#2563EB',
    solidBg: '#2563EB',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#2563EB] text-white border-[#1D4ED8] font-bold',
    selectClass: 'bg-blue-50 border-blue-300 text-blue-900',
  },
  visualizada: {
    bg: '#EEF2FF',
    border: '#4338CA',
    text: '#4338CA',
    hex: '#6366F1',
    solidBg: '#6366F1',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#6366F1] text-white border-[#4338CA] font-bold',
    selectClass: 'bg-indigo-50 border-indigo-300 text-indigo-900',
  },
  lida: {
    bg: '#EEF2FF',
    border: '#4338CA',
    text: '#4338CA',
    hex: '#6366F1',
    solidBg: '#6366F1',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#6366F1] text-white border-[#4338CA] font-bold',
    selectClass: 'bg-indigo-50 border-indigo-300 text-indigo-900',
  },
  aprovada: {
    bg: '#ECFDF5',
    border: '#15803D',
    text: '#15803D',
    hex: '#16A34A',
    solidBg: '#16A34A',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#16A34A] text-white border-[#15803D] font-bold',
    selectClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  },
  aprovado: {
    bg: '#ECFDF5',
    border: '#15803D',
    text: '#15803D',
    hex: '#16A34A',
    solidBg: '#16A34A',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#16A34A] text-white border-[#15803D] font-bold',
    selectClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  },
  'não aprovada': {
    bg: '#FEF2F2',
    border: '#B91C1C',
    text: '#B91C1C',
    hex: '#DC2626',
    solidBg: '#DC2626',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#DC2626] text-white border-[#B91C1C] font-bold',
    selectClass: 'bg-red-50 border-red-300 text-red-900',
  },
  'não aprovado': {
    bg: '#FEF2F2',
    border: '#B91C1C',
    text: '#B91C1C',
    hex: '#DC2626',
    solidBg: '#DC2626',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#DC2626] text-white border-[#B91C1C] font-bold',
    selectClass: 'bg-red-50 border-red-300 text-red-900',
  },
  recusada: {
    bg: '#FEF2F2',
    border: '#B91C1C',
    text: '#B91C1C',
    hex: '#DC2626',
    solidBg: '#DC2626',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#DC2626] text-white border-[#B91C1C] font-bold',
    selectClass: 'bg-red-50 border-red-300 text-red-900',
  },
  vencida: {
    bg: '#FFFBEB',
    border: '#B45309',
    text: '#B45309',
    hex: '#D97706',
    solidBg: '#D97706',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#D97706] text-white border-[#B45309] font-bold animate-pulse-subtle',
    selectClass: 'bg-amber-50 border-amber-300 text-amber-900',
  },
  cancelada: {
    bg: '#F4F4F5',
    border: '#3F3F46',
    text: '#52525B',
    hex: '#52525B',
    solidBg: '#52525B',
    solidText: '#FFFFFF',
    badgeClass: 'bg-[#52525B] text-white border-[#3F3F46] line-through font-bold',
    selectClass: 'bg-zinc-100 border-zinc-400 text-zinc-900',
  },
}

/**
 * Calcula quantidade de dias úteis entre duas datas (segunda a sexta-feira).
 */
export function countBusinessDays(startDate: Date, endDate: Date): number {
  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return 0
  if (startDate > endDate) return 0

  let count = 0
  const cur = new Date(startDate)
  // Normaliza horas
  cur.setHours(0, 0, 0, 0)
  const target = new Date(endDate)
  target.setHours(0, 0, 0, 0)

  // Começa no dia seguinte ao início
  cur.setDate(cur.getDate() + 1)

  while (cur <= target) {
    const dayOfWeek = cur.getDay() // 0 = Domingo, 6 = Sábado
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++
    }
    cur.setDate(cur.getDate() + 1)
  }

  return count
}

/**
 * Verifica se a proposta é considerada "Vencida" (passou mais de 5 dias úteis sem interação após envio).
 */
export function isProposalExpiredBusinessDays(proposal: {
  status?: string
  commercial_status?: string
  client_response?: string
  updated?: string
  created?: string
  issue_date?: string
  notes?: string
}): { isExpired: boolean; businessDaysPassed: number } {
  const commStatus = (proposal.commercial_status || '').trim().toLowerCase()
  const operStatus = (proposal.status || '').trim().toLowerCase()
  const response = (proposal.client_response || '').trim().toLowerCase()

  // Se já foi aprovada, recusada, cancelada ou tem resposta formal, NÃO é vencida
  if (
    commStatus.startsWith('aprovad') ||
    commStatus.startsWith('não aprovad') ||
    commStatus === 'recusada' ||
    commStatus === 'cancelada' ||
    operStatus === 'aceita' ||
    operStatus === 'recusada' ||
    operStatus === 'cancelada' ||
    response === 'aprovado' ||
    response === 'não aprovado'
  ) {
    return { isExpired: false, businessDaysPassed: 0 }
  }

  // Só verifica expiração se estiver em "enviada", "visualizada", "enviada aguardando aprovação" ou aguardando
  const isWaiting =
    commStatus.includes('enviad') ||
    commStatus.includes('lida') ||
    commStatus.includes('visualizada') ||
    commStatus.includes('aguardando') ||
    operStatus === 'enviada'

  if (!isWaiting) {
    return { isExpired: false, businessDaysPassed: 0 }
  }

  // Tenta extrair a data do último envio a partir das notas ou do registro updated/created
  let lastSentDate: Date | null = null
  if (proposal.notes && proposal.notes.includes('[Último Envio:')) {
    const match = proposal.notes.match(/\[Último Envio:\s*([^\]]+)\]/)
    if (match && match[1]) {
      const parsed = new Date(match[1])
      if (!isNaN(parsed.getTime())) {
        lastSentDate = parsed
      }
    }
  }

  if (!lastSentDate) {
    if (proposal.updated) {
      lastSentDate = new Date(proposal.updated)
    } else if (proposal.created) {
      lastSentDate = new Date(proposal.created)
    } else if (proposal.issue_date) {
      lastSentDate = new Date(proposal.issue_date)
    }
  }

  if (!lastSentDate || isNaN(lastSentDate.getTime())) {
    return { isExpired: false, businessDaysPassed: 0 }
  }

  const now = new Date()
  const businessDays = countBusinessDays(lastSentDate, now)

  return {
    isExpired: businessDays > 5,
    businessDaysPassed: businessDays,
  }
}

/**
 * Retorna o status comercial resolvido (considerando Vencida se ultrapassou 5 dias úteis sem retorno).
 */
export function resolveCommercialStatus(proposal: {
  status?: string
  commercial_status?: string
  client_response?: string
  updated?: string
  created?: string
  issue_date?: string
  notes?: string
}): string {
  const current = normalizeCommercialStatusName(proposal.commercial_status || 'Em Digitação')

  const { isExpired } = isProposalExpiredBusinessDays(proposal)
  if (isExpired) {
    return 'Vencida'
  }
  return current
}

/**
 * Retorna estilos e classes visuais do status comercial.
 */
export function getCommercialStatusStyle(statusName?: string): {
  bg: string
  border: string
  text: string
  hex: string
  solidBg: string
  solidText: string
  badgeClass: string
  selectClass: string
} {
  const clean = (statusName || '').trim().toLowerCase()
  if (COMMERCIAL_STATUS_PALETTE[clean]) {
    return COMMERCIAL_STATUS_PALETTE[clean]
  }

  // Fallbacks por prefixo / palavra-chave
  if (clean.startsWith('aprovad')) {
    return COMMERCIAL_STATUS_PALETTE['aprovado']
  }
  if (clean.startsWith('não aprovad') || clean.includes('recusad')) {
    return COMMERCIAL_STATUS_PALETTE['não aprovado']
  }
  if (clean.includes('vencid')) {
    return COMMERCIAL_STATUS_PALETTE['vencida']
  }
  if (clean.includes('lida') || clean.includes('visualizada')) {
    return COMMERCIAL_STATUS_PALETTE['visualizada']
  }
  if (clean.includes('enviad') || clean.includes('aguardando')) {
    return COMMERCIAL_STATUS_PALETTE['enviada']
  }
  if (clean.includes('cancelad')) {
    return COMMERCIAL_STATUS_PALETTE['cancelada']
  }

  return COMMERCIAL_STATUS_PALETTE['em digitação']
}

/**
 * Verifica de forma segura se o status comercial representa APROVADO.
 * NUNCA confunde "Enviada aguardando aprovação" com Aprovado.
 */
export function isApprovedCommercialStatus(statusName?: string): boolean {
  if (!statusName) return false
  const s = statusName.trim().toLowerCase()
  // Não pode conter "aguardando" ou "enviad"
  if (s.includes('aguardando') || s.includes('enviad')) return false
  return s.startsWith('aprovad') || s === 'aprovada' || s === 'aprovado'
}

/**
 * Verifica se o status comercial é um status terminal que não deve ser rebaixado automaticamente
 * por envio ou impressão (Aprovado, Recusada, Não Aprovado, Cancelada).
 */
export function isFinalCommercialStatus(statusName?: string): boolean {
  if (!statusName) return false
  const s = statusName.trim().toLowerCase()
  if (isApprovedCommercialStatus(s)) return true
  if (s.startsWith('não aprovad') || s === 'recusada' || s.startsWith('recusad')) return true
  if (s.startsWith('cancelad')) return true
  return false
}

export async function getCommercialStatuses(search?: string): Promise<CommercialStatusModel[]> {
  const options: Record<string, any> = {
    sort: 'order',
  }
  if (search && search.trim()) {
    options.filter = `name ~ "${search.trim()}" || description ~ "${search.trim()}"`
  }
  const list = await pb
    .collection('commercial_statuses')
    .getFullList<CommercialStatusModel>(options)

  // Filtra e deduplica em memória contra registros legados não canônicos ("Aprovado", "Não Aprovado", "Recusada")
  // Garantindo que a lista sempre reflita apenas os 7 status canônicos
  const seen = new Set<string>()
  const sanitized: CommercialStatusModel[] = []

  for (const item of list) {
    const canonical = normalizeCommercialStatusName(item.name)
    // Se o item tiver nome exatamente legado já mapeado e o canônico já está na lista ou é outro, unifica
    if (
      [
        'Aprovado',
        'Não Aprovado',
        'Recusada',
        'Em Elaboração',
        'Enviada aguardando aprovação',
      ].includes(item.name)
    ) {
      continue
    }
    if (!seen.has(canonical.toLowerCase())) {
      seen.add(canonical.toLowerCase())
      sanitized.push({
        ...item,
        name: canonical,
      })
    }
  }

  return sanitized.length > 0 ? sanitized : list
}

export async function getCommercialStatusById(id: string): Promise<CommercialStatusModel> {
  return await pb.collection('commercial_statuses').getOne<CommercialStatusModel>(id)
}

export async function createCommercialStatus(
  data: CommercialStatusInput,
): Promise<CommercialStatusModel> {
  return await pb.collection('commercial_statuses').create<CommercialStatusModel>(data)
}

export async function updateCommercialStatus(
  id: string,
  data: CommercialStatusInput,
): Promise<CommercialStatusModel> {
  return await pb.collection('commercial_statuses').update<CommercialStatusModel>(id, data)
}

export async function deleteCommercialStatus(id: string): Promise<boolean> {
  await pb.collection('commercial_statuses').delete(id)
  return true
}
