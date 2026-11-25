import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel } from './clients'
import {
  getPaymentMethods,
  type PaymentMethodModel,
  formatPaymentMethodLabel,
  stripColorNamesFromCondition,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  calculateSingleDueDate,
} from './paymentMethods'
import { matchesSearch, formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { recordFinanceHistory, getCurrentAuthUserName } from './financeHistory'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
// [0.0.959] Link público /nota/<token> no corpo do WhatsApp do anexo —
// sem ele a mensagem saía sem link depois de "Clique no link abaixo..."
import { buildNfPublicLink } from './nfPublic'
import { getCompanyProfile } from './companyProfile'
import {
  buildReceivableDescription,
  composeFinanceDocLine,
  normalizeFinanceDescription,
} from '@/lib/financeDescription'
export type FinanceType = 'receivable' | 'payable'
export type FinanceStatus = 'aberto' | 'pago' | 'vencido'

export type FinanceStatusFilter = FinanceStatus | 'all' | 'pendentes'

export type PayableCategory =
  | 'Fornecedor'
  | 'Terceirizado'
  | 'Custos Fixos'
  | 'Custos Variáveis'
  | 'Folha de Pagamento'
  | 'Outros'

export type FinanceAttachmentCategory = 'Nota Fiscal' | 'XML' | 'Boleto' | 'Outros'

export interface FinanceAttachmentMeta {
  id?: string
  fileName: string
  category: FinanceAttachmentCategory
  uploadedAt?: string
  size?: number
}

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

  // Novos campos Bloco 2 e 3
  category?: string // Fornecedor, Terceirizado, Custos Fixos, Custos Variáveis, Folha de Pagamento
  provider_name?: string // Prestador / Fornecedor / Colaborador
  supplier?: string // Referência para o fornecedor vinculado
  invoice_number?: string // Número da NF
  attachments?: string[]
  attachments_meta?: FinanceAttachmentMeta[] | string

  // Vínculo com Ordem de Serviço (OS)
  service_order?: string
  order_number?: string
  installment_number?: number
  total_installments?: number

  // [0.0.847] Botão INCLUIR JUROS E MORA NO TOTAL A RECEBER — persistido no
  // lançamento: true = total inclui juros + mora; false = só o valor da venda.
  apply_fees?: boolean

  // [0.0.953] Etapa 3 — NF no contas a receber: envio + confirmação de recebimento
  nf_confirmed_at?: string
  nf_confirmed_by?: string
  nf_send_history?: unknown
  nf_share_token?: string

  // Rastreabilidade Financeira (quem incluiu e quem alterou com data/hora)
  created_by_name?: string
  created_by_user?: string
  updated_by_name?: string
  updated_by_user?: string

  expand?: {
    client?: ClientModel
    payment_method?: PaymentMethodModel
    service_order?: any
    supplier?: {
      id: string
      name: string
      trade_name?: string
      cnpj?: string
      phone?: string
      whatsapp?: string
      address?: string
      postal_code?: string
      email?: string
      city?: string
      state?: string
    }
    created_by_user?: {
      id: string
      name: string
      email: string
    }
    updated_by_user?: {
      id: string
      name: string
      email: string
    }
  }
}

export interface FinanceFilterOptions {
  type?: FinanceType | 'all'
  status?: FinanceStatusFilter
  clientId?: string
  search?: string
  category?: string
  serviceOrderId?: string
  startDate?: string
  endDate?: string
}

