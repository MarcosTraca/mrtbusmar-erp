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
  RotateCcw,
  GripHorizontal,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'
import { getMovements, type MovementModel } from '@/services/movements'
import { getFinanceMetrics, type FinanceSummaryMetrics } from '@/services/finance'
import { getServiceOrders, type ServiceOrderModel } from '@/services/serviceOrders'
import { getServiceProposals, type ServiceProposalModel } from '@/services/serviceProposals'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useAuth } from '@/hooks/use-auth'
import { useIsMobile } from '@/hooks/use-mobile'
import { DraggableWidget, useDraggablePositions } from '@/components/DraggableWidget'
import { Truck, XCircle, Scaling } from 'lucide-react'

export default function Painel() {
  const [clients, setClients] = useState<ClientModel[]>([])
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
  const [loading, setLoading] = useState(true)

  // Permissão para visualizar valores nas propostas e ordens
  const { canViewValues: canViewProposalValues } = useModulePermission('propostas')
  const { canViewValues: canViewOrderValues } = useModulePermission('ordens_servico')

  // Controle de Widgets Flutuantes e Posições Persistidas por Usuário
  const { user } = useAuth()
  const isMobile = useIsMobile()
  const { positions, updatePosition, resetModule, resetPositions, hasCustomPositions } =
    useDraggablePositions(user?.id)

  const loadData = async () => {
    try {
      const [allClients, allItems, allMovements, finMetrics, orders, proposals] = await Promise.all(
        [
          getClients(),
          getItems(),
          getMovements({ limit: 8 }),
          getFinanceMetrics().catch(() => ({
            totalReceivableOpen: 0,
            totalReceivableOverdue: 0,
            totalReceivablePaidThisMonth: 0,
            totalPayableOpen: 0,
            totalReceivableOpenCount: 0,
            totalReceivableOverdueCount: 0,
          })),
          getServiceOrders().catch(() => []),
          getServiceProposals().catch(() => []),
        ],
      )

      setClients(allClients)
      setItems(allItems)
      setMovements(allMovements)
      setFinanceMetrics(finMetrics)

      const openOrders = orders.filter(
        (o) => o.status === 'aberta' || o.status === 'em producao',
      ).length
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
    loadData()
  }, [])

  // Atualização em tempo real para as coleções
  useRealtime('clients', () => loadData())
  useRealtime('items', () => loadData())
  useRealtime('movements', () => loadData())
  useRealtime('finance_entries', () => loadData())
  useRealtime('service_orders', () => loadData())
  useRealtime('service_proposals', () => loadData())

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

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-'
    try {
      return new Date(dateStr).toLocaleDateString('pt-BR')
    } catch {
      return dateStr
    }
  }

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return '-'
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Cabeçalho da Empresa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.08)]">
        <div>
          <span className="text-[11px] font-bold text-[#5B8C51] tracking-wider uppercase">
            Sistema Operacional Interno
          </span>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            MRT Busmar — Corte e Dobra de Chapas
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1">
            Rio de Janeiro, RJ · Laser, plasma, dobra CNC, calandra, calhas, rufos e solda.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {/* Botão de Redefinir Posições e Tamanhos dos Módulos Flutuantes */}
          {hasCustomPositions && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetPositions}
              className="h-10 px-3.5 rounded-2xl border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#C76A5A] hover:bg-white dark:hover:bg-[#1A2218] text-xs font-semibold flex items-center gap-1.5 transition-all shadow-2xs"
              title="Voltar todos os módulos para a posição e tamanho padrão"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Redefinir posições</span>
            </Button>
          )}

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#EDF4E9]/60 dark:bg-[#1A2218] border border-[#DCE8D6]/80 dark:border-[#2C3629] text-[11px] text-[#556350] dark:text-[#A7B6A4]">
            <div className="flex items-center gap-1">
              <GripHorizontal className="h-3.5 w-3.5 text-[#5B8C51]" />
              <Scaling className="h-3 w-3 text-[#5B8C51]" />
            </div>
            <span>Módulos arrastáveis e redimensionáveis</span>
          </div>

          <Link to="/movimentacoes/novo">
            <Button className="h-10 px-4 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-1.5">
              <Plus className="h-4 w-4" />
              Lançar Movimentação
            </Button>
          </Link>
        </div>
      </div>

      {/* Cards de Resumo (4 colunas desktop, 1 coluna mobile) — Módulos Flutuantes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: Total Clientes */}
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
            className="group flex flex-col justify-between h-full bg-white dark:bg-[#1C211A] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] hover:shadow-[0_8px_30px_rgba(91,140,81,0.14)] hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
                Total de Clientes
              </span>
              <div className="h-10 w-10 rounded-2xl bg-[#EDF4E9] dark:bg-[#253022] text-[#5B8C51] dark:text-[#9AD88F] flex items-center justify-center group-hover:bg-[#5B8C51] group-hover:text-white transition-all">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#22301E] dark:text-[#E2ECE0]">
                {loading ? '-' : totalClients}
              </span>
              <span className="text-xs text-[#5B8C51] dark:text-[#9AD88F] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                Ver todos <ChevronRight className="h-3 w-3" />
              </span>
            </div>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              Indústrias cadastradas no RJ
            </p>
          </Link>
        </DraggableWidget>

        {/* Card 2: Total Itens */}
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
            className="group flex flex-col justify-between h-full bg-white dark:bg-[#1C211A] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] hover:shadow-[0_8px_30px_rgba(91,140,81,0.14)] hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
                Produtos e Serviços
              </span>
              <div className="h-10 w-10 rounded-2xl bg-[#EDF4E9] dark:bg-[#253022] text-[#5B8C51] dark:text-[#9AD88F] flex items-center justify-center group-hover:bg-[#5B8C51] group-hover:text-white transition-all">
                <Package className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#22301E] dark:text-[#E2ECE0]">
                {loading ? '-' : totalItems}
              </span>
              <span className="text-xs text-[#5B8C51] dark:text-[#9AD88F] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                Ver todos <ChevronRight className="h-3 w-3" />
              </span>
            </div>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              Chapas, tubos, produtos e serviços
            </p>
          </Link>
        </DraggableWidget>

        {/* Card 3: Itens em Falta */}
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

        {/* Card 4: Movimentações de Hoje */}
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
            className="group flex flex-col justify-between h-full bg-white dark:bg-[#1C211A] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] hover:shadow-[0_8px_30px_rgba(91,140,81,0.14)] hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
                Movimentações Hoje
              </span>
              <div className="h-10 w-10 rounded-2xl bg-[#EDF4E9] dark:bg-[#253022] text-[#5B8C51] dark:text-[#9AD88F] flex items-center justify-center group-hover:bg-[#5B8C51] group-hover:text-white transition-all">
                <ArrowLeftRight className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-serif italic font-bold text-3xl sm:text-4xl text-[#22301E] dark:text-[#E2ECE0]">
                {loading ? '-' : todayMovementsCount}
              </span>
              <span className="text-xs text-[#5B8C51] dark:text-[#9AD88F] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                Histórico <ChevronRight className="h-3 w-3" />
              </span>
            </div>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              Entradas, saídas e contatos
            </p>
          </Link>
        </DraggableWidget>
      </div>

      {/* BLOCO: Resumo Financeiro & Ordens de Produção — Módulos Flutuantes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {/* Financeiro: A Receber em Aberto */}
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
            className="group flex flex-col justify-between h-full bg-white dark:bg-[#1C211A] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] hover:shadow-[0_8px_30px_rgba(91,140,81,0.14)] hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
                Financeiro · A Receber
              </span>
              <div className="h-9 w-9 rounded-2xl bg-[#EDF4E9] dark:bg-[#253022] text-[#5B8C51] dark:text-[#9AD88F] flex items-center justify-center group-hover:bg-[#5B8C51] group-hover:text-white transition-all">
                <ArrowUpRight className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] dark:text-[#E2ECE0]">
                {loading
                  ? '-'
                  : financeMetrics.totalReceivableOpen.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
              </span>
              <span className="text-xs text-[#5B8C51] dark:text-[#9AD88F] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                Fluxo <ChevronRight className="h-3 w-3" />
              </span>
            </div>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              {financeMetrics.totalReceivableOpenCount} títulos faturados em aberto
            </p>
          </Link>
        </DraggableWidget>

        {/* Financeiro: Títulos Vencidos (Alerta de Inadimplência) */}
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
                {loading
                  ? '-'
                  : financeMetrics.totalReceivableOverdue.toLocaleString('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    })}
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

        {/* Ordens de Serviço: Produção Aberta */}
        <DraggableWidget
          id="widget_ordens_abertas"
          title="Ordens de Serviço em Aberto"
          disabled={isMobile}
          position={positions['widget_ordens_abertas']}
          onPositionChange={updatePosition}
          onResetModule={resetModule}
          minWidth={240}
          minHeight={140}
        >
          <Link
            to="/ordens-servico"
            className="group flex flex-col justify-between h-full bg-white dark:bg-[#1C211A] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] hover:shadow-[0_8px_30px_rgba(91,140,81,0.14)] hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96]">
                Ordens de Serviço
              </span>
              <div className="h-9 w-9 rounded-2xl bg-[#EFF5FC] dark:bg-[#1E293B] text-[#245D9E] dark:text-[#60A5FA] flex items-center justify-center group-hover:bg-[#245D9E] group-hover:text-white transition-all">
                <TrendingUp className="h-4.5 w-4.5" />
              </div>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] dark:text-[#E2ECE0]">
                {loading ? '-' : openServiceOrdersCount}
              </span>
              <span className="text-xs text-[#245D9E] dark:text-[#60A5FA] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                Fábrica <ChevronRight className="h-3 w-3" />
              </span>
            </div>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              Ordens em aberto ou na linha de produção CNC
            </p>
          </Link>
        </DraggableWidget>
      </div>

      {/* Grid Central: Itens em Falta & Últimas Movimentações — Módulos Flutuantes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Seção 1: Itens em Falta (1 coluna) */}
        <DraggableWidget
          id="widget_atencao_estoque"
          title="Atenção ao Estoque"
          disabled={isMobile}
          position={positions['widget_atencao_estoque']}
          onPositionChange={updatePosition}
          onResetModule={resetModule}
          minWidth={280}
          minHeight={250}
          className="lg:col-span-1"
        >
          <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[#D9A441]" />
                  <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                    Atenção ao Estoque
                  </h3>
                </div>
                <span className="text-xs font-semibold text-[#8C6514] dark:text-[#DDB35A] bg-[#FFF8E6] dark:bg-[#322A16] px-2.5 py-0.5 rounded-full border border-[#FCE19D] dark:border-[#524422]">
                  {outOfStockItems.length} crítico(s)
                </span>
              </div>

              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mb-4">
                Materiais com estoque esgotado ou negativo que precisam de pedido de reposição
                imediata.
              </p>

              {outOfStockItems.length === 0 ? (
                <div className="py-8 text-center bg-[#F4F8F2] dark:bg-[#20291D] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629]">
                  <CheckCircle2 className="h-7 w-7 text-[#5B8C51] dark:text-[#9AD88F] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[#3F6B37] dark:text-[#9AD88F]">
                    Todos os itens com saldo positivo!
                  </p>
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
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
                        <p className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] truncate">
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

            <div className="pt-4 mt-4 border-t border-[#DCE8D6] dark:border-[#2C3629]">
              <Link
                to="/itens"
                className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center justify-center gap-1"
              >
                Ver todos os produtos e serviços em estoque <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </DraggableWidget>

        {/* Seção 2: Últimas Movimentações (2 colunas) */}
        <DraggableWidget
          id="widget_ultimas_mov"
          title="Últimas Movimentações"
          disabled={isMobile}
          position={positions['widget_ultimas_mov']}
          onPositionChange={updatePosition}
          onResetModule={resetModule}
          minWidth={320}
          minHeight={250}
          className="lg:col-span-2"
        >
          <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-[#5B8C51] dark:text-[#9AD88F]" />
                  <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                    Últimas Movimentações
                  </h3>
                </div>
                <Link
                  to="/movimentacoes"
                  className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center gap-0.5"
                >
                  Ver todas <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {movements.length === 0 ? (
                <div className="py-12 text-center bg-[#F4F8F2] dark:bg-[#20291D] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629]">
                  <Clock className="h-7 w-7 text-[#6E7A68] dark:text-[#9AAB96] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                    Nenhuma movimentação registrada
                  </p>
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                    Lance entradas, saídas ou atendimentos do dia.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] dark:text-[#9AAB96]">
                        <th className="pb-3 font-semibold">Data</th>
                        <th className="pb-3 font-semibold">Tipo</th>
                        <th className="pb-3 font-semibold">Cliente</th>
                        <th className="pb-3 font-semibold">Item</th>
                        <th className="pb-3 font-semibold text-right">Qtd</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#263123]">
                      {movements.slice(0, 7).map((mov) => (
                        <tr
                          key={mov.id}
                          className="hover:bg-[#F9FCF8] dark:hover:bg-[#252E22] transition-colors group cursor-pointer"
                          onClick={() => window.location.assign(`/movimentacoes/${mov.id}`)}
                        >
                          <td className="py-3 text-[#6E7A68] dark:text-[#9AAB96] whitespace-nowrap">
                            {formatDateTime(mov.date)}
                          </td>
                          <td className="py-3 whitespace-nowrap">{getMovementBadge(mov.type)}</td>
                          <td className="py-3 font-medium text-[#22301E] dark:text-[#E2ECE0] max-w-[150px] truncate">
                            {mov.expand?.client?.name || '-'}
                          </td>
                          <td className="py-3 text-[#6E7A68] dark:text-[#9AAB96] max-w-[150px] truncate">
                            {mov.expand?.item?.name || '-'}
                          </td>
                          <td className="py-3 text-right font-semibold text-[#22301E] dark:text-[#E2ECE0] whitespace-nowrap">
                            {mov.quantity} {mov.expand?.item?.unit || ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between">
              <span className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                Registros integrados com atualização instantânea de estoque.
              </span>
              <Link to="/movimentacoes/novo">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#9AD88F] text-xs font-semibold"
                >
                  + Nova Movimentação
                </Button>
              </Link>
            </div>
          </div>
        </DraggableWidget>
      </div>

      {/* SEÇÃO COMERCIAL E EXPEDIÇÃO: Propostas Não Aprovadas & OS em Situação de Entrega — Módulos Flutuantes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bloco (a): Propostas Não Aprovadas */}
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
          <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-[#C76A5A]" />
                  <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                    Propostas Não Aprovadas
                  </h3>
                </div>
                <Link
                  to="/propostas"
                  className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center gap-0.5"
                >
                  Ver propostas <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mb-4">
                Acompanhamento comercial das cotações que não foram fechadas para feedback ou
                renegociação.
              </p>

              {rejectedProposals.length === 0 ? (
                <div className="py-8 text-center bg-[#F4F8F2] dark:bg-[#20291D] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629]">
                  <CheckCircle2 className="h-7 w-7 text-[#5B8C51] dark:text-[#9AD88F] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[#3F6B37] dark:text-[#9AD88F]">
                    Nenhuma proposta marcada como não aprovada recentemente.
                  </p>
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                    Excelente índice de conversão comercial.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rejectedProposals.map((prop) => {
                    const clientName =
                      prop.expand?.client?.trade_name || prop.expand?.client?.name || 'Cliente'
                    const propDate = prop.proposal_date
                      ? new Date(prop.proposal_date).toLocaleDateString('pt-BR')
                      : formatDate(prop.created)

                    return (
                      <Link
                        key={prop.id}
                        to={`/propostas/${prop.id}`}
                        className="flex items-center justify-between p-3 rounded-2xl bg-[#FFFDFD] dark:bg-[#261B1A] border border-[#F6C6C0] dark:border-[#5E2B25] hover:bg-[#FDF0EE] dark:hover:bg-[#331E1C] transition-colors group"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-[#22301E] dark:text-[#E2ECE0] group-hover:text-[#B83E2C] transition-colors">
                              {prop.number}
                            </span>
                            <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                              · {propDate}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#22301E] dark:text-[#E2ECE0] truncate mt-0.5">
                            {clientName}
                          </p>
                          <p className="text-[10px] text-[#C76A5A] italic">
                            Status: {prop.commercial_status_name || 'Não Aprovada'}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0]">
                            {canViewProposalValues
                              ? Number(prop.total || 0).toLocaleString('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL',
                                })
                              : '—'}
                          </span>
                          <span className="block text-[10px] text-[#5B8C51] dark:text-[#9AD88F] font-semibold mt-0.5 group-hover:underline">
                            Abrir proposta →
                          </span>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-[#DCE8D6] dark:border-[#2C3629]">
              <Link
                to="/propostas"
                className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center justify-center gap-1"
              >
                Consultar todas as propostas de serviço <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </DraggableWidget>

        {/* Bloco (b): OS em Situação de Entrega */}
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
          <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between h-full">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#5B8C51] dark:text-[#9AD88F]" />
                  <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                    Situação de Entrega (Pronta / Entregue)
                  </h3>
                </div>
                <Link
                  to="/ordens-servico"
                  className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center gap-0.5"
                >
                  Ver OS <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mb-4">
                Ordens finalizadas aguardando retirada pelo cliente ou expedição para entrega.
              </p>

              {readyServiceOrders.length === 0 ? (
                <div className="py-8 text-center bg-[#F4F8F2] dark:bg-[#20291D] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629]">
                  <Clock className="h-7 w-7 text-[#6E7A68] dark:text-[#9AAB96] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                    Nenhuma OS pronta ou entregue no momento.
                  </p>
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                    Ordens em produção serão exibidas aqui ao serem concluídas.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {readyServiceOrders.map((so) => {
                    const clientName =
                      so.expand?.client?.trade_name || so.expand?.client?.name || 'Cliente'
                    const prazoStr = so.due_date
                      ? new Date(so.due_date).toLocaleDateString('pt-BR')
                      : 'A combinar'
                    const isDelivered = so.status === 'entregue'

                    return (
                      <Link
                        key={so.id}
                        to={`/ordens-servico/${so.id}`}
                        className="flex items-center justify-between p-3 rounded-2xl bg-[#F9FCF8] dark:bg-[#20291D] border border-[#DCE8D6] dark:border-[#2C3629] hover:bg-white dark:hover:bg-[#253022] hover:border-[#8FB887] hover:shadow-[0_4px_14px_rgba(91,140,81,0.08)] transition-all group"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-[#22301E] dark:text-[#E2ECE0] group-hover:text-[#5B8C51] transition-colors">
                              {so.number}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isDelivered
                                  ? 'bg-[#EDF4E9] dark:bg-[#213520] text-[#2E7D32] dark:text-[#81C784] border border-[#A5D6A7] dark:border-[#388E3C]'
                                  : 'bg-[#EFF5FC] dark:bg-[#1E2E42] text-[#245D9E] dark:text-[#64B5F6] border border-[#BFD9F5] dark:border-[#1E40AF]'
                              }`}
                            >
                              {isDelivered ? 'Entregue' : 'Pronta p/ Entrega'}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#22301E] dark:text-[#E2ECE0] truncate mt-0.5">
                            {clientName}
                          </p>
                          <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                            Prazo / Entrega:{' '}
                            <strong className="text-[#22301E] dark:text-[#E2ECE0]">
                              {prazoStr}
                            </strong>
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0]">
                            {canViewOrderValues
                              ? Number(so.total || 0).toLocaleString('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL',
                                })
                              : '—'}
                          </span>
                          <span className="block text-[10px] text-[#5B8C51] dark:text-[#9AD88F] font-semibold mt-0.5 group-hover:underline">
                            Abrir OS →
                          </span>
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="pt-4 mt-4 border-t border-[#DCE8D6] dark:border-[#2C3629]">
              <Link
                to="/ordens-servico"
                className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center justify-center gap-1"
              >
                Consultar todas as ordens de serviço <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </DraggableWidget>
      </div>

      {/* Seção 3: Clientes em Destaque — Módulo Flutuante */}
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
        <div className="bg-white dark:bg-[#1C211A] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0]">
                Clientes em Destaque
              </h3>
              <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                Empresas parceiras de corte laser, dobra CNC e estruturas metálicas no RJ.
              </p>
            </div>
            <Link
              to="/clientes"
              className="text-xs font-semibold text-[#5B8C51] dark:text-[#9AD88F] hover:text-[#3F6B37] flex items-center gap-0.5"
            >
              Ver todos <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {clients.slice(0, 6).map((client) => (
              <Link
                key={client.id}
                to={`/clientes/${client.id}`}
                className="p-4 rounded-2xl bg-[#F9FCF8] dark:bg-[#20291D] border border-[#DCE8D6] dark:border-[#2C3629] hover:bg-white dark:hover:bg-[#253022] hover:shadow-[0_4px_16px_rgba(91,140,81,0.1)] hover:border-[#8FB887] transition-all flex flex-col justify-between"
              >
                <div>
                  <p className="font-semibold text-xs text-[#22301E] dark:text-[#E2ECE0] truncate mb-1">
                    {client.name}
                  </p>
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                    CNPJ: {client.cnpj || 'Não informado'}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#E8F0E4] dark:border-[#2C3629] flex items-center justify-between text-[11px]">
                  <span className="text-[#5B8C51] dark:text-[#9AD88F] font-medium truncate">
                    {client.phone || client.whatsapp || client.email || 'RJ'}
                  </span>
                  <span className="text-[#3F6B37] dark:text-[#9AD88F] font-semibold text-[10px] bg-[#EDF4E9] dark:bg-[#273623] px-2 py-0.5 rounded-full">
                    Ver dados
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </DraggableWidget>
    </div>
  )
}
