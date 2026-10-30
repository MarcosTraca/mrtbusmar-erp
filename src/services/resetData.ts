import pb from '@/lib/pocketbase/client'

export type ResetTarget = 'clientes' | 'ordens_servico' | 'propostas'

export interface ResetCollectionCounts {
  [collectionName: string]: number
}

export interface ResetDataResult {
  success: boolean
  target: ResetTarget
  targetLabel: string
  deletedCounts: ResetCollectionCounts
  message: string
}

export interface CollectionStatInfo {
  count: number
  loading: boolean
}

export interface ResetSummaryStats {
  clients: number
  clientNotes: number
  billingHistory: number
  creditAnalysis: number
  serviceOrders: number
  orderHistory: number
  productionAllocations: number
  serviceProposals: number
  proposalHistory: number
  financeEntries: number
}

/**
 * Obtém os totais atuais das principais coleções vinculadas para visualização prévia.
 */
export async function getResetSummaryStats(): Promise<ResetSummaryStats> {
  const [
    clients,
    clientNotes,
    billingHistory,
    creditAnalysis,
    serviceOrders,
    orderHistory,
    productionAllocations,
    serviceProposals,
    proposalHistory,
    financeEntries,
  ] = await Promise.all([
    pb
      .collection('clients')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('client_notes')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('billing_release_history')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('credit_analysis_history')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('service_orders')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('order_history')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('production_allocations')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('service_proposals')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('proposal_history')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('finance_entries')
      .getList(1, 1, { filter: "service_order != '' || order_number != ''" })
      .then((r) => r.totalItems)
      .catch(() => 0),
  ])

  return {
    clients,
    clientNotes,
    billingHistory,
    creditAnalysis,
    serviceOrders,
    orderHistory,
    productionAllocations,
    serviceProposals,
    proposalHistory,
    financeEntries,
  }
}

/**
 * Executa a zeragem controlada no backend via pb_hooks.
 */
export async function executeResetData(
  target: ResetTarget,
  confirmationPhrase: string,
): Promise<ResetDataResult> {
  const baseUrl = import.meta.env.VITE_POCKETBASE_URL || ''
  const token = pb.authStore.token

  if (!token) {
    throw new Error('NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO NO SISTEMA.')
  }

  const endpoint = `${baseUrl.replace(/\/+$/, '')}/backend/v1/mrt/zerar-dados`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      target,
      confirmationPhrase,
    }),
  })

  const data = await response.json().catch(() => null)

  if (!response.ok || !data?.success) {
    const errorMsg =
      data?.message || `ERRO AO EXECUTAR ZERAGEM NO SERVIDOR (STATUS ${response.status}).`
    throw new Error(String(errorMsg).toUpperCase())
  }

  return data as ResetDataResult
}
