import pb from '@/lib/pocketbase/client'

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

/** Fallback das categorias padrão do contas a pagar, usado quando a coleção está vazia. */
export const DEFAULT_COST_CATEGORIES = [
  'Fornecedor',
  'Terceirizado',
  'Custos Fixos',
  'Custos Variáveis',
  'Folha de Pagamento',
  'Outros',
]

export async function getCostCategories(): Promise<CostCategoryModel[]> {
  const records = await pb.collection(COLLECTION).getFullList({
    sort: 'sort_index, name',
  })
  return records as unknown as CostCategoryModel[]
}

/** Lista apenas as categorias ativas — usado no seletor do financeiro (contas a pagar). */
export async function getActiveCostCategories(): Promise<CostCategoryModel[]> {
  const records = await pb.collection(COLLECTION).getFullList({
    filter: 'active = true',
    sort: 'sort_index, name',
  })
  return records as unknown as CostCategoryModel[]
}

export async function getCostCategoryById(id: string): Promise<CostCategoryModel> {
  const record = await pb.collection(COLLECTION).getOne(id)
  return record as unknown as CostCategoryModel
}

export async function createCostCategory(input: CostCategoryInput): Promise<CostCategoryModel> {
  const record = await pb.collection(COLLECTION).create({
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
  const record = await pb.collection(COLLECTION).update(id, {
    name: input.name?.trim().toUpperCase() || '',
    description: input.description?.trim().toUpperCase() || '',
    active: input.active ?? true,
    sort_index: input.sort_index ?? 999,
  })
  return record as unknown as CostCategoryModel
}

export async function deleteCostCategory(id: string): Promise<void> {
  await pb.collection(COLLECTION).delete(id)
}
