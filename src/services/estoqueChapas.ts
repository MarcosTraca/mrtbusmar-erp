import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export const DIMENSOES_PADRAO = [
  '2000x1000',
  '2000x1200',
  '2000x1500',
  '3000x1000',
  '3000x1200',
  '3000x1500',
  'OUTRO',
] as const

export type DimensaoPadrao = (typeof DIMENSOES_PADRAO)[number]

export interface ChapaEstoqueModel extends RecordModel {
  material: string
  espessura: number
  dimensao_padrao: string
  comprimento_mm: number
  largura_mm: number
  quantidade_chapas: number
  peso_especifico: number
  area_total_m2: number
  area_consumida_m2: number
  saldo_aproveitavel_m2: number
  peso_total_kg: number
  peso_consumido_kg: number
  peso_saldo_kg: number
  status: 'inteira' | 'parcial' | 'consumida'
  item_id?: string
  localizacao?: string
  notes?: string
  created: string
  updated: string
}

export interface ChapaEstoqueInput {
  material: string
  espessura: number
  dimensao_padrao?: string
  comprimento_mm: number
  largura_mm: number
  quantidade_chapas?: number
  peso_especifico?: number
  area_consumida_m2?: number
  item_id?: string
  localizacao?: string
  notes?: string
}

export interface ChapaConsumoModel extends RecordModel {
  chapa?: string
  os_number?: string
  os_id?: string
  proposal_number?: string
  item_name?: string
  quantidade_pecas?: number
  comprimento_mm?: number
  largura_mm?: number
  area_pecas_m2?: number
  perda_m2?: number
  area_consumida_m2: number
  peso_consumido_kg?: number
  tipo: 'AUTOMATICO_OS' | 'MANUAL' | 'BAIXA_TOTAL_CHAPA'
  data: string
  observacao?: string
  origem_status: 'vinculada' | 'sem_origem'
  created: string
  updated: string
  expand?: {
    chapa?: ChapaEstoqueModel
  }
}

export interface RegistrarConsumoInput {
  chapaId?: string
  osNumber?: string
  osId?: string
  proposalNumber?: string
  itemName?: string
  quantidadePecas?: number
  comprimentoMm?: number
  larguraMm?: number
  areaPecasM2?: number
  perdaM2?: number
  areaConsumidaM2: number
  pesoConsumidoKg?: number
  tipo: 'AUTOMATICO_OS' | 'MANUAL' | 'BAIXA_TOTAL_CHAPA'
  data?: string
  observacao?: string
}

const CHAPAS_COLLECTION = 'chapas_estoque'
const CONSUMOS_COLLECTION = 'chapas_consumos'

function parseDimensoesPadrao(dim: string): { comp: number; larg: number } | null {
  const match = dim.match(/^(\d+)x(\d+)$/i)
  if (match) {
    return { comp: Number(match[1]), larg: Number(match[2]) }
  }
  return null
}

export function parseDimensaoTexto(texto?: string): { comp: number; larg: number } | null {
  if (!texto) return null
  const cleaned = texto.replace(/\s+/g, '')
  const match = cleaned.match(/(\d{3,4})[xX*](\d{3,4})/)
  if (match) {
    return { comp: Number(match[1]), larg: Number(match[2]) }
  }
  return null
}

export function calcularMetricasChapa(
  comprimentoMm: number,
  larguraMm: number,
  quantidadeChapas: number,
  espessuraMm: number,
  pesoEspecifico: number,
  areaConsumidaM2: number,
) {
  const comp = Number(comprimentoMm) || 0
  const larg = Number(larguraMm) || 0
  const qtd = Math.max(1, Number(quantidadeChapas) || 1)
  const esp = Number(espessuraMm) || 0
  const dens = Number(pesoEspecifico) || 0

  const areaUnitM2 = (comp / 1000) * (larg / 1000)
  const areaTotalM2 = Number((areaUnitM2 * qtd).toFixed(4))
  const consM2 = Math.min(areaTotalM2, Math.max(0, Number(areaConsumidaM2) || 0))
  const saldoM2 = Number(Math.max(0, areaTotalM2 - consM2).toFixed(4))

  // Peso: Área (m²) * espessura (mm) * densidade (g/cm³ ou t/m³ = kg/dm³)
  // Densidade do aço comum = 7.85 kg / (m² · mm de espessura)
  const kgPorM2 = dens > 0 && esp > 0 ? dens * esp : 0
  const pesoTotalKg = Number((areaTotalM2 * kgPorM2).toFixed(2))
  const pesoConsumidoKg = Number((consM2 * kgPorM2).toFixed(2))
  const pesoSaldoKg = Number((saldoM2 * kgPorM2).toFixed(2))

  let status: 'inteira' | 'parcial' | 'consumida' = 'inteira'
  if (saldoM2 <= 0.0001) {
    status = 'consumida'
  } else if (consM2 > 0.0001) {
    status = 'parcial'
  }

  return {
    area_total_m2: areaTotalM2,
    area_consumida_m2: Number(consM2.toFixed(4)),
    saldo_aproveitavel_m2: saldoM2,
    peso_total_kg: pesoTotalKg,
    peso_consumido_kg: pesoConsumidoKg,
    peso_saldo_kg: pesoSaldoKg,
    status,
  }
}

