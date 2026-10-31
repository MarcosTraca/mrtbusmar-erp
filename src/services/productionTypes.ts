import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type ProductionTypeExecution = 'MATRIZ' | 'FILIAL' | 'TERCEIRIZADO'

export interface ProductionTypeModel extends RecordModel {
  name: string
  description?: string
  order?: number
  execution?: ProductionTypeExecution
  terceirizado_nome?: string
  terceirizado_data_envio?: string
  terceirizado_responsavel?: string
  terceirizado_valor?: number
  terceirizado_recebedor?: string
  tag_coringa?: string
}

export interface ProductionTypeInput {
  name: string
  description?: string
  order?: number
  execution?: ProductionTypeExecution
  terceirizado_nome?: string
  terceirizado_data_envio?: string
  terceirizado_responsavel?: string
  terceirizado_valor?: number
  terceirizado_recebedor?: string
  tag_coringa?: string
}

export async function getProductionTypes(search = ''): Promise<ProductionTypeModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'order,name',
  }

  if (search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || description ~ '${q}' || tag_coringa ~ '${q}' || terceirizado_nome ~ '${q}'`
  }

  try {
    return await pb.collection('production_types').getFullList<ProductionTypeModel>(options)
  } catch (err) {
    console.error('Erro ao buscar tipos de produção:', err)
    return []
  }
}

export async function getProductionTypeById(id: string): Promise<ProductionTypeModel> {
  return await pb.collection('production_types').getOne<ProductionTypeModel>(id)
}

export async function createProductionType(
  data: ProductionTypeInput,
): Promise<ProductionTypeModel> {
  return await pb.collection('production_types').create<ProductionTypeModel>(data)
}

export async function updateProductionType(
  id: string,
  data: Partial<ProductionTypeInput>,
): Promise<ProductionTypeModel> {
  return await pb.collection('production_types').update<ProductionTypeModel>(id, data)
}

export async function deleteProductionType(id: string): Promise<boolean> {
  return await pb.collection('production_types').delete(id)
}

/**
 * Lista canônica de tipos de serviço padrão solicitados pela MRT Busmar.
 */
export const DEFAULT_PRODUCTION_TYPES = [
  'Calandra',
  'Calhas e Rufos',
  'Corte a Laser',
  'Dobra de Chapa',
  'Dobra de Tubo',
  'Guilhotina',
  'Hidrojato',
  'Plasma',
  'Solda Laser',
  'Solda MAG',
  'Solda TIG',
] as const

/**
 * Sanitiza uma lista de nomes de tipos de serviço contra uma lista canônica de tipos cadastrados.
 * Mantém apenas valores que correspondem a um tipo cadastrado (comparação case-insensitive e com trim).
 * Retorna o nome no formato canônico cadastrado, descartando frases descritivas longas.
 */
export function sanitizeServiceTypeNames(types: unknown, canonicalList: string[]): string[] {
  if (!Array.isArray(types)) return []
  if (!Array.isArray(canonicalList) || canonicalList.length === 0) {
    // Se a lista canônica vier vazia, filtra contra DEFAULT_PRODUCTION_TYPES
    canonicalList = [...DEFAULT_PRODUCTION_TYPES]
  }

  const canonicalMap = new Map<string, string>()
  for (const c of canonicalList) {
    if (typeof c === 'string') {
      const trimmed = c.trim()
      if (trimmed) {
        canonicalMap.set(trimmed.toLowerCase(), trimmed)
      }
    }
  }

  const result: string[] = []
  const seen = new Set<string>()

  for (const raw of types) {
    if (typeof raw !== 'string') continue
    const clean = raw.trim()
    if (!clean) continue
    const lower = clean.toLowerCase()
    const canonicalName = canonicalMap.get(lower)
    if (canonicalName && !seen.has(lower)) {
      seen.add(lower)
      result.push(canonicalName)
    }
  }

  return result
}
