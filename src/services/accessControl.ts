import { isUserAdmin } from './menuPermissions'

export interface CollaboratorAccessRules {
  allowed_days?: string // JSON array "[1,2,3,4,5]"
  allowed_start?: string // "07:00"
  allowed_end?: string // "18:00"
  inactivity_timeout_min?: number // ex: 30
  schedule_by_day?: string // JSON de WeekScheduleByDay com horários individuais
  lunch_start?: string
  lunch_end?: string
}

export const WEEK_DAYS = [
  { val: 0, short: 'Dom', label: 'Domingo' },
  { val: 1, short: 'Seg', label: 'Segunda-feira' },
  { val: 2, short: 'Ter', label: 'Terça-feira' },
  { val: 3, short: 'Qua', label: 'Quarta-feira' },
  { val: 4, short: 'Qui', label: 'Quinta-feira' },
  { val: 5, short: 'Sex', label: 'Sexta-feira' },
  { val: 6, short: 'Sáb', label: 'Sábado' },
] as const

/**
 * Converte string JSON de dias da semana em array numérico ordenado [0..6].
 */
export function parseAllowedDays(allowedDaysStr?: string | null): number[] {
  if (!allowedDaysStr || typeof allowedDaysStr !== 'string') return []
  try {
    const parsed = JSON.parse(allowedDaysStr)
    if (!Array.isArray(parsed)) return []
    const nums = parsed.map(Number).filter((n) => !isNaN(n) && n >= 0 && n <= 6)
    return Array.from(new Set(nums)).sort((a, b) => a - b)
  } catch {
    return []
  }
}

/**
 * Formata dias da semana de forma legível e compacta:
 * Ex: [1,2,3,4,5] -> "Seg–Sex"
 * Ex: [1,2,3,4,5,6] -> "Seg–Sáb"
 * Ex: [0,6] -> "Sáb–Dom"
 * Ex: [1,3,5] -> "Seg, Qua, Sex"
 * Ex: [] -> "Todos os dias"
 */
export function formatDaysLabel(days: number[]): string {
  if (!days || days.length === 0 || days.length === 7) {
    return 'Todos os dias'
  }

  // Verifica intervalos comuns
  const sorted = [...days].sort((a, b) => a - b)
  const isMonToFri =
    sorted.length === 5 &&
    sorted[0] === 1 &&
    sorted[1] === 2 &&
    sorted[2] === 3 &&
    sorted[3] === 4 &&
    sorted[4] === 5
  if (isMonToFri) return 'Seg–Sex'

  const isMonToSat =
    sorted.length === 6 &&
    sorted[0] === 1 &&
    sorted[1] === 2 &&
    sorted[2] === 3 &&
    sorted[3] === 4 &&
    sorted[4] === 5 &&
    sorted[5] === 6
  if (isMonToSat) return 'Seg–Sáb'

  const isWeekendOnly = sorted.length === 2 && sorted[0] === 0 && sorted[1] === 6
  if (isWeekendOnly) return 'Fim de semana'

  return sorted.map((d) => WEEK_DAYS.find((w) => w.val === d)?.short || `${d}`).join(', ')
}

export interface AccessSummaryResult {
  hasRestriction: boolean
  daysLabel: string
  hoursLabel: string
  inactivityLabel: string
  fullSummary: string
  badgeText: string
  badgeVariant: 'free' | 'restricted'
}

/**
 * Retorna um resumo detalhado e amigável da regra de acesso do colaborador.
 */