function normalizeChapaInput(input: ChapaEstoqueInput) {
  let comp = Number(input.comprimento_mm) || 0
  let larg = Number(input.largura_mm) || 0
  const dimPadrao = (input.dimensao_padrao || '').trim()

  if (dimPadrao && dimPadrao !== 'OUTRO') {
    const parsed = parseDimensoesPadrao(dimPadrao)
    if (parsed) {
      comp = parsed.comp
      larg = parsed.larg
    }
  }

  const qtd = Number(input.quantidade_chapas) || 1
  const esp = Number(input.espessura) || 0
  const pesoEsp = Number(input.peso_especifico) || 7.85 // default aço carbono
  const areaCons = Number(input.area_consumida_m2) || 0

  const metrics = calcularMetricasChapa(comp, larg, qtd, esp, pesoEsp, areaCons)

  return {
    material: (input.material || '').trim().toUpperCase(),
    espessura: esp,
    dimensao_padrao: dimPadrao || (comp && larg ? `${comp}x${larg}` : 'OUTRO'),
    comprimento_mm: comp,
    largura_mm: larg,
    quantidade_chapas: qtd,
    peso_especifico: pesoEsp,
    ...metrics,
    item_id: input.item_id || '',
    localizacao: (input.localizacao || '').trim().toUpperCase(),
    notes: (input.notes || '').trim().toUpperCase(),
  }
}

