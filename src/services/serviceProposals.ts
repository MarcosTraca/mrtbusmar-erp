import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel } from './clients'

export type ServiceProposalStatus = 'rascunho' | 'enviada' | 'aceita' | 'recusada' | 'vencida'

export interface ProposalItem {
  itemId?: string
  name: string
  unit?: string
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface ProposalInstallment {
  number: number
  label: string
  discount: number
  amount: number
  dueDate: string
  status: 'Pendente' | 'Pago' | 'Baixado' | 'Cancelado'
}

export interface ProposalAttachmentItem {
  id: string
  name: string
  size?: number
  category: 'drawings' | 'fiscal'
  uploadedAt: string
}

export interface ServiceProposalModel extends RecordModel {
  number: string
  client: string
  status: ServiceProposalStatus
  items?: ProposalItem[] | string
  total?: number
  valid_until?: string
  issue_date?: string
  delivery_forecast?: string
  service_type?: string
  ref_order_number?: string
  payment_term?: string
  installments_data?: ProposalInstallment[] | string
  attachments_data?: ProposalAttachmentItem[] | string
  authorization_status?: string
  notes?: string
  responsible?: string
  expand?: {
    client?: ClientModel
  }
}

export interface ServiceProposalFilterOptions {
  status?: ServiceProposalStatus | 'all'
  clientId?: string
  search?: string
}

export function parseProposalItems(items: any): ProposalItem[] {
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

export function parseProposalInstallments(data: any): ProposalInstallment[] {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function parseProposalAttachments(data: any): ProposalAttachmentItem[] {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * Formata o número da proposta no padrão "PS nº X/26" (mantendo compatibilidade com número armazenado)
 */
export function formatProposalOfficialNumber(rawNumber?: string): string {
  if (!rawNumber) return 'PS nº 1/26'
  const currentYearSuffix = new Date().getFullYear().toString().slice(-2)

  // Já formatado no padrão "PS nº X/26"?
  if (/^PS\s*n[ºo]\s*\d+\/\d+$/i.test(rawNumber)) {
    return rawNumber
  }

  // Se for "PROP-0001" ou "PS-0001" ou número puro
  const match = rawNumber.match(/(?:PROP-|PS-)?(\d+)/i)
  if (match && match[1]) {
    const num = parseInt(match[1], 10)
    return `PS nº ${num}/${currentYearSuffix}`
  }

  return rawNumber
}

export async function getNextProposalNumber(): Promise<string> {
  const currentYearSuffix = new Date().getFullYear().toString().slice(-2)
  try {
    const last = await pb.collection('service_proposals').getList<ServiceProposalModel>(1, 1, {
      sort: '-created',
    })
    if (last.items.length === 0) return `PS nº 1/${currentYearSuffix}`
    const lastNumStr = last.items[0].number || ''

    // Tenta formato "PS nº X/26"
    const matchPs = lastNumStr.match(/PS\s*n[ºo]\s*(\d+)/i)
    if (matchPs && matchPs[1]) {
      const nextVal = parseInt(matchPs[1], 10) + 1
      return `PS nº ${nextVal}/${currentYearSuffix}`
    }

    // Tenta formato "PROP-0001"
    const match = lastNumStr.match(/PROP-(\d+)/i)
    if (match && match[1]) {
      const nextVal = parseInt(match[1], 10) + 1
      return `PS nº ${nextVal}/${currentYearSuffix}`
    }

    const count = await pb.collection('service_proposals').getFullList({ fields: 'id' })
    return `PS nº ${count.length + 1}/${currentYearSuffix}`
  } catch {
    return `PS nº 1/${currentYearSuffix}`
  }
}

export async function getServiceProposals(
  filters?: ServiceProposalFilterOptions,
): Promise<ServiceProposalModel[]> {
  const parts: string[] = []

  if (filters?.status && filters.status !== 'all') {
    parts.push(`status = '${filters.status}'`)
  }

  if (filters?.clientId) {
    parts.push(`client = '${filters.clientId}'`)
  }

  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().replace(/'/g, "''")
    parts.push(`(number ~ '${q}' || notes ~ '${q}' || client.name ~ '${q}')`)
  }

  const options: { sort: string; filter?: string; expand: string } = {
    sort: '-created',
    expand: 'client',
  }

  if (parts.length > 0) {
    options.filter = parts.join(' && ')
  }

  const records = await pb
    .collection('service_proposals')
    .getFullList<ServiceProposalModel>(options)
  return records.map((r) => ({
    ...r,
    items: parseProposalItems(r.items),
    installments_data: parseProposalInstallments(r.installments_data),
    attachments_data: parseProposalAttachments(r.attachments_data),
  }))
}

export async function getServiceProposalById(id: string): Promise<ServiceProposalModel> {
  const r = await pb.collection('service_proposals').getOne<ServiceProposalModel>(id, {
    expand: 'client',
  })
  return {
    ...r,
    items: parseProposalItems(r.items),
    installments_data: parseProposalInstallments(r.installments_data),
    attachments_data: parseProposalAttachments(r.attachments_data),
  }
}

export async function createServiceProposal(
  data: Partial<ServiceProposalModel>,
): Promise<ServiceProposalModel> {
  let proposalNumber = data.number
  if (!proposalNumber || !proposalNumber.trim()) {
    proposalNumber = await getNextProposalNumber()
  }

  const payload: any = {
    ...data,
    number: proposalNumber,
  }

  if (payload.items && typeof payload.items !== 'string') {
    payload.items = JSON.stringify(payload.items)
  }
  if (payload.installments_data && typeof payload.installments_data !== 'string') {
    payload.installments_data = JSON.stringify(payload.installments_data)
  }
  if (payload.attachments_data && typeof payload.attachments_data !== 'string') {
    payload.attachments_data = JSON.stringify(payload.attachments_data)
  }

  const created = await pb.collection('service_proposals').create<ServiceProposalModel>(payload, {
    expand: 'client',
  })

  return {
    ...created,
    items: parseProposalItems(created.items),
    installments_data: parseProposalInstallments(created.installments_data),
    attachments_data: parseProposalAttachments(created.attachments_data),
  }
}

export async function updateServiceProposal(
  id: string,
  data: Partial<ServiceProposalModel>,
): Promise<ServiceProposalModel> {
  const payload: any = { ...data }
  if (payload.items && typeof payload.items !== 'string') {
    payload.items = JSON.stringify(payload.items)
  }
  if (payload.installments_data && typeof payload.installments_data !== 'string') {
    payload.installments_data = JSON.stringify(payload.installments_data)
  }
  if (payload.attachments_data && typeof payload.attachments_data !== 'string') {
    payload.attachments_data = JSON.stringify(payload.attachments_data)
  }

  const updated = await pb
    .collection('service_proposals')
    .update<ServiceProposalModel>(id, payload, {
      expand: 'client',
    })

  return {
    ...updated,
    items: parseProposalItems(updated.items),
    installments_data: parseProposalInstallments(updated.installments_data),
    attachments_data: parseProposalAttachments(updated.attachments_data),
  }
}

export async function deleteServiceProposal(id: string): Promise<boolean> {
  return await pb.collection('service_proposals').delete(id)
}

/**
 * Monta o link do WhatsApp (wa.me) formatado com resumo da proposta.
 * Preferência: WhatsApp de compras -> WhatsApp financeiro -> WhatsApp geral -> telefone.
 */
export function buildProposalWhatsAppUrl(
  proposal: ServiceProposalModel,
  client?: ClientModel,
): string | null {
  const c = client || proposal.expand?.client
  if (!c) return null

  const rawPhone =
    c.purchase_whatsapp || c.finance_whatsapp || c.whatsapp || c.purchase_phone || c.phone || ''
  const cleanNumber = rawPhone.replace(/\D/g, '')
  if (!cleanNumber) return null

  // Adiciona DDI 55 se não tiver
  const finalPhone = cleanNumber.length <= 11 ? `55${cleanNumber}` : cleanNumber

  const items = parseProposalItems(proposal.items)
  const itemsText =
    items.length > 0
      ? items
          .map(
            (it, idx) =>
              `  ${idx + 1}. *${it.name}* - ${it.quantity} ${it.unit || 'un'} × R$ ${Number(it.unitPrice).toFixed(2)} = R$ ${Number(it.subtotal).toFixed(2)}`,
          )
          .join('\n')
      : '  • Serviços sob medida de corte e dobra industrial.'

  const formattedTotal = Number(proposal.total || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })

  const validUntilStr = proposal.valid_until
    ? new Date(proposal.valid_until).toLocaleDateString('pt-BR')
    : '10 dias'

  const message = `Olá, *${c.name}*! Tudo bem?\n\nSegue a proposta de serviço da *MRT Busmar (Corte e Dobra de Chapas RJ)*:\n\n📄 *Proposta:* ${proposal.number}\n🗓 *Validade:* ${validUntilStr}\n\n*Itens e Serviços:*\n${itemsText}\n\n💰 *Valor Total:* *${formattedTotal}*\n\n${proposal.notes ? `📝 *Observações:* ${proposal.notes}\n\n` : ''}Ficamos à disposição para esclarecer qualquer dúvida ou aprovação!`

  return `https://wa.me/${finalPhone}?text=${encodeURIComponent(message)}`
}
