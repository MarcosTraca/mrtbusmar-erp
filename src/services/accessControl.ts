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
 * Converte string "HH:MM" em minutos desde a meia-noite (0..1439).
 */
export function timeToMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null
  const [hStr, mStr] = timeStr.trim().split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (isNaN(h) || isNaN(m)) return null
  return h * 60 + m
}

/**
 * Converte minutos desde a meia-noite (0..1439) em "HH:MM".
 */
export function minutesToTime(mins: number): string {
  const normalized = ((mins % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60)
  const m = normalized % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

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
 * Constantes de tolerância de acesso (em minutos):
 * - Entrada: pode logar até 4 min antes do horário configurado
 * - Saída: pode permanecer logado até 4 min depois do horário configurado
 * - Almoço (saída): tolerância de até 5 min após o início do almoço
 * - Almoço (retorno): SEM tolerância. Só pode acessar após completar os 60 minutos (horário final de almoço)
 */
export const SHIFT_TOLERANCE_MINUTES = 4
export const LUNCH_EXIT_TOLERANCE_MINUTES = 5
export const DEFAULT_LUNCH_DURATION_MINUTES = 60
export const WARNING_BEFORE_LOGOUT_MINUTES = 5

export interface EffectiveScheduleWindow {
  dayOfWeek: number
  isOffDay: boolean
  configuredStart?: string
  configuredEnd?: string
  configuredLunchStart?: string
  configuredLunchEnd?: string
  effectiveEntryMin?: number // configuredStartMin - 4
  effectiveExitMin?: number // configuredEndMin + 4
  lunchStartMin?: number
  lunchBlockedStartMin?: number // lunchStartMin + 5 (início do bloqueio com tolerância de até 5 min)
  lunchBlockedEndMin?: number // horário em que o acesso é liberado (ao completar 60 min)
  hasRestrictions: boolean
}

/**
 * Resolve os horários efetivos e janelas de tolerância para o dia de hoje.
 */
export function resolveEffectiveSchedule(
  rules: CollaboratorAccessRules | null | undefined,
  now = new Date(),
): EffectiveScheduleWindow {
  const currentDay = now.getDay()
  const baseResult: EffectiveScheduleWindow = {
    dayOfWeek: currentDay,
    isOffDay: false,
    hasRestrictions: false,
  }

  if (!rules) return baseResult

  const days = parseAllowedDays(rules.allowed_days)
  if (days.length > 0 && !days.includes(currentDay)) {
    baseResult.isOffDay = true
    baseResult.hasRestrictions = true
    return baseResult
  }

  let startStr: string | undefined = rules.allowed_start?.trim() || undefined
  let endStr: string | undefined = rules.allowed_end?.trim() || undefined
  let lunchStartStr: string | undefined = rules.lunch_start?.trim() || undefined
  let lunchEndStr: string | undefined = rules.lunch_end?.trim() || undefined

  if (rules.schedule_by_day) {
    try {
      const scheduleMap = JSON.parse(rules.schedule_by_day)
      const dayConfig = scheduleMap[String(currentDay)]
      if (dayConfig) {
        if (dayConfig.active === false) {
          baseResult.isOffDay = true
          baseResult.hasRestrictions = true
          return baseResult
        }
        if (dayConfig.start) startStr = dayConfig.start.trim()
        if (dayConfig.end) endStr = dayConfig.end.trim()
        if (dayConfig.lunch_start) lunchStartStr = dayConfig.lunch_start.trim()
        if (dayConfig.lunch_end) lunchEndStr = dayConfig.lunch_end.trim()
      }
    } catch {
      // Ignora erro de JSON e cai nos valores gerais
    }
  }

  baseResult.configuredStart = startStr
  baseResult.configuredEnd = endStr
  baseResult.configuredLunchStart = lunchStartStr
  baseResult.configuredLunchEnd = lunchEndStr

  const startMin = timeToMinutes(startStr)
  const endMin = timeToMinutes(endStr)

  if (startMin !== null) {
    baseResult.effectiveEntryMin = startMin - SHIFT_TOLERANCE_MINUTES
    baseResult.hasRestrictions = true
  }

  if (endMin !== null) {
    baseResult.effectiveExitMin = endMin + SHIFT_TOLERANCE_MINUTES
    baseResult.hasRestrictions = true
  }

  const lStartMin = timeToMinutes(lunchStartStr)
  if (lStartMin !== null) {
    const configuredLEndMin = timeToMinutes(lunchEndStr)
    // Duração do almoço: o configurado (mín 60 min conforme CLT e regra do usuário)
    const durationMin =
      configuredLEndMin !== null && configuredLEndMin > lStartMin
        ? Math.max(DEFAULT_LUNCH_DURATION_MINUTES, configuredLEndMin - lStartMin)
        : DEFAULT_LUNCH_DURATION_MINUTES

    baseResult.lunchStartMin = lStartMin
    // Regra 2: na saída para almoço, tolerância de até 5 minutos
    baseResult.lunchBlockedStartMin = lStartMin + LUNCH_EXIT_TOLERANCE_MINUTES
    // Regra 2: na volta, SEM tolerância — só quando completar os 60 minutos
    baseResult.lunchBlockedEndMin = lStartMin + durationMin
    baseResult.hasRestrictions = true
  }

  return baseResult
}

export interface CollaboratorScheduleCheckResult {
  allowed: boolean
  reason?: string
  isLunchBlock?: boolean
  lunchRemainingMinutes?: number
  minutesUntilExit?: number | null // minutos restantes até o encerramento do expediente (com tolerância)
  shouldWarnExitSoon?: boolean // se faltam <= 5 min para ser derrubado
}

/**
 * Valida se um colaborador está atualmente autorizado a acessar o sistema.
 * Retorna { allowed: true } se dentro do horário ampliado ou se isento (ex: admin).
 * Aplica:
 * 1. Tolerância de ±4 minutos na entrada e saída;
 * 2. Bloqueio no intervalo de almoço: tolerância de até 5 minutos no início,
 *    e retorno estrito apenas ao completar os 60 minutos (sem tolerância);
 * 3. Indicação se faltam 5 minutos ou menos para a saída com tolerância.
 */
export function checkCollaboratorSchedule(
  rules: CollaboratorAccessRules | null | undefined,
  userEmail?: string,
  now = new Date(),
): CollaboratorScheduleCheckResult {
  // Administradores são sempre isentos de todas as checagens
  if (userEmail && isUserAdmin({ email: userEmail } as any)) {
    return { allowed: true }
  }

  if (!rules) return { allowed: true }

  const effective = resolveEffectiveSchedule(rules, now)
  const currentMinutes = now.getHours() * 60 + now.getMinutes()

  // 1. Checagem de dia de folga / não permitido
  if (effective.isOffDay) {
    const currentDay = now.getDay()
    const dayLabel = (WEEK_DAYS.find((w) => w.val === currentDay)?.label || 'HOJE').toUpperCase()
    return {
      allowed: false,
      reason: `ACESSO NÃO AUTORIZADO: HOJE (${dayLabel}) ESTÁ CONFIGURADO COMO FOLGA PARA O SEU USUÁRIO.`,
    }
  }

  // 2. Checagem de entrada antecipada (tolerância de até 4 min antes)
  if (effective.effectiveEntryMin !== undefined && currentMinutes < effective.effectiveEntryMin) {
    const entryFormatted = minutesToTime(effective.effectiveEntryMin)
    const confFormatted = effective.configuredStart || entryFormatted
    return {
      allowed: false,
      reason: `ACESSO FORA DO HORÁRIO PERMITIDO. HORÁRIO CONFIGURADO: ${confFormatted}. ACESSO PERMITIDO A PARTIR DAS ${entryFormatted} (COM TOLERÂNCIA DE 4 MINUTOS).`,
    }
  }

  // 3. Checagem de saída prorrogada (tolerância de até 4 min depois)
  if (effective.effectiveExitMin !== undefined && currentMinutes > effective.effectiveExitMin) {
    const exitFormatted = minutesToTime(effective.effectiveExitMin)
    const confFormatted = effective.configuredEnd || exitFormatted
    return {
      allowed: false,
      reason: `ACESSO FORA DO HORÁRIO PERMITIDO. EXPEDIENTE ENCERRADO ÀS ${confFormatted}. LIMITE MÁXIMO PERMITIDO ERA ATÉ ÀS ${exitFormatted} (COM TOLERÂNCIA DE 4 MINUTOS).`,
    }
  }

  // 4. Checagem de almoço:
  // - Até início + 5 min: permitido (tolerância de até 5 min na saída)
  // - De (início + 5 min) até (início + 60 min): BLOQUEADO com aviso de almoço
  // - A partir de (início + 60 min): retorno estrito liberado
  if (
    effective.lunchBlockedStartMin !== undefined &&
    effective.lunchBlockedEndMin !== undefined &&
    currentMinutes >= effective.lunchBlockedStartMin &&
    currentMinutes < effective.lunchBlockedEndMin
  ) {
    const remainingMins = Math.max(1, effective.lunchBlockedEndMin - currentMinutes)
    const returnTime = minutesToTime(effective.lunchBlockedEndMin)
    return {
      allowed: false,
      isLunchBlock: true,
      lunchRemainingMinutes: remainingMins,
      reason: `HORÁRIO DE ALMOÇO: O ACESSO AO SISTEMA ESTÁ PAUSADO E RETORNARÁ AUTOMATICAMENTE ÀS ${returnTime} (APÓS COMPLETAR OS 60 MINUTOS OBRIGATÓRIOS).`,
    }
  }

  // 5. Cálculo do tempo restante até a saída (para emitir aviso 5 minutos antes)
  // Calcula em milissegundos precisos até effectiveExitMin (fim de horário + tolerância de 4 min)
  let minutesUntilExit: number | null = null
  let shouldWarnExitSoon = false

  if (effective.effectiveExitMin !== undefined) {
    const exitHour = Math.floor(effective.effectiveExitMin / 60)
    const exitMin = effective.effectiveExitMin % 60
    const exitDate = new Date(now)
    exitDate.setHours(exitHour, exitMin, 0, 0)
    const diffMs = exitDate.getTime() - now.getTime()
    const diffMinutesFloat = diffMs / (60 * 1000)

    if (diffMs <= 0) {
      // Já passou do limite de saída tolerado
      const exitFormatted = minutesToTime(effective.effectiveExitMin)
      const confFormatted = effective.configuredEnd || exitFormatted
      return {
        allowed: false,
        reason: `ACESSO FORA DO HORÁRIO PERMITIDO. EXPEDIENTE ENCERRADO ÀS ${confFormatted}. LIMITE MÁXIMO PERMITIDO ERA ATÉ ÀS ${exitFormatted} (COM TOLERÂNCIA DE 4 MINUTOS).`,
      }
    }

    if (diffMinutesFloat <= WARNING_BEFORE_LOGOUT_MINUTES) {
      minutesUntilExit = Math.ceil(diffMinutesFloat)
      shouldWarnExitSoon = true
    } else {
      minutesUntilExit = Math.ceil(diffMinutesFloat)
    }
  }

  return {
    allowed: true,
    minutesUntilExit,
    shouldWarnExitSoon,
  }
}
