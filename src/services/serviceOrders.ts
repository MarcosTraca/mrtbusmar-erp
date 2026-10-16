import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel } from './clients'

export type ServiceOrderStatus = 'aberta' | 'em producao' | 'pronta' | 'entregue' | 'cancelada'

export interface ServiceOrderItem {
  itemId?: string
  name: string
  unit?: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface ServiceOrderModel extends RecordModel {
  number: string
  client: string
  status: ServiceOrderStatus
  items?: ServiceOrderItem[] | string
  total?: number
  description?: string
  responsible?: string
  responsible_user?: string
  due_date?: string
  delivered_at?: string
  notes?: string
  expand?: {
    client?: ClientModel
    responsible_user?: {
      id: string
      name: string
      email: string
    }
  }
}

export interface ServiceOrderFilterOptions {
  status?: ServiceOrderStatus | 'all'
  clientId?: string
  search?: string
}

export function parseOrderItems(items: any): ServiceOrderItem[] {
  if (!items) return []
  if (Array.isArray(items)) return items
  if (typeof items === 'string') {
    try {
      const parsed = JSON.parse(items)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * Gera próximo número sequencial legível (ex.: OS-0001, OS-0002).
 */
export async function getNextServiceOrderNumber(): Promise<string> {
  try {
    const last = await pb.collection('service_orders').getList<ServiceOrderModel>(1, 1, {
      sort: '-created',
    })
    if (last.items.length === 0) return 'OS-0001'
    const lastNumStr = last.items[0].number || ''
    const match = lastNumStr.match(/OS-(\d+)/i)
    if (match && match[1]) {
      const nextVal = parseInt(match[1], 10) + 1
      return `OS-${String(nextVal).padStart(4, '0')}`
    }
    const count = await pb.collection('service_orders').getFullList({ fields: 'id' })
    return `OS-${String(count.length + 1).padStart(4, '0')}`
  } catch {
    return `OS-${Date.now().toString().slice(-4)}`
  }
}

export async function getServiceOrders(
  filters?: ServiceOrderFilterOptions,
): Promise<ServiceOrderModel[]> {
  const parts: string[] = []

  if (filters?.status && filters.status !== 'all') {
    parts.push(`status = '${filters.status}'`)
  }

  if (filters?.clientId) {
    parts.push(`client = '${filters.clientId}'`)
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().replace(/'/g, "''")
    parts.push(`(number ~ '${q}' || description ~ '${q}' || client.name ~ '${q}')`)
  }

  const options: { sort: string; filter?: string; expand: string } = {
    sort: '-created',
    expand: 'client,responsible_user',
  }

  if (parts.length > 0) {
    options.filter = parts.join(' && ')
  }

  const records = await pb.collection('service_orders').getFullList<ServiceOrderModel>(options)
  return records.map((r) => ({
    ...r,
    items: parseOrderItems(r.items),
  }))
}

export async function getServiceOrderById(id: string): Promise<ServiceOrderModel> {
  const r = await pb.collection('service_orders').getOne<ServiceOrderModel>(id, {
    expand: 'client,responsible_user',
  })
  return {
    ...r,
    items: parseOrderItems(r.items),
  }
}

/**
 * Criação com validação estrita da regra 4: sem liberação para faturamento não gera ordem de serviço.
 */
export async function createServiceOrder(
  data: Partial<ServiceOrderModel>,
): Promise<ServiceOrderModel> {
  if (!data.client) {
    throw new Error('Selecione o cliente para gerar a ordem de serviço.')
  }

  // Busca cliente para verificar liberação
  const client = await pb.collection('clients').getOne<ClientModel>(data.client)
  if (!client.billing_released) {
    throw new Error('Cliente somente à vista — liberação de faturamento pendente pelo Financeiro.')
  }

  let orderNumber = data.number
  if (!orderNumber || !orderNumber.trim()) {
    orderNumber = await getNextServiceOrderNumber()
  }

  const payload: any = {
    ...data,
    number: orderNumber,
  }

  if (payload.items && typeof payload.items !== 'string') {
    payload.items = JSON.stringify(payload.items)
  }

  const created = await pb.collection('service_orders').create<ServiceOrderModel>(payload, {
    expand: 'client,responsible_user',
  })

  return {
    ...created,
    items: parseOrderItems(created.items),
  }
}

export async function updateServiceOrder(
  id: string,
  data: Partial<ServiceOrderModel>,
): Promise<ServiceOrderModel> {
  const payload: any = { ...data }
  if (payload.items && typeof payload.items !== 'string') {
    payload.items = JSON.stringify(payload.items)
  }

  const updated = await pb.collection('service_orders').update<ServiceOrderModel>(id, payload, {
    expand: 'client,responsible_user',
  })

  return {
    ...updated,
    items: parseOrderItems(updated.items),
  }
}

export async function deleteServiceOrder(id: string): Promise<boolean> {
  return await pb.collection('service_orders').delete(id)
}
