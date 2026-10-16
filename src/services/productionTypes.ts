import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface ProductionTypeModel extends RecordModel {
  name: string
  description?: string
  order?: number
}

export interface ProductionTypeInput {
  name: string
  description?: string
  order?: number
}

export async function getProductionTypes(search = ''): Promise<ProductionTypeModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'order,name',
  }

  if (search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || description ~ '${q}'`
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
