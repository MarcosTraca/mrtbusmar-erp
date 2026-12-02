import pb from '@/lib/pocketbase/client'
import { getCurrentAuthUserName } from './financeHistory'

/**
 * 0.0.1091 — CORREÇÃO DA GRAVAÇÃO da COMISSÃO POR AVALIAÇÃO.
 * A 0.0.1087 apontava para a coleção inexistente `app_config` (o create/update
 * falhava em silêncio — o catch devolvia o cfg inalterado, e ao reabrir a tela
 * voltava o valor antigo), e a migração que criou `evaluation_commission_settings`
 * rodou "applied" sem persistir campos no banco vivo. Esta versão grava na
 * coleção CANÔNICA `evaluation_commission_settings` (linha única
 * setting_key='default'), reparada pela migração 1767500001 (campos + regras).
 */
const COLLECTION = 'evaluation_commission_settings'

export interface EvaluationCommissionConfig {
  valor5: number
  valor4: number
  valor3: number
  valor2: number
  valor1: number
  descontarNegativas: boolean
  updated_by?: string
  updated?: string
}

export interface EvaluationRecord {
  id: string
  seller: string
  rating: number
  clientName: string
  proposalNumber?: string
  value: number
  dateRaw: string
}

export interface SellerEvaluationTotals {
  seller: string
  count5: number
  count4: number
  count3: number
  count2: number
  count1: number
  total: number
  details: EvaluationRecord[]
}

export const DEFAULT_EVALUATION_COMMISSION: EvaluationCommissionConfig = {
  valor5: 20,
  valor4: 10,
  valor3: -5,
  valor2: -10,
  valor1: -15,
  descontarNegativas: true,
}

const toNum = (v: unknown, fallback: number): number => {
  const n = Number(v)
  return isFinite(n) ? n : fallback
}

export async function getEvaluationCommissionConfig(): Promise<EvaluationCommissionConfig> {
  try {
    const rec = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    return {
      valor5: toNum(rec.get('value_5_stars'), DEFAULT_EVALUATION_COMMISSION.valor5),
      valor4: toNum(rec.get('value_4_stars'), DEFAULT_EVALUATION_COMMISSION.valor4),
      valor3: toNum(rec.get('value_3_stars'), DEFAULT_EVALUATION_COMMISSION.valor3),
      valor2: toNum(rec.get('value_2_stars'), DEFAULT_EVALUATION_COMMISSION.valor2),
      valor1: toNum(rec.get('value_1_star'), DEFAULT_EVALUATION_COMMISSION.valor1),
      descontarNegativas: rec.get('negative_deducts') !== false,
      updated_by: String(rec.get('updated_by') ?? ''),
      updated: String(rec.get('updated') ?? ''),
    }
  } catch {
    // [0.0.1091] Sem linha ainda: devolve o padrão — a tela usa e o salvar cria.
    return { ...DEFAULT_EVALUATION_COMMISSION }
  }
}

export async function saveEvaluationCommissionConfig(
  cfg: EvaluationCommissionConfig,
): Promise<EvaluationCommissionConfig> {
  const payload = {
    setting_key: 'default',
    value_5_stars: toNum(cfg.valor5, 0),
    value_4_stars: toNum(cfg.valor4, 0),
    value_3_stars: toNum(cfg.valor3, 0),
    value_2_stars: toNum(cfg.valor2, 0),
    value_1_star: toNum(cfg.valor1, 0),
    negative_deducts: cfg.descontarNegativas !== false,
    updated_by: getCurrentAuthUserName() || '',
  }
  const fromRec = (rec: any): EvaluationCommissionConfig => ({
    valor5: toNum(rec.get('value_5_stars'), payload.value_5_stars),
    valor4: toNum(rec.get('value_4_stars'), payload.value_4_stars),
    valor3: toNum(rec.get('value_3_stars'), payload.value_3_stars),
    valor2: toNum(rec.get('value_2_stars'), payload.value_2_stars),
    valor1: toNum(rec.get('value_1_star'), payload.value_1_star),
    descontarNegativas: rec.get('negative_deducts') !== false,
    updated_by: String(rec.get('updated_by') ?? ''),
    updated: String(rec.get('updated') ?? ''),
  })
  try {
    const existing = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    await pb.collection(COLLECTION).update(existing.id, payload)
    // [0.0.1092] RELÊ do banco: o update devolve o registro ANTES da escrita em
    // algumas cadeias de hook/realtime — o que a tela confirma deve ser o que
    // persistiu, não o que o cliente mandou.
    const after = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    return fromRec(after)
  } catch (err) {
    // [0.0.1091] Só cria quando o registro NÃO existe; erro de permissão/rede
    // PROPAGA — a tela mostra o erro em vez de fingir que salvou.
    if (!isNotFound(err)) throw err
    const rec = await pb.collection(COLLECTION).create(payload)
    return fromRec(rec)
  }
}

