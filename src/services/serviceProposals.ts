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

export interface ServiceProposalModel extends RecordModel {
  number: string
  client: string
  status: ServiceProposalStatus
  items?: ProposalItem[] | string
  total?: number
  valid_until?: string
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

export async function getNextProposalNumber(): Promise<string> {
  try {
    const last = await pb.collection('service_proposals').getList<ServiceProposalModel>(1, 1, {
      sort: '-created',
    })
    if (last.items.length === 0) return 'PROP-0001'
    const lastNumStr = last.items[0].number || ''
    const match = lastNumStr.match(/PROP-(\d+)/i)
    if (match && match[1]) {
      const nextVal = parseInt(match[1], 10) + 1
      return `PROP-${String(nextVal).padStart(4, '0')}`
    }
    const count = await pb.collection('service_proposals').getFullList({ fields: 'id' })
    return `PROP-${String(count.length + 1).padStart(4, '0')}`
  } catch {
    return `PROP-${Date.now().toString().slice(-4)}`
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
  }))
}

export async function getServiceProposalById(id: string): Promise<ServiceProposalModel> {
  const r = await pb.collection('service_proposals').getOne<ServiceProposalModel>(id, {
    expand: 'client',
  })
  return {
    ...r,
    items: parseProposalItems(r.items),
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

  const created = await pb.collection('service_proposals').create<ServiceProposalModel>(payload, {
    expand: 'client',
  })

  return {
    ...created,
    items: parseProposalItems(created.items),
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

  const updated = await pb
    .collection('service_proposals')
    .update<ServiceProposalModel>(id, payload, {
      expand: 'client',
    })

  return {
    ...updated,
    items: parseProposalItems(updated.items),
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