export function parseFinanceAttachmentsMeta(meta: any): FinanceAttachmentMeta[] {
  if (!meta) return []
  if (Array.isArray(meta)) return meta
  if (typeof meta === 'string') {
    try {
      const parsed = JSON.parse(meta)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function getFinanceAttachmentUrl(entry: FinanceEntryModel, fileName: string): string {
  return pb.files.getURL(entry, fileName)
}

/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(transcribeEntry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — last-resource link fallback. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Derives whether a finance entry is overdue based on due date and payment.
 * Rule requested:
 * "once payment date is set, mark as paid; otherwise open (or overdue if due < today)"
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  exp
    return window.location?.origin || ''
  } catch {
    return ''
  }
}
=======
/**
 * Deriva se uma entrada financeira está vencida com base na  data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: string
  status?: FinanceStatus
}): FinanceStatus {
  // Com data de pagamento preenchida -> Quitado (pago)
  if (entry.paid_at && String(entry.paid_at).trim() !== '') return 'pago'
  // Sem data de pagamento: a vencer ou vencido
  if (!entry.due_date) return 'aberto'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(entry.due_date)
  due.setHours(0, 0, 0, 0)
  if (due.getTime() < today.getTime()) {
    return 'vencido'
  }
  return 'aberto'
}
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: string
  status?: FinanceStatus
}): FinanceStatus {
  // Com data de pagto preenchida -> Quitado (pago)
  if (entry.paid_at && String(entry.paid_at).trim() !== '') return 'pago'
  // Sem data de pagamento: a vencer ou vencido
  if (!entry.deriveFinanceStatus) return 'aberto'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (due.getTime() < today.getTime()) {
    return 'vencido'
  }
  return 'aberto'
}
=======
/**
 * Deriva se uma entrada financeira está vencida with base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, if não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: string
  status?: FinanceStatus
}): FinanceStatus {
  // Com data de pagamento preenchida -> Quitado (pago)
  if (entry.paid_at && String(entry.paid_at).trim() !== '') return 'pago'
  // Sem data de pagamento: a vencer ou vencido
  if (!entry.due_date) return 'aberto'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(entry.due_date)
  due.setHours(0, 0, 0, 0)
  if (due.getTime() < today.getTime()) {
    return 'vencido'
  }
  return 'aberto'
}
=======
/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: validat
  status?: FinanceStatus
}): FinanceStatus {
  // Com data de pagamento preenchida -> Quitado (pago)
  if (entry.paid_at && String(entry.paid_at).trim() !== '') return 'pago'
  // Sem data de pagamento: a vencer ou vencido
  if (!entry.due_date) return 'aberto'
  const today = new Date()
  today.setHous(0, 0, 0, 0)
  const due = new Date(entry.due_date)
  due.setHours(0, 0, 0, 0)
  if (due.getTime() < today.getTime()) {
    return 'vencido'
  }
  return 'aberto'
}
=======
/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: string
  status?: FinanceStatus
}): FinanceStatus {
  // Com data de pagamento preenchida -> Quitado (pago)
  if (entry.paid_at && String(entry.paid_at).trim() !== '') return 'pago'
  // Sem data de pagamento: a vencer ou vencido
  if (!entry.due_date) return 'aberto'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(entry.due_date)
  due.setHours(0, 0, QA
  due.setHours(0, 0, 0, 0)
  if (due.getTime() < today.getTime()) {
    return 'vencido'
  }
  return 'aberto'
}
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
/** [0.0.960] Origem do painel — último recurso do link no corpo da mensagem. */
function getPanelOrigin(): string {
  try {
    return window.location?.origin || ''
  } catch {
    return ''
  }
}

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
=======
const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
=======
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)

/**
 * Deriva se uma entrada financeira está vencida com base na data de vencimento e pagamento.
 * Regra solicitada:
 * "assim que colocar a data do pagamento colocar com quitado, se não tiver a data a vencer" (ou vencido se due < hoje)
 */
export function deriveFinanceStatus(entry: {
  paid_at?: string | null
  due_date: string
  status?: FinanceStatus
}): FinanceStatus {
  // Com data de pagamento preenchida -> Quitado (pago)
  if (entry.paid_at && String(entry.paid_at).trim() !== '') return 'pago'
  // Sem data de pagamento: a vencer ou vencido
  if (!entry.due_date) return 'aberto'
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

  if (filters?.serviceOrderId) {
    parts.push(`service_order = '${filters.serviceOrderId}'`)
  }

  if (filters?.category && filters.category !== 'all') {
    parts.push(`category = '${filters.category}'`)
  }

  if (filters?.startDate && filters.startDate !== '0000-01-01') {
    // [0.0.854] '0000-01-01' (sentinela do padrão "tudo até o mês corrente")
    // não gera limite inferior — títulos vencidos de meses anteriores entram.
    parts.push(`due_date >= '${filters.startDate}'`)
  }

  if (filters?.endDate) {
    parts.push(`due_date <= '${filters.endDate} 23:59:59'`)
  }

  const options: { sort: string; filter?: string; expand: string } = {
    sort: '-due_date',
    expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
  }

  if (parts.length > 0) {
    options.filter = parts.join(' && ')
  }

  const records = await pb.collection('finance_entries').getFullList<FinanceEntryModel>(options)

  // Atualiza em memória o status derivado e parseia meta de anexos
  let resolved = records.map((r) => {
    const derived = deriveFinanceStatus(r)
    return {
      ...r,
      status: derived,
      attachments_meta: parseFinanceAttachmentsMeta(r.attachments_meta),
    }
  })

  // Busca textual tolerante a acentos e maiúsculas cobrindo todos os campos solicitados:
  // nome, cpf, cnpj, endereço, cep, telefone, whatsapp, valor, data pagamento, nº os, nº proposta, data vencimento
  if (filters?.search && filters.search.trim()) {
    const term = filters.search
    resolved = resolved.filter((e) => {
      const c = e.expand?.client
      const s = e.expand?.supplier
      const so = e.expand?.service_order
      const pm = e.expand?.payment_method

      const parts: string[] = [
        e.description || '',
        e.notes || '',
        e.provider_name || '',
        e.invoice_number || '',
        e.category || '',
        pm?.name || '',
      ]

      // Valores monetários (bruto, formatado BRL e com ",00")
      if (typeof e.amount === 'number') {
        parts.push(String(e.amount))
        parts.push(formatCurrencyBRL(e.amount))
        parts.push(formatDate2Digits ? formatCurrencyBRL(e.amount).replace(/\s/g, '') : '')
      }

      // Datas: vencimento e pagamento (ISO, YYYY-MM-DD e DD/MM/AAAA)
      if (e.due_date) {
        parts.push(e.due_date)
        parts.push(e.due_date.slice(0, 10))
        parts.push(formatDate2Digits(e.due_date))
      }
      if (e.paid_at) {
        parts.push(e.paid_at)
        parts.push(e.paid_at.slice(0, 10))
        parts.push(formatDate2Digits(e.paid_at))
      }

      // Números de OS e Proposta
      const soNum = so?.number || e.order_number || ''
      if (soNum) parts.push(soNum)
      const refProp = so?.ref_proposal_number || ''
      if (refProp) parts.push(refProp)

      // Cliente: nome, fantasia, CPF, CNPJ, endereço, número, complemento, bairro, cidade, CEP, telefone, whatsapp
      if (c) {
        if (c.name) parts.push(c.name)
        if (c.trade_name) parts.push(c.trade_name)
        if (c.cnpj) {
          parts.push(c.cnpj)
          parts.push(c.cnpj.replace(/\D/g, ''))
        }
        if (c.cpf) {
          parts.push(c.cpf)
          parts.push(c.cpf.replace(/\D/g, ''))
        }
        if (c.phone) {
          parts.push(c.phone)
          parts.push(c.phone.replace(/\D/g, ''))
        }
        if (c.whatsapp) {
          parts.push(c.whatsapp)
          parts.push(c.whatsapp.replace(/\D/g, ''))
        }
        if (c.finance_phone) parts.push(c.finance_phone.replace(/\D/g, ''), c.finance_phone)
        if (c.finance_whatsapp)
          parts.push(c.finance_whatsapp.replace(/\D/g, ''), c.finance_whatsapp)
        if (c.purchase_phone) parts.push(c.purchase_phone.replace(/\D/g, ''), c.purchase_phone)
        if (c.purchase_whatsapp)
          parts.push(c.purchase_whatsapp.replace(/\D/g, ''), c.purchase_whatsapp)
        if (c.address) parts.push(c.address)
        if (c.number) parts.push(c.number)
        if (c.complement) parts.push(c.complement)
        if (c.neighborhood) parts.push(c.neighborhood)
        if (c.city) parts.push(c.city)
        if (c.state) parts.push(c.state)
        if (c.postal_code) {
          parts.push(c.postal_code)
          parts.push(c.postal_code.replace(/\D/g, ''))
        }
      }

      // Fornecedor (contas a pagar): nome, fantasia, CNPJ, telefone, whatsapp, endereço, CEP, cidade
      if (s) {
        if (s.name) parts.push(s.name)
        if (s.trade_name) parts.push(s.trade_name)
        if (s.cnpj) {
          parts.push(s.cnpj)
          parts.push(s.cnpj.replace(/\D/g, ''))
        }
        if (s.phone) {
          parts.push(s.phone)
          parts.push(s.phone.replace(/\D/g, ''))
        }
        if (s.whatsapp) {
          parts.push(s.whatsapp)
          parts.push(s.whatsapp.replace(/\D/g, ''))
        }
        if (s.address) parts.push(s.address)
        if (s.city) parts.push(s.city)
        if (s.postal_code) {
          parts.push(s.postal_code)
          parts.push(s.postal_code.replace(/\D/g, ''))
        }
      }

      const hay = parts.filter(Boolean).join(' ')
      return matchesSearch(hay, term)
    })
  }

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
    expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
  })
  return {
    ...r,
    status: deriveFinanceStatus(r),
    attachments_meta: parseFinanceAttachmentsMeta(r.attachments_meta),
  }
}

/**
 * Cria nova entrada financeira com suporte a upload de arquivos, rastreabilidade do operador e sincronização de débitos.
 */
export async function createFinanceEntry(
  data: Partial<FinanceEntryModel>,
  files?: File[],
): Promise<FinanceEntryModel> {
  const currentUser = pb.authStore.record as any
  const payload: any = { ...data }

  const derivedStatus = deriveFinanceStatus({
    paid_at: payload.paid_at,
    due_date: payload.due_date,
    status: payload.status,
  })
  payload.status = derivedStatus

  // 0.0.715: descrição nunca nasce com prefixo dobrado ("OS OS nº 1/26")
  if (typeof payload.description === 'string' && payload.description.trim()) {
    payload.description = normalizeFinanceDescription(payload.description)
  }

  // Rastreabilidade de quem incluiu
  if (!payload.created_by_user && currentUser?.id) {
    payload.created_by_user = currentUser.id
  }
  if (!payload.created_by_name && (currentUser?.name || currentUser?.email)) {
    payload.created_by_name = currentUser.name || currentUser.email
  }
  if (!payload.updated_by_name && (currentUser?.name || currentUser?.email)) {
    payload.updated_by_name = currentUser.name || currentUser.email
  }
  if (!payload.updated_by_user && currentUser?.id) {
    payload.updated_by_user = currentUser.id
  }

  if (payload.attachments_meta && typeof payload.attachments_meta !== 'string') {
    payload.attachments_meta = JSON.stringify(payload.attachments_meta)
  }

  let created: FinanceEntryModel
  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    for (const f of files) {
      formData.append('attachments', f)
    }
    created = await pb.collection('finance_entries').create<FinanceEntryModel>(formData, {
      expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
    })
  } else {
    created = await pb.collection('finance_entries').create<FinanceEntryModel>(payload, {
      expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
    })
  }

  if (created.client && created.type === 'receivable') {
    await syncClientOverdueDebts(created.client)
  }

  // Registra histórico de criação
  try {
    const typeLabel = created.type === 'payable' ? 'CONTA A PAGAR' : 'CONTA A RECEBER'
    const detailParts: string[] = [
      `TIPO: ${typeLabel}`,
      `DESCRIÇÃO: ${created.description || ''}`,
      `VALOR: ${formatCurrencyBRL(created.amount || 0)}`,
      `VENCIMENTO: ${formatDate2Digits(created.due_date)}`,
    ]
    if (created.order_number) detailParts.push(`OS: ${created.order_number}`)
    if (created.installment_number && created.total_installments) {
      detailParts.push(`PARCELA: ${created.installment_number}/${created.total_installments}`)
    }
    await recordFinanceHistory({
      entry_id: created.id,
      usuario: payload.created_by_name || getCurrentAuthUserName(),
      acao: 'CRIAÇÃO DO LANÇAMENTO',
      detalhe: detailParts.join(' | '),
    })
  } catch (histErr) {
    console.warn('Erro ao registrar histórico de criação financeira:', histErr)
  }

  return {
    ...created,
    status: deriveFinanceStatus(created),
    attachments_meta: parseFinanceAttachmentsMeta(created.attachments_meta),
  }
}