function isNotFound(err: unknown): boolean {
  const anyErr = err as { status?: number; message?: string }
  return anyErr?.status === 404 || /not found/i.test(String(anyErr?.message ?? ''))
}

/** Normaliza a config antes de gravar (números finitos, booleano canônico). */
export function normalizeEvaluationCommissionConfig(
  cfg: EvaluationCommissionConfig,
): EvaluationCommissionConfig {
  return {
    valor5: toNum(cfg.valor5, DEFAULT_EVALUATION_COMMISSION.valor5),
    valor4: toNum(cfg.valor4, DEFAULT_EVALUATION_COMMISSION.valor4),
    valor3: toNum(cfg.valor3, DEFAULT_EVALUATION_COMMISSION.valor3),
    valor2: toNum(cfg.valor2, DEFAULT_EVALUATION_COMMISSION.valor2),
    valor1: toNum(cfg.valor1, DEFAULT_EVALUATION_COMMISSION.valor1),
    descontarNegativas: cfg.descontarNegativas !== false,
  }
}

/** Valor pago/descontado por nota conforme a config (negativo = desconto). */
export function starValue(rating: number, cfg: EvaluationCommissionConfig): number {
  const v =
    rating >= 5
      ? cfg.valor5
      : rating === 4
        ? cfg.valor4
        : rating === 3
          ? cfg.valor3
          : rating === 2
            ? cfg.valor2
            : cfg.valor1
  return toNum(v, 0)
}

/**
 * Fonte das avaliações: PS (service_proposals) com rating preenchido.
 * Vendedor = campo responsible da proposta (padrão 0.0.1084/0.0.1087).
 */
export async function listEvaluationRecords(): Promise<EvaluationRecord[]> {
  // [0.0.1097] Carga pesada (24s nos logs): reduz o payload com `fields` —
  // a lista inteira de PS vinha com items/notes/attachments etc.; aqui só os
  // campos da comissão interessam. Mesmo filtro (rating preenchido) e sort.
  const records = await pb.collection('service_proposals').getFullList({
    filter: "rating!='' && rating!=null",
    sort: '-rating_date',
    fields:
      'id,rating,rating_date,responsible,number,sequential,client_name,expand.client.name,expand.client.trade_name',
    expand: 'client',
  })
  return records.map((r: any) => {
    const client = typeof r.expand?.client === 'object' ? r.expand?.client : null
    return {
      id: String(r.id),
      seller: String(r.responsible ?? r.expand?.responsible?.name ?? '—'),
      rating: toNum(r.rating, 0),
      clientName: String(
        client?.name ?? client?.trade_name ?? r.client_name ?? r.expand?.client?.name ?? '—',
      ),
      proposalNumber: String(r.number ?? r.sequential ?? ''),
      value: 0,
      dateRaw: String(r.rating_date ?? r.updated ?? ''),
    }
  })
}

/** Filtra registros pelo intervalo de datas (rating_date), inclusivo. */
export function filterEvalsByDateRange(
  evals: EvaluationRecord[],
  startDate: string,
  endDate: string,
): EvaluationRecord[] {
  if (!startDate && !endDate) return evals
  return evals.filter((e) => {
    const d = e.dateRaw ? new Date(e.dateRaw) : null
    if (!d || isNaN(d.getTime())) return false
    const day = d.toISOString().slice(0, 10)
    if (startDate && day < startDate) return false
    if (endDate && day > endDate) return false
    return true
  })
}

/** Agrupa por vendedor, aplicando a config (negativo desconta quando marcado). */
export function aggregateBySeller(
  evals: EvaluationRecord[],
  cfg: EvaluationCommissionConfig,
): SellerEvaluationTotals[] {
  const bySeller = new Map<string, SellerEvaluationTotals>()
  for (const e of evals) {
    let t = bySeller.get(e.seller)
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
      bySeller.set(e.seller, t)
    }
    const paid = starValue(e.rating, cfg)
    const deducts = paid < 0 && cfg.descontarNegativas
    const value = deducts ? paid : paid > 0 ? paid : 0
    e.value = value
    t.total += value
    t.details.push(e)
    if (e.rating >= 5) t.count5++
    else if (e.rating === 4) t.count4++
    else if (e.rating === 3) t.count3++
    else if (e.rating === 2) t.count2++
    else t.count1++
  }
  return Array.from(bySeller.values())
}
