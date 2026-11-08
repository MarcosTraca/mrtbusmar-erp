import pb from '@/lib/pocketbase/client'

export const CUSTO_PERIODICITIES = [
  'MENSAL',
  'ANUAL',
  'SEMESTRAL',
  'BIMESTRAL',
  'TRIMESTRAL',
  '2 ANOS',
  '3 ANOS',
  'OUTRO',
] as const

export const CUSTO_UNITS = ['MATRIZ', 'FILIAL', 'AMBAS'] as const

export type CustoPeriodicity = (typeof CUSTO_PERIODICITIES)[number]
export type CustoUnit = (typeof CUSTO_UNITS)[number]

/** Grupo cujos itens compõem o total de colaboradores (somado aos custos no rateio). */
export const COLABORADORES_GROUP = 'COLABORADORES'

/** Grupos padrão pré-definidos a partir da planilha de custos da MRT. */
export const CUSTOS_GRUPOS_PADRAO = [
  'ALUGUEL',
  'ÁGUA/LUZ',
  'IPTU/TAXAS',
  'TELEFONES',
  'SISTEMAS',
  'INTERNET',
  'PROPAGANDA',
  'BANCOS',
  'CONTABILIDADE',
  'SEGURANÇA',
  'ESCRITÓRIO',
  'GALPÃO',
  'OFICINA',
  'INSUMOS',
  'MÁQUINAS',
  'EMPILHADEIRA',
  'CARROS',
  'FUNCIONÁRIOS',
  'COLABORADORES',
  'ALIMENTAÇÃO',
  'VIAGENS',
  'DEPRECIAÇÃO',
  'JURÍDICO',
  'OUTROS',
] as const

export interface CustoFixoModel {
  id: string
  group: string
  description: string
  periodicity: CustoPeriodicity
  unit: CustoUnit
  annual_value: number
  monthly_value: number
  active: boolean
  sort: number
  created: string
  updated: string
}

export interface CustoFixoInput {
  group: string
  description: string
  periodicity: CustoPeriodicity
  unit: CustoUnit
  annual_value: number
  monthly_value: number
  active: boolean
  sort: number
}

export interface CustosConfigModel {
  id: string
  media_vendas_mensal: number
  margem_seguranca_pct: number
  created: string
  updated: string
}

export interface CustosConfigInput {
  media_vendas_mensal: number
  margem_seguranca_pct: number
}

export interface CustosResumo {
  custosPorUnidade: Record<CustoUnit, number>
  colaboradoresPorUnidade: Record<CustoUnit, number>
  totalCustos: number
  totalColaboradores: number
  totalGeral: number
  mediaVendas: number
  pctRateio: number | null
  pctRateioComMargem: number | null
}

const COLLECTION = 'custos_fixos_variaveis'
const CONFIG_COLLECTION = 'custos_config'

export function isCustoUnit(value: unknown): value is CustoUnit {
  return (CUSTO_UNITS as readonly string[]).includes(value as string)
}

export function isColaboradoresGroup(group: string | undefined | null): boolean {
  return (group || '').trim().toUpperCase() === COLABORADORES_GROUP
}

// ---------- Custos fixos e variáveis (CRUD) ----------

export async function listCustosFixos(): Promise<CustoFixoModel[]> {
  const records = await pb.collection(COLLECTION).getFullList({
    sort: 'sort,group,description',
  })
  return records as unknown as CustoFixoModel[]
}

export async function createCustoFixo(input: CustoFixoInput): Promise<CustoFixoModel> {
  const record = await pb.collection(COLLECTION).create(normalizeCustoFixo(input))
  return record as unknown as CustoFixoModel
}

export async function updateCustoFixo(id: string, input: CustoFixoInput): Promise<CustoFixoModel> {
  const record = await pb.collection(COLLECTION).update(id, normalizeCustoFixo(input))
  return record as unknown as CustoFixoModel
}

export async function deleteCustoFixo(id: string): Promise<void> {
  await pb.collection(COLLECTION).delete(id)
}

function normalizeCustoFixo(input: CustoFixoInput) {
  return {
    group: (input.group || '').trim().toUpperCase(),
    description: (input.description || '').trim().toUpperCase(),
    periodicity: input.periodicity,
    unit: input.unit,
    annual_value: Number(input.annual_value) || 0,
    monthly_value: Number(input.monthly_value) || 0,
    active: input.active,
    sort: Number(input.sort) || 0,
  }
}

// ---------- Configuração (registro único, upsert) ----------

export async function getCustosConfig(): Promise<CustosConfigModel | null> {
  const res = await pb.collection(CONFIG_COLLECTION).getList(1, 1, { sort: '-created' })
  return (res.items[0] as unknown as CustosConfigModel) ?? null
}

/** Cria o registro de configuração se não existir; caso contrário atualiza o existente. */
export async function upsertCustosConfig(input: CustosConfigInput): Promise<CustosConfigModel> {
  const data = {
    media_vendas_mensal: Number(input.media_vendas_mensal) || 0,
    margem_seguranca_pct: Number(input.margem_seguranca_pct) || 0,
  }
  const existing = await getCustosConfig()
  const record = existing
    ? await pb.collection(CONFIG_COLLECTION).update(existing.id, data)
    : await pb.collection(CONFIG_COLLECTION).create(data)
  return record as unknown as CustosConfigModel
}

// ---------- Cálculo ----------

/**
 * Totais do rateio. Só itens ativos entram. Cada item é contado UMA vez
 * (AMBAS é um lançamento único); itens do grupo COLABORADORES formam o total
 * de colaboradores, os demais formam os custos fixos e variáveis.
 * pctRateio = (custos + colaboradores) ÷ média mensal de vendas × 100.
 */
export function calcularResumoCustos(
  items: CustoFixoModel[],
  config: CustosConfigModel | null,
): CustosResumo {
  const custosPorUnidade: Record<CustoUnit, number> = { MATRIZ: 0, FILIAL: 0, AMBAS: 0 }
  const colaboradoresPorUnidade: Record<CustoUnit, number> = { MATRIZ: 0, FILIAL: 0, AMBAS: 0 }

  for (const item of items) {
    if (!item.active || !isCustoUnit(item.unit)) continue
    const value = Number(item.monthly_value) || 0
    if (isColaboradoresGroup(item.group)) {
      colaboradoresPorUnidade[item.unit] += value
    } else {
      custosPorUnidade[item.unit] += value
    }
  }

  const totalCustos = CUSTO_UNITS.reduce((acc, u) => acc + custosPorUnidade[u], 0)
  const totalColaboradores = CUSTO_UNITS.reduce((acc, u) => acc + colaboradoresPorUnidade[u], 0)
  const totalGeral = totalCustos + totalColaboradores
  const mediaVendas = Number(config?.media_vendas_mensal) || 0
  const margem = Number(config?.margem_seguranca_pct) || 0
  const pctRateio = mediaVendas > 0 ? (totalGeral / mediaVendas) * 100 : null
  const pctRateioComMargem = pctRateio === null ? null : pctRateio * (1 + margem / 100)

  return {
    custosPorUnidade,
    colaboradoresPorUnidade,
    totalCustos,
    totalColaboradores,
    totalGeral,
    mediaVendas,
    pctRateio,
    pctRateioComMargem,
  }
}
