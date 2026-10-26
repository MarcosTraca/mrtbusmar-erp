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
  descriptionDetails: string
  code?: string
  unit?: string
  quantity: number | string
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

      // Mapeia cada item da OS individualmente pela sua descrição/serviço
      const mapped: EditableAllocationItem[] = parsedItems.map((item, idx) => {
        const itemKey = item.id || `item-${idx}`
        const primaryName = (item.name || '').trim()
        const descDetails = (item.description || '').trim()

        // Título consolidado para identificar claramente o item
        const fullDisplayTitle = primaryName
          ? primaryName
          : descDetails
            ? descDetails
            : `ITEM ${idx + 1}`

        const existing = existingAllocations.find(
          (a) =>
            a.service_order_item_id === itemKey ||
            a.service_order_item_id === `item-${idx}` ||
            (a.service_type &&
              (a.service_type.toUpperCase() === fullDisplayTitle.toUpperCase() ||
                (descDetails && a.service_type.toUpperCase() === descDetails.toUpperCase()))),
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
          service_type: fullDisplayTitle,
          itemName: fullDisplayTitle,
          descriptionDetails: descDetails !== primaryName ? descDetails : '',
          code: item.code || '',
          unit: item.unit || 'UN',
          quantity: item.quantity || 1,
          exec_scope: defaultScope,
          exec_unit: defaultExecUnit,
          delivery_unit: defaultDeliveryUnit,
          status: existing ? existing.status : 'PENDENTE',
          observacoes: existing?.observacoes || '',
          responsavel: existing?.responsavel || '',
        }
      })

      // Se a OS não tinha itens discriminados no array, cria pelo serviço geral da OS
      if (mapped.length === 0) {
        const fallbackTitle = order.service_type || order.description || 'SERVIÇO DA ORDEM'
        mapped.push({
          itemIndex: 0,
          service_order_item_id: 'item-0',
          service_type: fallbackTitle,
          itemName: fallbackTitle,
          descriptionDetails:
            order.description && order.description !== fallbackTitle ? order.description : '',
          code: '',
          unit: 'UN',
          quantity: 1,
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
      const saved = await saveAllocationsForOrder(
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

      // Atualiza os IDs salvos localmente
      setItemsAllocation((prev) =>
        prev.map((it, idx) => ({
          ...it,
          id: saved[idx]?.id || it.id,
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

  // Grava uma única linha individualmente com feedback específico para aquele item
  const handleSaveSingleItem = async (idx: number) => {
    if (!selectedOrder) return
    const it = itemsAllocation[idx]
    if (!it) return

    try {
      setSavingAllocations(true)
      const saved = await saveAllocationsForOrder(selectedOrder.id, [
        {
          id: it.id,
          service_order_item_id: it.service_order_item_id,
          service_type: it.service_type,
          exec_scope: it.exec_scope,
          exec_unit: it.exec_unit,
          delivery_unit: it.delivery_unit,
          status: it.status,
          observacoes: it.observacoes,
          responsavel: it.responsavel,
        },
      ])

      if (saved && saved[0]) {
        setItemsAllocation((prev) => {
          const next = [...prev]
          next[idx] = { ...next[idx], id: saved[0].id }
          return next
        })
      }

      toast({
        title: 'ITEM SALVO COM SUCESSO',
        description: `DISTRIBUIÇÃO DO ITEM ${String(idx + 1).padStart(2, '0')} ATUALIZADA (${it.exec_scope}).`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR ITEM',
        description: err?.message || 'FALHA AO SALVAR ALOCAÇÃO DO ITEM.',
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
          <div className="overflow-x-auto w-full">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-4 px-6 font-semibold uppercase min-w-[150px]">N.º DA OS</th>
                  <th className="py-4 px-5 font-semibold uppercase min-w-[260px]">CLIENTE</th>
                  <th className="py-4 px-4 font-semibold uppercase min-w-[110px]">DATA</th>
                  <th className="py-4 px-4 font-semibold uppercase min-w-[130px]">STATUS OS</th>
                  <th className="py-4 px-4 font-semibold uppercase min-w-[140px]">PRAZO ENTREGA</th>
                  <th className="py-4 px-6 font-semibold text-right uppercase min-w-[130px]">
                    AÇÃO
                  </th>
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
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-[#3F6B37] bg-[#EDF4E9] px-3 py-1.5 rounded-md border border-[#DCE8D6] uppercase">
                          {offNum}
                        </span>
                      </td>

                      <td className="py-4 px-5">
                        <span className="font-bold text-[#22301E] uppercase break-words block max-w-md">
                          {ord.expand?.client?.name || 'CLIENTE NÃO INFORMADO'}
                        </span>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap font-mono text-[11px] text-[#556350]">
                        {formatDate2Digits(ord.issue_date || (ord as any).created)}
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <Badge className="font-bold text-[10px] uppercase bg-[#EDF4E9] text-[#2D5A27] border-[#8FB887] border px-2.5 py-1">
                          {ord.status?.toUpperCase() || 'ABERTA'}
                        </Badge>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap text-[#556350] uppercase text-[11px]">
                        {ord.execution_deadline || 'A COMBINAR'}
                      </td>

                      <td
                        className="py-4 px-6 text-right whitespace-nowrap"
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
        <DialogContent className="w-[98vw] max-w-[98vw] 2xl:max-w-7xl h-[94vh] max-h-[94vh] rounded-3xl border-[#DCE8D6] p-0 flex flex-col bg-[#FBFDFB] shadow-2xl overflow-hidden focus:outline-none">
          {selectedOrder && (
            <div className="flex flex-col h-full overflow-hidden">
              {/* Cabeçalho Fixo do Modal — Nunca corta e nunca rola fora */}
              <div className="p-4 sm:p-6 pb-4 border-b border-[#DCE8D6] bg-white shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1 pr-8 sm:pr-0">
                    <DialogTitle className="font-serif italic font-bold text-lg sm:text-xl text-[#22301E] uppercase flex items-center gap-2 flex-wrap">
                      <Layers className="h-5 w-5 text-[#5B8C51] shrink-0" />
                      <span>
                        DISTRIBUIÇÃO DA OS{' '}
                        {formatOrderOfficialNumber(
                          selectedOrder.number,
                          selectedOrder.order_seq,
                          selectedOrder.order_year,
                        )}
                      </span>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-[#6E7A68] uppercase leading-relaxed">
                      CLIENTE:{' '}
                      <strong className="text-[#22301E]">
                        {selectedOrder.expand?.client?.name || 'NÃO INFORMADO'}
                      </strong>{' '}
                      — DEFINIÇÃO INDIVIDUAL POR ITEM (MATRIZ / FILIAL / AMBOS)
                    </DialogDescription>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="bg-[#2D5A27] text-white font-bold uppercase text-[11px] px-3 py-1 shadow-2xs">
                      DEFINIÇÃO PELA MATRIZ
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-[#8FB887] text-[#2D5A27] font-mono text-[11px] px-2.5 py-1 uppercase"
                    >
                      {itemsAllocation.length} {itemsAllocation.length === 1 ? 'ITEM' : 'ITENS'}
                    </Badge>
                  </div>
                </div>

                {/* Diretriz Operacional */}
                <div className="mt-3 p-3 rounded-xl bg-[#EDF4E9] border border-[#C5DEC0] text-xs text-[#2D5A27] flex items-center gap-2">
                  <Info className="h-4 w-4 text-[#3F6B37] shrink-0" />
                  <p className="font-semibold uppercase text-[11px] leading-snug">
                    DISTRIBUIÇÃO ITEM A ITEM: SELECIONE PARA CADA ITEM SE A EXECUÇÃO SERÁ NA MATRIZ,
                    NA FILIAL OU NOS DOIS LUGARES, ALÉM DA UNIDADE DE ENTREGA. CADA ITEM PODE SER
                    SALVO INDIVIDUALMENTE OU TODOS JUNTOS EM LOTE.
                  </p>
                </div>
              </div>

              {/* Corpo com Rolagem Livre Vertical e Horizontal — Sem Cortes */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 min-h-0 bg-[#FBFDFB]">
                {loadingAllocations ? (
                  <div className="p-16 text-center text-xs font-mono text-[#6E7A68] uppercase bg-white rounded-2xl border border-[#DCE8D6]">
                    CARREGANDO ITENS DA ORDEM...
                  </div>
                ) : itemsAllocation.length === 0 ? (
                  <div className="p-16 text-center text-xs text-[#6E7A68] uppercase bg-white rounded-2xl border border-[#DCE8D6]">
                    NENHUM ITEM ENCONTRADO NESTA ORDEM DE SERVIÇO.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Tabela de Itens com Controles Individuais */}
                    <div className="border border-[#DCE8D6] rounded-2xl bg-white shadow-2xs overflow-x-auto w-full">
                      <table className="w-full min-w-[1240px] text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#556350] font-bold uppercase text-[11px]">
                            <th className="py-3.5 px-3 w-16 text-center">N.º</th>
                            <th className="py-3.5 px-3 w-28 text-center">QTD</th>
                            <th className="py-3.5 px-4 text-left min-w-[320px]">
                              DESCRIÇÃO DO ITEM / SERVIÇO
                            </th>
                            <th className="py-3.5 px-3 text-center min-w-[190px]">
                              ESCOPO EXECUÇÃO
                            </th>
                            <th className="py-3.5 px-3 text-center min-w-[210px]">
                              UNIDADE EXECUTANTE
                            </th>
                            <th className="py-3.5 px-3 text-center min-w-[210px]">
                              UNIDADE DE ENTREGA
                            </th>
                            <th className="py-3.5 px-3 text-center min-w-[170px]">
                              STATUS PRODUÇÃO
                            </th>
                            <th className="py-3.5 px-4 text-center w-28">AÇÃO</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E6EFE3]">
                          {itemsAllocation.map((item, idx) => {
                            const isMatriz = item.exec_scope === 'MATRIZ'
                            const isFilial = item.exec_scope === 'FILIAL'
                            const isAmbos = item.exec_scope === 'AMBOS'

                            return (
                              <React.Fragment key={item.service_order_item_id || idx}>
                                <tr className="hover:bg-[#F8FAF6] transition-colors align-top">
                                  {/* Número do Item */}
                                  <td className="py-4 px-3 text-center">
                                    <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-[#EDF4E9] text-[#2D5A27] border border-[#C5DEC0] font-mono font-bold text-xs">
                                      {String(idx + 1).padStart(2, '0')}
                                    </span>
                                  </td>

                                  {/* Quantidade */}
                                  <td className="py-4 px-3 text-center">
                                    <div className="inline-flex flex-col items-center">
                                      <span className="inline-block px-3 py-1.5 rounded-xl bg-[#F0F5EE] text-[#22301E] border border-[#DCE8D6] font-mono font-bold text-xs min-w-[54px] text-center">
                                        {item.quantity}
                                      </span>
                                      {item.unit && (
                                        <span className="text-[10px] text-[#6E7A68] uppercase font-mono mt-0.5">
                                          {item.unit}
                                        </span>
                                      )}
                                    </div>
                                  </td>

                                  {/* Descrição Completa do Item / Serviço — Sem Truncar */}
                                  <td className="py-4 px-4">
                                    <div className="space-y-1.5 max-w-xl">
                                      {item.code && (
                                        <span className="inline-block px-2 py-0.5 rounded bg-[#EDF4E9] text-[#2D5A27] border border-[#C5DEC0] text-[10px] font-mono font-bold uppercase">
                                          CÓD: {item.code}
                                        </span>
                                      )}
                                      <p className="font-bold text-[#22301E] uppercase break-words leading-relaxed text-xs">
                                        {item.itemName}
                                      </p>
                                      {item.descriptionDetails && (
                                        <p className="text-[11px] text-[#556350] uppercase break-words leading-relaxed whitespace-pre-line bg-[#F8FAF7] p-2 rounded-xl border border-[#E6EFE3]">
                                          {item.descriptionDetails}
                                        </p>
                                      )}
                                    </div>
                                  </td>

                                  {/* Escopo de Execução (MATRIZ / FILIAL / AMBOS) */}
                                  <td className="py-4 px-3 text-center">
                                    <div className="space-y-1.5">
                                      <Select
                                        value={item.exec_scope}
                                        onValueChange={(val: ProductionExecScope) =>
                                          handleUpdateItemAllocation(idx, 'exec_scope', val)
                                        }
                                      >
                                        <SelectTrigger
                                          className={`h-10 rounded-xl text-xs font-bold uppercase w-full min-w-[175px] mx-auto px-3 border ${
                                            isMatriz
                                              ? 'border-[#8FB887] bg-[#EDF4E9] text-[#2D5A27]'
                                              : isFilial
                                                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                                                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
                                          }`}
                                        >
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-xl border-[#DCE8D6]">
                                          <SelectItem
                                            value="MATRIZ"
                                            className="text-xs uppercase py-2 font-bold text-[#2D5A27]"
                                          >
                                            MATRIZ
                                          </SelectItem>
                                          <SelectItem
                                            value="FILIAL"
                                            className="text-xs uppercase py-2 font-bold text-[#92400E]"
                                          >
                                            FILIAL
                                          </SelectItem>
                                          <SelectItem
                                            value="AMBOS"
                                            className="text-xs uppercase py-2 font-bold text-[#1D4ED8]"
                                          >
                                            NOS DOIS LUGARES (AMBOS)
                                          </SelectItem>
                                        </SelectContent>
                                      </Select>
                                      <p className="text-[10px] text-[#6E7A68] uppercase font-semibold">
                                        {isMatriz && 'EXECUTA NA MATRIZ'}
                                        {isFilial && 'EXECUTA NA FILIAL'}
                                        {isAmbos && 'EXECUTA NAS DUAS'}
                                      </p>
                                    </div>
                                  </td>

                                  {/* Unidade Executante */}
                                  <td className="py-4 px-3 text-center">
                                    <Select
                                      value={item.exec_unit || ''}
                                      onValueChange={(val) =>
                                        handleUpdateItemAllocation(idx, 'exec_unit', val)
                                      }
                                    >
                                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase w-full min-w-[195px] mx-auto px-3">
                                        <SelectValue placeholder="SELECIONE..." />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        {units.map((u) => (
                                          <SelectItem
                                            key={u.id}
                                            value={u.id}
                                            className="text-xs uppercase py-2"
                                          >
                                            {u.nome} ({u.tipo})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </td>

                                  {/* Unidade de Entrega */}
                                  <td className="py-4 px-3 text-center">
                                    <Select
                                      value={item.delivery_unit || ''}
                                      onValueChange={(val) =>
                                        handleUpdateItemAllocation(idx, 'delivery_unit', val)
                                      }
                                    >
                                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase w-full min-w-[195px] mx-auto px-3">
                                        <SelectValue placeholder="SELECIONE..." />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        {units.map((u) => (
                                          <SelectItem
                                            key={u.id}
                                            value={u.id}
                                            className="text-xs uppercase py-2"
                                          >
                                            {u.nome} ({u.tipo})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </td>

                                  {/* Status de Produção do Item */}
                                  <td className="py-4 px-3 text-center">
                                    <Select
                                      value={item.status}
                                      onValueChange={(val: ProductionAllocationStatus) =>
                                        handleUpdateItemAllocation(idx, 'status', val)
                                      }
                                    >
                                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-bold uppercase w-full min-w-[155px] mx-auto px-3">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                                        <SelectItem
                                          value="PENDENTE"
                                          className="text-xs uppercase py-2 text-[#92400E] font-bold"
                                        >
                                          PENDENTE
                                        </SelectItem>
                                        <SelectItem
                                          value="EM PRODUÇÃO"
                                          className="text-xs uppercase py-2 text-[#0369A1] font-bold"
                                        >
                                          EM PRODUÇÃO
                                        </SelectItem>
                                        <SelectItem
                                          value="PRONTA"
                                          className="text-xs uppercase py-2 text-[#15803D] font-bold"
                                        >
                                          PRONTA
                                        </SelectItem>
                                        <SelectItem
                                          value="ENTREGUE"
                                          className="text-xs uppercase py-2 text-[#2D5A27] font-bold"
                                        >
                                          ENTREGUE
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </td>

                                  {/* Botão de Salvar Individual deste Item */}
                                  <td className="py-4 px-3 text-center">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleSaveSingleItem(idx)}
                                      disabled={savingAllocations}
                                      title="SALVAR APENAS ESTE ITEM"
                                      className="h-9 px-3 rounded-xl border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9] text-xs font-bold uppercase shadow-2xs inline-flex items-center gap-1"
                                    >
                                      <Save className="h-3.5 w-3.5 text-[#5B8C51]" />
                                      SALVAR
                                    </Button>
                                  </td>
                                </tr>

                                {/* Linha de Observações / Responsável do Item */}
                                <tr className="bg-[#FAFDF9]/70 border-b border-[#DCE8D6]">
                                  <td colSpan={8} className="py-2.5 px-4">
                                    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                                      <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">
                                        DETALHES DO ITEM {String(idx + 1).padStart(2, '0')}:
                                      </span>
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
                                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase flex-1 px-3"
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
                                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase md:w-64 px-3"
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
                )}
              </div>

              {/* Rodapé Fixo do Modal — Sempre visível com ações principais */}
              <div className="p-4 sm:p-5 border-t border-[#DCE8D6] bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
                <div className="text-xs text-[#6E7A68] uppercase flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#5B8C51] shrink-0" />
                  <span>
                    ALTERAÇÕES SALVAS FICAM DISPONÍVEIS IMEDIATAMENTE PARA AS UNIDADES OPERACIONAIS.
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDistributionModalOpen(false)}
                    className="h-10 rounded-xl border-[#DCE8D6] uppercase text-xs px-5 font-semibold"
                  >
                    FECHAR
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveBatch}
                    disabled={savingAllocations}
                    className="h-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-2 px-6 shadow-2xs"
                  >
                    <Save className="h-4 w-4" />
                    {savingAllocations
                      ? 'SALVANDO DISTRIBUIÇÃO...'
                      : 'SALVAR TODOS OS ITENS (LOTE)'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
