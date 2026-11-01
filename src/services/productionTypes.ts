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
  const cleanName = (data.name || '').trim().toUpperCase()
  if (!cleanName) {
    throw new Error('NOME DO TIPO DE SERVIÇO É OBRIGATÓRIO.')
  }

  // Validação prévia de unicidade no banco (case/trim)
  const escaped = cleanName.replace(/'/g, "''")
  try {
    const existing = await pb.collection('production_types').getFullList<ProductionTypeModel>({
      filter: `name ~ '${escaped}'`,
    })
    const isDup = existing.some((it) => (it.name || '').trim().toUpperCase() === cleanName)
    if (isDup) {
      throw new Error(`JÁ EXISTE UM TIPO DE SERVIÇO CADASTRADO COM O NOME "${cleanName}".`)
    }
  } catch (err: any) {
    if (err?.message?.includes('JÁ EXISTE')) {
      throw err
    }
  }

  return await pb.collection('production_types').create<ProductionTypeModel>({
    ...data,
    name: cleanName,
    description: data.description ? data.description.trim().toUpperCase() : undefined,
  })
}

export async function updateProductionType(
  id: string,
  data: Partial<ProductionTypeInput>,
): Promise<ProductionTypeModel> {
  let cleanName: string | undefined = undefined
  if (data.name !== undefined) {
    cleanName = data.name.trim().toUpperCase()
    if (!cleanName) {
      throw new Error('NOME DO TIPO DE SERVIÇO É OBRIGATÓRIO.')
    }

    const escaped = cleanName.replace(/'/g, "''")
    try {
      const existing = await pb.collection('production_types').getFullList<ProductionTypeModel>({
        filter: `name ~ '${escaped}' && id != '${id}'`,
      })
      const isDup = existing.some(
        (it) => it.id !== id && (it.name || '').trim().toUpperCase() === cleanName,
      )
      if (isDup) {
        throw new Error(`JÁ EXISTE UM TIPO DE SERVIÇO CADASTRADO COM O NOME "${cleanName}".`)
      }
    } catch (err: any) {
      if (err?.message?.includes('JÁ EXISTE')) {
        throw err
      }
    }
  }

  return await pb.collection('production_types').update<ProductionTypeModel>(id, {
    ...data,
    ...(cleanName ? { name: cleanName } : {}),
    ...(data.description !== undefined
      ? { description: data.description.trim().toUpperCase() }
      : {}),
  })
}

export async function deleteProductionType(id: string): Promise<boolean> {
  return await pb.collection('production_types').delete(id)
}

/**
 * Lista canônica de tipos de serviço padrão solicitados pela MRT Busmar.
 */
export const DEFAULT_PRODUCTION_TYPES = [
  'CALANDRA',
  'CALHAS E RUFOS',
  'CORTE A LASER',
  'DOBRA DE CHAPA',
  'DOBRA DE TUBO',
  'GUILHOTINA',
  'HIDROJATO',
  'PLASMA',
  'SOLDA LASER',
  'SOLDA MAG',
  'SOLDA TIG',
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
