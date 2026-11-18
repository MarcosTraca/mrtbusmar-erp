/**
 * posVendas.ts — serviço do módulo PÓS-VENDA & COBRANÇA (nível 1: revisão humana).
 *
 * Regras fixas do build (fáceis de ajustar depois):
 *  - Pós-venda: OS entregue/retirada há 7+ dias sem contato de retorno posterior.
 *  - A vencer: títulos a receber com vencimento nos próximos 3 dias.
 *  - Vencidos: a partir de 1 dia de atraso.
 */
import pb from '@/lib/pocketbase/client'

export const POS_VENDA_DIAS = 7
export const A_VENCER_DIAS = 3

export interface PosVendaOS {
  id: string
  number: string
  clientId: string
  clientName: string
  clientPhone: string
  clientWhatsapp: string
  clientEmail: string
  deliveredAt: string
  diasDesdeEntrega: number
  total: number
}

export interface TituloCobranca {
  id: string
  descricao: string
  clientId: string
  clientName: string
  clientPhone: string
  clientWhatsapp: string
  clientEmail: string
  amount: number
  dueDate: string
  diasAtraso: number
  status: string
  invoiceNumber: string
  orderNumber: string
}

const toISODate = (d: Date) => {
  const tz = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return tz.toISOString().substring(0, 10)
}

const addDays = (base: Date, dias: number) => {
  const d = new Date(base)
  d.setDate(d.getDate() + dias)
  return d
}

const diffDias = (iso: string) => {
  if (!iso) return 0
  const alvo = new Date(iso + 'T00:00:00')
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  return Math.round((hoje.getTime() - alvo.getTime()) / 86400000)
}

const clientFields = 'name,phone,whatsapp,email,finance_email,finance_whatsapp'

async function loadClientsMap(ids: string[]) {
  const map: Record<
    string,
    {
      name: string
      phone: string
      whatsapp: string
      email: string
      finance_email: string
      finance_whatsapp: string
    }
  > = {}
  const unique = Array.from(new Set(ids.filter(Boolean)))
  await Promise.all(
    unique.map(async (id) => {
      try {
        const c = await pb
          .collection('clients')
          .getOne(id, { fields: clientFields, requestKey: null })
        map[id] = {
          name: c.name || '',
          phone: c.phone || '',
          whatsapp: c.whatsapp || '',
          email: c.email || '',
          finance_email: c.finance_email || '',
          finance_whatsapp: c.finance_whatsapp || '',
        }
      } catch {
        /* cliente removido */
      }
    }),
  )
  return map
}

/**
 * OS entregue há 7+ dias sem retorno do cliente.
 * "Retorno" = registro em crm_pos_venda (não cancelado) posterior à entrega.
 */
export async function fetchOSAguardandoPosVenda(): Promise<PosVendaOS[]> {
  const limite = toISODate(addDays(new Date(), -POS_VENDA_DIAS))
  const orders = await pb.collection('service_orders').getFullList({
    filter: `delivered_at != "" && delivered_at <= "${limite}"`,
    sort: '-delivered_at',
    fields: 'id,number,client,delivered_at,total,invoice_number,ref_proposal_number',
    requestKey: null,
  })

  let comRetorno: Record<string, boolean> = {}
  try {
    const contatos = await pb.collection('crm_pos_venda').getFullList({
      filter: `status != "CANCELADO"`,
      fields: 'id,service_order,data_contato,created',
      requestKey: null,
    })
    comRetorno = Object.fromEntries(contatos.map((c) => [c.service_order, true]))
  } catch {
    /* sem contatos = nada retornou */
  }

  const pendentes = orders.filter((o) => !comRetorno[o.id])
  const clientsMap = await loadClientsMap(pendentes.map((o) => o.client).filter(Boolean))

  return pendentes.map((o) => {
    const c = clientsMap[o.client] || ({} as Record<string, string>)
    return {
      id: o.id,
      number: o.number || '',
      clientId: o.client || '',
      clientName: c.name || 'Cliente',
      clientPhone: c.phone || '',
      clientWhatsapp: c.whatsapp || '',
      clientEmail: c.email || c.finance_email || '',
      deliveredAt: o.delivered_at || '',
      diasDesdeEntrega: diffDias(o.delivered_at),
      total: o.total || 0,
    }
  })
}

/** Títulos a receber a vencer nos próximos 3 dias (inclui hoje). */
export async function fetchTitulosAVencer(): Promise<TituloCobranca[]> {
  const d1 = toISODate(new Date())
  const d2 = toISODate(addDays(new Date(), A_VENCER_DIAS))
  const rows = await pb.collection('finance_entries').getFullList({
    filter: `type = "receivable" && status != "pago" && due_date >= "${d1}" && due_date <= "${d2}"`,
    sort: 'due_date',
    fields:
      'id,description,client,amount,due_date,status,invoice_number,order_number,service_order',
    requestKey: null,
  })
  const clientsMap = await loadClientsMap(rows.map((r) => r.client).filter(Boolean))
  return rows.map((r) => {
    const c = clientsMap[r.client] || ({} as Record<string, string>)
    return {
      id: r.id,
      descricao: r.description || '',
      clientId: r.client || '',
      clientName: c.name || 'Cliente',
      clientPhone: c.phone || '',
      clientWhatsapp: c.whatsapp || c.finance_whatsapp || '',
      clientEmail: c.finance_email || c.email || '',
      amount: r.amount || 0,
      dueDate: r.due_date || '',
      diasAtraso: 0,
      status: r.status || 'aberto',
      invoiceNumber: r.invoice_number || '',
      orderNumber: r.order_number || '',
    }
  })
}

/** Títulos a receber vencidos (1+ dia de atraso). */
export async function fetchTitulosVencidos(): Promise<TituloCobranca[]> {
  const hoje = toISODate(new Date())
  const rows = await pb.collection('finance_entries').getFullList({
    filter: `type = "receivable" && status != "pago" && due_date < "${hoje}"`,
    sort: 'due_date',
    fields:
      'id,description,client,amount,due_date,status,invoice_number,order_number,service_order',
    requestKey: null,
  })
  const clientsMap = await loadClientsMap(rows.map((r) => r.client).filter(Boolean))
  return rows.map((r) => {
    const c = clientsMap[r.client] || ({} as Record<string, string>)
    return {
      id: r.id,
      descricao: r.description || '',
      clientId: r.client || '',
      clientName: c.name || 'Cliente',
      clientPhone: c.phone || '',
      clientWhatsapp: c.whatsapp || c.finance_whatsapp || '',
      clientEmail: c.finance_email || c.email || '',
      amount: r.amount || 0,
      dueDate: r.due_date || '',
      diasAtraso: diffDias(r.due_date),
      status: r.status || 'aberto',
      invoiceNumber: r.invoice_number || '',
      orderNumber: r.order_number || '',
    }
  })
}

/**
 * Lista combinada de cobrança: vencidos primeiro (mais antigos primeiro),
 * depois a vencer (mais próximos primeiro).
 */
export async function fetchCobranca(): Promise<{
  vencidos: TituloCobranca[]
  aVencer: TituloCobranca[]
}> {
  const [vencidos, aVencer] = await Promise.all([fetchTitulosVencidos(), fetchTitulosAVencer()])
  return { vencidos, aVencer }
}
