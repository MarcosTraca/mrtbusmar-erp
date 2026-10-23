import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface OrderHistoryModel extends RecordModel {
  order_id: string
  usuario: string
  acao: string
  detalhe?: string
  created: string
  updated: string
}

export interface OrderHistoryInput {
  order_id: string
  usuario: string
  acao: string
  detalhe?: string
}

/**
 * Busca histórico da ordem de serviço ordenado cronologicamente (mais recente primeiro)
 */
export async function getOrderHistory(orderId: string): Promise<OrderHistoryModel[]> {
  if (!orderId || orderId === 'nova' || orderId === 'novo') return []

  try {
    const list = await pb.collection('order_history').getFullList<OrderHistoryModel>({
      filter: `order_id = '${orderId}'`,
      sort: '-created',
    })
    return list
  } catch (err) {
    console.warn('Erro ao carregar histórico da OS:', err)
    return []
  }
}

/**
 * Registra um evento no histórico da ordem de serviço
 */
export async function recordOrderHistory(
  input: OrderHistoryInput,
): Promise<OrderHistoryModel | null> {
  if (!input.order_id || input.order_id === 'nova' || input.order_id === 'novo') {
    return null
  }

  try {
    const record = await pb.collection('order_history').create<OrderHistoryModel>({
      order_id: input.order_id,
      usuario: (input.usuario || 'SISTEMA').toUpperCase().trim(),
      acao: (input.acao || 'ALTERAÇÃO').toUpperCase().trim(),
      detalhe: input.detalhe ? input.detalhe.toUpperCase().trim() : '',
    })
    return record
  } catch (err) {
    console.warn('Erro ao registrar histórico da OS:', err)
    return null
  }
}
