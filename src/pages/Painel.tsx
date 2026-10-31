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
  Truck,
  XCircle,
  Cake,
  UserCheck,
  Factory,
  CheckCheck,
  CreditCard,
  SlidersHorizontal,
  Lock,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
import { getCrmLeads, getCrmAtividades, type CrmLeadModel } from '@/services/crm'
import {
  getProductionAllocations,
  getProductionUnits,
  type ProductionAllocationModel,
  type ProductionUnitModel,
} from '@/services/production'
import { getMaterialTransfers, type MaterialTransferModel } from '@/services/materialTransfers'
import {
  getCreditAnalysisHistory,
  type CreditAnalysisHistoryModel,
  CREDIT_STATUS_LABELS,
} from '@/services/creditAnalysis'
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
  const [approvedProposals, setApprovedProposals] = useState<ServiceProposalModel[]>([])
  const [rejectedProposals, setRejectedProposals] = useState<ServiceProposalModel[]>([])
  const [readyServiceOrders, setReadyServiceOrders] = useState<ServiceOrderModel[]>([])
  const [materialTransfers, setMaterialTransfers] = useState<MaterialTransferModel[]>([])
  const [creditAnalyses, setCreditAnalyses] = useState<CreditAnalysisHistoryModel[]>([])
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

  // Permissões de visualização das seções/widgets do Painel Geral
  const {
    isCardVisible,
    hasAnyCardVisible,
    isLoading: permissionsLoading,
    adminMode,
    isCustomized,
  } = useDashboardPermissions()

  // Controle de Widgets Flutuantes e Posições Persistidas por Usuário
  const { user } = useAuth()
  const isMobile = useIsMobile()

  // Define visibilidade de cada seção/widget
  const showBirthdays = isCardVisible('widget_aniversariantes_dia')
  const showPropostasAprovadas = isCardVisible('widget_propostas_aprovadas')
  const showPropostasRejeitadas = isCardVisible('widget_propostas_rejeitadas')
  const showOsEntrega = isCardVisible('widget_os_entrega')
  const showClientesDestaque = isCardVisible('widget_clientes_destaque')
  const showTransferencias = isCardVisible('widget_transferencias')
  const showFinVencidos = isCardVisible('widget_fin_vencidos')
  const showAnaliseCredito = isCardVisible('widget_analise_credito')
  const showCrm = isCardVisible('widget_crm_resumo')
  const showProducao = isCardVisible('widget_producao_resumo')
  const showClientes = isCardVisible('widget_clientes')
  const showProdutos = isCardVisible('widget_produtos')
  const showFaltaEstoque = isCardVisible('widget_falta_estoque')
  const showMovHoje = isCardVisible('widget_mov_hoje')
  const showFinReceber = isCardVisible('widget_fin_receber')
  const showOrdensAbertas = isCardVisible('widget_ordens_abertas')
  const showAtencaoEstoque = isCardVisible('widget_atencao_estoque')
  const showUltimasMov = isCardVisible('widget_ultimas_mov')

  // Agrupamentos de layout fluido (sem buracos, reflui perfeitamente)
  const hasAnySummaryCard = showClientes || showProdutos || showFaltaEstoque || showMovHoje
  const hasAnyFinOrOsCard = showFinReceber || showFinVencidos || showOrdensAbertas
  const hasCentralBlock = showAtencaoEstoque || showUltimasMov
  const hasCrmOrProducaoBlock = showCrm || showProducao
  const hasCommercialDeliveryBlock =
    showPropostasAprovadas || showPropostasRejeitadas || showOsEntrega
  const hasOperationsBlock = showTransferencias || showAnaliseCredito

  const { positions, updatePosition, resetModule } = useDraggablePositions(user?.id)

  // Se nenhuma seção estiver visível, verifica se deve bloquear o painel
  const hasNoCardsAtAll =
    !showBirthdays &&
    !showPropostasAprovadas &&
    !showPropostasRejeitadas &&
    !showOsEntrega &&
    !showClientesDestaque &&
    !showTransferencias &&
    !showFinVencidos &&
    !showAnaliseCredito &&
    !showCrm &&
    !showProducao &&
    !showClientes &&
    !showProdutos &&
    !showFaltaEstoque &&
    !showMovHoje &&
    !showFinReceber &&
    !showOrdensAbertas &&
    !showAtencaoEstoque &&
    !showUltimasMov

  const loadData = async () => {
    try {
      // Otimização estrita de segurança e performance: NÃO busca coleções do banco se as seções estiverem desligadas
      const needClients = Boolean(
        showBirthdays || showClientes || showClientesDestaque || showAnaliseCredito,
      )
      const needCollabs = Boolean(showBirthdays)
      const needItems = Boolean(showProdutos || showFaltaEstoque || showAtencaoEstoque)
      const needMovements = Boolean(showMovHoje || showUltimasMov)
      const needFinance = Boolean(showFinReceber || showFinVencidos)
      const needOrders = Boolean(showOrdensAbertas || showOsEntrega)
      const needProposals = Boolean(showPropostasAprovadas || showPropostasRejeitadas)
      const needCrm = Boolean(showCrm)
      const needProduction = Boolean(showProducao)
      const needTransfers = Boolean(showTransferencias)
      const needCreditAnalysis = Boolean(showAnaliseCredito)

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
        transfersData,
        creditData,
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
        needTransfers ? getMaterialTransfers().catch(() => []) : Promise.resolve([]),
        needCreditAnalysis
          ? getCreditAnalysisHistory(undefined, 8).catch(() => [])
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
      setMaterialTransfers(transfersData.slice(0, 8))
      setCreditAnalyses(creditData)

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

      // 1. Propostas Aprovadas
      const approved = proposals
        .filter((p) => {
          const statusName = (p.commercial_status_name || p.expand?.commercial_status?.name || '')
            .toLowerCase()
            .trim()
          return (
            statusName.includes('aprovad') &&
            !statusName.includes('não aprovad') &&
            !statusName.includes('nao aprovad')
          )
        })
        .slice(0, 6)
      setApprovedProposals(approved)

      // 2. Propostas Não Aprovadas
      const rejected = proposals
        .filter((p) => {
          const statusName = (p.commercial_status_name || p.expand?.commercial_status?.name || '')
            .toLowerCase()
            .trim()
          return (
            statusName.includes('não aprovad') ||
            statusName.includes('nao aprovad') ||
            p.status === 'recusada'
          )
        })
        .slice(0, 6)
      setRejectedProposals(rejected)

      // 3. Ordens de Serviço em situação de entrega (status pronta / entregue / retirada)
      const deliveryOrders = orders
        .filter((o) => {
          const s = (o.status || '').toLowerCase()
          return s === 'pronta' || s === 'entregue'
        })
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
  }, [
    permissionsLoading,
    showBirthdays,
    showPropostasAprovadas,
    showPropostasRejeitadas,
    showOsEntrega,
    showClientesDestaque,
    showTransferencias,
    showFinVencidos,
    showAnaliseCredito,
    showCrm,
    showProducao,
    showClientes,
    showProdutos,
    showFaltaEstoque,
    showMovHoje,
    showFinReceber,
    showOrdensAbertas,
    showAtencaoEstoque,
    showUltimasMov,
  ])

  // Atualização em tempo real somente se a seção estiver ativa
  useRealtime('clients', () => {
    if (showBirthdays || showClientes || showClientesDestaque || showAnaliseCredito) loadData()
  })
  useRealtime('sellers', () => {
    if (showBirthdays) loadData()
  })
  useRealtime('items', () => {
    if (showProdutos || showFaltaEstoque || showAtencaoEstoque) loadData()
  })
  useRealtime('movements', () => {
    if (showMovHoje || showUltimasMov) loadData()
  })
  useRealtime('finance_entries', () => {
    if (showFinReceber || showFinVencidos) loadData()
  })
  useRealtime('service_orders', () => {
    if (showOrdensAbertas || showOsEntrega) loadData()
  })
  useRealtime('service_proposals', () => {
    if (showPropostasAprovadas || showPropostasRejeitadas) loadData()
  })
  useRealtime('crm_leads', () => {
    if (showCrm) loadData()
  })
  useRealtime('crm_atividades', () => {
    if (showCrm) loadData()
  })
  useRealtime('production_allocations', () => {
    if (showProducao) loadData()
  })
  useRealtime('production_units', () => {
    if (showProducao) loadData()
  })
  useRealtime('material_transfers', () => {
    if (showTransferencias) loadData()
  })
  useRealtime('credit_analysis_history', () => {
    if (showAnaliseCredito) loadData()
  })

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
        m = parseInt(parts[1], 10)
        d = parseInt(parts[2], 10)
      }
    } else if (cleaned.includes('/')) {
      const parts = cleaned.split('/')
      if (parts.length >= 2) {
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

  // Contatos de clientes nos três setores
  clients.forEach((c) => {
    const companyName = c.name || 'CLIENTE'

    const checkContact = (contact: ClientContactPerson, sector: string) => {
      const { isToday, display } = checkIsBirthdayToday(contact.birthday)
      if (isToday && (contact.name?.trim() || contact.email || contact.phone)) {
        todayBirthdays.push({
          id: `client_contact_${c.id}_${contact.id || contact.name || sector}`,
          name: contact.name?.trim() || 'CONTATO',
          type: 'client_contact',
          sectorOrRole: sector,
          companyName,
          clientId: c.id,
          dateDisplay: display,
        })
      }
    }

    const purchaseList = parseClientContactList(
      c.purchase_contacts || (c as any).contact_purchasing,
    )
    purchaseList.forEach((ct) => checkContact(ct, 'COMPRAS'))

    const financeList = parseClientContactList(c.finance_contacts || (c as any).contact_financial)
    financeList.forEach((ct) => checkContact(ct, 'FINANCEIRO'))

    const generalList = parseClientContactList(c.company_contacts || (c as any).contact_general)
    generalList.forEach((ct) => checkContact(ct, ct.role?.trim() || 'CONTATO GERAL'))
  })

  // Colaboradores (coleção sellers)
  collaborators.forEach((collab) => {
    const { isToday, display } = checkIsBirthdayToday(collab.birth_date)
    if (isToday && collab.name?.trim()) {
      todayBirthdays.push({
        id: `collab_${collab.id}`,
        name: collab.name.trim(),
        type: 'collaborator',
        sectorOrRole: 'COLABORADORES',
        dateDisplay: display,
      })
    }
  })

  const totalClients = clients.length
  const totalItems = items.length

  const outOfStockItems = items.filter(
    (item) => (item.quantity ?? 0) <= 0 && item.category !== 'Serviço',
  )

  const todayStr = new Date().toISOString().slice(0, 10)
  const todayMovementsCount = movements.filter((m) => {
    if (!m.date) return false
    return m.date.slice(0, 10) === todayStr
  }).length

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

  const getMovementBadge = (type: string) => {
    switch (type) {
      case 'Entrada':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#E2F0DE] text-[#2E6B24] border border-[#BBDCB4]">
            <ArrowDownRight className="h-3 w-3" />
            ENTRADA
          </span>
        )
      case 'Saída':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FDF0EE] text-[#B83E2C] border border-[#F6C6C0]">
            <ArrowUpRight className="h-3 w-3" />
            SAÍDA
          </span>
        )
      case 'Enviado à produção':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#EFF5FC] text-[#245D9E] border border-[#BFD9F5]">
            <TrendingUp className="h-3 w-3" />
            PRODUÇÃO
          </span>
        )
      case 'Atendimento do dia':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
            <PhoneCall className="h-3 w-3" />
            ATENDIMENTO
          </span>
        )
      default:
        return <Badge variant="secondary">{type.toUpperCase()}</Badge>
    }
  }

  const formatDate = (dateStr?: string) => formatDate2Digits(dateStr)
  const formatDateTime = (dateStr: string) => formatDateTime2Digits(dateStr)

  // Se o usuário não tem nenhuma seção liberada no Painel Geral, exibir tela de bloqueio em CAIXA ALTA
  if (!permissionsLoading && hasNoCardsAtAll) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#141E2B] border-2 border-[#D6E3EE] dark:border-[#203144] rounded-3xl p-8 text-center shadow-lg space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center justify-center">
            <Lock className="w-8 h-8" />
          </div>
          <div>
            <h2 className="font-montserrat font-bold text-xl sm:text-2xl text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
              ACESSO NÃO AUTORIZADO — PAINEL NÃO LIBERADO PARA VOCÊ
            </h2>
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase mt-2 leading-relaxed">
              NENHUMA SEÇÃO DO PAINEL GERAL ESTÁ HABILITADA PARA O SEU CARGO OU USUÁRIO NO MOMENTO.
              CASO PRECISE DE ACESSO A DETERMINADOS INDICADORES, SOLICITE A LIBERAÇÃO AO
              ADMINISTRADOR DO SISTEMA EM PERMISSÕES &gt; PAINEL GERAL.
            </p>
          </div>
          <div className="pt-2">
            <Link
              to="/ponto"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#2070A0] text-white text-xs font-bold uppercase hover:bg-[#185b82] transition-colors"
            >
              IR PARA O PONTO
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Título da Página com indicação de modo e link de configuração se for Admin */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-montserrat font-serif italic font-bold text-2xl sm:text-3xl text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
            MRT BUSMAR — SOLUÇÃO EM CORTE E DOBRA
          </h1>
          <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase mt-1">
            PAINEL GERAL DE INDICADORES OPERACIONAIS, COMERCIAIS E FINANCEIROS
          </p>
        </div>

        {adminMode && (
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="bg-[#E5EFF6] text-[#1B5E86] border-[#2070A0]/40 text-[10px] font-bold uppercase px-3 py-1"
            >
              MODO ADMINISTRADOR: {adminMode === 'tudo' ? 'VISUALIZAR TUDO' : 'MÓDULOS ESPECÍFICOS'}
            </Badge>
            <Link
              to="/permissoes"
              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-bold uppercase rounded-xl border border-[#2070A0] text-[#2070A0] hover:bg-[#2070A0] hover:text-white transition-all"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>AJUSTAR SEÇÕES</span>
            </Link>
          </div>
        )}
      </div>

      {/* BLOCO: Aniversariantes do dia */}
      {showBirthdays && (
        <DraggableWidget
          id="widget_aniversariantes_dia"
          title="ANIVERSARIANTES DO DIA"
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
                    <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                      ANIVERSARIANTES DO DIA
                    </h3>
                    <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      CONTATOS DE CLIENTES E COLABORADORES QUE COMEMORAM ANIVERSÁRIO HOJE
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8] bg-[#E5EFF6] dark:bg-[#182838] px-3 py-1 rounded-full border border-[#2070A0]/30 shrink-0 uppercase">
                  {todayBirthdays.length}{' '}
                  {todayBirthdays.length === 1 ? 'COMEMORAÇÃO' : 'COMEMORAÇÕES'}
                </span>
              </div>

              {todayBirthdays.length === 0 ? (
                <div className="py-6 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                  <Cake className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-1.5 opacity-70" />
                  <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8] uppercase">
                    NENHUM ANIVERSARIANTE HOJE
                  </p>
                  <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5 uppercase">
                    NÃO HÁ CONTATOS CADASTRADOS OU COLABORADORES CELEBRANDO ANIVERSÁRIO NESTA DATA.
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
                          <p className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] truncate uppercase">
                            {b.name}
                          </p>
                          <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] truncate uppercase">
                            {b.type === 'collaborator' ? (
                              <span className="font-medium text-[#1B5E86] dark:text-[#6DB8E8]">
                                {b.sectorOrRole.toUpperCase()}
                              </span>
                            ) : (
                              <>
                                <span>{b.sectorOrRole.toUpperCase()}</span>
                                {b.companyName && <span> · {b.companyName.toUpperCase()}</span>}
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

      {/* BLOCO: CRM & PRODUÇÃO CONSOLIDADOS */}
      {hasCrmOrProducaoBlock && (
        <div
          className={`grid grid-cols-1 ${showCrm && showProducao ? 'lg:grid-cols-2' : ''} gap-4 sm:gap-5`}
        >
          {/* Card Consolidado: CRM Comercial */}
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

          {/* Card Consolidado: Produção Industrial */}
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

      {/* Cards de Resumo — Módulos Flutuantes */}
      {hasAnySummaryCard && (
        <div
          className={`grid grid-cols-1 ${
            [showClientes, showProdutos, showFaltaEstoque, showMovHoje].filter(Boolean).length === 1
              ? 'sm:grid-cols-1 lg:grid-cols-1'
              : [showClientes, showProdutos, showFaltaEstoque, showMovHoje].filter(Boolean)
                    .length === 2
                ? 'sm:grid-cols-2 lg:grid-cols-2'
                : [showClientes, showProdutos, showFaltaEstoque, showMovHoje].filter(Boolean)
                      .length === 3
                  ? 'sm:grid-cols-2 lg:grid-cols-3'
                  : 'sm:grid-cols-2 lg:grid-cols-4'
          } gap-4 sm:gap-5`}
        >
          {/* Card 1: Total Clientes */}
          {showClientes && (
            <DraggableWidget
              id="widget_clientes"
              title="TOTAL DE CLIENTES"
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
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    TOTAL DE CLIENTES
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <Users className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : totalClients}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    VER TODOS <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1 uppercase">
                  INDÚSTRIAS CADASTRADAS NO RJ
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Card 2: Total Itens */}
          {showProdutos && (
            <DraggableWidget
              id="widget_produtos"
              title="PRODUTOS E SERVIÇOS"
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
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    PRODUTOS E SERVIÇOS
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <Package className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : totalItems}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    VER TODOS <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1 uppercase">
                  CHAPAS, TUBOS, PRODUTOS E SERVIÇOS
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Card 3: Itens em Falta */}
          {showFaltaEstoque && (
            <DraggableWidget
              id="widget_falta_estoque"
              title="ITENS EM FALTA"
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
                  <span className="text-xs font-semibold text-[#8C6514] dark:text-[#DDB35A] uppercase">
                    ITENS EM FALTA
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#FFF8E6] dark:bg-[#322A16] text-[#D9A441] flex items-center justify-center group-hover:bg-[#D9A441] group-hover:text-white transition-all">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#B3790F] dark:text-[#E8B955]">
                    {loading ? '-' : outOfStockItems.length}
                  </span>
                  <span className="text-xs text-[#8C6514] dark:text-[#DDB35A] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    VERIFICAR <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#8C6514]/80 dark:text-[#DDB35A]/80 mt-1 uppercase">
                  ESTOQUE ≤ 0 NECESSITA REPOSIÇÃO
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Card 4: Movimentações de Hoje */}
          {showMovHoje && (
            <DraggableWidget
              id="widget_mov_hoje"
              title="MOVIMENTAÇÕES HOJE"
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
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    MOVIMENTAÇÕES HOJE
                  </span>
                  <div className="h-10 w-10 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <ArrowLeftRight className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : todayMovementsCount}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    HISTÓRICO <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1 uppercase">
                  ENTRADAS, SAÍDAS E CONTATOS
                </p>
              </Link>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* BLOCO: Resumo Financeiro & Ordens de Produção */}
      {hasAnyFinOrOsCard && (
        <div
          className={`grid grid-cols-1 ${
            [showFinReceber, showFinVencidos, showOrdensAbertas].filter(Boolean).length === 1
              ? 'md:grid-cols-1'
              : [showFinReceber, showFinVencidos, showOrdensAbertas].filter(Boolean).length === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-3'
          } gap-4 sm:gap-5`}
        >
          {/* Financeiro: A Receber em Aberto */}
          {showFinReceber && (
            <DraggableWidget
              id="widget_fin_receber"
              title="FINANCEIRO · A RECEBER"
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
                  <span className="text-xs font-semibold text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    FINANCEIRO · A RECEBER
                  </span>
                  <div className="h-9 w-9 rounded-2xl bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] flex items-center justify-center group-hover:bg-[#2070A0] group-hover:text-white transition-all">
                    <ArrowUpRight className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#1B2A38] dark:text-[#E1EAF2]">
                    {loading ? '-' : formatCurrencyBRL(financeMetrics.totalReceivableOpen)}
                  </span>
                  <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    FLUXO <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-1 uppercase">
                  {financeMetrics.totalReceivableOpenCount} TÍTULOS FATURADOS EM ABERTO
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Financeiro: Títulos Vencidos (CLIENTES EM ATRASO) */}
          {showFinVencidos && (
            <DraggableWidget
              id="widget_fin_vencidos"
              title="CLIENTES EM ATRASO"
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
                  <span className="text-xs font-bold text-[#B71C1C] dark:text-[#FF8A80] flex items-center gap-1 uppercase">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    CLIENTES EM ATRASO
                  </span>
                  <div className="h-9 w-9 rounded-2xl bg-[#FFEBEE] dark:bg-[#3B1E1C] text-[#D32F2F] dark:text-[#FF8A80] flex items-center justify-center border border-[#FFCDD2] dark:border-[#5C2B29] group-hover:bg-[#D32F2F] group-hover:text-white transition-all">
                    <AlertTriangle className="h-4.5 w-4.5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#D32F2F] dark:text-[#FF8A80]">
                    {loading ? '-' : formatCurrencyBRL(financeMetrics.totalReceivableOverdue)}
                  </span>
                  <span className="text-xs text-[#B71C1C] dark:text-[#FF8A80] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform uppercase">
                    COBRANÇA <ChevronRight className="h-3 w-3" />
                  </span>
                </div>
                <p className="text-[11px] text-[#880E4F] dark:text-[#FFA4B6] mt-1 font-medium uppercase">
                  {financeMetrics.totalReceivableOverdueCount} CLIENTE(S) COM DÉBITOS ASSINALADOS
                </p>
              </Link>
            </DraggableWidget>
          )}

          {/* Ordens de Serviço: Enviadas a Produção */}
          {showOrdensAbertas && (
            <DraggableWidget
              id="widget_ordens_abertas"
              title="ORDENS DE SERVIÇO EM PRODUÇÃO"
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

      {/* Grid Central: Atenção ao Estoque & Últimas Movimentações */}
      {hasCentralBlock && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Seção: Atenção ao Estoque */}
          {showAtencaoEstoque && (
            <DraggableWidget
              id="widget_atencao_estoque"
              title="ATENÇÃO AO ESTOQUE"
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
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        ATENÇÃO AO ESTOQUE
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#8C6514] dark:text-[#DDB35A] bg-[#FFF8E6] dark:bg-[#322A16] px-2.5 py-0.5 rounded-full border border-[#FCE19D] dark:border-[#524422] uppercase">
                      {outOfStockItems.length} CRÍTICO(S)
                    </span>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4 uppercase">
                    MATERIAIS COM ESTOQUE ESGOTADO OU NEGATIVO QUE PRECISAM DE PEDIDO DE REPOSIÇÃO.
                  </p>

                  {outOfStockItems.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <CheckCircle2 className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8] uppercase">
                        TODOS OS ITENS COM SALDO POSITIVO!
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5 uppercase">
                        NENHUM MATERIAL EM FALTA NO MOMENTO.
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
                            <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2] truncate uppercase">
                              {item.name}
                            </p>
                            <p className="text-[10px] text-[#8C6514] dark:text-[#DDB35A] uppercase">
                              {item.category || 'ITEM'} ·{' '}
                              {item.notes?.slice(0, 35) || 'SEM OBSERVAÇÕES'}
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
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1 uppercase"
                  >
                    VER TODOS OS PRODUTOS E SERVIÇOS EM ESTOQUE{' '}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Seção: Últimas Movimentações (SOMENTE LEITURA — sem botão adicionar/nova movimentação) */}
          {showUltimasMov && (
            <DraggableWidget
              id="widget_ultimas_mov"
              title="ÚLTIMAS MOVIMENTAÇÕES"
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
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        ÚLTIMAS MOVIMENTAÇÕES
                      </h3>
                    </div>
                    <Link
                      to="/movimentacoes"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
                    >
                      VER TODAS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {movements.length === 0 ? (
                    <div className="py-12 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <Clock className="h-7 w-7 text-[#5A6D80] dark:text-[#8EABC0] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        NENHUMA MOVIMENTAÇÃO REGISTRADA
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5 uppercase">
                        NENHUM REGISTRO DE ENTRADA OU SAÍDA RECENTE.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#D6E3EE] dark:border-[#203144] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                            <th className="pb-3 font-semibold">DATA</th>
                            <th className="pb-3 font-semibold">TIPO</th>
                            <th className="pb-3 font-semibold">CLIENTE</th>
                            <th className="pb-3 font-semibold">ITEM</th>
                            <th className="pb-3 font-semibold text-right">QTD</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5EFF6] dark:divide-[#1E2E40]">
                          {movements.slice(0, 7).map((mov) => (
                            <tr
                              key={mov.id}
                              className="hover:bg-[#F2F7FA] dark:hover:bg-[#182332] transition-colors group cursor-pointer"
                              onClick={() => {
                                window.location.href = `/movimentacoes/${mov.id}`
                              }}
                            >
                              <td className="py-3 text-[#5A6D80] dark:text-[#8EABC0] whitespace-nowrap">
                                {formatDateTime(mov.date)}
                              </td>
                              <td className="py-3 whitespace-nowrap">
                                {getMovementBadge(mov.type)}
                              </td>
                              <td className="py-3 font-medium text-[#1B2A38] dark:text-[#E1EAF2] max-w-[150px] truncate uppercase">
                                {mov.expand?.client?.name || '-'}
                              </td>
                              <td className="py-3 text-[#5A6D80] dark:text-[#8EABC0] max-w-[150px] truncate uppercase">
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

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144] flex items-center justify-between">
                  <span className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    REGISTROS INTEGRADOS COM ATUALIZAÇÃO INSTANTÂNEA DE ESTOQUE.
                  </span>
                  <Link
                    to="/movimentacoes"
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:underline uppercase"
                  >
                    CONSULTAR MOVIMENTAÇÕES →
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* SEÇÃO COMERCIAL E EXPEDIÇÃO: Propostas Aprovadas, Não Aprovadas e Situação de Entrega */}
      {hasCommercialDeliveryBlock && (
        <div
          className={`grid grid-cols-1 ${
            [showPropostasAprovadas, showPropostasRejeitadas, showOsEntrega].filter(Boolean)
              .length >= 3
              ? 'lg:grid-cols-3'
              : [showPropostasAprovadas, showPropostasRejeitadas, showOsEntrega].filter(Boolean)
                    .length === 2
                ? 'lg:grid-cols-2'
                : 'lg:grid-cols-1'
          } gap-6`}
        >
          {/* Seção: Propostas Aprovadas */}
          {showPropostasAprovadas && (
            <DraggableWidget
              id="widget_propostas_aprovadas"
              title="PROPOSTAS APROVADAS"
              disabled={isMobile}
              position={positions['widget_propostas_aprovadas']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={280}
              minHeight={250}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <CheckCheck className="h-4 w-4 text-[#2E6B24]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        PROPOSTAS APROVADAS
                      </h3>
                    </div>
                    <Link
                      to="/propostas"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
                    >
                      VER PROPOSTAS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4 uppercase">
                    PROPOSTAS COMERCIAIS CONCLUÍDAS E APROVADAS PELO CLIENTE PARA FATURAMENTO OU OS.
                  </p>

                  {approvedProposals.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <CheckCircle2 className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8] uppercase">
                        NENHUMA PROPOSTA APROVADA RECENTEMENTE.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {approvedProposals.map((prop) => {
                        const clientName =
                          prop.expand?.client?.trade_name || prop.expand?.client?.name || 'CLIENTE'
                        const propDate = prop.proposal_date
                          ? formatDate(prop.proposal_date)
                          : formatDate(prop.created)

                        return (
                          <Link
                            key={prop.id}
                            to={`/propostas/${prop.id}`}
                            className="flex items-center justify-between p-3 rounded-2xl bg-[#F6FAF5] dark:bg-[#1A261B] border border-[#CDE5C8] dark:border-[#2E4D2B] hover:bg-[#EDF7EB] dark:hover:bg-[#203322] transition-colors group"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-xs text-[#1B2A38] dark:text-[#E1EAF2] group-hover:text-[#2E6B24] transition-colors">
                                  {prop.number}
                                </span>
                                <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0]">
                                  · {propDate}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-[#1B2A38] dark:text-[#E1EAF2] truncate mt-0.5 uppercase">
                                {clientName}
                              </p>
                              <p className="text-[10px] text-[#2E6B24] font-semibold uppercase">
                                STATUS: {prop.commercial_status_name || 'APROVADA'}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                                {canViewProposalValues ? formatCurrencyBRL(prop.total) : '—'}
                              </span>
                              <span className="block text-[10px] text-[#2070A0] dark:text-[#6DB8E8] font-semibold mt-0.5 group-hover:underline uppercase">
                                VER PROPOSTA →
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
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1 uppercase"
                  >
                    CONSULTAR TODAS AS PROPOSTAS <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Seção: Propostas Não Aprovadas */}
          {showPropostasRejeitadas && (
            <DraggableWidget
              id="widget_propostas_rejeitadas"
              title="PROPOSTAS NÃO APROVADAS"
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
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        PROPOSTAS NÃO APROVADAS
                      </h3>
                    </div>
                    <Link
                      to="/propostas"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
                    >
                      VER PROPOSTAS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4 uppercase">
                    ACOMPANHAMENTO COMERCIAL DAS COTAÇÕES QUE NÃO FORAM FECHADAS PARA FEEDBACK OU
                    RENEGOCIAÇÃO.
                  </p>

                  {rejectedProposals.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <CheckCircle2 className="h-7 w-7 text-[#2070A0] dark:text-[#6DB8E8] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B5E86] dark:text-[#6DB8E8] uppercase">
                        NENHUMA PROPOSTA MARCADA COMO NÃO APROVADA RECENTEMENTE.
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5 uppercase">
                        EXCELENTE ÍNDICE DE CONVERSÃO COMERCIAL.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {rejectedProposals.map((prop) => {
                        const clientName =
                          prop.expand?.client?.trade_name || prop.expand?.client?.name || 'CLIENTE'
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
                              <p className="text-xs font-medium text-[#1B2A38] dark:text-[#E1EAF2] truncate mt-0.5 uppercase">
                                {clientName}
                              </p>
                              <p className="text-[10px] text-[#C76A5A] italic uppercase">
                                STATUS: {prop.commercial_status_name || 'NÃO APROVADA'}
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                                {canViewProposalValues ? formatCurrencyBRL(prop.total) : '—'}
                              </span>
                              <span className="block text-[10px] text-[#2070A0] dark:text-[#6DB8E8] font-semibold mt-0.5 group-hover:underline uppercase">
                                VER PROPOSTA →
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
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1 uppercase"
                  >
                    CONSULTAR TODAS AS PROPOSTAS DE SERVIÇO <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Seção: Situação de Entrega (Pronta / Entregue) */}
          {showOsEntrega && (
            <DraggableWidget
              id="widget_os_entrega"
              title="SITUAÇÃO DE ENTREGA (PRONTA / ENTREGUE)"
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
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        SITUAÇÃO DE ENTREGA
                      </h3>
                    </div>
                    <Link
                      to="/ordens-servico"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
                    >
                      VER OS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4 uppercase">
                    ORDENS FINALIZADAS AGUARDANDO RETIRADA PELO CLIENTE OU EXPEDIÇÃO PARA ENTREGA.
                  </p>

                  {readyServiceOrders.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <Clock className="h-7 w-7 text-[#5A6D80] dark:text-[#8EABC0] mx-auto mb-2" />
                      <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        NENHUMA OS PRONTA OU ENTREGUE NO MOMENTO.
                      </p>
                      <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] mt-0.5 uppercase">
                        ORDENS EM PRODUÇÃO SERÃO EXIBIDAS AQUI AO SEREM CONCLUÍDAS.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {readyServiceOrders.map((so) => {
                        const clientName =
                          so.expand?.client?.trade_name || so.expand?.client?.name || 'CLIENTE'
                        const prazoStr = so.due_date ? formatDate(so.due_date) : 'A COMBINAR'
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
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    isDelivered
                                      ? 'bg-[#E5EFF6] dark:bg-[#182838] text-[#2070A0] dark:text-[#6DB8E8] border border-[#2070A0]/40 dark:border-[#2070A0]/60'
                                      : 'bg-[#EFF5FC] dark:bg-[#1E2E42] text-[#245D9E] dark:text-[#64B5F6] border border-[#BFD9F5] dark:border-[#1E40AF]'
                                  }`}
                                >
                                  {isDelivered ? 'ENTREGUE' : 'PRONTA P/ ENTREGA'}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-[#1B2A38] dark:text-[#E1EAF2] truncate mt-0.5 uppercase">
                                {clientName}
                              </p>
                              <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                                PRAZO / ENTREGA:{' '}
                                <strong className="text-[#1B2A38] dark:text-[#E1EAF2]">
                                  {prazoStr}
                                </strong>
                              </p>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2]">
                                {canViewOrderValues ? formatCurrencyBRL(so.total) : '—'}
                              </span>
                              <span className="block text-[10px] text-[#2070A0] dark:text-[#6DB8E8] font-semibold mt-0.5 group-hover:underline uppercase">
                                VER OS →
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
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1 uppercase"
                  >
                    CONSULTAR TODAS AS ORDENS DE SERVIÇO <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* BLOCO OPERACIONAL & FINANCEIRO: Transferências & Análise de Crédito */}
      {hasOperationsBlock && (
        <div
          className={`grid grid-cols-1 ${
            showTransferencias && showAnaliseCredito ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
          } gap-6`}
        >
          {/* Seção: Transferências */}
          {showTransferencias && (
            <DraggableWidget
              id="widget_transferencias"
              title="TRANSFERÊNCIAS DE MATERIAIS"
              disabled={isMobile}
              position={positions['widget_transferencias']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={280}
              minHeight={250}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <ArrowLeftRight className="h-4 w-4 text-[#2070A0] dark:text-[#6DB8E8]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        TRANSFERÊNCIAS DE MATERIAIS
                      </h3>
                    </div>
                    <Link
                      to="/producao/transferencia"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
                    >
                      VER TODAS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4 uppercase">
                    MOVIMENTAÇÕES E ENVIOS DE MATERIAIS ENTRE A MATRIZ E A FILIAL.
                  </p>

                  {materialTransfers.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <ArrowLeftRight className="h-7 w-7 text-[#5A6D80] dark:text-[#8EABC0] mx-auto mb-2 opacity-60" />
                      <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        NENHUMA TRANSFERÊNCIA REGISTRADA RECENTEMENTE.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {materialTransfers.slice(0, 5).map((tr) => (
                        <Link
                          key={tr.id}
                          to="/producao/transferencia"
                          className="flex items-center justify-between p-3 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] hover:border-[#2070A0] transition-colors group"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-[#1B2A38] dark:text-[#E1EAF2] group-hover:text-[#2070A0]">
                                {tr.numero}
                              </span>
                              <Badge
                                variant="outline"
                                className={`text-[9px] font-bold uppercase ${
                                  tr.status === 'RECEBIDA'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : tr.status === 'ENVIADA'
                                      ? 'bg-sky-50 text-sky-800 border-sky-300'
                                      : 'bg-amber-50 text-amber-800 border-amber-300'
                                }`}
                              >
                                {tr.status}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] truncate uppercase mt-0.5">
                              {tr.unidade_origem} → {tr.unidade_destino} · SOLICITADO POR:{' '}
                              {tr.solicitado_por_nome || 'OPERADOR'}
                            </p>
                          </div>
                          <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold uppercase group-hover:underline shrink-0">
                            VER DETALHES →
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144]">
                  <Link
                    to="/producao/transferencia"
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1 uppercase"
                  >
                    ACESSAR MÓDULO TRANSFERÊNCIA DE MATERIAIS{' '}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}

          {/* Seção: Clientes Enviados para Análise de Crédito e Status */}
          {showAnaliseCredito && (
            <DraggableWidget
              id="widget_analise_credito"
              title="ANÁLISE DE CRÉDITO E STATUS"
              disabled={isMobile}
              position={positions['widget_analise_credito']}
              onPositionChange={updatePosition}
              onResetModule={resetModule}
              minWidth={280}
              minHeight={250}
            >
              <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-6 border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#2070A0] dark:text-[#6DB8E8]" />
                      <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        ANÁLISE DE CRÉDITO E STATUS
                      </h3>
                    </div>
                    <Link
                      to="/financeiro/analise-credito"
                      className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
                    >
                      VER TODAS <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] mb-4 uppercase">
                    CLIENTES ENVIADOS PARA AVALIAÇÃO DE FATURAMENTO E STATUS DE LIBERAÇÃO.
                  </p>

                  {creditAnalyses.length === 0 ? (
                    <div className="py-8 text-center bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
                      <CreditCard className="h-7 w-7 text-[#5A6D80] dark:text-[#8EABC0] mx-auto mb-2 opacity-60" />
                      <p className="text-xs font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        NENHUMA SOLICITAÇÃO DE CRÉDITO REGISTRADA RECENTEMENTE.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {creditAnalyses.slice(0, 5).map((ca) => {
                        const clientName = ca.expand?.client?.name || 'CLIENTE'
                        const statusLabel =
                          CREDIT_STATUS_LABELS[ca.status] || ca.status_label || ca.status

                        return (
                          <Link
                            key={ca.id}
                            to={`/financeiro/analise-credito?client=${ca.client}`}
                            className="flex items-center justify-between p-3 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] hover:border-[#2070A0] transition-colors group"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] truncate uppercase group-hover:text-[#2070A0]">
                                {clientName}
                              </p>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge
                                  variant="outline"
                                  className={`text-[9px] font-bold uppercase ${
                                    ca.status === 'liberado_limite'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                      : ca.status === 'bloqueado'
                                        ? 'bg-rose-50 text-rose-800 border-rose-300'
                                        : 'bg-amber-50 text-amber-800 border-amber-300'
                                  }`}
                                >
                                  {statusLabel}
                                </Badge>
                                {ca.proposal_number && (
                                  <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] font-mono">
                                    PROP: {ca.proposal_number}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="text-xs text-[#2070A0] dark:text-[#6DB8E8] font-semibold uppercase group-hover:underline shrink-0">
                              VER FICHA →
                            </span>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#D6E3EE] dark:border-[#203144]">
                  <Link
                    to="/financeiro/analise-credito"
                    className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center justify-center gap-1 uppercase"
                  >
                    CONSULTAR TODAS AS ANÁLISES DE CRÉDITO <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DraggableWidget>
          )}
        </div>
      )}

      {/* Seção: Clientes em Destaque */}
      {showClientesDestaque && (
        <DraggableWidget
          id="widget_clientes_destaque"
          title="CLIENTES EM DESTAQUE"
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
                <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                  CLIENTES EM DESTAQUE
                </h3>
                <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                  EMPRESAS PARCEIRAS DE CORTE LASER, DOBRA CNC E ESTRUTURAS METÁLICAS NO RJ.
                </p>
              </div>
              <Link
                to="/clientes"
                className="text-xs font-semibold text-[#2070A0] dark:text-[#6DB8E8] hover:text-[#1B5E86] flex items-center gap-0.5 uppercase"
              >
                VER TODOS <ChevronRight className="h-3.5 w-3.5" />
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
                    <p className="font-semibold text-xs text-[#1B2A38] dark:text-[#E1EAF2] truncate mb-1 uppercase">
                      {client.name}
                    </p>
                    <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      CNPJ: {client.cnpj || 'NÃO INFORMADO'}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#E5EFF6] dark:border-[#203144] flex items-center justify-between text-[11px]">
                    <span className="text-[#2070A0] dark:text-[#6DB8E8] font-medium truncate">
                      {client.phone || client.whatsapp || client.email || 'RJ'}
                    </span>
                    <span className="text-[#1B5E86] dark:text-[#6DB8E8] font-semibold text-[10px] bg-[#E5EFF6] dark:bg-[#182838] px-2 py-0.5 rounded-full uppercase">
                      VER DADOS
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
