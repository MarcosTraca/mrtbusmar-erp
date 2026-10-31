import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  Package,
  AlertTriangle,
  ArrowLeftRight,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  PhoneCall,
  CheckCircle2,
  ChevronRight,
  Plus,
  Truck,
  XCircle,
  Cake,
  UserCheck,
  Factory,
  Layers,
  Sparkles,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  getClients,
  parseClientContactList,
  type ClientModel,
  type ClientContactPerson,
} from '@/services/clients'
import { getCollaborators, type CollaboratorModel } from '@/services/sellers'
import { getItems, type ItemModel } from '@/services/items'
import { getMovements, type MovementModel } from '@/services/movements'
import { getFinanceMetrics, type FinanceSummaryMetrics } from '@/services/finance'
import { getServiceOrders, type ServiceOrderModel } from '@/services/serviceOrders'
import { getServiceProposals, type ServiceProposalModel } from '@/services/serviceProposals'
import {
  getCrmLeads,
  getCrmAtividades,
  type CrmLeadModel,
  type CrmAtividadeModel,
} from '@/services/crm'
import {
  getProductionAllocations,
  getProductionUnits,
  type ProductionAllocationModel,
  type ProductionUnitModel,
} from '@/services/production'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useAuth } from '@/hooks/use-auth'
import { useIsMobile } from '@/hooks/use-mobile'
import { useDashboardPermissions } from '@/hooks/use-dashboard-permissions'
import { DraggableWidget, useDraggablePositions } from '@/components/DraggableWidget'
import { formatCurrencyBRL, formatDate2Digits, formatDateTime2Digits } from '@/lib/formatters'

interface BirthdayPerson {
  id: string
  name: string
  type: 'client_contact' | 'collaborator'
  sectorOrRole: string
  companyName?: string
  clientId?: string
  dateDisplay: string
}

