import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel } from './clients'
import type { PaymentMethodModel } from './paymentMethods'

export type FinanceType = 'receivable' | 'payable'
export type FinanceStatus = 'aberto' | 'pago' | 'vencido'

export type FinanceStatusFilter = FinanceStatus | 'all' | 'pendentes'

export interface FinanceEntryModel extends RecordModel {
  type: FinanceType
  client?: string
  description: string
  amount: number
  due_date: string
  paid_at?: string
  status?: FinanceStatus
  payment_method?: string
  notes?: string
  expand?: {
    client?: ClientModel
    payment_method?: PaymentMethodModel
  }
}

export interface FinanceFilterOptions {
  type?: FinanceType | 'all'
  status?: FinanceStatusFilter
  clientId?: string
  search?: string
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: string
  status?: FinanceStatus
}): FinanceStatus {
  if (entry.paid_at) return 'pago'
  if (!entry.due_date) return entry.status || 'aberto'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(entry.due_date)
  due.setHours(0, 0, 0, 0)
  if (due.getTime() < today.getTime()) {
    return 'vencido'
  }
  return 'aberto'
}

export async function getFinanceEntries(
  filters?: FinanceFilterOptions,
): Promise<FinanceEntryModel[]> {
  const parts: string[] = []

  if (filters?.type && filters.type !== 'all') {
    parts.push(`type = '${filters.type}'`)
  }

  if (filters?.clientId && filters.clientId !== 'all') {
    parts.push(`client = '${filters.clientId}'`)
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().replace(/'/g, "''")
    if (filters?.clientId && filters.clientId !== 'all') {
      // Quando há cliente restrito, a busca textual busca estritamente na descrição ou notas deste cliente
      parts.push(`(description ~ '${q}' || notes ~ '${q}')`)
    } else {
      parts.push(`(description ~ '${q}' || notes ~ '${q}' || client.name ~ '${q}')`)
    }
  }

  const options: { sort: string; filter?: string; expand: string } = {
    sort: '-due_date',
    expand: 'client,payment_method',
  }

  if (parts.length > 0) {
    options.filter = parts.join(' && ')
  }

  const records = await pb.collection('finance_entries').getFullList<FinanceEntryModel>(options)

  // Atualiza em memória o status derivado
  const resolved = records.map((r) => {
    const derived = deriveFinanceStatus(r)
    return {
      ...r,
      status: derived,
    }
  })

  if (filters?.status && filters.status !== 'all') {
    if (filters.status === 'pendentes') {
      return resolved.filter((r) => r.status === 'aberto' || r.status === 'vencido')
    }
    return resolved.filter((r) => r.status === filters.status)
  }

  return resolved
}

export async function getFinanceEntryById(id: string): Promise<FinanceEntryModel> {
  const r = await pb.collection('finance_entries').getOne<FinanceEntryModel>(id, {
    expand: 'client,payment_method',
  })
  return {
    ...r,
    status: deriveFinanceStatus(r),
  }
}

/**
 * Cria nova entrada financeira e sincroniza automaticamente o has_overdue_debts do cliente se for a receber.
 */
export async function createFinanceEntry(
  data: Partial<FinanceEntryModel>,
): Promise<FinanceEntryModel> {
  const payload: any = { ...data }
  const derivedStatus = deriveFinanceStatus({
    paid_at: payload.paid_at,
    due_date: payload.due_date,
    status: payload.status,
  })
  payload.status = derivedStatus

  const created = await pb.collection('finance_entries').create<FinanceEntryModel>(payload, {
    expand: 'client,payment_method',
  })

  if (created.client && created.type === 'receivable') {
    await syncClientOverdueDebts(created.client)
  }

  return created
}

/**
 * Atualiza entrada financeira e recalcula débitos do cliente associado.
 */
export async function updateFinanceEntry(
  id: string,
  data: Partial<FinanceEntryModel>,
): Promise<FinanceEntryModel> {
  const payload: any = { ...data }
  if (payload.due_date || payload.paid_at !== undefined) {
    payload.status = deriveFinanceStatus({
      paid_at: payload.paid_at,
      due_date: payload.due_date,
      status: payload.status,
    })
  }

  const updated = await pb.collection('finance_entries').update<FinanceEntryModel>(id, payload, {
    expand: 'client,payment_method',
  })

  if (updated.client && updated.type === 'receivable') {
    await syncClientOverdueDebts(updated.client)
  }

  return updated
}

/**
 * Marca como pago rapidamente.
 */
export async function markFinanceEntryAsPaid(
  id: string,
  paidAtDate?: string,
): Promise<FinanceEntryModel> {
  const paid_at = paidAtDate || new Date().toISOString()
  return await updateFinanceEntry(id, {
    paid_at,
    status: 'pago',
  })
}

export async function deleteFinanceEntry(id: string): Promise<boolean> {
  const entry = await pb.collection('finance_entries').getOne<FinanceEntryModel>(id)
  const clientId = entry.client
  const isReceivable = entry.type === 'receivable'
  const res = await pb.collection('finance_entries').delete(id)
  if (clientId && isReceivable) {
    await syncClientOverdueDebts(clientId)
  }
  return res
}

export interface ClientDebtSummary {
  hasDebts: boolean
  overdueCount: number
  overdueTotal: number
  entries: FinanceEntryModel[]
}

export interface ClientFinanceOverview {
  hasDebts: boolean
  overdueCount: number
  overdueTotal: number
  openCount: number
  openTotal: number
  paidCount: number
  paidTotal: number
  totalReceivableCount: number
  totalReceivableAmount: number
}

/**
 * Retorna visão financeira consolidada de um cliente (títulos vencidos, a vencer e pagos).
 */
export async function getClientFinanceOverview(clientId: string): Promise<ClientFinanceOverview> {
  if (!clientId || clientId === 'all') {
    return {
      hasDebts: false,
      overdueCount: 0,
      overdueTotal: 0,
      openCount: 0,
      openTotal: 0,
      paidCount: 0,
      paidTotal: 0,
      totalReceivableCount: 0,
      totalReceivableAmount: 0,
    }
  }

  const entries = await pb.collection('finance_entries').getFullList<FinanceEntryModel>({
    filter: `client = '${clientId}' && type = 'receivable'`,
    sort: '-due_date',
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  let overdueCount = 0
  let overdueTotal = 0
  let openCount = 0
  let openTotal = 0
  let paidCount = 0
  let paidTotal = 0

  entries.forEach((e) => {
    const amt = Number(e.amount) || 0
    if (e.paid_at) {
      paidCount += 1
      paidTotal += amt
      return
    }
    if (!e.due_date) {
      openCount += 1
      openTotal += amt
      return
    }
    const due = new Date(e.due_date)
    due.setHours(0, 0, 0, 0)
    if (due.getTime() < today.getTime()) {
      overdueCount += 1
      overdueTotal += amt
    } else {
      openCount += 1
      openTotal += amt
    }
  })

  return {
    hasDebts: overdueCount > 0,
    overdueCount,
    overdueTotal,
    openCount,
    openTotal,
    paidCount,
    paidTotal,
    totalReceivableCount: entries.length,
    totalReceivableAmount: overdueTotal + openTotal + paidTotal,
  }
}

/**
 * Calcula débitos em atraso de um cliente específico buscando suas entradas a receber vencidas e não pagas.
 */
export async function getClientDebtSummary(clientId: string): Promise<ClientDebtSummary> {
  if (!clientId) {
    return { hasDebts: false, overdueCount: 0, overdueTotal: 0, entries: [] }
  }

  const entries = await pb.collection('finance_entries').getFullList<FinanceEntryModel>({
    filter: `client = '${clientId}' && type = 'receivable'`,
    sort: '-due_date',
    expand: 'client',
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const overdueList = entries.filter((e) => {
    if (e.paid_at) return false
    if (!e.due_date) return false
    const due = new Date(e.due_date)
    due.setHours(0, 0, 0, 0)
    return due.getTime() < today.getTime()
  })

  const overdueTotal = overdueList.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)

  return {
    hasDebts: overdueList.length > 0,
    overdueCount: overdueList.length,
    overdueTotal,
    entries: overdueList,
  }
}

/**
 * Sincroniza o campo has_overdue_debts no registro do cliente para garantir consistência em buscas e filtros.
 */
export async function syncClientOverdueDebts(clientId: string): Promise<boolean> {
  try {
    const summary = await getClientDebtSummary(clientId)
    await pb.collection('clients').update(clientId, {
      has_overdue_debts: summary.hasDebts,
    })
    return summary.hasDebts
  } catch (err) {
    console.error('Erro ao sincronizar débitos do cliente:', err)
    return false
  }
}

export interface FinanceSummaryMetrics {
  totalReceivableOpen: number
  totalReceivableOverdue: number
  totalReceivablePaidThisMonth: number
  totalPayableOpen: number
  totalReceivableOpenCount: number
  totalReceivableOverdueCount: number
}

/**
 * Retorna os totais consolidados para os cards de resumo da tela /financeiro e do /painel.
 */
export async function getFinanceMetrics(): Promise<FinanceSummaryMetrics> {
  const allEntries = await pb.collection('finance_entries').getFullList<FinanceEntryModel>()

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const currentYear = today.getFullYear()
  const currentMonth = today.getMonth()

  let totalReceivableOpen = 0
  let totalReceivableOverdue = 0
  let totalReceivablePaidThisMonth = 0
  let totalPayableOpen = 0
  let totalReceivableOpenCount = 0
  let totalReceivableOverdueCount = 0

  allEntries.forEach((entry) => {
    const amount = Number(entry.amount) || 0
    const isPaid = Boolean(entry.paid_at)
    const due = entry.due_date ? new Date(entry.due_date) : null
    if (due) due.setHours(0, 0, 0, 0)
    const isOverdue = !isPaid && due ? due.getTime() < today.getTime() : false

    if (entry.type === 'receivable') {
      if (isPaid && entry.paid_at) {
        const pDate = new Date(entry.paid_at)
        if (pDate.getFullYear() === currentYear && pDate.getMonth() === currentMonth) {
          totalReceivablePaidThisMonth += amount
        }
      } else {
        totalReceivableOpen += amount
        totalReceivableOpenCount += 1
        if (isOverdue) {
          totalReceivableOverdue += amount
          totalReceivableOverdueCount += 1
        }
      }
    } else if (entry.type === 'payable') {
      if (!isPaid) {
        totalPayableOpen += amount
      }
    }
  })

  return {
    totalReceivableOpen,
    totalReceivableOverdue,
    totalReceivablePaidThisMonth,
    totalPayableOpen,
    totalReceivableOpenCount,
    totalReceivableOverdueCount,
  }
}
