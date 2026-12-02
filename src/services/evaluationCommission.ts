import pb from '@/lib/pocketbase/client'
import { getCurrentAuthUserName } from './financeHistory'

/**
 * COMISSÃO POR AVALIAÇÃO — persistência da config de valores por nota.
 * Coleção canônica: `evaluation_commission_settings` (linha única
 * setting_key='default'), criada/reparada pelas migrações 1767500000/1.
 *
 * [0.0.1098] CORREÇÃO DEFINITIVA DO "VOLTA AO PADRÃO": a leitura da config
 * passou a ter caminho ÚNICO de rede e mapeamento ÚNICO campo→tela:
 *  1) por ID da coleção (pbc_1987893446) — imune a qualquer problema de
 *     resolução por nome no bundle em execução;
 *  2) fallback por nome (cobertura se o backend for reinstalado e o id mudar).
 * Erro de rede/permissão PROPAGA: o componente mostra aviso vermelho — nunca
 * "sucesso" silencioso com os valores padrão (20/10/−5/−10/−15).
 */
const COLLECTION = 'evaluation_commission_settings'
const COLLECTION_ID = 'pbc_1987893446'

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

/**
 * Mapeamento ÚNICO registro→tela. Funciona com Record do SDK (rec.get) e com
 * objeto simples (r['campo']) — o valor gravado NUNCA é descartado por
 * diferença de forma do registro entre versões do SDK.
 */
function fromRecord(rec: any): EvaluationCommissionConfig {
  const get = (field: string): unknown => {
    if (rec && typeof rec.get === 'function') return rec.get(field)
    return rec?.[field]
  }
  return {
    valor5: toNum(get('value_5_stars'), DEFAULT_EVALUATION_COMMISSION.valor5),
    valor4: toNum(get('value_4_stars'), DEFAULT_EVALUATION_COMMISSION.valor4),
    valor3: toNum(get('value_3_stars'), DEFAULT_EVALUATION_COMMISSION.valor3),
    valor2: toNum(get('value_2_stars'), DEFAULT_EVALUATION_COMMISSION.valor2),
    valor1: toNum(get('value_1_star'), DEFAULT_EVALUATION_COMMISSION.valor1),
    descontarNegativas: get('negative_deducts') !== false,
    updated_by: String(get('updated_by') ?? ''),
    updated: String(get('updated') ?? ''),
  }
}

/** Lista os registros da coleção de config (paginação leve, sem filtro). */
async function listConfigRecords(): Promise<any[]> {
  const res = await pb.collection(COLLECTION_ID).getList(1, 5, { skipTotal: true })
  return (res?.items ?? []) as any[]
}

export async function getEvaluationCommissionConfig(): Promise<EvaluationCommissionConfig> {
  // 1) Por ID da coleção — caminho principal. Sem filtro na URL (a coleção tem
  //    uma única linha setting_key='default'; se um dia houver outra, ela é
  //    ignorada abaixo e a leitura canônica por nome decide).
  try {
    const items = await listConfigRecords()
    const def = items.find(
      (r) => String(r?.setting_key ?? r?.get?.('setting_key') ?? '') === 'default',
    )
    if (def) return fromRecord(def)
  } catch {
    // id de coleção antigo (backend reinstalado) OU rede instável: cai abaixo.
  }
  // 2) Por nome — canônico; 404 = sem linha ainda → padrão (o salvar cria).
  try {
    const rec = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    return fromRecord(rec)
  } catch (err) {
    if (isNotFound(err)) return { ...DEFAULT_EVALUATION_COMMISSION }
    throw err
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
  try {
    const existing = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    await pb.collection(COLLECTION).update(existing.id, payload)
    // [0.0.1092] RELÊ do banco: o update devolve o registro ANTES da escrita em
    // algumas cadeias de hook/realtime — o que a tela confirma deve ser o que
    // persistiu, não o que o cliente mandou.
    const after = await pb.collection(COLLECTION).getFirstListItem("setting_key='default'")
    return fromRecord(after)
  } catch (err) {
    // [0.0.1091] Só cria quando o registro NÃO existe; erro de permissão/rede
    // PROPAGA — a tela mostra o erro em vez de fingir que salvou.
    if (!isNotFound(err)) throw err
    const rec = await pb.collection(COLLECTION).create(payload)
    return fromRecord(rec)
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
 * Vendedor = campo responsible da PS (texto gravado na proposta).
 *
 * [0.0.1098] PERFORMANCE: a consulta levava 29–53s nos logs. Duas causas
 * atacadas: (a) payload — `fields` restrito aos campos usados e NENHUM json
 * (items etc.) trafega; (b) o expand.client (join por linha) saiu — os nomes
 * dos clientes vêm de UMA consulta extra em lote na coleção clients
 * (chunks de 40 ids, só id/name/trade_name), em vez de um join por PS.
 */
export async function listEvaluationRecords(): Promise<EvaluationRecord[]> {
  const records = await pb.collection('service_proposals').getFullList({
    filter: "rating!='' && rating!=null",
    sort: '-rating_date',
    fields: 'id,rating,rating_date,responsible,number,client',
    skipTotal: true,
  })

  // Nomes de cliente: uma única consulta em lote (sem expand por linha).
  const clientIds = Array.from(
    new Set(records.map((r: any) => String(r?.client ?? '')).filter((id) => id && id !== '—')),
  )
  const clientNames = new Map<string, string>()
  for (let i = 0; i < clientIds.length; i += 40) {
    const chunk = clientIds.slice(i, i + 40)
    const filter = chunk.map((id) => `id='${id}'`).join(' || ')
    try {
      const clients = await pb.collection('clients').getFullList({
        filter,
        fields: 'id,name,trade_name',
        skipTotal: true,
      })
      for (const c of clients as any[]) {
        const label = String(c?.trade_name || c?.name || '').trim()
        if (label) clientNames.set(String(c.id), label)
      }
    } catch {
      // Sem nomes, os detalhes mostram '—' — a apuração em si não é afetada.
    }
  }

  return records.map((r: any) => ({
    id: String(r.id),
    seller: String(r.responsible ?? '—'),
    rating: toNum(r.rating, 0),
    clientName: clientNames.get(String(r?.client ?? '')) ?? '—',
    proposalNumber: String(r.number ?? ''),
    value: 0,
    dateRaw: String(r.rating_date ?? ''),
  }))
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
