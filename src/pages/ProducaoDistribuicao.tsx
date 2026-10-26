import React, { useEffect, useState, useMemo } from 'react'
import { matchesSearch } from '@/lib/formatters'
import { Link } from 'react-router-dom'
import {
  Factory,
  Search,
  CheckCircle2,
  Save,
  Info,
  ChevronRight,
  ChevronDown,
  Layers,
  Tag,
  Store,
  Check,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import {
  getServiceOrders,
  type ServiceOrderModel,
  type ServiceOrderItem,
  formatOrderOfficialNumber,
  parseOrderItems,
} from '@/services/serviceOrders'
import {
  getProductionUnits,
  getAllocationsByOrder,
  saveAllocationsForOrder,
  getExecScopeBadgeStyle,
  type ProductionUnitModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
  type TagScopeMap,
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
  serviceTags: string[]
  tag_scopes: TagScopeMap
  isExpanded?: boolean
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

  // Helper para extrair tags/tipos de serviço a partir de um item de OS
  const extractServiceTagsFromItem = (
    item: ServiceOrderItem,
    order: ServiceOrderModel,
  ): string[] => {
    const tagsSet = new Set<string>()

    // 1. Tags na descrição separadas por ponto e vírgula
    if (item.description && typeof item.description === 'string') {
      item.description
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => tagsSet.add(s.toUpperCase()))
    }

    // 2. Campo production_type do item
    if (item.production_type && typeof item.production_type === 'string') {
      item.production_type
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => tagsSet.add(s.toUpperCase()))
    }

    // 3. Tipos presentes na composição de valores (value_composition da OS)
    if (order.value_composition) {
      try {
        const comp =
          typeof order.value_composition === 'string'
            ? JSON.parse(order.value_composition)
            : order.value_composition

        // Composição geral de serviços
        if (comp.serviceValues && typeof comp.serviceValues === 'object') {
          Object.keys(comp.serviceValues).forEach((s) => {
            if (s && s.trim()) tagsSet.add(s.trim().toUpperCase())
          })
        }

        // Composição específica deste item (se houver itemsComposition)
        if (Array.isArray(comp.itemsComposition)) {
          const matchComp = comp.itemsComposition.find(
            (c: any) =>
              c.itemId === item.id ||
              (c.itemName &&
                item.name &&
                c.itemName.trim().toUpperCase() === item.name.trim().toUpperCase()),
          )
          if (matchComp?.serviceValues && typeof matchComp.serviceValues === 'object') {
            Object.keys(matchComp.serviceValues).forEach((s) => {
              if (s && s.trim()) tagsSet.add(s.trim().toUpperCase())
            })
          }
        }
      } catch {
        /* ignore */
      }
    }

    // 4. Se o item.name contém tipos separados por ponto e vírgula
    if (item.name && typeof item.name === 'string' && item.name.includes(';')) {
      item.name
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => tagsSet.add(s.toUpperCase()))
    }

    // 5. Se nenhuma tag foi detectada, e o item tem nome/descrição, utiliza como tag única
    if (tagsSet.size === 0) {
      const fallbackTag = (item.name || item.description || order.service_type || 'SERVIÇO GERAL')
        .trim()
        .toUpperCase()
      tagsSet.add(fallbackTag)
    }

    return Array.from(tagsSet)
  }

  // Ao clicar em uma OS, carrega itens e alocações salvas
  const handleOpenDistribution = async (order: ServiceOrderModel) => {
    setSelectedOrder(order)
    setDistributionModalOpen(true)
    setLoadingAllocations(true)

    try {
      const parsedItems = parseOrderItems(order.items)
      const existingAllocations = await getAllocationsByOrder(order.id)

      const matrizUnit = units.find((u) => u.tipo === 'MATRIZ') || units[0]
      const filialUnit = units.find((u) => u.tipo === 'FILIAL') || units[1] || matrizUnit

      const mapped: EditableAllocationItem[] = parsedItems.map((item, idx) => {
        const itemKey = item.id || `item-${idx}`
        const primaryName = (item.name || '').trim()
        const descDetails = (item.description || '').trim()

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

        const serviceTags = extractServiceTagsFromItem(item, order)

        // Parse seguro de tag_scopes existente
        let parsedTagScopes: TagScopeMap = {}
        if (existing?.tag_scopes) {
          if (typeof existing.tag_scopes === 'object') {
            parsedTagScopes = { ...existing.tag_scopes }
          } else if (typeof existing.tag_scopes === 'string') {
            try {
              parsedTagScopes = JSON.parse(existing.tag_scopes)
            } catch {
              parsedTagScopes = {}
            }
          }
        }

        // Garante que cada tag do item possua um destino definido (padrão é o escopo do item)
        serviceTags.forEach((tag) => {
          if (!parsedTagScopes[tag]) {
            parsedTagScopes[tag] = defaultScope
          }
        })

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
          serviceTags,
          tag_scopes: parsedTagScopes,
          isExpanded: false, // Itens recolhidos por padrão
        }
      })

      // Se a OS não tinha itens discriminados no array, cria pelo serviço geral da OS
      if (mapped.length === 0) {
        const fallbackTitle = order.service_type || order.description || 'SERVIÇO DA ORDEM'
        const defaultTag = fallbackTitle.toUpperCase().trim()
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
          serviceTags: [defaultTag],
          tag_scopes: { [defaultTag]: 'MATRIZ' },
          isExpanded: false,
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

      // Se alterou o escopo padrão do item, sincroniza as tags que ainda não foram customizadas
      if (field === 'exec_scope') {
        const matrizUnit = units.find((u) => u.tipo === 'MATRIZ')
        const filialUnit = units.find((u) => u.tipo === 'FILIAL')
        if (value === 'MATRIZ' && matrizUnit) {
          current.exec_unit = matrizUnit.id
        } else if (value === 'FILIAL' && filialUnit) {
          current.exec_unit = filialUnit.id
        }

        // Atualiza todas as tags do item para o novo escopo padrão
        const updatedTags: TagScopeMap = { ...current.tag_scopes }
        current.serviceTags.forEach((t) => {
          updatedTags[t] = value
        })
        current.tag_scopes = updatedTags
      }

      next[index] = current
      return next
    })
  }

  // Atualização individual do destino de uma tag específica dentro de um item
  const handleUpdateTagScope = (itemIndex: number, tag: string, scope: ProductionExecScope) => {
    setItemsAllocation((prev) => {
      const next = [...prev]
      const current = { ...next[itemIndex] }
      const updatedMap: TagScopeMap = {
        ...current.tag_scopes,
        [tag]: scope,
      }
      current.tag_scopes = updatedMap

      // Se todas as tags forem FILIAL -> escopo geral vira FILIAL;
      // se todas forem MATRIZ -> escopo geral vira MATRIZ;
      // se forem mistas -> escopo geral vira AMBOS
      const scopes = Object.values(updatedMap)
      const allFilial = scopes.every((s) => s === 'FILIAL')
      const allMatriz = scopes.every((s) => s === 'MATRIZ')
      if (allFilial) {
        current.exec_scope = 'FILIAL'
        const fU = units.find((u) => u.tipo === 'FILIAL')
        if (fU) current.exec_unit = fU.id
      } else if (allMatriz) {
        current.exec_scope = 'MATRIZ'
        const mU = units.find((u) => u.tipo === 'MATRIZ')
        if (mU) current.exec_unit = mU.id
      } else {
        current.exec_scope = 'AMBOS'
      }

      next[itemIndex] = current
      return next
    })
  }

  const toggleItemExpanded = (index: number) => {
    setItemsAllocation((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], isExpanded: !next[index].isExpanded }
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
          tag_scopes: it.tag_scopes,
        })),
      )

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
          tag_scopes: it.tag_scopes,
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
        description: `DESTINOS DAS TAGS DO ITEM ${String(idx + 1).padStart(2, '0')} GRAVADOS COM SUCESSO.`,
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
    <div className="space-y-4 p-3 sm:p-5 max-w-7xl mx-auto">
      {/* Cabeçalho da página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#DCE8D6] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#5B8C51]" />
            <h1 className="text-lg sm:text-xl font-serif italic font-bold text-[#22301E] uppercase">
              PRODUÇÃO — DISTRIBUIÇÃO DE SERVIÇOS
            </h1>
          </div>
          <p className="text-[11px] text-[#6E7A68] uppercase mt-0.5">
            DISTRIBUIÇÃO CENTRALIZADA DEFINIDA PELA MATRIZ POR TAG DE SERVIÇO (MATRIZ / FILIAL)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/producao/unidades">
            <Button
              type="button"
              variant="outline"
              className="h-8 px-3 rounded-xl border-[#8FB887] text-[#2D5A27] text-xs font-semibold uppercase flex items-center gap-1.5 shadow-2xs"
            >
              <Factory className="h-3.5 w-3.5 text-[#5B8C51]" />
              UNIDADES OPERACIONAIS
            </Button>
          </Link>
        </div>
      </div>

      {/* Painel Resumo no Topo — Compacto */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-white border border-[#DCE8D6] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#6E7A68] uppercase">TOTAL DE ORDENS</p>
          <p className="text-xl font-serif italic font-bold text-[#22301E]">{stats.total}</p>
        </div>

        <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#B45309] uppercase">
            PENDENTES / ENV. PRODUÇÃO
          </p>
          <p className="text-xl font-serif italic font-bold text-[#92400E]">{stats.pendentes}</p>
        </div>

        <div className="p-3 rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#0369A1] uppercase">EM PRODUÇÃO</p>
          <p className="text-xl font-serif italic font-bold text-[#0284C7]">{stats.emProducao}</p>
        </div>

        <div className="p-3 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#15803D] uppercase">PRONTAS / ENTREGUES</p>
          <p className="text-xl font-serif italic font-bold text-[#16A34A]">
            {stats.prontas + stats.entregues}
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8FB887]" />
          <Input
            type="text"
            placeholder="BUSCAR POR N.º DA OS, CLIENTE OU TIPO DE SERVIÇO..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 pl-8 pr-3 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase min-w-[160px]">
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
      <div className="bg-white rounded-2xl border border-[#DCE8D6] overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-10 text-center text-xs font-mono text-[#6E7A68] uppercase">
            CARREGANDO ORDENS DE SERVIÇO...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#6E7A68] uppercase">
            NENHUMA ORDEM DE SERVIÇO ENCONTRADA.
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-3 px-5 font-semibold uppercase min-w-[140px]">N.º DA OS</th>
                  <th className="py-3 px-4 font-semibold uppercase min-w-[260px]">CLIENTE</th>
                  <th className="py-3 px-3 font-semibold uppercase min-w-[100px]">DATA</th>
                  <th className="py-3 px-3 font-semibold uppercase min-w-[120px]">STATUS OS</th>
                  <th className="py-3 px-3 font-semibold uppercase min-w-[130px]">PRAZO ENTREGA</th>
                  <th className="py-3 px-5 font-semibold text-right uppercase min-w-[120px]">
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
                      <td className="py-3 px-5 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-[#3F6B37] bg-[#EDF4E9] px-2.5 py-1 rounded-md border border-[#DCE8D6] uppercase">
                          {offNum}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-bold text-[#22301E] uppercase break-words block max-w-md">
                          {ord.expand?.client?.name || 'CLIENTE NÃO INFORMADO'}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-[#556350]">
                        {formatDate2Digits(ord.issue_date || (ord as any).created)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <Badge className="font-bold text-[10px] uppercase bg-[#EDF4E9] text-[#2D5A27] border-[#8FB887] border px-2 py-0.5">
                          {ord.status?.toUpperCase() || 'ABERTA'}
                        </Badge>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[#556350] uppercase text-[11px]">
                        {ord.execution_deadline || 'A COMBINAR'}
                      </td>

                      <td
                        className="py-3 px-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDistribution(ord)}
                          className="h-7 px-2.5 rounded-lg border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9] text-xs font-bold uppercase inline-flex items-center gap-1 shadow-2xs"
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

      {/* MODAL DE DISTRIBUIÇÃO — COMPACTADO VERTICALMENTE PARA CABER NA TELA SEM ROLAGEM */}
      <Dialog open={distributionModalOpen} onOpenChange={setDistributionModalOpen}>
        <DialogContent className="w-[98vw] max-w-[98vw] 2xl:max-w-7xl h-[92vh] max-h-[92vh] rounded-2xl border-[#DCE8D6] p-0 flex flex-col bg-[#FBFDFB] shadow-2xl overflow-hidden focus:outline-none">
          {selectedOrder && (
            <div className="flex flex-col h-full overflow-hidden">
              {/* Cabeçalho Compacto do Modal */}
              <div className="px-4 py-2.5 sm:px-5 sm:py-3 border-b border-[#DCE8D6] bg-white shrink-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <Layers className="h-5 w-5 text-[#5B8C51] shrink-0" />
                    <DialogTitle className="font-serif italic font-bold text-base sm:text-lg text-[#22301E] uppercase truncate">
                      DISTRIBUIÇÃO DA OS{' '}
                      {formatOrderOfficialNumber(
                        selectedOrder.number,
                        selectedOrder.order_seq,
                        selectedOrder.order_year,
                      )}
                    </DialogTitle>
                    <span className="text-xs text-[#6E7A68] uppercase hidden md:inline">
                      — CLIENTE:{' '}
                      <strong className="text-[#22301E]">
                        {selectedOrder.expand?.client?.name || 'NÃO INFORMADO'}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge className="bg-[#2D5A27] text-white font-bold uppercase text-[10px] px-2.5 py-0.5 shadow-2xs">
                      DEFINIÇÃO PELA MATRIZ
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-[#8FB887] text-[#2D5A27] font-mono text-[10px] px-2 py-0.5 uppercase"
                    >
                      {itemsAllocation.length} {itemsAllocation.length === 1 ? 'ITEM' : 'ITENS'}
                    </Badge>
                  </div>
                </div>

                {/* Subtítulo / Instrução em uma linha única e compacta */}
                <DialogDescription className="text-[11px] text-[#2D5A27] bg-[#EDF4E9] border border-[#C5DEC0] rounded-lg px-2.5 py-1 mt-1.5 flex items-center justify-between gap-2 uppercase">
                  <span className="truncate">
                    DEFINA O DESTINO (MATRIZ / FILIAL / AMBOS) DE CADA TAG DE SERVIÇO
                    INDIVIDUALMENTE.
                  </span>
                  <span className="text-[10px] text-[#556350] font-mono shrink-0 hidden lg:inline">
                    CLIQUE NA SETA DO ITEM PARA EXPANDIR OBSERVAÇÕES
                  </span>
                </DialogDescription>
              </div>

              {/* Corpo com Itens Recolhidos por Padrão — Cabe Todos na Altura */}
              <div className="flex-1 overflow-y-auto px-3 py-2 sm:px-5 sm:py-2.5 space-y-1.5 min-h-0 bg-[#F6FAF4]/50">
                {loadingAllocations ? (
                  <div className="p-8 text-center text-xs font-mono text-[#6E7A68] uppercase bg-white rounded-xl border border-[#DCE8D6]">
                    CARREGANDO ITENS DA ORDEM...
                  </div>
                ) : itemsAllocation.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#6E7A68] uppercase bg-white rounded-xl border border-[#DCE8D6]">
                    NENHUM ITEM ENCONTRADO NESTA ORDEM DE SERVIÇO.
                  </div>
                ) : (
                  itemsAllocation.map((item, idx) => {
                    const isExpanded = Boolean(item.isExpanded)

                    return (
                      <div
                        key={item.service_order_item_id || idx}
                        className={`rounded-xl border transition-all bg-white shadow-2xs ${
                          isExpanded
                            ? 'border-[#8FB887] ring-1 ring-[#8FB887]/30'
                            : 'border-[#DCE8D6] hover:border-[#8FB887]'
                        }`}
                      >
                        {/* Linha Principal do Item — Ultra Compacta, Uma Linha com Tags + Seletores Lado a Lado */}
                        <div className="px-3 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                          {/* Coluna 1: Número, Qtd e Nome do Item */}
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {/* Botão de Expandir/Recolher Detalhes */}
                            <button
                              type="button"
                              onClick={() => toggleItemExpanded(idx)}
                              className="h-6 w-6 rounded-md border border-[#DCE8D6] bg-[#F8FAF7] hover:bg-[#EDF4E9] text-[#2D5A27] flex items-center justify-center shrink-0 cursor-pointer"
                              title={isExpanded ? 'RECOLHER DETALHES' : 'EXPANDIR DETALHES'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                            </button>

                            {/* Badge do Item */}
                            <span className="inline-flex items-center justify-center h-6 px-2 rounded-md bg-[#EDF4E9] text-[#2D5A27] border border-[#C5DEC0] font-mono font-bold text-[11px] shrink-0">
                              ITEM {String(idx + 1).padStart(2, '0')}
                            </span>

                            {/* Quantidade */}
                            <span className="inline-flex items-center justify-center h-6 px-2 rounded-md bg-[#F0F5EE] text-[#22301E] border border-[#DCE8D6] font-mono font-bold text-[11px] shrink-0">
                              {item.quantity} {item.unit || 'UN'}
                            </span>

                            {/* Nome / Descrição Principal */}
                            <div className="min-w-0 flex-1 truncate">
                              <span
                                className="font-bold text-xs text-[#22301E] uppercase truncate"
                                title={item.itemName}
                              >
                                {item.itemName}
                              </span>
                              {item.code && (
                                <span className="ml-1.5 text-[10px] font-mono text-[#5B8C51] font-semibold uppercase">
                                  [{item.code}]
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Coluna 2: Tags de Serviço com seus Seletores Individuais de Destino */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {item.serviceTags.map((tag) => {
                              const tagScope = item.tag_scopes[tag] || item.exec_scope || 'MATRIZ'
                              const isMatriz = tagScope === 'MATRIZ'
                              const isFilial = tagScope === 'FILIAL'
                              const isAmbos = tagScope === 'AMBOS'

                              return (
                                <div
                                  key={tag}
                                  className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg border text-xs transition-colors ${
                                    isMatriz
                                      ? 'bg-[#EDF4E9] border-[#8FB887] text-[#2D5A27]'
                                      : isFilial
                                        ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                                        : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                                  }`}
                                >
                                  <Tag className="h-3 w-3 shrink-0" />
                                  <span
                                    className="font-bold text-[10.5px] uppercase truncate max-w-[180px] sm:max-w-[220px]"
                                    title={tag}
                                  >
                                    {tag}
                                  </span>

                                  {/* Seletor Individual de Destino desta Tag (MATRIZ / FILIAL / AMBOS) */}
                                  <Select
                                    value={tagScope}
                                    onValueChange={(val: ProductionExecScope) =>
                                      handleUpdateTagScope(idx, tag, val)
                                    }
                                  >
                                    <SelectTrigger
                                      aria-label={`DESTINO DA TAG ${tag}`}
                                      className={`h-6 text-[10px] font-extrabold uppercase rounded-md px-1.5 py-0 border min-w-[76px] shadow-none ${
                                        isMatriz
                                          ? 'bg-[#2D5A27] text-white border-[#2D5A27]'
                                          : isFilial
                                            ? 'bg-[#B45309] text-white border-[#B45309]'
                                            : 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                      }`}
                                    >
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[130px]">
                                      <SelectItem
                                        value="MATRIZ"
                                        className="text-xs uppercase font-bold text-[#2D5A27] py-1.5"
                                      >
                                        ● MATRIZ
                                      </SelectItem>
                                      <SelectItem
                                        value="FILIAL"
                                        className="text-xs uppercase font-bold text-[#B45309] py-1.5"
                                      >
                                        ● FILIAL
                                      </SelectItem>
                                      <SelectItem
                                        value="AMBOS"
                                        className="text-xs uppercase font-bold text-[#1D4ED8] py-1.5"
                                      >
                                        ● AMBOS
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              )
                            })}
                          </div>

                          {/* Coluna 3: Status + Botão Salvar Linha */}
                          <div className="flex items-center gap-1.5 shrink-0 self-end lg:self-center">
                            <Select
                              value={item.status}
                              onValueChange={(val: ProductionAllocationStatus) =>
                                handleUpdateItemAllocation(idx, 'status', val)
                              }
                            >
                              <SelectTrigger
                                aria-label="STATUS DO ITEM"
                                className="h-7 rounded-lg border-[#DCE8D6] bg-white text-[10px] font-bold uppercase min-w-[110px] px-2"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl border-[#DCE8D6]">
                                <SelectItem
                                  value="PENDENTE"
                                  className="text-xs uppercase py-1 text-[#92400E] font-bold"
                                >
                                  PENDENTE
                                </SelectItem>
                                <SelectItem
                                  value="EM PRODUÇÃO"
                                  className="text-xs uppercase py-1 text-[#0369A1] font-bold"
                                >
                                  EM PRODUÇÃO
                                </SelectItem>
                                <SelectItem
                                  value="PRONTA"
                                  className="text-xs uppercase py-1 text-[#15803D] font-bold"
                                >
                                  PRONTA
                                </SelectItem>
                                <SelectItem
                                  value="ENTREGUE"
                                  className="text-xs uppercase py-1 text-[#2D5A27] font-bold"
                                >
                                  ENTREGUE
                                </SelectItem>
                              </SelectContent>
                            </Select>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleSaveSingleItem(idx)}
                              disabled={savingAllocations}
                              title="SALVAR ESTE ITEM"
                              className="h-7 px-2.5 rounded-lg border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9] text-[11px] font-bold uppercase shadow-2xs inline-flex items-center gap-1"
                            >
                              <Save className="h-3 w-3 text-[#5B8C51]" />
                              SALVAR
                            </Button>
                          </div>
                        </div>

                        {/* Detalhes Expansíveis Opcionais (Recolhidos por padrão) */}
                        {isExpanded && (
                          <div className="px-3 py-2 border-t border-[#EDF4E9] bg-[#FAFDF9] space-y-2 text-xs">
                            {item.descriptionDetails && (
                              <p className="text-[11px] text-[#556350] uppercase bg-white p-2 rounded-lg border border-[#E6EFE3]">
                                <strong className="text-[#22301E]">DETALHES: </strong>
                                {item.descriptionDetails}
                              </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                              {/* Escopo Geral do Item (Atalho) */}
                              <div>
                                <label className="text-[10px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                  ESCOPO GERAL DO ITEM:
                                </label>
                                <Select
                                  value={item.exec_scope}
                                  onValueChange={(val: ProductionExecScope) =>
                                    handleUpdateItemAllocation(idx, 'exec_scope', val)
                                  }
                                >
                                  <SelectTrigger className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs font-bold uppercase">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                                    <SelectItem
                                      value="MATRIZ"
                                      className="text-xs uppercase font-bold text-[#2D5A27]"
                                    >
                                      MATRIZ
                                    </SelectItem>
                                    <SelectItem
                                      value="FILIAL"
                                      className="text-xs uppercase font-bold text-[#92400E]"
                                    >
                                      FILIAL
                                    </SelectItem>
                                    <SelectItem
                                      value="AMBOS"
                                      className="text-xs uppercase font-bold text-[#1D4ED8]"
                                    >
                                      AMBOS (NOS DOIS LUGARES)
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Unidade de Entrega */}
                              <div>
                                <label className="text-[10px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                  UNIDADE DE ENTREGA:
                                </label>
                                <Select
                                  value={item.delivery_unit || ''}
                                  onValueChange={(val) =>
                                    handleUpdateItemAllocation(idx, 'delivery_unit', val)
                                  }
                                >
                                  <SelectTrigger className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs uppercase">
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
                              </div>

                              {/* Observações Operacionais */}
                              <div>
                                <label className="text-[10px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                  OBSERVAÇÕES OPERACIONAIS:
                                </label>
                                <Input
                                  type="text"
                                  placeholder="ESPECIFICAÇÕES..."
                                  value={item.observacoes}
                                  onChange={(e) =>
                                    handleUpdateItemAllocation(idx, 'observacoes', e.target.value)
                                  }
                                  className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs uppercase px-2.5"
                                />
                              </div>

                              {/* Responsável Técnico */}
                              <div>
                                <label className="text-[10px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                  RESPONSÁVEL TÉCNICO:
                                </label>
                                <Input
                                  type="text"
                                  placeholder="RESPONSÁVEL..."
                                  value={item.responsavel}
                                  onChange={(e) =>
                                    handleUpdateItemAllocation(idx, 'responsavel', e.target.value)
                                  }
                                  className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs uppercase px-2.5"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {/* Rodapé Fixo do Modal — Compacto */}
              <div className="px-4 py-2.5 sm:px-5 sm:py-3 border-t border-[#DCE8D6] bg-white flex items-center justify-between gap-3 shrink-0">
                <div className="text-[11px] text-[#6E7A68] uppercase flex items-center gap-1.5 truncate">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                  <span className="truncate">
                    ALTERAÇÕES SALVAS FICAM DISPONÍVEIS IMEDIATAMENTE PARA AS UNIDADES OPERACIONAIS.
                  </span>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDistributionModalOpen(false)}
                    className="h-8 rounded-xl border-[#DCE8D6] uppercase text-xs px-4 font-semibold"
                  >
                    FECHAR
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveBatch}
                    disabled={savingAllocations}
                    className="h-8 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-1.5 px-5 shadow-2xs"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingAllocations ? 'SALVANDO...' : 'SALVAR TODOS (LOTE)'}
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
