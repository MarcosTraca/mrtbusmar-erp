import pb from '@/lib/pocketbase/client'

export type ResetTarget =
  | 'clientes'
  | 'ordens_servico'
  | 'propostas'
  | 'transferencias_materiais'
  | 'sistema_completo'
export type ResetMode = 'tudo' | 'periodo'

export interface ResetCollectionCounts {
  [collectionName: string]: number
}

export interface ResetDataResult {
  success: boolean
  target: ResetTarget
  targetLabel: string
  mode: ResetMode
  periodLabel?: string | null
  startDate?: string
  endDate?: string
  deletedCounts: ResetCollectionCounts
  warnings?: string[]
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
  materialTransfers: number
  materialTransferItems: number
}

export interface ExecuteResetDataOptions {
  target: ResetTarget
  confirmationPhrase: string
  mode?: ResetMode
  startDate?: string
  endDate?: string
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
    materialTransfers,
    materialTransferItems,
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
    pb
      .collection('material_transfers')
      .getList(1, 1)
      .then((r) => r.totalItems)
      .catch(() => 0),
    pb
      .collection('material_transfer_items')
      .getList(1, 1)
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
    materialTransfers,
    materialTransferItems,
  }
}

/**
 * Executa a zeragem controlada no backend via pb_hooks.
 * Suporta o modo "tudo" ou "periodo" (com startDate e endDate).
 */
export async function executeResetData(
  targetOrOptions: ResetTarget | ExecuteResetDataOptions,
  confirmationPhraseParam?: string,
  modeParam: ResetMode = 'tudo',
  startDateParam?: string,
  endDateParam?: string,
): Promise<ResetDataResult> {
  const baseUrl = import.meta.env.VITE_POCKETBASE_URL || ''
  const token = pb.authStore.token

  if (!token) {
    throw new Error('NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO NO SISTEMA.')
  }

  const endpoint = `${baseUrl.replace(/\/+$/, '')}/backend/v1/mrt/zerar-dados`

  let target: ResetTarget
  let confirmationPhrase: string
  let mode: ResetMode = 'tudo'
  let startDate: string | undefined
  let endDate: string | undefined

  if (typeof targetOrOptions === 'object') {
    target = targetOrOptions.target
    confirmationPhrase = targetOrOptions.confirmationPhrase
    mode = targetOrOptions.mode || 'tudo'
    startDate = targetOrOptions.startDate
    endDate = targetOrOptions.endDate
  } else {
    target = targetOrOptions
    confirmationPhrase = confirmationPhraseParam || ''
    mode = modeParam || 'tudo'
    startDate = startDateParam
    endDate = endDateParam
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      target,
      confirmationPhrase,
      mode,
      startDate,
      endDate,
    }),
  })

  const data = await response.json().catch(() => null)

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      String(
        data?.message ||
          'ÁREA EXCLUSIVA DO ADMINISTRADOR: VOCÊ NÃO TEM PERMISSÃO PARA EXECUTAR ESTA AÇÃO.',
      ).toUpperCase(),
    )
  }

  if (!response.ok || !data?.success) {
    const errorMsg =
      data?.message || `ERRO AO EXECUTAR ZERAGEM NO SERVIDOR (STATUS ${response.status}).`
    throw new Error(String(errorMsg).toUpperCase())
  }

  return data as ResetDataResult
}