export function formatAccessSummary(
  rules: CollaboratorAccessRules | null | undefined,
): AccessSummaryResult {
  if (!rules) {
    return {
      hasRestriction: false,
      daysLabel: 'Todos os dias',
      hoursLabel: '24h',
      inactivityLabel: 'Padrão (90m)',
      fullSummary: 'Sem restrição de horário',
      badgeText: 'Acesso Livre',
      badgeVariant: 'free',
    }
  }

  const timeoutMin =
    rules.inactivity_timeout_min !== undefined &&
    rules.inactivity_timeout_min !== null &&
    Number(rules.inactivity_timeout_min) > 0
      ? Number(rules.inactivity_timeout_min)
      : null
  const inactivityLabel = timeoutMin ? `${timeoutMin} min` : '90 min (padrão)'

  // Se tiver schedule_by_day configurado, analisa a grade semanal
  if (rules.schedule_by_day) {
    try {
      const scheduleMap = JSON.parse(rules.schedule_by_day)
      if (scheduleMap && typeof scheduleMap === 'object') {
        const activeDays: number[] = []
        const hoursList: string[] = []
        for (let d = 0; d <= 6; d++) {
          const cfg = scheduleMap[String(d)]
          if (cfg && cfg.active !== false) {
            activeDays.push(d)
            if (cfg.start && cfg.end) {
              hoursList.push(`${cfg.start}–${cfg.end}`)
            } else if (cfg.start) {
              hoursList.push(`A partir das ${cfg.start}`)
            } else if (cfg.end) {
              hoursList.push(`Até às ${cfg.end}`)
            }
          }
        }

        const daysLabel =
          activeDays.length > 0 ? formatDaysLabel(activeDays) : 'Nenhum dia (Folga integral)'
        // Checa se todos os dias ativos têm o mesmo horário
        const uniqueHours = Array.from(new Set(hoursList))
        const hoursLabel =
          uniqueHours.length === 1
            ? uniqueHours[0]
            : uniqueHours.length > 1
              ? `${uniqueHours[0]} (variável)`
              : '24h'

        const parts: string[] = [daysLabel]
        if (hoursLabel !== '24h') parts.push(hoursLabel)
        if (timeoutMin) parts.push(`inatividade ${timeoutMin} min`)

        return {
          hasRestriction: true,
          daysLabel,
          hoursLabel,
          inactivityLabel,
          fullSummary: parts.join(' · '),
          badgeText: `${daysLabel} ${hoursLabel}`,
          badgeVariant: 'restricted',
        }
      }
    } catch {
      // Segue para fallback
    }
  }

  const days = parseAllowedDays(rules.allowed_days)
  const hasDayRestriction = days.length > 0 && days.length < 7
  const start = (rules.allowed_start || '').trim()
  const end = (rules.allowed_end || '').trim()
  const hasHoursRestriction = Boolean(start || end)

  const hasRestriction = hasDayRestriction || hasHoursRestriction || timeoutMin !== null

  if (!hasRestriction) {
    return {
      hasRestriction: false,
      daysLabel: 'Todos os dias',
      hoursLabel: '24h',
      inactivityLabel: 'Padrão (90m)',
      fullSummary: 'Sem restrição (Acesso 24h · 90m inatividade)',
      badgeText: 'Acesso Livre',
      badgeVariant: 'free',
    }
  }

  const daysLabel = hasDayRestriction ? formatDaysLabel(days) : 'Todos os dias'
  let hoursLabel = '24h'
  if (start && end) {
    hoursLabel = `${start}–${end}`
  } else if (start) {
    hoursLabel = `A partir das ${start}`
  } else if (end) {
    hoursLabel = `Até às ${end}`
  }

  const parts: string[] = []
  if (hasDayRestriction) parts.push(daysLabel)
  if (hasHoursRestriction) parts.push(hoursLabel)
  if (timeoutMin) parts.push(`inatividade ${timeoutMin} min`)

  return {
    hasRestriction: true,
    daysLabel,
    hoursLabel,
    inactivityLabel,
    fullSummary: parts.join(' · '),
    badgeText:
      hasDayRestriction || hasHoursRestriction
        ? `${daysLabel} ${hoursLabel}`
        : `Inatividade ${timeoutMin}m`,
    badgeVariant: 'restricted',
  }
}

/**
 * Valida se um colaborador está atualmente autorizado a acessar o sistema.
 * Retorna { allowed: true } se dentro do horário ou se isento (ex: admin).
 */
export function checkCollaboratorSchedule(
  rules: CollaboratorAccessRules | null | undefined,
  userEmail?: string,
  now = new Date(),
): { allowed: boolean; reason?: string } {
  // Administradores são sempre isentos
  if (userEmail && isUserAdmin({ email: userEmail } as any)) {
    return { allowed: true }
  }

  if (!rules) return { allowed: true }

  const days = parseAllowedDays(rules.allowed_days)
  const currentDay = now.getDay() // 0 = Dom, 1 = Seg...

  if (days.length > 0 && !days.includes(currentDay)) {
    const dayLabel = WEEK_DAYS.find((w) => w.val === currentDay)?.label || 'hoje'
    const allowedDaysStr = formatDaysLabel(days)
    return {
      allowed: false,
      reason: `Acesso não autorizado aos ${dayLabel}s. Dias permitidos: ${allowedDaysStr}.`,
    }
  }

  const currentHours = String(now.getHours()).padStart(2, '0')
  const currentMinutes = String(now.getMinutes()).padStart(2, '0')
  const currentTimeStr = `${currentHours}:${currentMinutes}`

  // 1. Verifica se há configuração individual por dia da semana
  if (rules.schedule_by_day) {
    try {
      const scheduleMap = JSON.parse(rules.schedule_by_day)
      const dayConfig = scheduleMap[String(currentDay)]
      if (dayConfig) {
        if (dayConfig.active === false) {
          const dayLabel = WEEK_DAYS.find((w) => w.val === currentDay)?.label || 'hoje'
          return {
            allowed: false,
            reason: `Acesso não autorizado: hoje (${dayLabel}) está configurado como folga para o seu usuário.`,
          }
        }

        const dStart = (dayConfig.start || '').trim()
        const dEnd = (dayConfig.end || '').trim()

        if (dStart && currentTimeStr < dStart) {
          return {
            allowed: false,
            reason: `Acesso fora do horário individual de hoje. Início autorizado a partir das ${dStart}.`,
          }
        }
        if (dEnd && currentTimeStr > dEnd) {
          return {
            allowed: false,
            reason: `Acesso fora do horário individual de hoje. Término autorizado até as ${dEnd}.`,
          }
        }

        // Se o dia individual tem regras válidas atendidas, está autorizado
        return { allowed: true }
      }
    } catch {
      // Ignora erro de parse e cai no fallback da faixa geral
    }
  }

  // 2. Fallback: faixa geral única (allowed_start e allowed_end)
  const start = (rules.allowed_start || '').trim()
  const end = (rules.allowed_end || '').trim()

  if (start && currentTimeStr < start) {
    return {
      allowed: false,
      reason: `Acesso fora do horário permitido. Início autorizado a partir das ${start}.`,
    }
  }

  if (end && currentTimeStr > end) {
    return {
      allowed: false,
      reason: `Acesso fora do horário permitido. Término autorizado até as ${end}.`,
    }
  }

  return { allowed: true }
}
