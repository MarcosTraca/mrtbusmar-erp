import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type ItemCategory = 'Matéria-prima' | 'Peça' | 'Produto' | 'Serviço' | 'Outro'
export type ItemUnit = 'un' | 'kg' | 'm' | 'm²' | 'pç' | 'ml'

export interface ItemModel extends RecordModel {
  name: string
  category?: ItemCategory
  unit?: ItemUnit
  quantity: number
  price?: number
  notes?: string
}

export async function getItems(filterCategory?: string, search?: string): Promise<ItemModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'name',
  }

  const conditions: string[] = []
  if (filterCategory && filterCategory !== 'Todos') {
    conditions.push(`category = '${filterCategory}'`)
  }
  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    conditions.push(`(name ~ '${q}' || notes ~ '${q}')`)
  }

  if (conditions.length > 0) {
    options.filter = conditions.join(' && ')
  }

  return await pb.collection('items').getFullList<ItemModel>(options)
}

export async function getItemById(id: string): Promise<ItemModel> {
  return await pb.collection('items').getOne<ItemModel>(id)
}

export async function createItem(data: {
  name: string
  category?: ItemCategory
  unit?: ItemUnit
  quantity?: number
  price?: number
  notes?: string
}): Promise<ItemModel> {
  return await pb.collection('items').create<ItemModel>({
    ...data,
    quantity: data.quantity ?? 0,
    price: data.price ?? 0,
  })
}

export async function updateItem(id: string, data: Partial<ItemModel>): Promise<ItemModel> {
  return await pb.collection('items').update<ItemModel>(id, data)
}

export async function deleteItem(id: string): Promise<boolean> {
  return await pb.collection('items').delete(id)
}

/**
 * Ajusta o estoque de um item somando delta (positivo adiciona, negativo subtrai)
 */
export async function adjustItemStock(itemId: string, delta: number): Promise<ItemModel> {
  const current = await getItemById(itemId)
  const newQty = (current.quantity || 0) + delta
  return await updateItem(itemId, { quantity: newQty })
}