export default function Painel() {
  const [clients, setClients] = useState<ClientModel[]>([])
  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [items, setItems] = useState<ItemModel[]>([])
  const [movements, setMovements] = useState<MovementModel[]>([])
  const [financeMetrics, setFinanceMetrics] = useState<FinanceSummaryMetrics>({
    totalReceivableOpen: 0,
    totalReceivableOverdue: 0,
    totalReceivablePaidThisMonth: 0,
    totalPayableOpen: 0,
    totalReceivableOpenCount: 0,
    totalReceivableOverdueCount: 0,
  })
  const [openServiceOrdersCount, setOpenServiceOrdersCount] = useState<number>(0)
  const [rejectedProposals, setRejectedProposals] = useState<ServiceProposalModel[]>([])
  const [readyServiceOrders, setReadyServiceOrders] = useState<ServiceOrderModel[]>([])
  // Dados consolidados dos módulos CRM e Produção
  const [crmLeads, setCrmLeads] = useState<CrmLeadModel[]>([])
  const [crmPendingAtividadesCount, setCrmPendingAtividadesCount] = useState<number>(0)
  const [productionAllocations, setProductionAllocations] = useState<ProductionAllocationModel[]>(
    [],
  )
  const [productionUnits, setProductionUnits] = useState<ProductionUnitModel[]>([])
  const [loading, setLoading] = useState(true)

  // Permissão para visualizar valores nas propostas e ordens
  const { canViewValues: canViewProposalValues } = useModulePermission('propostas')
  const { canViewValues: canViewOrderValues } = useModulePermission('ordens_servico')

  // Permissões de visualização dos cartões/widgets do Painel Geral
  const { isCardVisible, isLoading: permissionsLoading } = useDashboardPermissions()

  // Controle de Widgets Flutuantes e Posições Persistidas por Usuário
  const { user } = useAuth()
  const isMobile = useIsMobile()

  // Define visibilidade de cada seção/widget
  const showBirthdays = isCardVisible('widget_aniversariantes_dia')
  const showCrm = isCardVisible('widget_crm_resumo')
  const showProducao = isCardVisible('widget_producao_resumo')
  const showClientes = isCardVisible('widget_clientes')
  const showProdutos = isCardVisible('widget_produtos')
  const showFaltaEstoque = isCardVisible('widget_falta_estoque')
  const showMovHoje = isCardVisible('widget_mov_hoje')
  const showFinReceber = isCardVisible('widget_fin_receber')
  const showFinVencidos = isCardVisible('widget_fin_vencidos')
  const showOrdensAbertas = isCardVisible('widget_ordens_abertas')
  const showAtencaoEstoque = isCardVisible('widget_atencao_estoque')
  const showUltimasMov = isCardVisible('widget_ultimas_mov')
  const showPropostasRejeitadas = isCardVisible('widget_propostas_rejeitadas')
  const showOsEntrega = isCardVisible('widget_os_entrega')
  const showClientesDestaque = isCardVisible('widget_clientes_destaque')

  // Quantidade de cards de resumo visíveis
  const hasAnySummaryCard = showClientes || showProdutos || showFaltaEstoque || showMovHoje
  // Quantidade de cards financeiros/OS visíveis
  const hasAnyFinOrOsCard = showFinReceber || showFinVencidos || showOrdensAbertas
  // Bloco Central
  const hasCentralBlock = showAtencaoEstoque || showUltimasMov
  // Bloco Comercial / Expedição
  const hasCommercialDeliveryBlock = showPropostasRejeitadas || showOsEntrega
  const { positions, updatePosition, resetModule } = useDraggablePositions(user?.id)

  const loadData = async () => {
    try {
      // Otimização de segurança e performance: não busca coleções inteiras se os cartões estiverem desligados
      const needClients = showBirthdays || showClientes || showClientesDestaque
      const needCollabs = showBirthdays
      const needItems = showProdutos || showFaltaEstoque || showAtencaoEstoque
      const needMovements = showMovHoje || showUltimasMov
      const needFinance = showFinReceber || showFinVencidos
      const needOrders = showOrdensAbertas || showOsEntrega
      const needProposals = showPropostasRejeitadas
      const needCrm = showCrm
      const needProduction = showProducao

      const [
        allClients,
        allCollabs,
        allItems,
        allMovements,
        finMetrics,
        orders,
        proposals,
        leadsData,
        atividadesData,
        allocsData,
        unitsData,
      ] = await Promise.all([
        needClients ? getClients().catch(() => []) : Promise.resolve([]),
        needCollabs ? getCollaborators().catch(() => []) : Promise.resolve([]),
        needItems ? getItems().catch(() => []) : Promise.resolve([]),
        needMovements ? getMovements({ limit: 8 }).catch(() => []) : Promise.resolve([]),
        needFinance
          ? getFinanceMetrics().catch(() => ({
              totalReceivableOpen: 0,
              totalReceivableOverdue: 0,
              totalReceivablePaidThisMonth: 0,
              totalPayableOpen: 0,
              totalReceivableOpenCount: 0,
              totalReceivableOverdueCount: 0,
            }))
          : Promise.resolve({
              totalReceivableOpen: 0,
              totalReceivableOverdue: 0,
              totalReceivablePaidThisMonth: 0,
              totalPayableOpen: 0,
              totalReceivableOpenCount: 0,
              totalReceivableOverdueCount: 0,
            }),
        needOrders ? getServiceOrders().catch(() => []) : Promise.resolve([]),
        needProposals ? getServiceProposals().catch(() => []) : Promise.resolve([]),
        needCrm ? getCrmLeads().catch(() => []) : Promise.resolve([]),
        needCrm
          ? getCrmAtividades({ somentePendentes: true }).catch(() => [])
          : Promise.resolve([]),
        needProduction ? getProductionAllocations().catch(() => []) : Promise.resolve([]),
        needProduction
          ? getProductionUnits({ somenteAtivos: false }).catch(() => [])
          : Promise.resolve([]),
      ])

      setClients(allClients)
      setCollaborators(allCollabs)
      setItems(allItems)
      setMovements(allMovements)
      setFinanceMetrics(finMetrics)
      setCrmLeads(leadsData)
      setCrmPendingAtividadesCount(atividadesData.filter((a) => !a.concluida).length)
      setProductionAllocations(allocsData)
      setProductionUnits(unitsData)

      const openOrders = orders.filter((o) => {
        const s = (o.status || '').trim().toLowerCase()
        return (
          s === 'enviado a produção' ||
          s === 'enviado a producao' ||
          s === 'enviado_a_producao' ||
          s === 'aberta' ||
          s === 'em producao' ||
          s === 'em_producao'
        )
      }).length
      setOpenServiceOrdersCount(openOrders)

      // (a) Relação das últimas Propostas de Serviço com status comercial "Não Aprovada"
      const rejected = proposals
        .filter((p) => {
          const statusName = (p.commercial_status_name || p.expand?.commercial_status?.name || '')
            .toLowerCase()
            .trim()
          return (
            statusName.includes('não aprovad') ||
            statusName.includes('nao aprovad') ||
            p.status === 'rejeitada'
          )
        })
        .slice(0, 6)
      setRejectedProposals(rejected)

      // (b) Ordens de Serviço em situação de entrega (status pronta / entregue)
      const deliveryOrders = orders
        .filter((o) => o.status === 'pronta' || o.status === 'entregue')
        .slice(0, 6)
      setReadyServiceOrders(deliveryOrders)
    } catch (err) {
      console.error('Erro ao carregar dados do painel:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!permissionsLoading) {
      loadData()
    }
  }, [permissionsLoading])

  // Atualização em tempo real para as coleções
  useRealtime('clients', () => loadData())
  useRealtime('sellers', () => loadData())
  useRealtime('items', () => loadData())
  useRealtime('movements', () => loadData())
  useRealtime('finance_entries', () => loadData())
  useRealtime('service_orders', () => loadData())
  useRealtime('service_proposals', () => loadData())
  useRealtime('crm_leads', () => loadData())
  useRealtime('crm_atividades', () => loadData())
  useRealtime('production_allocations', () => loadData())
  useRealtime('production_units', () => loadData())

  // Aniversariantes do dia (dia + mês = hoje)
  const today = new Date()
  const todayDay = today.getDate()
  const todayMonth = today.getMonth() + 1 // 1 a 12

  const checkIsBirthdayToday = (dateStr?: string): { isToday: boolean; display: string } => {
    if (!dateStr || !dateStr.trim()) return { isToday: false, display: '' }
    const cleaned = dateStr.trim().substring(0, 10)
    let d = 0
    let m = 0

    if (cleaned.includes('-')) {
      const parts = cleaned.split('-')
      if (parts.length >= 3) {
        // YYYY-MM-DD
        m = parseInt(parts[1], 10)
        d = parseInt(parts[2], 10)
      }
    } else if (cleaned.includes('/')) {
      const parts = cleaned.split('/')
      if (parts.length >= 2) {
        // DD/MM ou DD/MM/YYYY
        d = parseInt(parts[0], 10)
        m = parseInt(parts[1], 10)
      }
    }

    if (!d || !m || isNaN(d) || isNaN(m)) return { isToday: false, display: '' }

    const isToday = d === todayDay && m === todayMonth
    const display = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
    return { isToday, display }
  }

  const todayBirthdays: BirthdayPerson[] = []

  // 1. Contatos de clientes nos três setores
  clients.forEach((c) => {
    const companyName = c.name || 'Cliente'

    const checkContact = (contact: ClientContactPerson, sector: string) => {
      const { isToday, display } = checkIsBirthdayToday(contact.birthday)
      if (isToday && (contact.name?.trim() || contact.email || contact.phone)) {
        todayBirthdays.push({
          id: `client_contact_${c.id}_${contact.id || contact.name || sector}`,
          name: contact.name?.trim() || 'Contato',
          type: 'client_contact',
          sectorOrRole: sector,
          companyName,
          clientId: c.id,
          dateDisplay: display,
        })
      }
    }

    // Setor de Compras
    const purchaseList = parseClientContactList(
      c.purchase_contacts || (c as any).contact_purchasing,
    )
    purchaseList.forEach((ct) => checkContact(ct, 'Compras'))

    // Setor Financeiro
    const financeList = parseClientContactList(c.finance_contacts || (c as any).contact_financial)
    financeList.forEach((ct) => checkContact(ct, 'Financeiro'))

    // Contatos da Empresa / Geral
    const generalList = parseClientContactList(c.company_contacts || (c as any).contact_general)
    generalList.forEach((ct) => checkContact(ct, ct.role?.trim() || 'Contato Geral'))
  })

  // 2. Colaboradores (coleção sellers)
  collaborators.forEach((collab) => {
    const { isToday, display } = checkIsBirthdayToday(collab.birth_date)
    if (isToday && collab.name?.trim()) {
      todayBirthdays.push({
        id: `collab_${collab.id}`,
        name: collab.name.trim(),
        type: 'collaborator',
        sectorOrRole: 'Colaboradores',
        dateDisplay: display,
      })
    }
  })

  // Cálculos de resumo
  const totalClients = clients.length
  const totalItems = items.length

  // Itens em falta: produtos/matérias-primas com quantidade <= 0
  const outOfStockItems = items.filter(
    (item) => (item.quantity ?? 0) <= 0 && item.category !== 'Serviço',
  )

  // Movimentações de hoje
  const todayStr = new Date().toISOString().slice(0, 10)
  const todayMovementsCount = movements.filter((m) => {
    if (!m.date) return false
    return m.date.slice(0, 10) === todayStr
  }).length

  // Métricas de CRM consolidadas
  const totalLeads = crmLeads.length
  const leadsNovos = crmLeads.filter((l) => (l.status || '').toUpperCase() === 'NOVO').length
  const leadsEmContato = crmLeads.filter(
    (l) => (l.status || '').toUpperCase() === 'EM CONTATO',
  ).length
  const leadsPropostaEnviada = crmLeads.filter(
    (l) => (l.status || '').toUpperCase() === 'PROPOSTA ENVIADA',
  ).length
  const leadsGanhos = crmLeads.filter(
    (l) => (l.status || '').toUpperCase() === 'CLIENTE GANHO',
  ).length
  const leadsPerdidos = crmLeads.filter(
    (l) => (l.status || '').toUpperCase() === 'CLIENTE PERDIDO',
  ).length

  // Métricas de Produção consolidadas
  const totalAllocations = productionAllocations.length
  const allocPendente = productionAllocations.filter(
    (a) => (a.status || '').toUpperCase() === 'PENDENTE',
  ).length
  const allocEmProducao = productionAllocations.filter(
    (a) => (a.status || '').toUpperCase() === 'EM PRODUÇÃO',
  ).length
  const allocPronta = productionAllocations.filter(
    (a) => (a.status || '').toUpperCase() === 'PRONTA',
  ).length
  const allocRetirado = productionAllocations.filter(
    (a) =>
      (a.status || '').toUpperCase() === 'RETIRADO' ||
      (a.status || '').toUpperCase() === 'ENTREGUE',
  ).length
  const allocMatriz = productionAllocations.filter((a) => a.exec_scope === 'MATRIZ').length
  const allocFilial = productionAllocations.filter((a) => a.exec_scope === 'FILIAL').length
  const allocAmbos = productionAllocations.filter((a) => a.exec_scope === 'AMBOS').length
  const matrizCount = productionUnits.filter((u) => u.tipo === 'MATRIZ').length
  const filialCount = productionUnits.filter((u) => u.tipo === 'FILIAL').length

  // Badges coloridas por tipo de movimentação
  const getMovementBadge = (type: string) => {
    switch (type) {
      case 'Entrada':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E2F0DE] text-[#2E6B24] border border-[#BBDCB4]">
            <ArrowDownRight className="h-3 w-3" />
            Entrada
          </span>
        )
      case 'Saída':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FDF0EE] text-[#B83E2C] border border-[#F6C6C0]">
            <ArrowUpRight className="h-3 w-3" />
            Saída
          </span>
        )
      case 'Enviado à produção':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#EFF5FC] text-[#245D9E] border border-[#BFD9F5]">
            <TrendingUp className="h-3 w-3" />
            Produção
          </span>
        )
      case 'Atendimento do dia':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
            <PhoneCall className="h-3 w-3" />
            Atendimento
          </span>
        )
      default:
        return <Badge variant="secondary">{type}</Badge>
    }
  }

  const formatDate = (dateStr?: string) => formatDate2Digits(dateStr)

  const formatDateTime = (dateStr: string) => formatDateTime2Digits(dateStr)

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Título da Página */}
      <div>
        <h1 className="font-montserrat font-serif italic font-bold text-2xl sm:text-3xl text-[#1B2A38] dark:text-[#E1EAF2]">
          MRT Busmar — Solução em Corte e Dobra
        </h1>
      </div>

      {/* BLOCO: Aniversariantes do dia */}
      {showBirthdays && (
        <DraggableWidget
          id="widget_aniversariantes_dia"
          title="Aniversariantes do Dia"
          disabled={isMobile}
          position={positions['widget_aniversariantes_dia']}
          onPositionChange={updatePosition}
          onResetModule={resetModule}
          minWidth={280}
          minHeight={180}
        >
          <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-5 sm:p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3 pb-3 border-b border-[#E5EFF6] dark:border-[#1E2E40]">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center">
                    <Cake className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2]">
                      Aniversariantes do Dia
                    </h3>
                    <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                      Contatos de clientes e colaboradores que comemoram aniversário hoje
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8] bg-[#E5EFF6] dark:bg-[#182838] px-3 py-1 rounded-full border border-[#2070A0]/30 shrink-0">
                  {todayBirthdays.length}{' '}
                  {todayBirthdays.length === 1 ? 'comemoração' : 'comemorações'}
                </span>
              </div>

              {todayBirthdays.length === 0 ? (
                <div className="py-6 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                  <Cake className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-1.5 opacity-70" />
                  <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8]">
                    Nenhum aniversariante hoje
                  </p>
                  <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5">
                    Não há contatos cadastrados ou colaboradores celebrando aniversário nesta data.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {todayBirthdays.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] flex items-center justify-between gap-3 hover:border-[#2070A0] transition-all"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center shrink-0">
                          <Cake className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] truncate">
                            {b.name}
                          </p>
                          <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] truncate">
                            {b.type === 'collaborator' ? (
                              <span className="font-medium text-[#1B5E86] dark:text-[#6DB8E8]">
                                {b.sectorOrRole}
                              </span>
                            ) : (
                              <>
                                <span>{b.sectorOrRole}</span>
                                {b.companyName && <span> · {b.companyName}</span>}
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-[#2070A0] dark:text-[#6DB8E8] bg-[#E5EFF6] dark:bg-[#182838] px-2 py-0.5 rounded-lg border border-[#2070A0]/30 shrink-0 font-mono">
                        {b.dateDisplay}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DraggableWidget>
      )}

      {/* BLOCO NOVO: CRM & PRODUÇÃO CONSOLIDADOS */}
      {(showCrm || showProducao) && (
        <div
          className={`grid grid-cols-1 ${showCrm && showProducao ? 'lg:grid-cols-2' : ''} gap-4 sm:gap-5`}
        >
          {/* Card Consolidado: CRM Comercial (Leads, Status, Conversão & Atividades) */}
          {showCrm && (
            <DraggableWidget
              id="widget_crm_resumo"
              title="CRM · LEADS E ATIVIDADES"
              disabled={isMobile}
              position={positions['widget_crm_resumo']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={300}
              minHeight={180}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-5 sm:p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5EFF6] dark:border-[#1E2E40]">
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#1B5E86] dark:text-[#6DB8E8] flex items-center justify-center">
                        <UserCheck className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-serif italic font-bold text-base sm:text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                          CRM · FUNIL DE LEADS
                        </h3>
                        <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                          PROSPECÇÃO E ATIVIDADES COMERCIAIS
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/crm/leads"
                      className="text-xs font-bold text-[#1B5E86] dark:text-[#6DB8E8] hover:underline flex items-center gap-0.5 uppercase"
                    >
                      VER LEADS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* Totalizadores de Leads */}
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144]">
                      <span className="text-[10px] font-bold text-[#5A6D80] dark:text-[#8EABC0] uppercase block">
                        TOTAL DE LEADS
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#1B2A38] dark:text-[#E1EAF2]">
                        {loading ? '-' : totalLeads}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#EFF5FC] dark:bg-[#1E2E42] border border-[#BFD9F5] dark:border-[#1E40AF]">
                      <span className="text-[10px] font-bold text-[#245D9E] dark:text-[#64B5F6] uppercase block">
                        NOVO / EM CONTATO
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#245D9E] dark:text-[#64B5F6]">
                        {loading ? '-' : leadsNovos + leadsEmContato}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#FFF8E6] dark:bg-[#322A16] border border-[#FCE19D] dark:border-[#524422] col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-bold text-[#A66C06] dark:text-[#E8B955] uppercase block">
                        ATIVIDADES PENDENTES
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#A66C06] dark:text-[#E8B955]">
                        {loading ? '-' : crmPendingAtividadesCount}
                      </span>
                    </div>
                  </div>

                  {/* Badges de Status do Funil de Leads (com destaque para GANHO e PERDIDO) */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5 items-center">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                      NOVO: {leadsNovos}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      EM CONTATO: {leadsEmContato}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      PROPOSTA ENVIADA: {leadsPropostaEnviada}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-500 shadow-2xs">
                      ★ CLIENTE GANHO: {leadsGanhos}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase bg-rose-100 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-2 border-rose-400">
                      CLIENTE PERDIDO: {leadsPerdidos}
                    </span>
                  </div>
                </div>

                <div className="pt-3 mt-4 border-t border-[#E5EFF6] dark:border-[#1E2E40] flex items-center justify-between text-[11px]">
                  <span className="text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    CONVERSÃO DIRETA EM PROPOSTA OU CLIENTE
                  </span>
                  <Link
                    to="/crm/atividades"
                    className="font-bold text-[#1B5E86] dark:text-[#6DB8E8] hover:underline uppercase"
                  >
                    AGENDA DE ATIVIDADES →
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Card Consolidado: Produção Industrial (Alocações por Status e Escopo Matriz/Filial) */}
          {showProducao && (
            <DraggableWidget
              id="widget_producao_resumo"
              title="PRODUÇÃO · UNIDADES E ALOCAÇÃO"
              disabled={isMobile}
              position={positions['widget_producao_resumo']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={300}
              minHeight={180}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-5 sm:p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[#E5EFF6] dark:border-[#1E2E40]">
                    <div className="flex items-center gap-2.5">
                      <div className="h-10 w-10 rounded-2xl bg-[#EFF5FC] dark:bg-[#1E293B] text-[#245D9E] dark:text-[#60A5FA] flex items-center justify-center">
                        <Factory className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-serif italic font-bold text-base sm:text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                          PRODUÇÃO · DISTRIBUIÇÃO OPERACIONAL
                        </h3>
                        <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                          ESCOPO MATRIZ / FILIAL E STATUS DAS ALOCAÇÕES
                        </p>
                      </div>
                    </div>
                    <Link
                      to="/producao/distribuicao"
                      className="text-xs font-bold text-[#245D9E] dark:text-[#60A5FA] hover:underline flex items-center gap-0.5 uppercase"
                    >
                      DISTRIBUIÇÃO <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* Totalizadores de Escopo da Fábrica */}
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144]">
                      <span className="text-[10px] font-bold text-[#5A6D80] dark:text-[#8EABC0] uppercase block">
                        TOTAL ALOCAÇÕES
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#1B2A38] dark:text-[#E1EAF2]">
                        {loading ? '-' : totalAllocations}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] border border-[#2070A0]/40 dark:border-[#2070A0]/60">
                      <span className="text-[10px] font-bold text-[#2070A0] dark:text-[#6DB8E8] uppercase block">
                        MATRIZ ({matrizCount} UN)
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#2070A0] dark:text-[#6DB8E8]">
                        {loading ? '-' : allocMatriz}
                      </span>
                    </div>
                    <div className="p-3 rounded-2xl bg-[#EFF5FC] dark:bg-[#1E2E42] border border-[#BFD9F5] dark:border-[#1E40AF] col-span-2 sm:col-span-1">
                      <span className="text-[10px] font-bold text-[#245D9E] dark:text-[#64B5F6] uppercase block">
                        FILIAL ({filialCount} UN)
                      </span>
                      <span className="font-serif italic font-bold text-2xl text-[#245D9E] dark:text-[#64B5F6]">
                        {loading ? '-' : allocFilial}
                      </span>
                    </div>
                  </div>

                  {/* Badges por Status de Alocação */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5 items-center">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                      PENDENTE: {allocPendente}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-300 dark:border-blue-700">
                      EM PRODUÇÃO: {allocEmProducao}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                      PRONTA: {allocPronta}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                      RETIRADO: {allocRetirado}
                    </span>
                    {allocAmbos > 0 && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border border-purple-300 dark:border-purple-700">
                        AMBOS: {allocAmbos}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 mt-4 border-t border-[#E5EFF6] dark:border-[#1E2E40] flex items-center justify-between text-[11px]">
                  <span className="text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    DISTRIBUIÇÃO CENTRALIZADA PELA MATRIZ
                  </span>
                  <Link
                    to="/producao/unidades"
                    className="font-bold text-[#245D9E] dark:text-[#60A5FA] hover:underline uppercase"
                  >
                    UNIDADES DE PRODUÇÃO →
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* Cards de Resumo — Módulos Flutuantes (com layout fluido caso algum esteja desligado) */}
      {hasAnySummaryCard && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Card 1: Total Clientes */}
          {showClientes && (
            <DraggableWidget
              id="widget_clientes"
              title="Total de Clientes"
              disabled={isMobile}
              position={positions['widget_clientes']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={190}
              minHeight={130}
            >
              <Link
                to="/clientes"
                className="group flex flex-col justify-between h-full bg-white dark:bg-[#141E2B] rounded-3xl p-5 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] hover:shadow-[0_8px_30px_rgba(32,112,160,0.14)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0]">
                    Total de Clientes
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <Users className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : totalClients}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Ver todos <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1">
                  Indústrias cadastradas no RJ
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Card 2: Total Itens */}
          {showProdutos && (
            <DraggableWidget
              id="widget_produtos"
              title="Produtos e Serviços"
              disabled={isMobile}
              position={positions['widget_produtos']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={190}
              minHeight={130}
            >
              <Link
                to="/itens"
                className="group flex flex-col justify-between h-full bg-white dark:bg-[#141E2B] rounded-3xl p-5 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] hover:shadow-[0_8px_30px_rgba(32,112,160,0.14)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0]">
                    Produtos e Serviços
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <Package className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : totalItems}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Ver todos <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1">
                  Chapas, tubos, produtos e serviços
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Card 3: Itens em Falta */}
          {showFaltaEstoque && (
            <DraggableWidget
              id="widget_falta_estoque"
              title="Itens em Falta"
              disabled={isMobile}
              position={positions['widget_falta_estoque']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={190}
              minHeight={130}
            >
              <Link
                to="/itens"
                className="group flex flex-col justify-between h-full bg-white dark:bg-[#1C211A] rounded-3xl p-5 border border-[#F3E3B6] dark:border-[#524422] shadow-[0_4px_20px_rgba(217,164,65,0.08)] hover:shadow-[0_8px_30px_rgba(217,164,65,0.16)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#8C6514] dark:text-[#DDB35A]">
                    Itens em Falta
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#FFF8E6] dark:bg-[#322A16] text-[#D9A441] flex items-center justify-center group-hover:bg-[#D9A441] group-hover:text-white transition-all">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#B3790F] dark:text-[#E8B955]">
                    {loading ? '-' : outOfStockItems.length}
                  </span>
                  <span className="text-xs text-[#8C6514] dark:text-[#DDB35A] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Verificar <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#8C6514]/80 dark:text-[#DDB35A]/80 mt-1">
                  Estoque ≤ 0 necessita reposição
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Card 4: Movimentações de Hoje */}
          {showMovHoje && (
            <DraggableWidget
              id="widget_mov_hoje"
              title="Movimentações Hoje"
              disabled={isMobile}
              position={positions['widget_mov_hoje']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={190}
              minHeight={130}
            >
              <Link
                to="/movimentacoes"
                className="group flex flex-col justify-between h-full bg-white dark:bg-[#141E2B] rounded-3xl p-5 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] hover:shadow-[0_8px_30px_rgba(32,112,160,0.14)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0]">
                    Movimentações Hoje
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <ArrowLeftRight className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : todayMovementsCount}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Histórico <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1">
                  Entradas, saídas e contatos
                </p>
              </Link>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* BLOCO: Resumo Financeiro & Ordens de Produção */}
      {hasAnyFinOrOsCard && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* Financeiro: A Receber em Aberto */}
          {showFinReceber && (
            <DraggableWidget
              id="widget_fin_receber"
              title="Financeiro · A Receber"
              disabled={isMobile}
              position={positions['widget_fin_receber']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={240}
              minHeight={140}
            >
              <Link
                to="/financeiro"
                className="group flex flex-col justify-between h-full bg-white dark:bg-[#141E2B] rounded-3xl p-5 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] hover:shadow-[0_8px_30px_rgba(32,112,160,0.14)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0]">
                    Financeiro · A Receber
                  </span>
                  <div className="h-9 w-9 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <ArrowUpRight className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : formatCurrencyBRL(financeMetrics.totalReceivableOpen)}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Fluxo <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1">
                  {financeMetrics.totalReceivableOpenCount} títulos faturados em aberto
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Financeiro: Títulos Vencidos (Alerta de Inadimplência) */}
          {showFinVencidos && (
            <DraggableWidget
              id="widget_fin_vencidos"
              title="Títulos Vencidos em Atraso"
              disabled={isMobile}
              position={positions['widget_fin_vencidos']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={240}
              minHeight={140}
            >
              <Link
                to="/financeiro"
                className="group flex flex-col justify-between h-full bg-[#FFF5F3] dark:bg-[#281816] rounded-3xl p-5 border-2 border-[#E57373] dark:border-[#8E3434] shadow-[0_4px_20px_rgba(229,115,115,0.1)] hover:shadow-[0_8px_30px_rgba(229,115,115,0.18)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#B71C1C] dark:text-[#FF8A80] flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Títulos Vencidos em Atraso
                  </span>
                  <div className="h-9 w-9 rounded-2xl bg-[#FFEBEE] dark:bg-[#3B1E1C] text-[#D32F2F] dark:text-[#FF8A80] flex items-center justify-center border border-[#FFCDD2] dark:border-[#5C2B29] group-hover:bg-[#D32F2F] group-hover:text-white transition-all">
                    <AlertTriangle className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#D32F2F] dark:text-[#FF8A80]">
                    {loading ? '-' : formatCurrencyBRL(financeMetrics.totalReceivableOverdue)}
                  </span>
                  <span className="text-xs text-[#B71C1C] dark:text-[#FF8A80] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                    Cobrança <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#880E4F] dark:text-[#FFA4B6] mt-1 font-medium">
                  {financeMetrics.totalReceivableOverdueCount} cliente(s) com débitos assinalados
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Ordens de Serviço: Enviadas a Produção / Produção Ativa */}
          {showOrdensAbertas && (
            <DraggableWidget
              id="widget_ordens_abertas"
              title="Ordens de Serviço Enviadas a Produção"
              disabled={isMobile}
              position={positions['widget_ordens_abertas']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={240}
              minHeight={140}
            >
              <Link
                to="/ordens-servico"
                className="group flex flex-col justify-between h-full bg-white dark:bg-[#141E2B] rounded-3xl p-5 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] hover:shadow-[0_8px_30px_rgba(32,112,160,0.14)] hover:-translate-y-0.5 transition-all"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    ORDENS DE SERVIÇO
                  </span>
                  <div className="h-9 w-9 rounded-2xl bg-[#EFF5FC] dark:bg-[#1E293B] text-[#245D9E] dark:text-[#60A5FA] flex items-center justify-center group-hover:bg-[#245D9E] group-hover:text-white transition-all">
                    <TrendingUp className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : openServiceOrdersCount}
                  </span>
                  <span className="text-xs text-[#245D9E] dark:text-[#60A5FA] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    FÁBRICA <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1 uppercase">
                  ENVIADO A PRODUÇÃO OU NA LINHA CNC
                </p>
              </Link>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* Grid Central: Itens em Falta & Últimas Movimentações */}
      {hasCentralBlock && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Seção 1: Itens em Falta */}
          {showAtencaoEstoque && (
            <DraggableWidget
              id="widget_atencao_estoque"
              title="Atenção ao Estoque"
              disabled={isMobile}
              position={positions['widget_atencao_estoque']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={280}
              minHeight={250}
              className={showUltimasMov ? 'lg:col-span-1' : 'lg:col-span-3'}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#D9A441]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2]">
                        Atenção ao Estoque
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#8C6514] dark:text-[#DDB35A] bg-[#FFF8E6] dark:bg-[#322A16] px-2.5 py-0.5 rounded-full border border-[#FCE19D] dark:border-[#524422]">
                      {outOfStockItems.length} crítico(s)
                    </span>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4">
                    Materiais com estoque esgotado ou negativo que precisam de pedido de reposição
                    imediata.
                  </p>

                  {outOfStockItems.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <CheckCircle2 className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8]">
                        Todos os itens com saldo positivo!
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5">
                        Nenhum material em falta no momento.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {outOfStockItems.slice(0, 6).map((item) => (
                        <Link
                          key={item.id}
                          to={`/itens/${item.id}`}
                          className="flex items-center justify-between p-3 rounded-2xl bg-[#FFFDF7] dark:bg-[#221F17] border border-[#F6E3B8] dark:border-[#524422] hover:bg-[#FFF8E6] dark:hover:bg-[#2D281B] transition-colors"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2] truncate">
                              {item.name}
                            </p>
                            <p className="text-[10px] text-[#8C6514] dark:text-[#DDB35A]">
                              {item.category || 'Item'} ·{' '}
                              {item.notes?.slice(0, 35) || 'Sem observações'}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FDF0EE] dark:bg-[#381D1A] text-[#C76A5A] dark:text-[#FF8A80] border border-[#F6C6C0] dark:border-[#6B2D26]">
                              {item.quantity} {item.unit || 'un'}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144]">
                  <Link
                    to="/itens"
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1"
                  >
                    Ver todos os produtos e serviços em estoque{' '}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Seção 2: Últimas Movimentações */}
          {showUltimasMov && (
            <DraggableWidget
              id="widget_ultimas_mov"
              title="Últimas Movimentações"
              disabled={isMobile}
              position={positions['widget_ultimas_mov']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={320}
              minHeight={250}
              className={showAtencaoEstoque ? 'lg:col-span-2' : 'lg:col-span-3'}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="h-4 w-4 text-[#2070A0] dark:text-[#6DB8E8]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2]">
                        Últimas Movimentações
                      </h3>
                    </div>
                    <Link
                      to="/movimentacoes"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5"
                    >
                      Ver todas <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {movements.length === 0 ? (
                    <div className="py-12 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <Clock className="h-7 w-7 text-[#5A6D80] dark:text-[#8EABC0] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2]">
                        Nenhuma movimentação registrada
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5">
                        Lance entradas, saídas ou atendimentos do dia.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#D6E3EE] dark:border-[#203144] text-[#5A6D80] dark:text-[#8EABC0]">
                            <th className="pb-3 font-semibold">Data</th>
                            <th className="pb-3 font-semibold">Tipo</th>
                            <th className="pb-3 font-semibold">Cliente</th>
                            <th className="pb-3 font-semibold">Item</th>
                            <th className="pb-3 font-semibold text-right">Qtd</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5EFF6] dark:divide-[#1E2E40]">
                          {movements.slice(0, 7).map((mov) => (
                            <tr
                              key={mov.id}
                              className="hover:bg-[#F2F7FA] dark:hover:bg-[#182332] transition-colors group cursor-pointer"
                              onClick={() => window.location.assign(`/movimentacoes/${mov.id}`)}
                            >
                              <td className="py-3 text-[#5A6D80] dark:text-[#8EABC0] whitespace-nowrap">
                                {formatDateTime(mov.date)}
                              </td>
                              <td className="py-3 whitespace-nowrap">
                                {getMovementBadge(mov.type)}
                              </td>
                              <td className="py-3 font-medium text-[#1B2A38] dark:text-[#E1EAF2] max-w-[150px] truncate">
                                {mov.expand?.client?.name || '-'}
                              </td>
                              <td className="py-3 text-[#5A6D80] dark:text-[#8EABC0] max-w-[150px] truncate">
                                {mov.expand?.item?.name || '-'}
                              </td>
                              <td className="py-3 text-right font-semibold text-[#1B2A38] dark:text-[#E1EAF2] whitespace-nowrap">
                                {mov.quantity} {mov.expand?.item?.unit || ''}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                    Registros integrados com atualização instantânea de estoque.
                  </span>
                  <Link to="/movimentacoes/novo" className="shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-xl border-[#2070A0]/50 text-[#1B5E86] dark:text-[#6DB8E8] text-xs font-semibold"
                    >
                      + Nova Movimentação
                    </Button>
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* SEÇÃO COMERCIAL E EXPEDIÇÃO: Propostas Não Aprovadas & OS em Situação de Entrega */}
      {hasCommercialDeliveryBlock && (
        <div
          className={`grid grid-cols-1 ${showPropostasRejeitadas && showOsEntrega ? 'lg:grid-cols-2' : ''} gap-6`}
        >
          {/* Bloco (a): Propostas Não Aprovadas */}
          {showPropostasRejeitadas && (
            <DraggableWidget
              id="widget_propostas_rejeitadas"
              title="Propostas Não Aprovadas"
              disabled={isMobile}
              position={positions['widget_propostas_rejeitadas']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={280}
              minHeight={250}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <XCircle className="h-4 w-4 text-[#C76A5A]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2]">
                        Propostas Não Aprovadas
                      </h3>
                    </div>
                    <Link
                      to="/propostas"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5"
                    >
                      Ver propostas <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4">
                    Acompanhamento comercial das cotações que não foram fechadas para feedback ou
                    renegociação.
                  </p>

                  {rejectedProposals.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <CheckCircle2 className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8]">
                        Nenhuma proposta marcada como não aprovada recentemente.
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5">
                        Excelente índice de conversão comercial.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {rejectedProposals.map((prop) => {
                        const clientName =
                          prop.expand?.client?.trade_name || prop.expand?.client?.name || 'Cliente'
                        const propDate = prop.proposal_date
                          ? formatDate(prop.proposal_date)
                          : formatDate(prop.created)

                        return (
                          <Link
                            key={prop.id}
                            to={`/propostas/${prop.id}`}
                            className="flex items-center justify-between p-3 rounded-2xl bg-[#FFFDFD] dark:bg-[#261B1A] border border-[#F6C6C0] dark:border-[#5E2B25] hover:bg-[#FDF0EE] dark:hover:bg-[#331E1C] transition-colors group"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-xs text-[#1B2A38] dark:text-[#E1EAF2] group-hover:text-[#B83E2C] transition-colors">
                                  {prop.number}
                                </span>
                                <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0]">
                                  · {propDate}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-[#1B2A38] dark:text-[#E1EAF2] truncate mt-0.5">
                                {clientName}
                              </p>
                              <p className="text-[10px] text-[#C76A5A] italic">
                                Status: {prop.commercial_status_name || 'Não Aprovada'}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                                {canViewProposalValues ? formatCurrencyBRL(prop.total) : '—'}
                              </span>
                              <span className="block text-[10px] text-[#2070A0] dark:text-[#6DB8E8] font-semibold mt-0.5 group-hover:underline">
                                Abrir proposta →
                              </span>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144]">
                  <Link
                    to="/propostas"
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1"
                  >
                    Consultar todas as propostas de serviço <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Bloco (b): OS em Situação de Entrega */}
          {showOsEntrega && (
            <DraggableWidget
              id="widget_os_entrega"
              title="Situação de Entrega (Pronta / Entregue)"
              disabled={isMobile}
              position={positions['widget_os_entrega']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={280}
              minHeight={250}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-[#2070A0] dark:text-[#6DB8E8]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2]">
                        Situação de Entrega (Pronta / Entregue)
                      </h3>
                    </div>
                    <Link
                      to="/ordens-servico"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5"
                    >
                      Ver OS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4">
                    Ordens finalizadas aguardando retirada pelo cliente ou expedição para entrega.
                  </p>

                  {readyServiceOrders.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <Clock className="h-7 w-7 text-[#5A6D80] dark:text-[#8EABC0] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2]">
                        Nenhuma OS pronta ou entregue no momento.
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5">
                        Ordens em produção serão exibidas aqui ao serem concluídas.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {readyServiceOrders.map((so) => {
                        const clientName =
                          so.expand?.client?.trade_name || so.expand?.client?.name || 'Cliente'
                        const prazoStr = so.due_date ? formatDate(so.due_date) : 'A combinar'
                        const isDelivered = so.status === 'entregue'

                        return (
                          <Link
                            key={so.id}
                            to={`/ordens-servico/${so.id}`}
                            className="flex items-center justify-between p-3 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] hover:bg-white dark:hover:bg-[#182332] hover:border-[#2070A0] hover:shadow-[0_4px_14px_rgba(32,112,160,0.08)] transition-all group"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-xs text-[#1B2A38] dark:text-[#E1EAF2] group-hover:text-[#2070A0] transition-colors">
                                  {so.number}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isDelivered
                                      ? 'bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] border border-[#2070A0]/40 dark:border-[#2070A0]/60'
                                      : 'bg-[#EFF5FC] dark:bg-[#1E2E42] text-[#245D9E] dark:text-[#64B5F6] border border-[#BFD9F5] dark:border-[#1E40AF]'
                                  }`}
                                >
                                  {isDelivered ? 'Entregue' : 'Pronta p/ Entrega'}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-[#1B2A38] dark:text-[#E1EAF2] truncate mt-0.5">
                                {clientName}
                              </p>
                              <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0]">
                                Prazo / Entrega:{' '}
                                <strong className="text-[#1B2A38] dark:text-[#E1EAF2]">
                                  {prazoStr}
                                </strong>
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                                {canViewOrderValues ? formatCurrencyBRL(so.total) : '—'}
                              </span>
                              <span className="block text-[10px] text-[#2070A0] dark:text-[#6DB8E8] font-semibold mt-0.5 group-hover:underline">
                                Abrir OS →
                              </span>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144]">
                  <Link
                    to="/ordens-servico"
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1"
                  >
                    Consultar todas as ordens de serviço <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* Seção 3: Clientes em Destaque — Módulo Flutuante */}
      {showClientesDestaque && (
        <DraggableWidget
          id="widget_clientes_destaque"
          title="Clientes em Destaque"
          disabled={isMobile}
          position={positions['widget_clientes_destaque']}
          onPositionChange={updatePosition}
          onResetModule={resetModule}
          minWidth={320}
          minHeight={200}
        >
          <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2]">
                  Clientes em Destaque
                </h3>
                <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0]">
                  Empresas parceiras de corte laser, dobra CNC e estruturas metálicas no RJ.
                </p>
              </div>
              <Link
                to="/clientes"
                className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5"
              >
                Ver todos <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {clients.slice(0, 6).map((client) => (
                <Link
                  key={client.id}
                  to={`/clientes/${client.id}`}
                  className="p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] hover:bg-white dark:hover:bg-[#182332] hover:shadow-[0_4px_16px_rgba(32,112,160,0.1)] hover:border-[#2070A0] transition-all flex flex-col justify-between"
                >
                  <div>
                    <p className="font-semibold text-xs text-[#1B2A38] dark:text-[#E1EAF2] truncate mb-1">
                      {client.name}
                    </p>
                    <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0]">
                      CNPJ: {client.cnpj || 'Não informado'}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#E5EFF6] dark:border-[#203144] flex items-center justify-between text-[11px]">
                    <span className="text-[#2070A0] dark:text-[#6DB8E8] font-medium truncate">
                      {client.phone || client.whatsapp || client.email || 'RJ'}
                    </span>
                    <span className="text-[#1B5E86] dark:text-[#6DB8E8] font-semibold text-[10px] bg-[#E5EFF6] dark:bg-[#182838] px-2 py-0.5 rounded-full">
                      Ver dados
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </DraggableWidget>
      )}
    </div>
  )
}
