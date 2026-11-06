import { pocketbase } from '@/lib/pocketbase/client'

export interface CostCategoryModel {
  id: string
  name: string
  description: string
  active: boolean
  sort_index: number
  created: string
  updated: string
}

export interface CostCategoryInput {
  name: string
  description?: string
  active?: boolean
  sort_index?: number
}

const COLLECTION = 'cost_categories'

export async function getCostCategories(): Promise<CostCategoryModel[]> {
  const records = await pocketbase.collection(COLLECTION).getFullList({
    sort: 'sort_index, name',
  })
  return records as unknown as CostCategoryModel[]
}

/** Lista apenas as categorias ativas — para uso futuro (ex.: contas a pagar). */
export async function getActiveCostCategories(): Promise<CostCategoryModel[]> {
  const records = await pocketbase.collection(COLLECTION).getFullList({
    filter: 'active = true',
    sort: 'sort_index, name',
  })
  return records as unknown as CostCategoryModel[]
}

export async function getCostCategoryById(id: string): Promise<CostCategoryModel> {
  const record = await pocketbase.collection(COLLECTION).getOne(id)
  return record as unknown as CostCategoryModel
}

export async function createCostCategory(input: CostCategoryInput): Promise<CostCategoryModel> {
  const record = await pocketbase.collection(COLLECTION).create({
    name: input.name?.trim().toUpperCase() || '',
    description: input.description?.trim().toUpperCase() || '',
    active: input.active ?? true,
    sort_index: input.sort_index ?? 999,
  })
  return record as unknown as CostCategoryModel
}

export async function updateCostCategory(
  id: string,
  input: CostCategoryInput,
): Promise<CostCategoryModel> {
  const record = await pocketbase.collection(COLLECTION).update(id, {
    name: input.name?.trim().toUpperCase() || '',
    description: input.description?.trim().toUpperCase() || '',
    active: input.active ?? true,
    sort_index: input.sort_index ?? 999,
  })
  return record as unknown as CostCategoryModel
}

export async function deleteCostCategory(id: string): Promise<void> {
  await pocketbase.collection(COLLECTION).delete(id)
}
