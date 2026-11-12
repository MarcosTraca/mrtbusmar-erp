/**
 * Horários para o envio de proposta/OS (SendRecipientModal):
 * - HORÁRIO DE FUNCIONAMENTO: texto opcional do cadastro da empresa (company_profile).
 *   Se não houver horário cadastrado, o bloco fica desabilitado/omitido.
 * - HORÁRIO DE ENTREGA E RETIRADA: janelas calculadas a partir do turno do colaborador
 *   (entrada, saída/retorno do almoço e saída) cadastrado em /vendedores.
 *   Regra do usuário: entregas/retiradas 10 minutos depois da entrada até 30 minutos
 *   antes da saída do almoço, e 10 minutos depois do retorno do almoço até 30 minutos
 *   antes da saída.
 */

export interface WorkShiftTimes {
  /** Entrada (HH:mm) */
  start: string
  /** Saída para o almoço (HH:mm) — opcional */
  lunchStart: string
  /** Retorno do almoço (HH:mm) — opcional */
  lunchEnd: string
  /** Saída (HH:mm) */
  end: string
}

export interface PickupWindow {
  start: string
  end: string
  label: string
}

export interface CompanyOperatingHours {
  text: string
}

const HHMM_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/

export function normalizeHHmm(value: unknown): string {
  const s = String(value ?? '').trim()
  if (!HHMM_RE.test(s)) return ''
  const [h, m] = s.split(':')
  return `${h.padStart(2, '0')}:${m}`
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

export function minutesToHHmm(total: number): string {
  const t = ((total % 1440) + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** Extrai o turno (entrada/almoço/saída) de um registro de colaborador (coleção sellers). */
export function extractWorkShiftTimes(
  record: Record<string, unknown> | null | undefined,
): WorkShiftTimes | null {
  if (!record) return null
  const start = normalizeHHmm(record.allowed_start)
  const end = normalizeHHmm(record.allowed_end)
  if (!start || !end) return null
  return {
    start,
    lunchStart: normalizeHHmm(record.lunch_start),
    lunchEnd: normalizeHHmm(record.lunch_end),
    end,
  }
}

/** Busca o turno do colaborador logado no cadastro (coleção sellers, por user_account). */
export async function fetchCurrentUserWorkShift(userId: string): Promise<WorkShiftTimes | null> {
  if (!userId) return null
  try {
    const pb = (await import('@/lib/pocketbase/client')).default
    const rec = await pb.collection('sellers').getFirstListItem(`user_account="${userId}"`)
    return extractWorkShiftTimes(rec as unknown as Record<string, unknown>)
  } catch {
    return null
  }
}

/**
 * Janelas de entrega/retirada conforme a regra do usuário:
 * - 10 min depois da entrada até 30 min antes da saída do almoço (Manhã)
 * - 10 min depois do retorno do almoço até 30 min antes da saída (Tarde)
 * Sem horário de almoço cadastrado: janela única do expediente.
 */
export function computePickupWindows(shift: WorkShiftTimes | null | undefined): PickupWindow[] {
  if (!shift) return []
  const windows: PickupWindow[] = []
  const entrada = toMinutes(shift.start)
  const fim = toMinutes(shift.end)
  if (fim <= entrada) return windows

  const hasLunch = Boolean(shift.lunchStart && shift.lunchEnd)
  const almocoIni = hasLunch ? toMinutes(shift.lunchStart) : NaN
  const almocoFim = hasLunch ? toMinutes(shift.lunchEnd) : NaN

  const push = (s: number, e: number, label: string) => {
    if (Number.isFinite(s) && Number.isFinite(e) && e - s >= 15) {
      windows.push({ start: minutesToHHmm(s), end: minutesToHHmm(e), label })
    }
  }

  if (hasLunch && Number.isFinite(almocoIni) && almocoIni > entrada) {
    push(entrada + 10, almocoIni - 30, 'Manhã')
    if (Number.isFinite(almocoFim) && fim > almocoFim) {
      push(almocoFim + 10, fim - 30, 'Tarde')
    }
  } else {
    push(entrada + 10, fim - 30, 'Expediente')
  }
  return windows
}

export function formatPickupWindowsText(windows: PickupWindow[]): string {
  return windows.map((w) => `${w.label}: das ${w.start} às ${w.end}`).join('\n')
}

/**
 * Horário de funcionamento cadastrado na empresa (company_profile).
 * Campo opcional `operating_hours` (texto livre). Sem cadastro, retorna null.
 */
export function extractCompanyOperatingHours(profile: unknown): CompanyOperatingHours | null {
  const p = profile as Record<string, unknown> | null | undefined
  const raw = String(p?.operating_hours ?? p?.business_hours ?? '').trim()
  if (!raw) return null
  return { text: raw }
}