export async function listChapasEstoque(options?: {
  search?: string
  status?: string
}): Promise<ChapaEstoqueModel[]> {
  const conds: string[] = []
  if (options?.status && options.status !== 'TODOS') {
    conds.push(`status = '${options.status.toLowerCase()}'`)
  }
  if (options?.search && options.search.trim()) {
    const q = options.search.trim().replace(/'/g, "''").toUpperCase()
    conds.push(`(material ~ '${q}' || dimensao_padrao ~ '${q}' || localizacao ~ '${q}')`)
  }

  const records = await pb.collection(CHAPAS_COLLECTION).getFullList({
    filter: conds.join(' && '),
    sort: '-created',
  })
  return records as unknown as ChapaEstoqueModel[]
}

export async function getChapaById(id: string): Promise<ChapaEstoqueModel> {
  const record = await pb.collection(CHAPAS_COLLECTION).getOne(id)
  return record as unknown as ChapaEstoqueModel
}

export async function createChapaEstoque(input: ChapaEstoqueInput): Promise<ChapaEstoqueModel> {
  const payload = normalizeChapaInput(input)
  const record = await pb.collection(CHAPAS_COLLECTION).create(payload)
  return record as unknown as ChapaEstoqueModel
}

export async function updateChapaEstoque(
  id: string,
  input: Partial<ChapaEstoqueInput>,
): Promise<ChapaEstoqueModel> {
  const current = await getChapaById(id)
  const merged: ChapaEstoqueInput = {
    material: input.material ?? current.material,
    espessura: input.espessura ?? current.espessura,
    dimensao_padrao: input.dimensao_padrao ?? current.dimensao_padrao,
    comprimento_mm: input.comprimento_mm ?? current.comprimento_mm,
    largura_mm: input.largura_mm ?? current.largura_mm,
    quantidade_chapas: input.quantidade_chapas ?? current.quantidade_chapas,
    peso_especifico: input.peso_especifico ?? current.peso_especifico,
    area_consumida_m2: input.area_consumida_m2 ?? current.area_consumida_m2,
    item_id: input.item_id ?? current.item_id,
    localizacao: input.localizacao ?? current.localizacao,
    notes: input.notes ?? current.notes,
  }
  const payload = normalizeChapaInput(merged)
  const record = await pb.collection(CHAPAS_COLLECTION).update(id, payload)
  return record as unknown as ChapaEstoqueModel
}

export async function deleteChapaEstoque(id: string): Promise<void> {
  await pb.collection(CHAPAS_COLLECTION).delete(id)
}

export async function listConsumosChapa(chapaId?: string): Promise<ChapaConsumoModel[]> {
  const filter = chapaId ? `chapa = '${chapaId}'` : ''
  const records = await pb.collection(CONSUMOS_COLLECTION).getFullList({
    filter,
    sort: '-data,-created',
  })
  return records as unknown as ChapaConsumoModel[]
}

export async function listConsumosPorOS(osNumber: string): Promise<ChapaConsumoModel[]> {
  if (!osNumber) return []
  const records = await pb.collection(CONSUMOS_COLLECTION).getFullList({
    filter: `os_number = '${osNumber.replace(/'/g, "''")}'`,
    sort: '-created',
  })
  return records as unknown as ChapaConsumoModel[]
}

/**
 * Encontra automaticamente a chapa com maior saldo aproveitável do mesmo material e espessura.
 */
export async function findChapaComMaiorSaldo(
  material: string,
  espessura?: number,
): Promise<ChapaEstoqueModel | null> {
  const conds = [`saldo_aproveitavel_m2 > 0`, `status != 'consumida'`]
  const matClean = (material || '').trim().toUpperCase()
  if (matClean) {
    conds.push(`material ~ '${matClean.replace(/'/g, "''")}'`)
  }
  if (typeof espessura === 'number' && espessura > 0) {
    // Permite pequena variação de tolerância
    conds.push(`espessura >= ${espessura - 0.05} && espessura <= ${espessura + 0.05}`)
  }

  const list = await pb.collection(CHAPAS_COLLECTION).getFullList({
    filter: conds.join(' && '),
    sort: '-saldo_aproveitavel_m2',
  })

  if (list.length > 0) {
    return list[0] as unknown as ChapaEstoqueModel
  }

  // Fallback: se não encontrou com espessura exata, busca apenas por material
  if (matClean) {
    const fallbackList = await pb.collection(CHAPAS_COLLECTION).getFullList({
      filter: `saldo_aproveitavel_m2 > 0 && material ~ '${matClean.replace(/'/g, "''")}'`,
      sort: '-saldo_aproveitavel_m2',
    })
    if (fallbackList.length > 0) {
      return fallbackList[0] as unknown as ChapaEstoqueModel
    }
  }

  return null
}

/**
 * Registra o consumo de material na chapa (manual ou vindo da OS).
 * Atualiza o saldo aproveitável da chapa correspondente.
 * Se nenhuma chapa de origem for encontrada, grava o consumo como "sem_origem" sem bloquear.
 */
export async function registrarConsumoChapa(
  input: RegistrarConsumoInput,
): Promise<ChapaConsumoModel> {
  const now = input.data || new Date().toISOString()
  let chapaRecord: ChapaEstoqueModel | null = null

  if (input.chapaId) {
    try {
      chapaRecord = await getChapaById(input.chapaId)
    } catch (e) {
      console.warn('Chapa não encontrada pelo ID:', input.chapaId, e)
    }
  }

  const areaCons = Number(input.areaConsumidaM2) || 0
  const pesoCons = Number(input.pesoConsumidoKg) || 0

  let origemStatus: 'vinculada' | 'sem_origem' = 'sem_origem'

  if (chapaRecord) {
    origemStatus = 'vinculada'
    const novaAreaConsumida = (chapaRecord.area_consumida_m2 || 0) + areaCons
    const metrics = calcularMetricasChapa(
      chapaRecord.comprimento_mm,
      chapaRecord.largura_mm,
      chapaRecord.quantidade_chapas || 1,
      chapaRecord.espessura,
      chapaRecord.peso_especifico || 7.85,
      novaAreaConsumida,
    )

    await pb.collection(CHAPAS_COLLECTION).update(chapaRecord.id, {
      ...metrics,
    })
  }

  const consumoPayload = {
    chapa: chapaRecord?.id || '',
    os_number: (input.osNumber || '').trim().toUpperCase(),
    os_id: input.osId || '',
    proposal_number: (input.proposalNumber || '').trim().toUpperCase(),
    item_name: (input.itemName || '').trim().toUpperCase(),
    quantidade_pecas: Number(input.quantidadePecas) || 0,
    comprimento_mm: Number(input.comprimentoMm) || 0,
    largura_mm: Number(input.larguraMm) || 0,
    area_pecas_m2: Number(input.areaPecasM2) || 0,
    perda_m2: Number(input.perdaM2) || 0,
    area_consumida_m2: areaCons,
    peso_consumido_kg: pesoCons,
    tipo: input.tipo,
    data: now,
    observacao: (input.observacao || '').trim().toUpperCase(),
    origem_status: origemStatus,
  }

  const record = await pb.collection(CONSUMOS_COLLECTION).create(consumoPayload)
  return record as unknown as ChapaConsumoModel
}

/**
 * Realiza baixa total de uma chapa (venda de chapa inteira).
 */
export async function darBaixaTotalChapa(
  chapaId: string,
  observacao?: string,
  osNumber?: string,
): Promise<void> {
  const chapa = await getChapaById(chapaId)
  const saldoRestante = chapa.saldo_aproveitavel_m2 || chapa.area_total_m2 || 0

  await registrarConsumoChapa({
    chapaId: chapa.id,
    osNumber,
    itemName: `BAIXA TOTAL — ${chapa.material}`,
    areaConsumidaM2: saldoRestante,
    tipo: 'BAIXA_TOTAL_CHAPA',
    observacao: observacao || 'VENDA/BAIXA TOTAL DE CHAPA INTEIRA',
  })
}
