/**
 * [0.0.1087] COMISSÃO POR AVALIAÇÃO
 * Comissão por estrelas das avaliações recebidas nas PS (service_proposals,
 * campos rating/rating_date, vendedor = responsible). Os valores por nota são
 * definidos pelo usuário e gravados em app_config (persistem no banco).
 * Notas 4-5 pagam o valor da nota; notas 1-3 descontam (valor negativo).
 */
import pb from '@/lib/pocketbase/client'

export interface EvaluationCommissionConfig {
  /** Valor pago por cada avaliação de 5 estrelas (R$). */
  valor5: number
  valor4: number
  valor3: number
  valor2: number
  valor1: number
  /** true = notas 1-3 descontam; false = valem zero. */
  descontarNegativas: boolean
}

export const DEFAULT_EVALUATION_COMMISSION: EvaluationCommissionConfig = {
  valor5: 50,
  valor4: 25,
  valor3: -10,
  valor2: -15,
  valor1: -20,
  descontarNegativas: true,
}

const CONFIG_KEY = 'avaliacao_comissao'

export function normalizeEvaluationCommissionConfig(raw: unknown): EvaluationCommissionConfig {
  const r = (raw || {}) as Partial<EvaluationCommissionConfig>
  const num = (v: unknown, fallback: number) => {
    const n = Number(v)
    return isFinite(n) && !isNaN(n) ? n : fallback
  }
  return {
    valor5: num(r.valor5, DEFAULT_EVALUATION_COMMISSION.valor5),
    valor4: num(r.valor4, DEFAULT_EVALUATION_COMMISSION.valor4),
    valor3: num(r.valor3, DEFAULT_EVALUATION_COMMISSION.valor3),
    valor2: num(r.valor2, DEFAULT_EVALUATION_COMMISSION.valor2),
    valor1: num(r.valor1, DEFAULT_EVALUATION_COMMISSION.valor1),
    descontarNegativas: r.descontarNegativas === false ? false : true,
  }
}

export async function getEvaluationCommissionConfig(): Promise<EvaluationCommissionConfig> {
  try {
    const rec = await pb.collection('app_config').getFirstListItem(`key = "${CONFIG_KEY}"`)
    return normalizeEvaluationCommissionConfig(
      typeof rec.value === 'string' ? JSON.parse(rec.value) : rec.value,
    )
  } catch {
    return normalizeEvaluationCommissionConfig(null)
  }
}

export async function saveEvaluationCommissionConfig(
  cfg: EvaluationCommissionConfig,
): Promise<void> {
  const value = JSON.stringify(cfg)
  try {
    const rec = await pb.collection('app_config').getFirstListItem(`key = "${CONFIG_KEY}"`)
    await pb.collection('app_config').update(rec.id, { value })
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status
    if (status === 404) {
      await pb.collection('app_config').create({ key: CONFIG_KEY, value })
      return
    }
    throw err
  }
}

/** Valor (com sinal) de uma nota: 4-5 pagam, 1-3 pagam valor (negativo = desconto). */
export function starValue(rating: number, cfg: EvaluationCommissionConfig): number {
  const r = Math.max(1, Math.min(5, Math.round(rating)))
  const map: Record<number, number> = {
    5: cfg.valor5,
    4: cfg.valor4,
    3: cfg.valor3,
    2: cfg.valor2,
    1: cfg.valor1,
  }
  const v = map[r] ?? 0
  // Quando "descontar" está desligado, notas 1-3 simplesmente não pagam nada.
  if (!cfg.descontarNegativas && r <= 3) return 0
  return v
}

export interface EvaluationRecord {
  id: string
  seller: string
  rating: number
  dateRaw: string
  clientName: string
  proposalNumber: string
  comment: string
}

export async function listEvaluationRecords(): Promise<EvaluationRecord[]> {
  const records = await pb.collection('service_proposals').getFullList<any>({
    filter: 'rating > 0',
    sort: '-rating_date',
    expand: 'client',
  })
  return records.map((r) => ({
    id: r.id,
    seller: (r.responsible || r.order_responsible || '').trim().toUpperCase() || 'SEM RESPONSÁVEL',
    rating: Math.max(1, Math.min(5, Number(r.rating) || 0)),
    dateRaw: r.rating_date || '',
    clientName: r.expand?.client?.name || '—',
    proposalNumber: r.number ? String(r.number) : '',
    comment: (r.rating_comment || '').trim(),
  }))
}

export interface SellerEvaluationTotals {
  seller: string
  count5: number
  count4: number
  count3: number
  count2: number
  count1: number
  total: number
  details: Array<EvaluationRecord & { value: number }>
}

/** Agrupa avaliações por vendedor, aplicando os valores configurados. */
export function aggregateBySeller(
  evals: EvaluationRecord[],
  cfg: EvaluationCommissionConfig,
): SellerEvaluationTotals[] {
  const map = new Map<string, SellerEvaluationTotals>()
  for (const e of evals) {
    let t = map.get(e.seller)
    if (!t) {
      t = {
        seller: e.seller,
        count5: 0,
        count4: 0,
        count3: 0,
        count2: 0,
        count1: 0,
        total: 0,
        details: [],
      }
      map.set(e.seller, t)
    }
    const value = starValue(e.rating, cfg)
    if (e.rating === 5) t.count5 += 1
    else if (e.rating === 4) t.count4 += 1
    else if (e.rating === 3) t.count3 += 1
    else if (e.rating === 2) t.count2 += 1
    else t.count1 += 1
    t.total += value
    t.details.push({ ...e, value })
  }
  return Array.from(map.values()).sort(
    (a, b) => b.total - a.total || a.seller.localeCompare(b.seller),
  )
}

/** Filtra avaliações pelo intervalo de datas (dia local AAAA-MM-DD). */
export function filterEvalsByDateRange(
  evals: EvaluationRecord[],
  startDate: string,
  endDate: string,
): EvaluationRecord[] {
  return evals.filter((e) => {
    const dia = (e.dateRaw || '').slice(0, 10)
    if (startDate && (!dia || dia < startDate)) return false
    if (endDate && (!dia || dia > endDate)) return false
    return true
  })
}
