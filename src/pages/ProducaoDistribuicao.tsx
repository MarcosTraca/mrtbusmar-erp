import React, { useEffect, useState, useMemo } from 'react'
import { matchesSearch } from '@/lib/formatters'
import { Link } from 'react-router-dom'
import {
  Factory,
  Building,
  Calendar,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Truck,
  RotateCcw,
  Save,
  Info,
  ChevronRight,
  Package,
  Layers,
  Sparkles,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import {
  getServiceOrders,
  type ServiceOrderModel,
  formatOrderOfficialNumber,
  parseOrderItems,
} from '@/services/serviceOrders'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  getAllocationStatusBadgeStyle,
  getExecScopeBadgeStyle,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
} from '@/services/production'
import { formatDate2Digits } from '@/lib/formatters'

interface EditableAllocationItem {
  id?: string
  itemIndex: number
  service_order_item_id: string
  service_type: string
  itemName: string
  quantity: number | string
  unitPrice: number
  exec_scope: ProductionExecScope
  exec_unit?: string
  delivery_unit?: string
  status: ProductionAllocationStatus
  observacoes: string
  responsavel: string
}

export default function ProducaoDistribuicao() {
  const { toast } = useToast()

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [units, setUnits] = useState<ProductionUnitModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')

  // Modal de distribuição de uma OS selecionada
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrderModel | null>(null)
  const [distributionModalOpen, setDistributionModalOpen] = useState(false)
  const [itemsAllocation, setItemsAllocation] = useState<EditableAllocationItem[]>([])
  const [loadingAllocations, setLoadingAllocations] = useState(false)
  const [savingAllocations, setSavingAllocations] = useState(false)

  // Resumo de contadores de status de produção
  const [stats, setStats] = useState({
    total: 0,
    pendentes: 0,
    emProducao: 0,
    prontas: 0,
    entregues: 0,
  })

  const loadData = async () => {
    try {
      setLoading(true)
      const [allOrders, allUnits] = await Promise.all([
        getServiceOrders(),
        getProductionUnits({ somenteAtivos: false }),
      ])
      setOrders(allOrders)
      setUnits(allUnits)

      // Atualiza contadores com base nas OSs existentes
      const p = allOrders.filter(
        (o) =>
          o.status === 'Enviado a Produção' || o.status === 'Aberta' || o.status === 'em_aberto',
      ).length
      const ep = allOrders.filter((o) => o.status === 'em_producao').length
      const pr = allOrders.filter((o) => o.status === 'pronta').length
      const ent = allOrders.filter((o) => o.status === 'entregue').length

      setStats({
        total: allOrders.length,
        pendentes: p,
        emProducao: ep,
        prontas: pr,
        entregues: ent,
      })
    } catch (err: any) {
      toast({
        title: 'ERRO AO CARREGAR ORDENS DE SERVIÇO',
        description: err?.message || 'FALHA NA CONEXÃO COM O SISTEMA.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useRealtime('service_orders', () => loadData(), true)
  useRealtime('production_allocations', () => loadData(), true)

  // Ao clicar em uma OS, carrega itens e alocações salvas
  const handleOpenDistribution = async (order: ServiceOrderModel) => {
    setSelectedOrder(order)
    setDistributionModalOpen(true)
    setLoadingAllocations(true)

    try {
      const parsedItems = parseOrderItems(order.items)
      const existingAllocations = await getAllocationsByOrder(order.id)

      // Encontra unidade matriz e unidade filial padrão
      const matrizUnit = units.find((u) => u.tipo === 'MATRIZ') || units[0]
      const filialUnit = units.find((u) => u.tipo === 'FILIAL') || units[1] || matrizUnit

      // Mapeia cada item da OS para uma linha de alocação editável
      const mapped: EditableAllocationItem[] = parsedItems.map((item, idx) => {
        const itemKey = `item-${idx}`
        const existing = existingAllocations.find(
          (a) =>
            a.service_order_item_id === itemKey ||
            (a.service_type &&
              a.service_type.toUpperCase() === (item.description || item.name || '').toUpperCase()),
        )

        const defaultScope: ProductionExecScope = existing ? existing.exec_scope : 'MATRIZ'

        const defaultExecUnit = existing?.exec_unit
          ? existing.exec_unit
          : defaultScope === 'FILIAL'
            ? filialUnit?.id
            : matrizUnit?.id

        const defaultDeliveryUnit = existing?.delivery_unit
          ? existing.delivery_unit
          : matrizUnit?.id

        return {
          id: existing?.id,
          itemIndex: idx,
          service_order_item_id: itemKey,
          service_type: item.description || item.name || `ITEM ${idx + 1}`,
          itemName: item.description || item.name || `ITEM ${idx + 1}`,
          quantity: item.quantity || 1,
          unitPrice: Number(item.unit_price ?? (item as any).unitPrice) || 0,
          exec_scope: defaultScope,
          exec_unit: defaultExecUnit,
          delivery_unit: defaultDeliveryUnit,
          status: existing ? existing.status : 'PENDENTE',
          observacoes: existing?.observacoes || '',
          responsavel: existing?.responsavel || '',
        }
      })

      // Se a OS não tinha itens discriminados, adiciona pelo menos um genérico
      if (mapped.length === 0) {
        mapped.push({
          itemIndex: 0,
          service_order_item_id: 'item-0',
          service_type: order.service_type || 'SERVIÇO GERAL',
          itemName: order.service_type || 'SERVIÇO DA ORDEM',
          quantity: 1,
          unitPrice: Number(order.total) || 0,
          exec_scope: 'MATRIZ',
          exec_unit: matrizUnit?.id,
          delivery_unit: matrizUnit?.id,
          status: 'PENDENTE',
          observacoes: '',
          responsavel: '',
        })
      }

      setItemsAllocation(mapped)
    } catch (err: any) {
      toast({
        title: 'ERRO AO CARREGAR ALOCAÇÕES',
        description: err?.message || 'FALHA AO BUSCAR ITENS DA ORDEM.',
        variant: 'destructive',
      })
    } finally {
      setLoadingAllocations(false)
    }
  }

  const handleUpdateItemAllocation = (
    index: number,
    field: keyof EditableAllocationItem,
    value: any,
  ) => {
    setItemsAllocation((prev) => {
      const next = [...prev]
      const current = { ...next[index], [field]: value }

      // Se alterou para MATRIZ, unidade executora padrão vira a matriz
      if (field === 'exec_scope') {
        const matrizUnit = units.find((u) => u.tipo === 'MATRIZ')
        const filialUnit = units.find((u) => u.tipo === 'FILIAL')
        if (value === 'MATRIZ' && matrizUnit) {
          current.exec_unit = matrizUnit.id
        } else if (value === 'FILIAL' && filialUnit) {
          current.exec_unit = filialUnit.id
        }
      }

      next[index] = current
      return next
    })
  }

  const handleSaveBatch = async () => {
    if (!selectedOrder) return

    try {
      setSavingAllocations(true)
      await saveAllocationsForOrder(
        selectedOrder.id,
        itemsAllocation.map((it) => ({
          id: it.id,
          service_order_item_id: it.service_order_item_id,
          service_type: it.service_type,
          exec_scope: it.exec_scope,
          exec_unit: it.exec_unit,
          delivery_unit: it.delivery_unit,
          status: it.status,
          observacoes: it.observacoes,
          responsavel: it.responsavel,
        })),
      )

      toast({
        title: 'DISTRIBUIÇÃO SALVA PELA MATRIZ',
        description: `ROTEIRIZAÇÃO DA OS ${formatOrderOfficialNumber(
          selectedOrder.number,
          selectedOrder.order_seq,
          selectedOrder.order_year,
        )} ATUALIZADA COM SUCESSO.`,
      })

      setDistributionModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO GRAVAR DISTRIBUIÇÃO',
        description: err?.message || 'FALHA AO SALVAR ALOCAÇÕES.',
        variant: 'destructive',
      })
    } finally {
      setSavingAllocations(false)
    }
  }

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'TODOS') {
        if (
          statusFilter === 'PENDENTES' &&
          o.status !== 'Enviado a Produção' &&
          o.status !== 'Aberta' &&
          o.status !== 'em_aberto'
        )
          return false
        if (statusFilter === 'EM PRODUÇÃO' && o.status !== 'em_producao') return false
        if (statusFilter === 'PRONTAS' && o.status !== 'pronta') return false
        if (statusFilter === 'ENTREGUES' && o.status !== 'entregue') return false
      }

      if (searchTerm.trim()) {
        const official = formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)
        const clientName = o.expand?.client?.name || ''
        const svc = o.service_type || ''
        const hay = `${o.number || ''} ${official} ${clientName} ${svc} ${o.description || ''} ${o.notes || ''}`
        if (!matchesSearch(hay, searchTerm)) {
          return false
        }
      }

      return true
    })
  }, [orders, statusFilter, searchTerm])

  return (
    <div className="space-y-6 p-4 sm:p-6 max-w-7xl mx-auto">
      {/* Cabeçalho da página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#DCE8D6] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-6 w-6 text-[#5B8C51]" />
            <h1 className="text-xl sm:text-2xl font-serif italic font-bold text-[#22301E] uppercase">
              PRODUÇÃO — DISTRIBUIÇÃO DE SERVIÇOS
            </h1>
          </div>
          <p className="text-xs text-[#6E7A68] uppercase mt-1">
            DISTRIBUIÇÃO CENTRALIZADA DEFINIDA PELA MATRIZ ENTRE MATRIZ, FILIAL OU AMBAS
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/producao/unidades">
            <Button
              type="button"
              variant="outline"
              className="h-9 px-3.5 rounded-xl border-[#8FB887] text-[#2D5A27] text-xs font-semibold uppercase flex items-center gap-1.5 shadow-2xs"
            >
              <Factory className="h-4 w-4 text-[#5B8C51]" />
              UNIDADES OPERACIONAIS
            </Button>
          </Link>
        </div>
      </div>

      {/* Painel Resumo no Topo */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-[#DCE8D6] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#6E7A68] uppercase">TOTAL DE ORDENS</p>
          <p className="text-2xl font-serif italic font-bold text-[#22301E]">{stats.total}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#B45309] uppercase">
            PENDENTES / ENV. PRODUÇÃO
          </p>
          <p className="text-2xl font-serif italic font-bold text-[#92400E]">{stats.pendentes}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#E0F2FE] border border-[#BAE6FD] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#0369A1] uppercase">EM PRODUÇÃO</p>
          <p className="text-2xl font-serif italic font-bold text-[#0284C7]">{stats.emProducao}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#15803D] uppercase">PRONTAS / ENTREGUES</p>
          <p className="text-2xl font-serif italic font-bold text-[#16A34A]">
            {stats.prontas + stats.entregues}
          </p>
        </div>
      </div>

      {/* Regra de Ouro da Distribuição */}
      <div className="p-3.5 rounded-2xl bg-[#EDF4E9] border border-[#C5DEC0] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-[#3F6B37] shrink-0" />
          <p className="text-[#2D5A27] font-bold uppercase text-[11px]">
            DISTRIBUIÇÃO DEFINIDA PELA MATRIZ: CADA SERVIÇO PODE SER EXECUTADO NA MATRIZ, NA FILIAL
            OU NOS DOIS LUGARES. A ENTREGA PODE SER FEITA POR QUALQUER UMA DAS UNIDADES.
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8FB887]" />
          <Input
            type="text"
            placeholder="BUSCAR POR N.º DA OS, CLIENTE OU TIPO DE SERVIÇO..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-10 pl-9 pr-3 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase min-w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="TODOS" className="text-xs uppercase">
                TODOS OS STATUS
              </SelectItem>
              <SelectItem value="PENDENTES" className="text-xs uppercase">
                PENDENTES
              </SelectItem>
              <SelectItem value="EM PRODUÇÃO" className="text-xs uppercase">
                EM PRODUÇÃO
              </SelectItem>
              <SelectItem value="PRONTAS" className="text-xs uppercase">
                PRONTAS
              </SelectItem>
              <SelectItem value="ENTREGUES" className="text-xs uppercase">
                ENTREGUES
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Listagem de Ordens de Serviço */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] overflow-hidden shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        {loading ? (
          <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
            CARREGANDO ORDENS DE SERVIÇO...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center text-xs text-[#6E7A68] uppercase">
            NENHUMA ORDEM DE SERVIÇO ENCONTRADA.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-3.5 px-6 font-semibold uppercase">N.º DA OS</th>
                  <th className="py-3.5 px-4 font-semibold uppercase">CLIENTE</th>
                  <th className="py-3.5 px-4 font-semibold uppercase">DATA</th>
                  <th className="py-3.5 px-4 font-semibold uppercase">STATUS OS</th>
                  <th className="py-3.5 px-4 font-semibold uppercase">PRAZO ENTREGA</th>
                  <th className="py-3.5 px-6 font-semibold text-right uppercase">AÇÃO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {filteredOrders.map((ord) => {
                  const offNum = formatOrderOfficialNumber(
                    ord.number,
                    ord.order_seq,
                    ord.order_year,
                  )
                  return (
                    <tr
                      key={ord.id}
                      onClick={() => handleOpenDistribution(ord)}
                      className="hover:bg-[#F9FCF8] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-[#3F6B37] bg-[#EDF4E9] px-2.5 py-1 rounded-md border border-[#DCE8D6] uppercase">
                          {offNum}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#22301E] uppercase truncate block max-w-xs">
                          {ord.expand?.client?.name || 'CLIENTE NÃO INFORMADO'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-[#556350]">
                        {formatDate2Digits(ord.issue_date || (ord as any).created)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge className="font-bold text-[10px] uppercase bg-[#EDF4E9] text-[#2D5A27] border-[#8FB887] border">
                          {ord.status?.toUpperCase() || 'ABERTA'}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-[#556350] uppercase text-[11px]">
                        {ord.execution_deadline || 'A COMBINAR'}
                      </td>

                      <td
                        className="py-3.5 px-6 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDistribution(ord)}
                          className="h-8 px-3 rounded-xl border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9] text-xs font-bold uppercase inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Layers className="h-3.5 w-3.5 text-[#5B8C51]" />
                          DISTRIBUIR
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Distribuição dos Itens da OS Selecionada */}
      <Dialog open={distributionModalOpen} onOpenChange={setDistributionModalOpen}>
        <DialogContent className="w-[98vw] sm:max-w-4xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[92vh] overflow-y-auto">
          {selectedOrder && (
            <div className="space-y-4">
              <DialogHeader>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#EDF4E9] pb-3">
                  <div>
                    <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] uppercase flex items-center gap-2">
                      <Layers className="h-5 w-5 text-[#5B8C51]" />
                      DISTRIBUIÇÃO DA OS{' '}
                      {formatOrderOfficialNumber(
                        selectedOrder.number,
                        selectedOrder.order_seq,
                        selectedOrder.order_year,
                      )}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                      CLIENTE:{' '}
                      <strong className="text-[#22301E]">
                        {selectedOrder.expand?.client?.name || 'NÃO INFORMADO'}
                      </strong>{' '}
                      — DISTRIBUIÇÃO DEFINIDA PELA MATRIZ
                    </DialogDescription>
                  </div>

                  <Badge className="bg-[#2D5A27] text-white font-bold uppercase text-xs px-3 py-1 self-start sm:self-auto">
                    DEFINIÇÃO PELA MATRIZ
                  </Badge>
                </div>
              </DialogHeader>

              {/* Informação Corporativa */}
              <div className="p-3 rounded-xl bg-[#EDF4E9] border border-[#C5DEC0] text-xs text-[#2D5A27] space-y-0.5">
                <p className="font-bold uppercase">
                  DIRETRIZ MRT BUSMAR: EXECUÇÃO FLEXÍVEL, ENTREGA INTEGRADA
                </p>
                <p className="text-[11px] text-[#556350] uppercase">
                  ESCOLHA O ESCOPO DE CADA SERVIÇO (MATRIZ, FILIAL OU EM AMBOS). A UNIDADE DE
                  ENTREGA PODE SER MATRIZ OU FILIAL.
                </p>
              </div>

              {loadingAllocations ? (
                <div className="p-8 text-center text-xs font-mono text-[#6E7A68] uppercase">
                  CARREGANDO ITENS DA ORDEM...
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#556350] font-semibold uppercase">
                            <th className="py-3 px-3 w-12 text-center">ITEM</th>
                            <th className="py-3 px-3 w-28 text-center">QUANTIDADE</th>
                            <th className="py-3 px-3">DESCRIÇÃO</th>
                            <th className="py-3 px-3 text-center">ESCOPO EXECUÇÃO</th>
                            <th className="py-3 px-3 text-center">UNIDADE EXECUTANTE</th>
                            <th className="py-3 px-3 text-center">UNIDADE DE ENTREGA</th>
                            <th className="py-3 px-3 text-center">STATUS PRODUÇÃO</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F5EE]">
                          {itemsAllocation.map((item, idx) => {
                            const scopeStyle = getExecScopeBadgeStyle(item.exec_scope)
                            const statusStyle = getAllocationStatusBadgeStyle(item.status)

                            return (
                              <React.Fragment key={idx}>
                                <tr className="hover:bg-[#FAFDF9] transition-colors">
                                  <td className="py-3 px-3 text-center font-mono font-bold text-[#3F6B37]">
                                    {String(idx + 1).padStart(2, '0')}
                                  </td>

                                  {/* Coluna QUANTIDADE posicionada entre ITEM e DESCRIÇÃO */}
                                  <td className="py-3 px-3 text-center font-mono font-bold text-[#22301E]">
                                    <span className="inline-block px-2.5 py-1 rounded-md bg-[#EDF4E9] text-[#2D5A27] border border-[#C5DEC0]">
                                      {item.quantity}
                                    </span>
                                  </td>

                                  {/* Coluna DESCRIÇÃO (sem nenhum valor monetário / R$) */}
                                  <td className="py-3 px-3">
                                    <div className="space-y-0.5">
                                      <p className="font-bold text-[#22301E] uppercase">
                                        {item.itemName}
                                      </p>
                                    </div>
                                  </td>

                                  {/* Escopo de execução: MATRIZ / FILIAL / AMBOS */}
                                  <td className="py-3 px-3 text-center">
                                    <Select
                                      value={item.exec_scope}
                                      onValueChange={(val: ProductionExecScope) =>
                                        handleUpdateItemAllocation(idx, 'exec_scope', val)
                                      }
                                    >
                                      <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase min-w-[130px] mx-auto">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        <SelectItem value="MATRIZ" className="text-xs uppercase">
                                          MATRIZ
                                        </SelectItem>
                                        <SelectItem value="FILIAL" className="text-xs uppercase">
                                          FILIAL
                                        </SelectItem>
                                        <SelectItem value="AMBOS" className="text-xs uppercase">
                                          NOS DOIS LUGARES (AMBOS)
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </td>

                                  {/* Unidade Executante */}
                                  <td className="py-3 px-3 text-center">
                                    <Select
                                      value={item.exec_unit || ''}
                                      onValueChange={(val) =>
                                        handleUpdateItemAllocation(idx, 'exec_unit', val)
                                      }
                                    >
                                      <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs uppercase min-w-[130px] mx-auto">
                                        <SelectValue placeholder="SELECIONE..." />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        {units.map((u) => (
                                          <SelectItem
                                            key={u.id}
                                            value={u.id}
                                            className="text-xs uppercase"
                                          >
                                            {u.nome} ({u.tipo})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </td>

                                  {/* Unidade de Entrega */}
                                  <td className="py-3 px-3 text-center">
                                    <Select
                                      value={item.delivery_unit || ''}
                                      onValueChange={(val) =>
                                        handleUpdateItemAllocation(idx, 'delivery_unit', val)
                                      }
                                    >
                                      <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs uppercase min-w-[130px] mx-auto">
                                        <SelectValue placeholder="SELECIONE..." />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        {units.map((u) => (
                                          <SelectItem
                                            key={u.id}
                                            value={u.id}
                                            className="text-xs uppercase"
                                          >
                                            {u.nome} ({u.tipo})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </td>

                                  {/* Status de Produção por Item */}
                                  <td className="py-3 px-3 text-center">
                                    <Select
                                      value={item.status}
                                      onValueChange={(val: ProductionAllocationStatus) =>
                                        handleUpdateItemAllocation(idx, 'status', val)
                                      }
                                    >
                                      <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase min-w-[140px] mx-auto">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        <SelectItem value="PENDENTE" className="text-xs uppercase">
                                          PENDENTE
                                        </SelectItem>
                                        <SelectItem
                                          value="EM PRODUÇÃO"
                                          className="text-xs uppercase"
                                        >
                                          EM PRODUÇÃO
                                        </SelectItem>
                                        <SelectItem value="PRONTA" className="text-xs uppercase">
                                          PRONTA
                                        </SelectItem>
                                        <SelectItem value="ENTREGUE" className="text-xs uppercase">
                                          ENTREGUE
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </td>
                                </tr>

                                {/* Linha de Observações / Responsável da alocação */}
                                <tr className="bg-[#FAFDF9]/50 border-b border-[#EDF4E9]">
                                  <td colSpan={7} className="py-2 px-3">
                                    <div className="flex flex-col sm:flex-row items-center gap-2">
                                      <Input
                                        type="text"
                                        placeholder="OBSERVAÇÕES OPERACIONAIS / ESPECIFICAÇÕES DESTE ITEM..."
                                        value={item.observacoes}
                                        onChange={(e) =>
                                          handleUpdateItemAllocation(
                                            idx,
                                            'observacoes',
                                            e.target.value,
                                          )
                                        }
                                        className="h-8 rounded-lg border-[#DCE8D6] bg-white text-[11px] uppercase flex-1"
                                      />
                                      <Input
                                        type="text"
                                        placeholder="RESPONSÁVEL TÉCNICO"
                                        value={item.responsavel}
                                        onChange={(e) =>
                                          handleUpdateItemAllocation(
                                            idx,
                                            'responsavel',
                                            e.target.value,
                                          )
                                        }
                                        className="h-8 rounded-lg border-[#DCE8D6] bg-white text-[11px] uppercase sm:w-48"
                                      />
                                    </div>
                                  </td>
                                </tr>
                              </React.Fragment>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              <DialogFooter className="pt-3 gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDistributionModalOpen(false)}
                  className="h-10 rounded-xl border-[#DCE8D6] uppercase text-xs"
                >
                  FECHAR
                </Button>
                <Button
                  type="button"
                  onClick={handleSaveBatch}
                  disabled={savingAllocations}
                  className="h-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-1.5 shadow-2xs"
                >
                  <Save className="h-4 w-4" />
                  {savingAllocations ? 'SALVANDO DISTRIBUIÇÃO...' : 'SALVAR DISTRIBUIÇÃO EM LOTE'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
