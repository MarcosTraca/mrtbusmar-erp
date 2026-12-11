import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { CollaboratorModel } from './sellers'
import { getClientDebtSummary } from './finance'

export type CommissionRecordStatus =
  | 'apurada'
  | 'paga'
  | 'parcialmente_retida'
  | 'retida_atraso'
  | 'cancelada'

export type CommissionClientOriginFilter = 'todos' | 'novos' | 'migrados'

export interface CommissionItemDetail {
  orderId?: string
  orderNumber: string
  clientId: string
  clientName: string
  clientOrigin: 'novo' | 'migrado'
  saleDate: string
  saleAmount: number
  commissionRate: number
  commissionAmount: number
  hasOverdueDebts: boolean
  overdueAmount: number
  withheldAmount: number
  payableAmount: number
  status: 'liberada' | 'retida'
  receivablesCurrentMonth: number // Títulos a receber do cliente no mês da competência
  receivablesNextMonth: number // Títulos a receber do cliente no próximo mês
  /** [0.0.1309] Vendedor cadastrador do cliente (comissão de conquista) — sem vínculo = ausente */
  registeringSalespersonName?: string
}

export interface ClientCommissionSummary {
  clientId: string
  clientName: string
  clientOrigin: 'novo' | 'migrado'
  /** [0.0.1309] Vendedor cadastrador do cliente (comissão de conquista) */
  registeringSalespersonName?: string
  ordersCount: number
  totalSales: number
  commissionGross: number
  commissionWithheld: number
  commissionReleased: number
  commissionNetPayable: number
  hasOverdueDebts: boolean
  overdueAmount: number
  receivablesCurrentMonth: number
  receivablesNextMonth: number
  items: CommissionItemDetail[]
}

export interface CommissionCalculationSummary {
  competence: string // "YYYY-MM"
  sellerId: string
  sellerName: string
  sellerRole?: string
  commissionPct: number
  commissionRateMigrated?: number
  originFilter?: CommissionClientOriginFilter
  totalSales: number
  totalSalesNewClients: number
  totalSalesMigratedClients: number
  totalCommissionGross: number
  totalCommissionGrossNewClients: number
  totalCommissionGrossMigratedClients: number
  totalCommissionWithheld: number
  totalCommissionReleased: number
  totalCommissionNetPayable: number
  salesCount: number
  clientsWithOverdueCount: number
  totalOverdueFromClients: number
  receivablesCurrentMonthTotal: number
  receivablesNextMonthTotal: number
  clientSummaries: ClientCommissionSummary[]
  items: CommissionItemDetail[]
}

export interface CommissionRecordModel extends RecordModel {
  seller: string
  client?: string
  competence: string
  order_number?: string
  client_name?: string
  sales_amount: number
  commission_pct: number
  commission_gross: number
  commission_withheld: number
  commission_released: number
  commission_net_payable: number
  status: CommissionRecordStatus
  withheld_reason?: string
  released_at?: string
  paid_at?: string
  notes?: string
  details_json?: any
  expand?: {
    seller?: CollaboratorModel
    client?: RecordModel
  }
}

/**
 * Normaliza datas para competência YYYY-MM
 */
