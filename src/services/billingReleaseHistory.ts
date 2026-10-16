import pb from '@/lib/pocketbase/client'

export interface BillingReleaseHistoryModel {
  id: string
  client: string
  billing_released: boolean
  status_label: string
  responsible_name: string
  responsible_user?: string
  notes?: string
  created: string
  updated: string
  expand?: {
    responsible_user?: {
      id: string
      name: string
      email: string
    }
    client?: {
      id: string
      name: string
    }
  }
}

export interface BillingReleaseHistoryInput {
  client: string
  billing_released: boolean
  status_label?: string
  responsible_name: string
  responsible_user?: string
  notes?: string
}

/**
 * Retorna as últimas alterações na liberação de faturamento do cliente
 * Ordenadas da mais recente para a mais antiga (limite padrão: 5)
 */
export async function getBillingReleaseHistory(
  clientId: string,
  limit: number = 5,
): Promise<BillingReleaseHistoryModel[]> {
  if (!clientId || clientId === 'novo') return []

  try {
    const list = await pb
      .collection('billing_release_history')
      .getList<BillingReleaseHistoryModel>(1, limit, {
        filter: `client = '${clientId}'`,
        sort: '-created',
        expand: 'responsible_user',
      })
    return list.items
  } catch (err) {
    console.error('Erro ao buscar histórico de liberação:', err)
    return []
  }
}

/**
 * Registra uma nova entrada no histórico de liberação para faturamento
 */
export async function createBillingReleaseHistory(
  input: BillingReleaseHistoryInput,
): Promise<BillingReleaseHistoryModel> {
  const statusLabel =
    input.status_label || (input.billing_released ? 'Liberado para faturamento' : 'Somente à vista')

  return await pb.collection('billing_release_history').create<BillingReleaseHistoryModel>({
    client: input.client,
    billing_released: input.billing_released,
    status_label: statusLabel,
    responsible_name: input.responsible_name,
    responsible_user: input.responsible_user || undefined,
    notes: input.notes || '',
  })
}
