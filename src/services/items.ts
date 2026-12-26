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
  /** [0.0.1431] Nome do arquivo de imagem do item (ao lado da descrição) */
  image?: string
  /** [0.0.1431] Nome do arquivo do desenho técnico anexado ao item */
  technical_drawing?: string
}

/**
 * [0.0.1431] URL ABSOLUTA da imagem do item (servidor do banco). URL relativa
 * quebra no Outlook e na impressão — mesmo padrão da logo (companyProfile).
 * Devolve null quando o item não tem imagem.
 */
export function getItemImageUrl(item: ItemModel): string | null {
  if (!item?.image) return null
  try {
    return pb.files.getUrl(item, item.image)
  } catch {
    return null
  }
}

/**
 * [0.0.1431] URL ABSOLUTA do desenho técnico anexado ao item.
 * Devolve null quando o item não tem desenho.
 */
export function getItemDrawingUrl(item: ItemModel): string | null {
  if (!item?.technical_drawing) return null
  try {
    return pb.files.getUrl(item, item.technical_drawing)
  } catch {
    return null
  }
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

/**
 * [0.0.1431] Sobe a IMAGEM do item (File real via multipart) e devolve o item
 * atualizado. O PocketBase grava no campo 'image' (file single) e a URL pública
 * absoluta sai de getItemImageUrl — nunca guardar data-URL/base64 no JSON.
 */
export async function uploadItemImage(itemId: string, file: File): Promise<ItemModel> {
  const formData = new FormData()
  formData.append('image', file)
  return await pb.collection('items').update<ItemModel>(itemId, formData)
}

/**
 * [0.0.1431] Sobe o DESENHO TÉCNICO do item (File real via multipart).
 * Mesmo mecanismo do upload da imagem — campo 'technical_drawing' (file single).
 */
export async function uploadItemTechnicalDrawing(itemId: string, file: File): Promise<ItemModel> {
  const formData = new FormData()
  formData.append('technical_drawing', file)
  return await pb.collection('items').update<ItemModel>(itemId, formData)
}

/** [0.0.1431] Remove a imagem do item (limpa o campo 'image'). */
export async function removeItemImage(itemId: string): Promise<ItemModel> {
  return await pb.collection('items').update<ItemModel>(itemId, { image: null })
}

/** [0.0.1431] Remove o desenho técnico do item (limpa o campo). */
export async function removeItemTechnicalDrawing(itemId: string): Promise<ItemModel> {
  return await pb.collection('items').update<ItemModel>(itemId, { technical_drawing: null })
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