export function getCompetenceFromDate(dateStr?: string | Date): string {
  const d = dateStr ? new Date(dateStr) : new Date()
  if (isNaN(d.getTime())) return new Date().toISOString().substring(0, 7)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

/**
 * Retorna as competências de referência (mês atual e próximo mês)
 */
export function getNextCompetence(competence: string): string {
  const [y, m] = competence.split('-').map(Number)
  if (!y || !m) return competence
  const nextMonth = m === 12 ? 1 : m + 1
  const nextYear = m === 12 ? y + 1 : y
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}`
}

/**
 * Faz a apuração completa das comissões de um colaborador para determinada competência.
 *
 * Regras:
 * 1. Base de vendas do mês associadas ao colaborador (Ordens de Serviço não canceladas do mês).
 *    Se não houver OS no mês, busca Propostas aprovadas/aceitas associadas ao vendedor.
 * 2. Aplica % de comissão (commission_pct ou commission_rate) cadastrado na ficha do colaborador.
 * 3. Regra de atraso: varredura no contas a receber (coleção financeira / getClientDebtSummary).
 *    - Se o cliente tiver débitos vencidos em aberto (status != pago/quitado), a comissão
 *      dessa venda é retida/descontada por atraso.
 *    - Quando o cliente quita os débitos em atraso (status vira pago), a comissão retida volta
 *      como liberada/crédito a receber.
 * 4. Apura valores a receber no mês e no próximo mês de cada cliente.
 */
export async function calculateSellerCommissions(
  seller: CollaboratorModel,
  competence: string, // "YYYY-MM"
  customPct?: number,
  originFilter: CommissionClientOriginFilter = 'todos',
): Promise<CommissionCalculationSummary> {
  const baseRate =
    customPct !== undefined
      ? Number(customPct)
      : Number(seller.commission_pct ?? seller.commission_rate ?? 0)
  const migratedRate =
    seller.commission_rate_migrated !== undefined && seller.commission_rate_migrated !== null
      ? Number(seller.commission_rate_migrated)
      : baseRate

  // 1. Carrega OSs do sistema
  const [compYear, compMonth] = competence.split('-').map(Number)
  const nextComp = getNextCompetence(competence)
  const [nextYear, nextMonth] = nextComp.split('-').map(Number)

  // Busca vendas: primeiro de service_orders
  const allOrders = await pb.collection('service_orders').getFullList({
    filter: `status != 'cancelada'`,
    expand: 'client,responsible_user',
    sort: '-created',
  })

  // Também busca propostas aceitas/aprovadas caso haja registros criados primariamente como proposta
  const allProposals = await pb.collection('service_proposals').getFullList({
    filter: `status = 'aceita' && commercial_status ~ 'Aprovada'`,
    expand: 'client',
    sort: '-created',
  })

  // Carrega todas as entradas financeiras a receber para o cálculo de parcelas do mês e do próximo mês
  const financeReceivables = await pb.collection('finance_entries').getFullList({
    filter: `type = 'receivable'`,
    sort: 'due_date',
  })

  // Normalizador de nome do colaborador
  const sellerCleanName = (seller.name || '').toLowerCase().trim()
  const sellerId = seller.id
  const sellerUserId = seller.user_account || ''

  // Função para verificar se a venda pertence ao vendedor
  const matchesSeller = (item: any) => {
    const orderResp = (item.order_responsible || item.responsible || '').toLowerCase().trim()
    const respUser = item.responsible_user || ''
    const clientSeller = item.expand?.client?.seller || ''

    if (respUser && sellerUserId && respUser === sellerUserId) return true
    if (orderResp && sellerCleanName) {
      if (orderResp.includes(sellerCleanName) || sellerCleanName.includes(orderResp)) return true
    }
    if (clientSeller && clientSeller === sellerId) return true
    return false
  }

  // Filtra vendas da competência
  interface MatchedSale {
    id: string
    orderNumber: string
    clientId: string
    clientName: string
    date: string
    total: number
  }

  const salesMap = new Map<string, MatchedSale>()

  // 1.1 Adiciona Ordens de Serviço
  allOrders.forEach((o: any) => {
    if (!matchesSeller(o)) return
    const rawDate = o.issue_date || o.created || ''
    const comp = getCompetenceFromDate(rawDate)
    if (comp !== competence) return

    const clientObj = o.expand?.client
    const clientName = clientObj?.trade_name || clientObj?.name || 'Cliente'
    const clientId = o.client || clientObj?.id || ''
    const clientOrigin: 'novo' | 'migrado' =
      clientObj?.client_origin === 'migrado' ? 'migrado' : 'novo'

    if (originFilter === 'novos' && clientOrigin !== 'novo') return
    if (originFilter === 'migrados' && clientOrigin !== 'migrado') return

    salesMap.set(`os_${o.id}`, {
      id: o.id,
      orderNumber: o.number || `OS #${o.id}`,
      clientId,
      clientName,
      clientOrigin,
      date: rawDate,
      total: Number(o.total || 0),
    } as any)
  })

  // 1.2 Se nenhuma OS bateu, checa se há propostas aprovadas da competência
  if (salesMap.size === 0) {
    allProposals.forEach((p: any) => {
      if (!matchesSeller(p)) return
      const rawDate = p.issue_date || p.created || ''
      const comp = getCompetenceFromDate(rawDate)
      if (comp !== competence) return

      const clientObj = p.expand?.client
      const clientName = clientObj?.trade_name || clientObj?.name || 'Cliente'
      const clientId = p.client || clientObj?.id || ''
      const clientOrigin: 'novo' | 'migrado' =
        clientObj?.client_origin === 'migrado' ? 'migrado' : 'novo'

      if (originFilter === 'novos' && clientOrigin !== 'novo') return
      if (originFilter === 'migrados' && clientOrigin !== 'migrado') return

      salesMap.set(`ps_${p.id}`, {
        id: p.id,
        orderNumber: p.number || `Proposta #${p.id}`,
        clientId,
        clientName,
        clientOrigin,
        date: rawDate,
        total: Number(p.total || 0),
      } as any)
    })
  }

  // 2. Apuração por cliente e verificação de débitos em atraso (Regra 4)
  const clientDebtCache = new Map<
    string,
    { hasDebts: boolean; overdueTotal: number; clientOrigin: 'novo' | 'migrado' }
  >()

  // [0.0.1309] clientId -> id do vendedor cadastrador (depois resolvido para nome)
  const registeringSellerByClient = new Map<string, string>()

  // Pré-calcula débitos em atraso para cada cliente participante
  const clientIds = Array.from(
    new Set(Array.from(salesMap.values()).map((s: any) => s.clientId)),
  ).filter(Boolean)

  for (const cid of clientIds) {
    try {
      const summary = await getClientDebtSummary(cid)
      let origin: 'novo' | 'migrado' = 'novo'
      try {
        const cRec = await pb.collection('clients').getOne(cid)
        if (cRec.client_origin === 'migrado') origin = 'migrado'
        // [0.0.1309] Cadastrador do cliente (comissão de conquista) — id bruto, resolvido adiante
        const regSellerId = String((cRec as any).registering_salesperson || '')
        if (regSellerId) registeringSellerByClient.set(cid, regSellerId)
      } catch {
        /* ignore */
      }

      clientDebtCache.set(cid, {
        hasDebts: summary.hasDebts,
        overdueTotal: summary.overdueTotal,
        clientOrigin: origin,
      })
    } catch {
      clientDebtCache.set(cid, { hasDebts: false, overdueTotal: 0, clientOrigin: 'novo' })
    }
  }

  // [0.0.1309] Resolve os nomes dos vendedores cadastradores (coleção pequena, 1 consulta)
  if (registeringSellerByClient.size > 0) {
    try {
      const sellerRecs = await pb.collection('sellers').getFullList({ fields: 'id,name' })
      const nameById = new Map(sellerRecs.map((s: any) => [s.id, String(s.name || '')]))
      for (const [cid, sid] of registeringSellerByClient) {
        registeringSellerByClient.set(cid, nameById.get(sid) || '')
      }
    } catch {
      /* mantém vazio — a tela exibe '—' */
    }
  }

  // 3. Monta itens analíticos
  const items: CommissionItemDetail[] = []
  let totalSales = 0
  let totalSalesNewClients = 0
  let totalSalesMigratedClients = 0
  let totalGross = 0
  let totalGrossNewClients = 0
  let totalGrossMigratedClients = 0
  let totalWithheld = 0
  let totalPayable = 0
  let totalOverdue = 0

  const clientSummariesMap = new Map<string, ClientCommissionSummary>()

  for (const sale of salesMap.values() as any) {
    const saleAmount = sale.total
    const debtInfo = clientDebtCache.get(sale.clientId) || {
      hasDebts: false,
      overdueTotal: 0,
      clientOrigin: sale.clientOrigin || 'novo',
    }
    const actualOrigin: 'novo' | 'migrado' = sale.clientOrigin || debtInfo.clientOrigin || 'novo'
    const applicableRate = actualOrigin === 'migrado' ? migratedRate : baseRate
    const commGross = Number(((saleAmount * applicableRate) / 100).toFixed(2))

    // Calcula recebíveis a vencer no mês e próximo mês para este cliente
    let recCurrentMonth = 0
    let recNextMonth = 0

    financeReceivables.forEach((r: any) => {
      if (r.client !== sale.clientId) return
      if (r.paid_at) return // Já quitado
      if (!r.due_date) return
      const d = new Date(r.due_date)
      if (isNaN(d.getTime())) return
      const rYear = d.getFullYear()
      const rMonth = d.getMonth() + 1
      const amt = Number(r.amount || 0)

      if (rYear === compYear && rMonth === compMonth) {
        recCurrentMonth += amt
      } else if (rYear === nextYear && rMonth === nextMonth) {
        recNextMonth += amt
      }
    })

    const isOverdue = debtInfo.hasDebts
    const withheldAmount = isOverdue ? commGross : 0
    const payableAmount = isOverdue ? 0 : commGross

    totalSales += saleAmount
    totalGross += commGross
    if (actualOrigin === 'migrado') {
      totalSalesMigratedClients += saleAmount
      totalGrossMigratedClients += commGross
    } else {
      totalSalesNewClients += saleAmount
      totalGrossNewClients += commGross
    }

    totalWithheld += withheldAmount
    totalPayable += payableAmount
    if (isOverdue) totalOverdue += debtInfo.overdueTotal

    const itemDetail: CommissionItemDetail = {
      orderId: sale.id,
      orderNumber: sale.orderNumber,
      clientId: sale.clientId,
      clientName: sale.clientName,
      clientOrigin: actualOrigin,
      saleDate: sale.date,
      saleAmount,
      commissionRate: applicableRate,
      commissionAmount: commGross,
      hasOverdueDebts: isOverdue,
      overdueAmount: debtInfo.overdueTotal,
      withheldAmount,
      payableAmount,
      status: isOverdue ? 'retida' : 'liberada',
      receivablesInCurrentMonth: recCurrentMonth,
      receivablesNextMonth: recNextMonth,
      registeringSalespersonName: registeringSellerByClient.get(sale.clientId) || undefined,
    }

    items.push(itemDetail)

    // Agrupa por cliente para a visão sintética
    const existingSummary = clientSummariesMap.get(sale.clientId)
    if (existingSummary) {
      existingSummary.ordersCount += 1
      existingSummary.totalSales += saleAmount
      existingSummary.commissionGross += commGross
      existingSummary.commissionWithheld += withheldAmount
      existingSummary.commissionNetPayable += payableAmount
      existingSummary.items.push(itemDetail)
    } else {
      clientSummariesMap.set(sale.clientId, {
        clientId: sale.clientId,
        clientName: sale.clientName,
        clientOrigin: actualOrigin,
        ordersCount: 1,
        totalSales: saleAmount,
        commissionGross: commGross,
        commissionWithheld: withheldAmount,
        commissionReleased: 0,
        commissionNetPayable: payableAmount,
        hasOverdueDebts: isOverdue,
        overdueAmount: debtInfo.overdueTotal,
        receivablesCurrentMonth: recCurrentMonth,
        receivablesNextMonth: recNextMonth,
        registeringSalespersonName: registeringSellerByClient.get(sale.clientId) || undefined,
        items: [itemDetail],
      })
    }
  }

  // 4. Checa comissões retidas em competências anteriores que foram liberadas agora (quando o cliente quitou)
  let totalReleased = 0
  try {
    const historicalWithheld = await pb
      .collection('commission_records')
      .getFullList<CommissionRecordModel>({
        filter: `seller = '${sellerId}' && (status = 'retida_atraso' || status = 'parcialmente_retida' || commission_withheld > 0)`,
      })

    for (const rec of historicalWithheld) {
      if (rec.client) {
        const curDebts = await getClientDebtSummary(rec.client)
        // Se agora o cliente NÃO tem mais débitos em atraso, a comissão retida volta a ser liberada
        if (!curDebts.hasDebts && rec.commission_withheld > 0) {
          totalReleased += Number(rec.commission_withheld)
          // Se o resumo do cliente existir nesta apuração, soma a liberação
          const clSum = clientSummariesMap.get(rec.client)
          if (clSum) {
            clSum.commissionReleased += Number(rec.commission_withheld)
            clSum.commissionNetPayable += Number(rec.commission_withheld)
          }
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao consultar histórico de retenções:', err)
  }

  // Somatório final
  const netPayable = totalPayable + totalReleased
  const clientsWithOverdue = Array.from(clientSummariesMap.values()).filter(
    (c) => c.hasOverdueDebts,
  )

  // Totais de a receber no mês e próximo mês
  const receivablesCurrentMonthTotal = Array.from(clientSummariesMap.values()).reduce(
    (acc, curr) => acc + curr.receivablesCurrentMonth,
    0,
  )
  const receivablesNextMonthTotal = Array.from(clientSummariesMap.values()).reduce(
    (acc, curr) => acc + curr.receivablesNextMonth,
    0,
  )

  return {
    competence,
    sellerId,
    sellerName: seller.name,
    sellerRole: seller.role || undefined,
    commissionPct: baseRate,
    commissionRateMigrated: migratedRate,
    originFilter,
    totalSales: Number(totalSales.toFixed(2)),
    totalSalesNewClients: Number(totalSalesNewClients.toFixed(2)),
    totalSalesMigratedClients: Number(totalSalesMigratedClients.toFixed(2)),
    totalCommissionGross: Number(totalGross.toFixed(2)),
    totalCommissionGrossNewClients: Number(totalGrossNewClients.toFixed(2)),
    totalCommissionGrossMigratedClients: Number(totalGrossMigratedClients.toFixed(2)),
    totalCommissionWithheld: Number(totalWithheld.toFixed(2)),
    totalCommissionReleased: Number(totalReleased.toFixed(2)),
    totalCommissionNetPayable: Number(netPayable.toFixed(2)),
    salesCount: items.length,
    clientsWithOverdueCount: clientsWithOverdue.length,
    totalOverdueFromClients: Number(totalOverdue.toFixed(2)),
    receivablesCurrentMonthTotal: Number(receivablesCurrentMonthTotal.toFixed(2)),
    receivablesNextMonthTotal: Number(receivablesNextMonthTotal.toFixed(2)),
    clientSummaries: Array.from(clientSummariesMap.values()),
    items,
  }
}

/**
 * Salva a apuração da comissão no banco de dados (coleção commission_records)
 */
export async function saveCommissionRecord(
  summary: CommissionCalculationSummary,
  notes?: string,
): Promise<CommissionRecordModel> {
  const status: CommissionRecordStatus =
    summary.totalCommissionWithheld > 0
      ? summary.totalCommissionNetPayable > 0
        ? 'parcialmente_retida'
        : 'retida_atraso'
      : 'apurada'

  const withheldReason =
    summary.totalCommissionWithheld > 0
      ? `Retenção automática: ${summary.clientsWithOverdueCount} cliente(s) com parcelas vencidas em aberto no Contas a Receber.`
      : undefined

  // Busca se já existe apuração para esta competência e colaborador
  const existing = await pb.collection('commission_records').getFullList<CommissionRecordModel>({
    filter: `seller = '${summary.sellerId}' && competence = '${summary.competence}'`,
  })

  const payload: Partial<CommissionRecordModel> = {
    seller: summary.sellerId,
    competence: summary.competence,
    sales_amount: summary.totalSales,
    commission_pct: summary.commissionPct,
    commission_gross: summary.totalCommissionGross,
    commission_withheld: summary.totalCommissionWithheld,
    commission_released: summary.totalCommissionReleased,
    commission_net_payable: summary.totalCommissionNetPayable,
    status,
    withheld_reason: withheldReason,
    notes:
      notes ||
      `Apuração gerada pelo módulo de Colaboradores / Comissão (${summary.salesCount} vendas).`,
    details_json: {
      clientSummaries: summary.clientSummaries,
      items: summary.items,
      receivablesCurrentMonthTotal: summary.receivablesCurrentMonthTotal,
      receivablesNextMonthTotal: summary.receivablesNextMonthTotal,
    },
  }

  if (existing.length > 0) {
    return await pb
      .collection('commission_records')
      .update<CommissionRecordModel>(existing[0].id, payload)
  }

  return await pb.collection('commission_records').create<CommissionRecordModel>(payload)
}

/**
 * Busca histórico de apurações de comissão de um vendedor
 */
export async function getSellerCommissionRecords(
  sellerId: string,
): Promise<CommissionRecordModel[]> {
  return await pb.collection('commission_records').getFullList<CommissionRecordModel>({
    filter: `seller = '${sellerId}'`,
    sort: '-competence',
    expand: 'seller,client',
  })
}

/**
 * Atualiza status da comissão (ex.: para 'paga' quando o financeiro efetua o pagamento)
 */
export async function updateCommissionRecordStatus(
  id: string,
  status: CommissionRecordStatus,
  paidAtDate?: string,
): Promise<CommissionRecordModel> {
  const payload: Partial<CommissionRecordModel> = {
    status,
    paid_at: status === 'paga' ? paidAtDate || new Date().toISOString() : undefined,
  }
  return await pb.collection('commission_records').update<CommissionRecordModel>(id, payload)
}

/**
 * Realiza a varredura geral e libera comissões retidas cujos clientes já quitaram débitos.
 */
export async function sweepAndReleaseWithheldCommissions(sellerId?: string): Promise<{
  checkedCount: number
  releasedCount: number
  totalReleasedAmount: number
}> {
  const filterParts = [`commission_withheld > 0`]
  if (sellerId) filterParts.push(`seller = '${sellerId}'`)

  const records = await pb.collection('commission_records').getFullList<CommissionRecordModel>({
    filter: filterParts.join(' && '),
    expand: 'seller,client',
  })

  let releasedCount = 0
  let totalReleasedAmount = 0

  for (const rec of records) {
    const details = rec.details_json || {}
    const items: CommissionItemDetail[] = details.items || []

    let anyChange = false
    let currentWithheld = 0
    let currentReleased = Number(rec.commission_released || 0)

    for (const it of items) {
      if (it.status === 'retida' && it.clientId) {
        const debt = await getClientDebtSummary(it.clientId)
        if (!debt.hasDebts) {
          // Cliente quitou! Libera a comissão
          it.status = 'liberada'
          it.hasOverdueDebts = false
          currentReleased += it.withheldAmount
          totalReleasedAmount += it.withheldAmount
          it.withheldAmount = 0
          it.payableAmount = it.commissionAmount
          anyChange = true
          releasedCount++
        } else {
          currentWithheld += it.withheldAmount
        }
      }
    }

    if (anyChange) {
      const netPayable = Number(rec.commission_gross) - currentWithheld
      const newStatus: CommissionRecordStatus =
        currentWithheld === 0 ? 'apurada' : 'parcialmente_retida'

      await pb.collection('commission_records').update(rec.id, {
        commission_withheld: currentWithheld,
        commission_released: currentReleased,
        commission_net_payable: netPayable,
        status: newStatus,
        released_at: new Date().toISOString(),
        details_json: {
          ...details,
          items,
        },
      })
    }
  }

  return {
    checkedCount: records.length,
    releasedCount,
    totalReleasedAmount,
  }
}