/**
 * Atualiza entrada financeira, grava autor da alteração e recalcula débitos do cliente associado.
 */
export async function updateFinanceEntry(
  id: string,
  data: Partial<FinanceEntryModel>,
  newFiles?: File[],
  keepOldAttachments?: string[],
): Promise<FinanceEntryModel> {
  const currentUser = pb.authStore.record as any
  const payload: any = { ...data }

  if (payload.due_date || payload.paid_at !== undefined) {
    payload.status = deriveFinanceStatus({
      paid_at: payload.paid_at,
      due_date: payload.due_date,
      status: payload.status,
    })
  }

  // 0.0.715: descrição nunca é regravada com prefixo dobrado ("OS OS nº 1/26")
  if (typeof payload.description === 'string' && payload.description.trim()) {
    payload.description = normalizeFinanceDescription(payload.description)
  }

  // Grava quem alterou e quando (updated é automático do PB)
  if (currentUser?.id) {
    payload.updated_by_user = currentUser.id
  }
  if (currentUser?.name || currentUser?.email) {
    payload.updated_by_name = currentUser.name || currentUser.email
  }

  if (payload.attachments_meta && typeof payload.attachments_meta !== 'string') {
    payload.attachments_meta = JSON.stringify(payload.attachments_meta)
  }

  // Carrega registro anterior para gerar diff no histórico
  let oldEntry: FinanceEntryModel | null = null
  try {
    oldEntry = await pb.collection('finance_entries').getOne<FinanceEntryModel>(id)
  } catch {
    /* intentionally ignored */
  }

  let updated: FinanceEntryModel
  if (newFiles && newFiles.length > 0) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    if (keepOldAttachments) {
      for (const att of keepOldAttachments) {
        formData.append('attachments', att)
      }
    }
    for (const f of newFiles) {
      formData.append('attachments', f)
    }
    updated = await pb.collection('finance_entries').update<FinanceEntryModel>(id, formData, {
      expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
    })
  } else if (keepOldAttachments !== undefined) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    for (const att of keepOldAttachments) {
      formData.append('attachments', att)
    }
    updated = await pb.collection('finance_entries').update<FinanceEntryModel>(id, formData, {
      expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
    })
  } else {
    updated = await pb.collection('finance_entries').update<FinanceEntryModel>(id, payload, {
      expand: 'client,payment_method,service_order,created_by_user,updated_by_user,supplier',
    })
  }

  if (updated.client && updated.type === 'receivable') {
    await syncClientOverdueDebts(updated.client)
  }

  // Registra histórico de alteração comparando campos de/para
  try {
    if (oldEntry) {
      const changes: string[] = []
      if (payload.amount !== undefined && Number(oldEntry.amount) !== Number(payload.amount)) {
        changes.push(
          `VALOR: DE ${formatCurrencyBRL(oldEntry.amount)} PARA ${formatCurrencyBRL(payload.amount)}`,
        )
      }
      if (
        payload.description !== undefined &&
        (oldEntry.description || '') !== (payload.description || '')
      ) {
        changes.push(
          `DESCRIÇÃO: DE "${oldEntry.description || ''}" PARA "${payload.description || ''}"`,
        )
      }
      const oldDue = oldEntry.due_date ? oldEntry.due_date.slice(0, 10) : ''
      const newDue = payload.due_date ? String(payload.due_date).slice(0, 10) : ''
      if (newDue && oldDue !== newDue) {
        changes.push(
          `VENCIMENTO: DE ${formatDate2Digits(oldDue)} PARA ${formatDate2Digits(newDue)}`,
        )
      }
      const oldPaid = oldEntry.paid_at ? oldEntry.paid_at.slice(0, 10) : ''
      const newPaid = payload.paid_at ? String(payload.paid_at).slice(0, 10) : ''
      if (payload.paid_at !== undefined && oldPaid !== newPaid) {
        if (newPaid) {
          changes.push(`QUITAÇÃO: MARCADO COMO QUITADO EM ${formatDate2Digits(newPaid)}`)
        } else {
          changes.push(`QUITAÇÃO REVERTIDA: DATA DE PAGAMENTO REMOVIDA (STATUS VOLTOU PARA ABERTO)`)
        }
      }
      if (
        payload.category !== undefined &&
        (oldEntry.category || '') !== (payload.category || '')
      ) {
        changes.push(`CATEGORIA: DE "${oldEntry.category || ''}" PARA "${payload.category || ''}"`)
      }
      if (
        payload.provider_name !== undefined &&
        (oldEntry.provider_name || '') !== (payload.provider_name || '')
      ) {
        changes.push(
          `PRESTADOR/FORNECEDOR: DE "${oldEntry.provider_name || ''}" PARA "${payload.provider_name || ''}"`,
        )
      }
      if (
        payload.invoice_number !== undefined &&
        (oldEntry.invoice_number || '') !== (payload.invoice_number || '')
      ) {
        changes.push(
          `Nº DA NF: DE "${oldEntry.invoice_number || ''}" PARA "${payload.invoice_number || ''}"`,
        )
      }
      if (newFiles && newFiles.length > 0) {
        changes.push(`ANEXOS: ${newFiles.length} NOVO(S) ARQUIVO(S) ENVIADO(S)`)
      }

      const actionName =
        payload.paid_at !== undefined && !payload.paid_at && oldPaid
          ? 'REVERSÃO DE QUITAÇÃO'
          : payload.paid_at && !oldPaid
            ? 'QUITAÇÃO DE TÍTULO'
            : 'EDIÇÃO DO LANÇAMENTO'

      const detailText = changes.length > 0 ? changes.join(' | ') : 'DADOS ATUALIZADOS'

      await recordFinanceHistory({
        entry_id: id,
        usuario: payload.updated_by_name || getCurrentAuthUserName(),
        acao: actionName,
        detalhe: detailText,
      })
    }
  } catch (histErr) {
    console.warn('Erro ao registrar histórico de atualização financeira:', histErr)
  }

  return {
    ...updated,
    status: deriveFinanceStatus(updated),
    attachments_meta: parseFinanceAttachmentsMeta(updated.attachments_meta),
  }
}

/**
 * Marca como pago rapidamente e registra no histórico.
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

/**
 * Reverte a quitação de um lançamento (volta para status aberto/pendente, limpando paid_at)
 * e registra no histórico com autoria do usuário logado.
 */
export async function revertFinanceEntryQuotation(id: string): Promise<FinanceEntryModel> {
  return await updateFinanceEntry(id, {
    paid_at: '',
    status: 'aberto',
  })
}

export interface UpdateFinanceInstallmentItem {
  /** [0.0.946] NF da MRT Busmar gravada na parcela (nota emitida p/ aquele desmembramento). */
  invoice_number?: string
  id: string
  due_date?: string
  amount?: number
}

/**
 * Atualiza valores e/ou vencimentos de uma lista de parcelas do lançamento financeiro.
 */
