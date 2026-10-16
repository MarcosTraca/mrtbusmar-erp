import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import { getItemById, adjustItemStock } from './items'
import type { ClientModel } from './clients'
import type { ItemModel } from './items'

export type MovementType = 'Entrada' | 'Saída' | 'Enviado à produção' | 'Atendimento do dia'

export interface MovementModel extends RecordModel {
  type: MovementType
  client: string
  item: string
  quantity: number
  date: string
  notes?: string
  expand?: {
    client?: ClientModel
    item?: ItemModel
  }
}

export async function getMovements(params?: {
  type?: string
  client?: string
  item?: string
  startDate?: string
  endDate?: string
  search?: string
  limit?: number
}): Promise<MovementModel[]> {
  const options: { sort: string; expand: string; filter?: string; limit?: number } = {
    sort: '-date,-created',
    expand: 'client,item',
  }

  if (params?.limit) {
    options.limit = params.limit
  }

  const conditions: string[] = []

  if (params?.type && params.type !== 'Todas') {
    conditions.push(`type = '${params.type}'`)
  }

  if (params?.client) {
    conditions.push(`client = '${params.client}'`)
  }

  if (params?.item) {
    conditions.push(`item = '${params.item}'`)
  }

  if (params?.startDate) {
    conditions.push(`date >= '${params.startDate} 00:00:00'`)
  }

  if (params?.endDate) {
    conditions.push(`date <= '${params.endDate} 23:59:59'`)
  }

  if (params?.search && params.search.trim()) {
    const q = params.search.trim().replace(/'/g, "''")
    conditions.push(`(notes ~ '${q}' || client.name ~ '${q}' || item.name ~ '${q}')`)
  }

  if (conditions.length > 0) {
    options.filter = conditions.join(' && ')
  }

  return await pb.collection('movements').getFullList<MovementModel>(options)
}

export async function getMovementById(id: string): Promise<MovementModel> {
  return await pb.collection('movements').getOne<MovementModel>(id, {
    expand: 'client,item',
  })
}

/**
 * Cria uma nova movimentação com validação e atualização de estoque:
 * - Entrada: soma estoque
 * - Saída / Enviado à produção: subtrai estoque (lança erro se não houver saldo)
 * - Atendimento do dia: não altera estoque
 */
export async function createMovement(data: {
  type: MovementType
  client: string
  item: string
  quantity: number
  date: string
  notes?: string
}): Promise<MovementModel> {
  if (data.quantity <= 0) {
    throw new Error('A quantidade deve ser maior que zero.')
  }

  // Se for Saída ou Enviado à produção, valida saldo antes
  if (data.type === 'Saída' || data.type === 'Enviado à produção') {
    const item = await getItemById(data.item)
    const available = item.quantity || 0
    if (data.quantity > available) {
      throw new Error(`Estoque insuficiente. Disponível: ${available} ${item.unit || 'un'}`)
    }
  }

  // Cria a movimentação
  const record = await pb.collection('movements').create<MovementModel>(data)

  // Ajusta estoque de acordo com o tipo
  try {
    if (data.type === 'Entrada') {
      await adjustItemStock(data.item, data.quantity)
    } else if (data.type === 'Saída' || data.type === 'Enviado à produção') {
      await adjustItemStock(data.item, -data.quantity)
    }
    // Atendimento do dia: não altera estoque
  } catch (err) {
    // Caso falhe ao ajustar estoque, tenta reverter a movimentação
    await pb.collection('movements').delete(record.id)
    throw err
  }

  return await getMovementById(record.id)
}

/**
 * Exclui uma movimentação e REVERTE o efeito que ela teve no estoque:
 * - Entrada excluída: subtrai a quantidade que havia entrado
 * - Saída / Produção excluída: devolve (soma) a quantidade ao estoque
 * - Atendimento do dia: nada muda no estoque
 */
export async function deleteMovement(id: string): Promise<boolean> {
  const mov = await getMovementById(id)

  // Reverte estoque primeiro
  if (mov.type === 'Entrada') {
    await adjustItemStock(mov.item, -mov.quantity)
  } else if (mov.type === 'Saída' || mov.type === 'Enviado à produção') {
    await adjustItemStock(mov.item, mov.quantity)
  }

  return await pb.collection('movements').delete(id)
}