export async function updateFinanceInstallments(
  installments: UpdateFinanceInstallmentItem[],
): Promise<void> {
  for (const item of installments) {
    const payload: Partial<FinanceEntryModel> = {}
    if (item.due_date) {
      payload.due_date = new Date(item.due_date).toISOString()
    }
    if (typeof item.amount === 'number' && !isNaN(item.amount)) {
      payload.amount = item.amount
    }
    // [0.0.946] Persiste a NF da MRT Busmar na parcela (campo existente, sem coluna nova).
    if (item.invoice_number !== undefined) {
      payload.invoice_number = item.invoice_number
    }
    if (Object.keys(payload).length > 0) {
      await updateFinanceEntry(item.id, payload)
    }
  }
}

/**
 * Regra de exclusão solicitada:
 * "a exclusão só pode ser dada pelo administrador ou seja dada a permissão"
 * Verifica se o usuário atual é administrador ou se tem permissão do Financeiro antes de excluir.
 */
export async function deleteFinanceEntry(id: string): Promise<boolean> {
  const currentUser = pb.authStore.record as any
  const email = (currentUser?.email || '').toLowerCase().trim()
  const isAdmin =
    email === 'marcostraca@icloud.com' ||
    email.includes('admin') ||
    currentUser?.is_admin === true ||
    currentUser?.role === 'admin'

  let canDelete = isAdmin

  if (!canDelete && currentUser) {
    // Checa se o colaborador pertence ao departamento financeiro ou tem permissão de faturamento/financeiro
    try {
      const sellers = await pb.collection('sellers').getFullList({
        filter: `email = '${email}'`,
        expand: 'department',
      })
      for (const s of sellers) {
        const dept = (s.expand?.department?.name || '').toLowerCase()
        const role = (s.role || '').toLowerCase()
        if (
          dept.includes('financ') ||
          role.includes('financ') ||
          role.includes('crédito') ||
          role.includes('credito') ||
          role.includes('fatur')
        ) {
          canDelete = true
          break
        }
      }
    } catch (e) {
      console.warn('Erro ao verificar permissão do colaborador para exclusão:', e)
    }
  }

  if (!canDelete) {
    throw new Error(
      'A exclusão de lançamentos financeiros é restrita ao Administrador ou a colaboradores com permissão do departamento Financeiro.',
    )
  }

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

export interface ClientCreditBalanceSummary {
  creditLimit: number
  hasLimit: boolean
  openTitlesTotal: number
  availableBalance: number
  isOverLimit: boolean
}

/**
 * Calcula LIMITE e SALDO DISPONÍVEL do cliente.
 * Saldo = Limite de crédito - soma de todos os títulos em aberto (vencidos + a vencer não pagos).
 */
export async function getClientCreditBalance(
  clientId: string,
  clientCreditLimit?: number,
): Promise<ClientCreditBalanceSummary> {
  if (!clientId) {
    return {
      creditLimit: 0,
      hasLimit: false,
      openTitlesTotal: 0,
      availableBalance: 0,
      isOverLimit: false,
    }
  }

  let limit = typeof clientCreditLimit === 'number' ? clientCreditLimit : 0
  if (limit <= 0) {
    try {
      const c = await pb.collection('clients').getOne<ClientModel>(clientId)
      limit = Number(c.credit_limit || c.approved_credit || 0)
    } catch {
      limit = 0
    }
  }

  const overview = await getClientFinanceOverview(clientId)
  const openTitlesTotal = (overview.openTotal || 0) + (overview.overdueTotal || 0)
  const availableBalance = limit > 0 ? limit - openTitlesTotal : 0

  return {
    creditLimit: limit,
    hasLimit: limit > 0,
    openTitlesTotal,
    availableBalance,
    isOverLimit: limit > 0 && availableBalance < 0,
  }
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
    const clientRec = await pb.collection('clients').getOne<ClientModel>(clientId)

    const updatePayload: Record<string, any> = {
      has_overdue_debts: summary.hasDebts,
    }

    // Regra da Condição de Faturamento:
    // - Cliente com títulos em aberto/vencidos no financeiro fica com condição BLOQUEADO
    // - Quando o último título em aberto é quitado, volta automaticamente para À VISTA (e pode ser reenviado para análise)
    const currentCond = (clientRec.billing_condition || '').trim().toUpperCase()

    if (summary.hasDebts) {
      if (currentCond !== 'BLOQUEADO') {
        updatePayload.billing_condition = 'BLOQUEADO'
        try {
          await pb.collection('billing_release_history').create({
            client: clientId,
            billing_released: false,
            status_label: 'BLOQUEADO',
            responsible_name: 'SISTEMA AUTOMÁTICO',
            notes: `BLOQUEADO AUTOMATICAMENTE: ${summary.overdueCount} TÍTULO(S) EM ABERTO/VENCIDO(S) NO TOTAL DE R$ ${summary.overdueTotal.toFixed(2)}.`,
          })
        } catch {
          /* intentionally ignored */
        }
      }
    } else {
      // Sem débitos vencidos: se estava BLOQUEADO, volta para À VISTA
      if (currentCond === 'BLOQUEADO') {
        updatePayload.billing_condition = 'À VISTA — AUTOMÁTICO DO SISTEMA'
        try {
          await pb.collection('billing_release_history').create({
            client: clientId,
            billing_released: false,
            status_label: 'À VISTA — AUTOMÁTICO DO SISTEMA',
            responsible_name: 'SISTEMA AUTOMÁTICO',
            notes:
              'QUITAÇÃO DE TÍTULOS CONCLUÍDA. CONDIÇÃO RESTAURADA AUTOMATICAMENTE PARA À VISTA.',
          })
        } catch {
          /* intentionally ignored */
        }
      }
    }

    await pb.collection('clients').update(clientId, updatePayload)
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

/**
 * Monta o texto de mensagem com link para envio de documento/anexo financeiro
 * (Nota Fiscal, XML, Boleto ou Geral) exclusivamente para os contatos cadastrados do cliente.
 */
export function buildFinanceAttachmentMessage(
  entry: FinanceEntryModel,
  fileName: string,
  category: FinanceAttachmentCategory,
  client?: ClientModel,
  collaboratorName: string = 'Financeiro MRT Busmar',
  additionalNotes?: string,
): { subject: string; body: string; fileUrl: string } {
  const c = client || entry.expand?.client
  const clientName = c?.trade_name || c?.name || 'Cliente'
  // [0.0.959] O CORPO termina sempre com um link CLICÁVEL depois de
  // "Clique no link abaixo para visualizar / baixar o anexo:".
  // Prioridade: link público /nota/<token> (cliente confirma o recebimento →
  // ✔ verde no Financeiro e na lista de OS); sem token, a URL real do arquivo
  // anexado. Nunca sai sem link: se não houver nem token nem anexo, usa a
  // origem do painel (o sanitizador preserva links úteis; a /nota/ e o
  // arquivo do anexo passam ilesos).
  const linkUrl =
    buildNfPublicLink(entry) || getFinanceAttachmentUrl(entry, fileName) || getPanelOrigin()
  const formattedAmount = Number(entry.amount || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const dueDateStr = entry.due_date
    ? new Date(entry.due_date).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : 'Conforme documento'

  // 0.0.715: descrição normalizada (sem "OS OS"/"PS PS") e sem repetir NF/OS que já estão nela
  const docLine = composeFinanceDocLine(entry.description, entry.invoice_number, entry.order_number)
  const cleanDescription = normalizeFinanceDescription(entry.description || '')

  const subject = `Envio de Documento: ${category} - MRT Busmar (${cleanDescription || 'Financeiro'})`

  const notesBlock = additionalNotes
    ? `\n📝 *Observações / Envio Notas:*\n${additionalNotes}\n`
    : ''

  const body =
    `Olá, *${clientName}*! Tudo bem?\n\n` +
    `Segue o arquivo referente ao documento financeiro da *MRT Busmar*:\n\n` +
    `📄 *Documento:* ${category}\n` +
    `📁 *Arquivo:* ${fileName}\n` +
    `💼 *Descrição:* ${cleanDescription || 'Lançamento Financeiro'}\n` +
    (docLine !== cleanDescription ? `🧾 *Referência:* ${docLine}\n` : '') +
    `💰 *Valor:* *${formattedAmount}*\n` +
    `🗓️ *Vencimento:* ${dueDateStr}\n\n` +
    `🔗 *Clique no link abaixo para visualizar / baixar o anexo:*\n${linkUrl}\n` +
    notesBlock +
    `\nPermanecemos à disposição caso precise de mais informações.\n\n` +
    `Atenciosamente,\n*${collaboratorName}* · MRT Busmar\nLinha Depto. Financeiro: (21) 97993-0116`

  return { subject, body, fileUrl }
}

/**
 * Gera URL de WhatsApp (wa.me) para envio de anexo financeiro
 * Utiliza o contexto da Linha do Depto. Financeiro & Cobrança.
 * Usa SOMENTE os contatos cadastrados na ficha do cliente (finance_whatsapp -> purchase_whatsapp -> whatsapp -> telefone).
 */
export function buildFinanceAttachmentWhatsAppUrl(
  entry: FinanceEntryModel,
  fileName: string,
  category: FinanceAttachmentCategory,
  client?: ClientModel,
  collaboratorName?: string,
  additionalNotes?: string,
): string | null {
  const c = client || entry.expand?.client
  if (!c) return null

  // Contatos estritamente cadastrados na ficha do cliente
  const rawPhone =
    c.finance_whatsapp || c.purchase_whatsapp || c.whatsapp || c.finance_phone || c.phone || ''
  const cleanNumber = rawPhone.replace(/\D/g, '')
  if (!cleanNumber) return null

  const finalPhone = cleanNumber.length <= 11 ? `55${cleanNumber}` : cleanNumber
  const { body } = buildFinanceAttachmentMessage(
    entry,
    fileName,
    category,
    c,
    collaboratorName,
    additionalNotes,
  )

  // 0.0.714: nunca incluir a URL da logo como texto no corpo do WhatsApp
  return `https://wa.me/${finalPhone}?text=${encodeURIComponent(sanitizeWhatsAppBody(body))}`
}

/**
 * Gera URL mailto: para envio de anexo financeiro
 * Usa SOMENTE os e-mails cadastrados na ficha do cliente (finance_email -> invoice_email -> purchase_email -> email).
 */
export function buildFinanceAttachmentMailtoUrl(
  entry: FinanceEntryModel,
  fileName: string,
  category: FinanceAttachmentCategory,
  client?: ClientModel,
  collaboratorName?: string,
  additionalNotes?: string,
): string | null {
  const c = client || entry.expand?.client
  if (!c) return null

  // E-mails estritamente cadastrados na ficha do cliente
  const targetEmail = c.finance_email || c.invoice_email || c.purchase_email || c.email || ''
  if (!targetEmail) return null

  const { subject, body } = buildFinanceAttachmentMessage(
    entry,
    fileName,
    category,
    c,
    collaboratorName,
    additionalNotes,
  )
  const emailBody = body.replace(/\*/g, '')

  return `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(emailBody)}`
}

/**
 * Faz download do arquivo de anexo do lançamento financeiro forçando o download com o nome original
 */
export async function downloadFinanceAttachment(
  entry: FinanceEntryModel,
  fileName: string,
  _meta?: FinanceAttachmentMeta,
) {
  const fileUrl = getFinanceAttachmentUrl(entry, fileName)
  try {
    const res = await fetch(fileUrl)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    try {
      document.body.removeChild(a)
    } catch {
      /* nó já removido fora do controle deste código */
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
  } catch (err) {
    console.warn('Fallback download direto:', err)
    const a = document.createElement('a')
    a.href = fileUrl
    a.download = fileName
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    try {
      document.body.removeChild(a)
    } catch {
      /* nó já removido fora do controle deste código */
    }
  }
}

export interface GenerateReceivablesFromOrderOptions {
  orderId?: string
  orderNumber: string
  client: string
  total: number
  paymentTerm?: string
  installmentsData?: any[] | string
  refProposalNumber?: string
  issueDate?: string
  responsibleName?: string
}

export interface OrderReceivablesSummary {
  orderId?: string
  orderNumber?: string
  totalInstallments: number
  totalAmount: number
  paidCount: number
  paidTotal: number
  openCount: number
  openTotal: number
  overdueCount: number
  overdueTotal: number
  status: 'liquidado' | 'parcial' | 'aberto' | 'vencido' | 'sem_contas'
  entries: FinanceEntryModel[]
}

/**
 * Auxiliar interno: calcula as entradas ideais esperadas para a OS
 */
async function buildExpectedReceivablesForOrder(
  options: GenerateReceivablesFromOrderOptions,
): Promise<{ expectedEntries: Partial<FinanceEntryModel>[]; matchedPaymentMethodId?: string }> {
  const {
    orderId,
    orderNumber,
    client: clientId,
    total,
    paymentTerm,
    installmentsData,
    refProposalNumber,
    issueDate,
    responsibleName,
  } = options

  let matchedPaymentMethodId: string | undefined = undefined
  let paymentMethodsList: PaymentMethodModel[] = []
  try {
    paymentMethodsList = await getPaymentMethods()
    if (paymentTerm && paymentTerm.trim()) {
      const cleanTerm = paymentTerm.toLowerCase().trim()
      const found = paymentMethodsList.find(
        (pm) =>
          pm.name.toLowerCase().trim() === cleanTerm ||
          formatPaymentMethodLabel(pm).toLowerCase().trim() === cleanTerm ||
          stripColorNamesFromCondition(pm.name).toLowerCase().trim() === cleanTerm,
      )
      if (found) {
        matchedPaymentMethodId = found.id
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar métodos de pagamento para título financeiro:', err)
  }

  // Forma de pagamento de cada parcela da OS (ex.: sinal + retirada); cai na forma da condição se não casar
  const findMethodIdByName = (name: string): string | undefined => {
    const clean = name.toLowerCase().trim()
    if (!clean) return undefined
    return paymentMethodsList.find(
      (pm) =>
        pm.name.toLowerCase().trim() === clean ||
        formatPaymentMethodLabel(pm).toLowerCase().trim() === clean ||
        stripColorNamesFromCondition(pm.name).toLowerCase().trim() === clean,
    )?.id
  }

  let parsedInstallments: any[] = []
  if (Array.isArray(installmentsData)) {
    parsedInstallments = installmentsData
  } else if (typeof installmentsData === 'string' && installmentsData.trim()) {
    try {
      parsedInstallments = JSON.parse(installmentsData)
    } catch {
      parsedInstallments = []
    }
  }

  const baseDate = issueDate ? new Date(issueDate) : new Date()
  const validBaseDate = isNaN(baseDate.getTime()) ? new Date() : baseDate
  const baseDateIso = validBaseDate.toISOString()
  // 0.0.758: vencimento calculado da parcela única (dias corridos/dia fixo), quando a forma tiver
  let singlePaymentDueDate: Date | undefined

  const entriesToCreate: Partial<FinanceEntryModel>[] = []

  if (parsedInstallments.length > 1) {
    const totalInst = parsedInstallments.length
    parsedInstallments.forEach((inst, index) => {
      const instNum = index + 1
      const instAmount = Number(inst.amount) || Number((total / totalInst).toFixed(2))
      const rawDue = inst.dueDate || inst.vencimento
      let dueDateIso = rawDue ? new Date(rawDue).toISOString() : baseDateIso

      const instLabel = inst.label || `Parcela ${instNum}/${totalInst}`
      const instForma = String(inst.forma_pagamento || '').trim()
      const formaLabel = instForma ? ` · Forma: ${instForma}` : ''

      entriesToCreate.push({
        type: 'receivable',
        client: clientId,
        service_order: orderId || undefined,
        order_number: orderNumber,
        installment_number: instNum,
        total_installments: totalInst,
        payment_method:
          findMethodIdByName(String(inst?.forma_pagamento || '')) || matchedPaymentMethodId,
        category: 'Recebimento Comercial',
        description: buildReceivableDescription({
          prefix: 'Recebimento',
          orderNumber,
          suffix: `(${instLabel})`,
          refProposalNumber,
        }),
        amount: instAmount,
        due_date: dueDateIso,
        notes: normalizeFinanceDescription(
          `Gerado automaticamente da OS ${orderNumber}${refProposalNumber ? ` (Proposta ${refProposalNumber})` : ''} · Condição: ${paymentTerm || 'Parcelado'}${formaLabel}.`,
        ),
        created_by_name: responsibleName || 'Sistema / Comercial',
      })
    })
  } else if (parsedInstallments.length === 1) {
    const inst = parsedInstallments[0]
    const rawDue = inst.dueDate || inst.vencimento
    const dueDateIso = rawDue ? new Date(rawDue).toISOString() : baseDateIso
    entriesToCreate.push({
      type: 'receivable',
      client: clientId,
      service_order: orderId || undefined,
      order_number: orderNumber,
      installment_number: 1,
      total_installments: 1,
      payment_method:
        findMethodIdByName(String(inst?.forma_pagamento || '')) || matchedPaymentMethodId,
      category: 'Recebimento Comercial',
      description: buildReceivableDescription({
        prefix: 'Recebimento',
        orderNumber,
        refProposalNumber,
      }),
      amount: Number(inst.amount) || total,
      due_date: dueDateIso,
      notes: normalizeFinanceDescription(
        `Gerado automaticamente da OS ${orderNumber}${refProposalNumber ? ` (Proposta ${refProposalNumber})` : ''} · Condição: ${paymentTerm || 'À vista'}.`,
      ),
      created_by_name: responsibleName || 'Sistema / Comercial',
    })
  } else {
    let isSinglePayment = true
    let installmentsCount = 1
    let dayOffsets = [0]

    if (matchedPaymentMethodId) {
      const pm = paymentMethodsList.find((p) => p.id === matchedPaymentMethodId)
      if (pm && (pm.installments || 1) > 1) {
        isSinglePayment = false
        installmentsCount = pm.installments || 1
        dayOffsets = calculateInstallmentDayOffsets(pm)
      } else if (pm) {
        // 0.0.758: parcela única com vencimento_dias/dia_fixo_mes (ex.: FATURADO 28 DD) —
        // o título único nasce com a data de vencimento calculada, não na data de emissão
        const singleDue = calculateSingleDueDate(pm, validBaseDate)
        if (singleDue) {
          singlePaymentDueDate = singleDue
        }
      }
    }

    const matchedMethodObj = matchedPaymentMethodId
      ? paymentMethodsList.find((p) => p.id === matchedPaymentMethodId)
      : undefined
    const isDividedCash = Boolean(matchedMethodObj?.permite_dividir)

    if (isDividedCash) {
      const { sinalAmount, restanteAmount, percent } = calculateDividedCashAmounts(
        total,
        matchedMethodObj,
      )

      entriesToCreate.push({
        type: 'receivable',
        client: clientId,
        service_order: orderId || undefined,
        order_number: orderNumber,
        installment_number: 1,
        total_installments: 2,
        payment_method: matchedPaymentMethodId,
        category: 'Recebimento Comercial',
        description: buildReceivableDescription({
          prefix: 'Recebimento',
          orderNumber,
          suffix: `(Sinal ${percent}%)`,
          refProposalNumber,
        }),
        amount: sinalAmount,
        due_date: baseDateIso,
        notes: normalizeFinanceDescription(
          `Sinal gerado automaticamente da OS ${orderNumber}${refProposalNumber ? ` (Proposta ${refProposalNumber})` : ''} · Condição: ${paymentTerm || 'À vista'} (Sinal + Restante).`,
        ),
        created_by_name: responsibleName || 'Sistema / Comercial',
      })

      entriesToCreate.push({
        type: 'receivable',
        client: clientId,
        service_order: orderId || undefined,
        order_number: orderNumber,
        installment_number: 2,
        total_installments: 2,
        payment_method: matchedPaymentMethodId,
        category: 'Recebimento Comercial',
        description: buildReceivableDescription({
          prefix: 'Recebimento',
          orderNumber,
          suffix: '(Restante na Retirada)',
          refProposalNumber,
        }),
        amount: restanteAmount,
        due_date: baseDateIso,
        notes: normalizeFinanceDescription(
          `Restante na entrega gerado automaticamente da OS ${orderNumber}${refProposalNumber ? ` (Proposta ${refProposalNumber})` : ''} · Condição: ${paymentTerm || 'À vista'} (Sinal + Restante).`,
        ),
        created_by_name: responsibleName || 'Sistema / Comercial',
      })
    } else if (isSinglePayment || installmentsCount <= 1) {
      // 0.0.758: título único vence conforme o vencimento único da forma (ex.: FATURADO 28 DD)
      const singleEntryDueIso = singlePaymentDueDate
        ? singlePaymentDueDate.toISOString()
        : baseDateIso
      entriesToCreate.push({
        type: 'receivable',
        client: clientId,
        service_order: orderId || undefined,
        order_number: orderNumber,
        installment_number: 1,
        total_installments: 1,
        payment_method: matchedPaymentMethodId,
        category: 'Recebimento Comercial',
        description: buildReceivableDescription({
          prefix: 'Recebimento',
          orderNumber,
          refProposalNumber,
        }),
        amount: total,
        due_date: singleEntryDueIso,
        notes: normalizeFinanceDescription(
          `Gerado automaticamente da OS ${orderNumber}${refProposalNumber ? ` (Proposta ${refProposalNumber})` : ''} · Condição: ${paymentTerm || 'À vista'}.`,
        ),
        created_by_name: responsibleName || 'Sistema / Comercial',
      })
    } else {
      const dueDates = calculateDueDatePreviews(validBaseDate, dayOffsets)
      const portion = Math.floor((total / installmentsCount) * 100) / 100
      const remainder = Math.round((total - portion * installmentsCount) * 100) / 100

      for (let i = 0; i < installmentsCount; i++) {
        const instNum = i + 1
        const instVal = i === 0 ? portion + remainder : portion
        const d = dueDates[i] || validBaseDate
        entriesToCreate.push({
          type: 'receivable',
          client: clientId,
          service_order: orderId || undefined,
          order_number: orderNumber,
          installment_number: instNum,
          total_installments: installmentsCount,
          payment_method: matchedPaymentMethodId,
          category: 'Recebimento Comercial',
          description: buildReceivableDescription({
            prefix: 'Recebimento',
            orderNumber,
            suffix: `(Parcela ${instNum}/${installmentsCount})`,
            refProposalNumber,
          }),
          amount: instVal,
          due_date: d.toISOString(),
          notes: normalizeFinanceDescription(
            `Gerado automaticamente da OS ${orderNumber}${refProposalNumber ? ` (Proposta ${refProposalNumber})` : ''} · Condição: ${paymentTerm || 'Parcelado'}.`,
          ),
          created_by_name: responsibleName || 'Sistema / Comercial',
        })
      }
    }
  }

  return { expectedEntries: entriesToCreate, matchedPaymentMethodId }
}

/**
 * Busca títulos vinculados a uma OS por ID e/ou Número
 */
export async function getReceivablesByServiceOrder(
  orderId?: string,
  orderNumber?: string,
): Promise<FinanceEntryModel[]> {
  const filterParts: string[] = [`type = 'receivable'`]
  const orClauses: string[] = []

  if (orderId && orderId.trim()) {
    orClauses.push(`service_order = '${orderId.replace(/'/g, "''").trim()}'`)
  }
  if (orderNumber && orderNumber.trim()) {
    orClauses.push(`order_number = '${orderNumber.replace(/'/g, "''").trim()}'`)
  }

  if (orClauses.length === 0) return []
  filterParts.push(`(${orClauses.join(' || ')})`)

  try {
    const list = await pb.collection('finance_entries').getFullList<FinanceEntryModel>({
      filter: filterParts.join(' && '),
      sort: 'installment_number,due_date',
      expand: 'client,payment_method',
    })
    return list.map((r) => ({
      ...r,
      status: deriveFinanceStatus(r),
      attachments_meta: parseFinanceAttachmentsMeta(r.attachments_meta),
    }))
  } catch (err) {
    console.error('Erro ao buscar títulos da OS:', err)
    return []
  }
}

/**
 * Retorna o resumo financeiro consolidado de uma OS (quantas parcelas, total, pago/aberto/vencido)
 */
export async function getOrderReceivablesSummary(
  orderId?: string,
  orderNumber?: string,
): Promise<OrderReceivablesSummary> {
  const entries = await getReceivablesByServiceOrder(orderId, orderNumber)

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  let totalAmount = 0
  let paidTotal = 0
  let paidCount = 0
  let openTotal = 0
  let openCount = 0
  let overdueTotal = 0
  let overdueCount = 0

  for (const ent of entries) {
    const amt = Number(ent.amount) || 0
    totalAmount += amt
    const isPaid = Boolean(ent.paid_at)
    const due = ent.due_date ? new Date(ent.due_date) : null
    if (due) due.setHours(0, 0, 0, 0)
    const isOverdue = !isPaid && due ? due.getTime() < today.getTime() : false

    if (isPaid) {
      paidTotal += amt
      paidCount += 1
    } else if (isOverdue) {
      overdueTotal += amt
      overdueCount += 1
      openTotal += amt
      openCount += 1
    } else {
      openTotal += amt
      openCount += 1
    }
  }

  let status: OrderReceivablesSummary['status'] = 'sem_contas'
  if (entries.length > 0) {
    if (paidCount === entries.length && entries.length > 0) {
      status = 'liquidado'
    } else if (paidCount > 0) {
      status = 'parcial'
    } else if (overdueCount > 0) {
      status = 'vencido'
    } else {
      status = 'aberto'
    }
  }

  return {
    orderId,
    orderNumber,
    totalInstallments: entries.length,
    totalAmount,
    paidCount,
    paidTotal,
    openCount,
    openTotal,
    overdueCount,
    overdueTotal,
    status,
    entries,
  }
}

/**
 * Sincroniza e garante idempotência completa dos títulos de Contas a Receber da OS.
 * - Se não existirem títulos, cria todos.
 * - Se existirem títulos:
 *    * Atualiza service_order caso esteja ausente.
 *    * Preserva parcelas já quitadas (não sobrescreve paid_at/status).
 *    * Atualiza valor e vencimento das parcelas em aberto se a parcela mudou.
 *    * Se a contagem de parcelas mudou, remove parcelas em aberto excedentes e cria novas se faltarem.
 * - Recalcula débitos do cliente associado.
 */
export async function syncReceivablesFromServiceOrder(
  options: GenerateReceivablesFromOrderOptions,
): Promise<{
  createdCount: number
  updatedCount: number
  deletedCount: number
  existingCount: number
  entries: FinanceEntryModel[]
}> {
  const { orderId, orderNumber, client: clientId, total } = options

  if (!orderNumber || !clientId || !total || total <= 0) {
    return { createdCount: 0, updatedCount: 0, deletedCount: 0, existingCount: 0, entries: [] }
  }

  // 1. Busca títulos existentes
  const existing = await getReceivablesByServiceOrder(orderId, orderNumber)

  // 2. Calcula as parcelas ideais esperadas
  const { expectedEntries } = await buildExpectedReceivablesForOrder(options)

  // [0.0.944] Bug do total divergente (OS 7/26): o valor TOTAL do lançamento pai
  // deve ser a SOMA das parcelas da OS, nunca metade. Quando cada parcela gravava
  // o próprio valor (50% sinal + 50% retirada), o pai herdava o valor da parcela
  // 1 e a tela de edição acusava "A SOMA DAS PARCELAS DIVERGE DO TOTAL".
  const expectedTotal = expectedEntries.reduce((acc, exp) => acc + (Number(exp.amount) || 0), 0)
  if (expectedTotal > 0) {
    for (const exp of expectedEntries) {
      if (Number(exp.amount) > 0) continue
      ;(exp as Record<string, unknown>).amount = undefined
    }
  }

  // [0.0.944] Título PAI (aquele que carrega NF/anexos/notas e representa o total):
  // o valor TOTAL dele deve ser a SOMA das parcelas, nunca o valor de uma única
  // parcela. Sem isso a tela de edição acusa "A SOMA DAS PARCELAS DIVERGE DO TOTAL
  // DO LANÇAMENTO" (caso real da OS 7/26: pai ficou com R$ 103.908,75 = parcela 1).
  let updatedCount = 0
  let createdCount = 0
  let deletedCount = 0
  const resolveParentEntryId = (): string | undefined => {
    const openEntries = existing.filter((e) => !e.paid_at)
    const pool = openEntries.length > 0 ? openEntries : existing
    if (pool.length === 0) return undefined
    // Pai = título mais "rico": tem NF, anexos ou notas próprias (não é parcela pura)
    const score = (e: FinanceEntryModel): number => {
      let s = 0
      if (e.invoice_number && String(e.invoice_number).trim()) s += 3
      if (e.attachments && e.attachments.length > 0) s += 2
      const notes = (e.notes || '').trim()
      if (notes && !notes.startsWith('Gerado automaticamente')) s += 1
      if (e.apply_fees) s += 1
      return s
    }
    let best: FinanceEntryModel | undefined
    let bestScore = -1
    for (const e of pool) {
      const sc = score(e)
      if (sc > bestScore) {
        bestScore = sc
        best = e
      }
    }
    // Só existe "pai" quando ele é de fato mais rico que uma parcela pura; em um
    // conjunto de parcelas idênticas (todas score 0) não há pai para reajustar.
    return bestScore > 0 && best ? best.id : undefined
  }
  const parentEntryId = resolveParentEntryId()
  if (parentEntryId && expectedTotal > 0) {
    const parent = existing.find((e) => e.id === parentEntryId)
    if (parent && !parent.paid_at) {
      const currentParentAmt = Number(parent.amount) || 0
      if (Math.abs(expectedTotal - currentParentAmt) > 0.009) {
        try {
          await updateFinanceEntry(parentEntryId, { amount: expectedTotal })
          updatedCount++
        } catch (err) {
          console.error(
            `[0.0.944] Erro ao reajustar total do título pai ${parentEntryId} (OS ${orderNumber}) para a soma das parcelas (${expectedTotal}):`,
            err,
          )
        }
      }
    }
  }

  if (existing.length === 0) {
    // Cria tudo
    const createdList: FinanceEntryModel[] = []
    for (const exp of expectedEntries) {
      try {
        const created = await createFinanceEntry(exp)
        createdList.push(created)
      } catch (err) {
        console.error('Erro ao criar título da OS:', err)
      }
    }
    return {
      createdCount: createdList.length,
      updatedCount: 0,
      deletedCount: 0,
      existingCount: 0,
      entries: createdList,
    }
  }

  // 3. Sincronização inteligente com idempotência
  // [0.0.940] Ponto 5: casamento por NÚMERO da parcela (installment_number), não por
  // posição no array. OS antigas gravaram convenções mistas (0-based e 1-based — ex. OS
  // 7/26 com títulos 0/1/2) e o casamento posicional deixava parcela excedente viva no
  // contas a receber. Legado 0-based é normalizado para 1.

  const remainingEntries: FinanceEntryModel[] = []

  const expectedByNumber = new Map<number, Partial<FinanceEntryModel>>()
  expectedEntries.forEach((exp, idx) => {
    const num = Number(exp.installment_number) || idx + 1
    if (!expectedByNumber.has(num)) expectedByNumber.set(num, exp)
  })
  const consumedExpected = new Set<number>()

  // Legado: parcela 0 (ou ausente) é a primeira parcela na convenção antiga
  const resolveEntryNumber = (entry: FinanceEntryModel): number => {
    const raw = Number(entry.installment_number)
    return Number.isFinite(raw) && raw > 0 ? raw : 1
  }

  // [0.0.942] Dedup dentro do MESMO número de parcela: a OS 7/26 tinha DOIS títulos
  // com installment_number=1 (a parcela 1 real, com anexo/NF, e uma duplicata de 28/11).
  // Sem isso, apenas a primeira consumida era mantida e o restante ficava vivo.
  const richnessScore = (e: FinanceEntryModel): number => {
    let score = 0
    if (e.attachments && e.attachments.length > 0) score += 4
    if (e.invoice_number && String(e.invoice_number).trim()) score += 2
    const notes = (e.notes || '').trim()
    if (notes && !notes.startsWith('Gerado automaticamente')) score += 1
    if (e.apply_fees) score += 1
    return score
  }

  // Títulos em aberto (deletáveis) com o mesmo número: mantém o mais rico (ou o mais
  // antigo em empate) e marca os demais como duplicatas a remover.
  const duplicateIds = new Set<string>()
  const seenByNumber = new Map<number, FinanceEntryModel>()
  for (const entry of existing) {
    const num = resolveEntryNumber(entry)
    const isPaid = Boolean(entry.paid_at)
    if (isPaid) continue // quitada nunca é duplicata removível
    const prev = seenByNumber.get(num)
    if (!prev) {
      seenByNumber.set(num, entry)
      continue
    }
    const prevScore = richnessScore(prev)
    const currScore = richnessScore(entry)
    const keepCurr =
      currScore > prevScore ||
      (currScore === prevScore && String(entry.created || '') < String(prev.created || ''))
    if (keepCurr) {
      duplicateIds.add(prev.id)
      seenByNumber.set(num, entry)
    } else {
      duplicateIds.add(entry.id)
    }
  }

  for (const currExisting of existing) {
    const num = resolveEntryNumber(currExisting)

    // Duplicata dentro do mesmo número: remove sempre (mesmo que o número tenha
    // parcela esperada correspondente — só um título pode representá-la).
    if (duplicateIds.has(currExisting.id)) {
      const isPaid = Boolean(currExisting.paid_at)
      if (!isPaid) {
        try {
          await pb.collection('finance_entries').delete(currExisting.id)
          deletedCount++
          continue
        } catch (err) {
          console.error(
            `[0.0.942] Erro ao remover parcela duplicada ${currExisting.id} (OS ${orderNumber}, parcela ${num}):`,
            err,
          )
          remainingEntries.push(currExisting)
        }
      } else {
        remainingEntries.push(currExisting)
      }
      continue
    }

    const currExpected = expectedByNumber.get(num)

    if (!currExpected || consumedExpected.has(num)) {
      // Parcela excedente/obsoleta (ex.: reduziu de 3x para 2x ou numeração duplicada).
      // Se não estiver paga, remove para manter coerência; quitada é preservada (caixa).
      const isPaid = Boolean(currExisting.paid_at)
      if (!isPaid) {
        try {
          await pb.collection('finance_entries').delete(currExisting.id)
          deletedCount++
        } catch (err) {
          console.error(
            `[0.0.942] Erro ao remover parcela excedente ${currExisting.id} (OS ${orderNumber}, parcela ${num}):`,
            err,
          )
          remainingEntries.push(currExisting)
        }
      } else {
        remainingEntries.push(currExisting)
      }
      continue
    }

    consumedExpected.add(num)

    // Existe uma parcela correspondente com o mesmo número
    const isPaid = Boolean(currExisting.paid_at)
    const patchPayload: Partial<FinanceEntryModel> = {}

    if (orderId && !currExisting.service_order) {
      patchPayload.service_order = orderId
    }
    if (currExisting.order_number !== orderNumber) {
      patchPayload.order_number = orderNumber
    }
    if (currExisting.client !== clientId) {
      patchPayload.client = clientId
    }
    if (
      currExpected.payment_method &&
      currExisting.payment_method !== currExpected.payment_method
    ) {
      patchPayload.payment_method = currExpected.payment_method
    }
    if (currExisting.total_installments !== expectedEntries.length) {
      patchPayload.total_installments = expectedEntries.length
    }
    // Normaliza numeração legada (0-based) para a convenção atual (1-based)
    if (Number(currExisting.installment_number) !== num) {
      patchPayload.installment_number = num
    }

    // Se NÃO estiver pago, sincroniza valor e vencimento caso divergentes
    if (!isPaid) {
      const expectedAmt = Number(currExpected.amount) || 0
      const currentAmt = Number(currExisting.amount) || 0
      if (Math.abs(expectedAmt - currentAmt) > 0.009) {
        patchPayload.amount = expectedAmt
      }

      if (currExpected.due_date) {
        const expDue = new Date(currExpected.due_date).toISOString().slice(0, 10)
        const curDue = currExisting.due_date
          ? new Date(currExisting.due_date).toISOString().slice(0, 10)
          : ''
        if (expDue !== curDue) {
          patchPayload.due_date = currExpected.due_date
        }
      }

      if (currExpected.description && currExisting.description !== currExpected.description) {
        patchPayload.description = currExpected.description
      }
    }

    if (Object.keys(patchPayload).length > 0) {
      try {
        const updated = await updateFinanceEntry(currExisting.id, patchPayload)
        remainingEntries.push(updated)
        updatedCount++
      } catch {
        remainingEntries.push(currExisting)
      }
    } else {
      remainingEntries.push(currExisting)
    }
  }

  // Nova parcela esperada sem correspondência (ex.: prazo mudou de 2x para 3x)
  for (const [num, exp] of expectedByNumber) {
    if (consumedExpected.has(num)) continue
    try {
      const created = await createFinanceEntry(exp)
      remainingEntries.push(created)
      createdCount++
    } catch (err) {
      console.error('Erro ao adicionar parcela faltante da OS:', err)
    }
  }

  if (clientId) {
    await syncClientOverdueDebts(clientId)
  }

  return {
    createdCount,
    updatedCount,
    deletedCount,
    existingCount: existing.length,
    entries: remainingEntries,
  }
}

/**
 * Remove/cancela as contas a receber vinculadas a uma OS cancelada ou excluída.
 * Se houver parcelas já quitadas, mantém para histórico de caixa e remove apenas as em aberto.
 */
export async function cancelReceivablesFromServiceOrder(
  orderId?: string,
  orderNumber?: string,
): Promise<{ deletedCount: number; keptPaidCount: number }> {
  const existing = await getReceivablesByServiceOrder(orderId, orderNumber)
  let deletedCount = 0
  let keptPaidCount = 0
  let clientId: string | undefined = undefined

  for (const ent of existing) {
    clientId = ent.client || clientId
    if (ent.paid_at) {
      keptPaidCount++
      // Marca na nota que a OS de origem foi cancelada
      try {
        const currentNotes = ent.notes || ''
        if (!currentNotes.includes('(OS CANCELADA)')) {
          await pb.collection('finance_entries').update(ent.id, {
            notes: `${currentNotes} · [OS CANCELADA]`.trim(),
          })
        }
      } catch {
        /* ignore */
      }
    } else {
      try {
        await pb.collection('finance_entries').delete(ent.id)
        deletedCount++
      } catch (err) {
        console.error('Erro ao remover conta em aberto da OS cancelada:', err)
      }
    }
  }

  if (clientId) {
    await syncClientOverdueDebts(clientId)
  }

  return { deletedCount, keptPaidCount }
}

/**
 * Wrapper de compatibilidade com a função anterior
 */
export async function generateReceivablesFromServiceOrder(
  options: GenerateReceivablesFromOrderOptions,
): Promise<{ createdCount: number; existingCount: number; entries: FinanceEntryModel[] }> {
  const res = await syncReceivablesFromServiceOrder(options)
  return {
    createdCount: res.createdCount,
    existingCount: res.existingCount,
    entries: res.entries,
  }
}
