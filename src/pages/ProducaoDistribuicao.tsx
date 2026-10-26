import React, { useEffect, useState, useMemo } from 'react'
import { matchesSearch } from '@/lib/formatters'
import { Link } from 'react-router-dom'
import {
  Factory,
  Search,
  CheckCircle2,
  Save,
  Layers,
  Tag,
  Paperclip,
  Download,
  ExternalLink,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth, type UserUnidade } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import {
  getServiceOrders,
  type ServiceOrderModel,
  type ServiceOrderItem,
  formatOrderOfficialNumber,
  parseOrderItems,
  parseOrderAttachments,
  downloadOrderAttachment,
} from '@/services/serviceOrders'
import type { ProposalAttachmentItem } from '@/services/serviceProposals'
import {
  getProductionUnits,
  getAllocationsByOrder,
  getAllocations,
  saveAllocationsForOrder,
  isAllocationDestinedToFilial,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
  type TagScopeMap,
  type TagStatusMap,
  type TagDeliveryMap,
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
  tag_statuses: TagStatusMap
  tag_deliveries: TagDeliveryMap
}

export default function ProducaoDistribuicao() {
  const { user } = useAuth()
  const { toast } = useToast()

  // Unidade do usuário logado: MATRIZ ou FILIAL (default MATRIZ)
  const userUnidade: UserUnidade = user?.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'
  const isUserMatriz = userUnidade === 'MATRIZ'
  const isUserFilial = userUnidade === 'FILIAL'

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [units, setUnits] = useState<ProductionUnitModel[]>([])
  const [allocations, setAllocations] = useState<ProductionAllocationModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')

  // Modal de distribuição de uma OS selecionada
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrderModel | null>(null)
  const [distributionModalOpen, setDistributionModalOpen] = useState(false)
  const [itemsAllocation, setItemsAllocation] = useState<EditableAllocationItem[]>([])
  const [originalAllocations, setOriginalAllocations] = useState<ProductionAllocationModel[]>([])
  const [loadingAllocations, setLoadingAllocations] = useState(false)
  const [savingAllocations, setSavingAllocations] = useState(false)

  // Vendedor e anexos da OS selecionada
  const [orderSeller, setOrderSeller] = useState<string>('')
  const [orderDrawingsAttachments, setOrderDrawingsAttachments] = useState<
    ProposalAttachmentItem[]
  >([])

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
      const [allOrders, allUnits, allAllocations] = await Promise.all([
        getServiceOrders(),
        getProductionUnits({ somenteAtivos: false }),
        getAllocations(),
      ])
      setOrders(allOrders)
      setUnits(allUnits)
      setAllocations(allAllocations)

      // Identifica IDs das unidades do tipo FILIAL
      const filialIds = allUnits.filter((u) => u.tipo === 'FILIAL').map((u) => u.id)

      // Identifica ordens que possuem trabalho para a FILIAL
      const filialOrderIds = new Set<string>()
      allAllocations.forEach((alloc) => {
        if (isAllocationDestinedToFilial(alloc, filialIds) && alloc.service_order) {
          filialOrderIds.add(alloc.service_order)
        }
      })

      // Base de ordens visíveis para o cálculo dos contadores
      const visibleOrdersForStats = isUserFilial
        ? allOrders.filter((o) => filialOrderIds.has(o.id))
        : allOrders

      const p = visibleOrdersForStats.filter(
        (o) =>
          o.status === 'Enviado a Produção' || o.status === 'Aberta' || o.status === 'em_aberto',
      ).length
      const ep = visibleOrdersForStats.filter((o) => o.status === 'em_producao').length
      const pr = visibleOrdersForStats.filter((o) => o.status === 'pronta').length
      const ent = visibleOrdersForStats.filter((o) => o.status === 'entregue').length

      setStats({
        total: visibleOrdersForStats.length,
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

    // Identificar Vendedor criador/responsável da OS
    const resolvedSeller = (
      order.order_responsible ||
      order.responsible ||
      order.expand?.responsible_user?.name ||
      order.expand?.responsible_user?.email ||
      'NÃO INFORMADO'
    )
      .trim()
      .toUpperCase()
    setOrderSeller(resolvedSeller)

    // Filtrar somente anexos DWG, DXF e PDF da Ordem de Serviço
    const allAttachments = parseOrderAttachments(order.attachments_data)
    const drawingsAndDocs = allAttachments.filter((att) => {
      const name = (att.name || '').trim().toLowerCase()
      return name.endsWith('.dwg') || name.endsWith('.dxf') || name.endsWith('.pdf')
    })
    setOrderDrawingsAttachments(drawingsAndDocs)

    try {
      const parsedItems = parseOrderItems(order.items)
      const existingAllocations = await getAllocationsByOrder(order.id)
      setOriginalAllocations(existingAllocations)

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

        // UNIDADE EXECUTANTE deve ser exclusivamente MATRIZ ou FILIAL; fallback para MATRIZ se vier 'AMBOS' ou indefinido
        const rawScope = existing ? existing.exec_scope : 'MATRIZ'
        const defaultScope: ProductionExecScope = rawScope === 'FILIAL' ? 'FILIAL' : 'MATRIZ'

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

        // Parse seguro de tag_statuses existente
        let parsedTagStatuses: TagStatusMap = {}
        if (existing?.tag_statuses) {
          if (typeof existing.tag_statuses === 'object') {
            parsedTagStatuses = { ...existing.tag_statuses }
          } else if (typeof existing.tag_statuses === 'string') {
            try {
              parsedTagStatuses = JSON.parse(existing.tag_statuses)
            } catch {
              parsedTagStatuses = {}
            }
          }
        }

        // Parse seguro de tag_deliveries existente
        let parsedTagDeliveries: TagDeliveryMap = {}
        if (existing?.tag_deliveries) {
          if (typeof existing.tag_deliveries === 'object') {
            parsedTagDeliveries = { ...existing.tag_deliveries }
          } else if (typeof existing.tag_deliveries === 'string') {
            try {
              parsedTagDeliveries = JSON.parse(existing.tag_deliveries)
            } catch {
              parsedTagDeliveries = {}
            }
          }
        }

        const defaultItemStatus: ProductionAllocationStatus = existing
          ? existing.status
          : 'PENDENTE'

        // Garante que cada tag do item possua destino, status e entrega definidos
        serviceTags.forEach((tag) => {
          if (!parsedTagScopes[tag]) {
            parsedTagScopes[tag] = defaultScope
          }
          if (!parsedTagStatuses[tag]) {
            parsedTagStatuses[tag] = defaultItemStatus
          }
          if (!parsedTagDeliveries[tag]) {
            parsedTagDeliveries[tag] = defaultDeliveryUnit || matrizUnit?.id || ''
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
          status: defaultItemStatus,
          observacoes: existing?.observacoes || '',
          responsavel: resolvedSeller,
          serviceTags,
          tag_scopes: parsedTagScopes,
          tag_statuses: parsedTagStatuses,
          tag_deliveries: parsedTagDeliveries,
        }
      })

      // Se a OS não tinha itens discriminados no array, cria pelo serviço geral da OS
      if (mapped.length === 0) {
        const fallbackTitle = order.service_type || order.description || 'SERVIÇO DA ORDEM'
        const defaultTag = fallbackTitle.toUpperCase().trim()
        const defaultDelivery = matrizUnit?.id || ''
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
          delivery_unit: defaultDelivery,
          status: 'PENDENTE',
          observacoes: '',
          responsavel: resolvedSeller,
          serviceTags: [defaultTag],
          tag_scopes: { [defaultTag]: 'MATRIZ' },
          tag_statuses: { [defaultTag]: 'PENDENTE' },
          tag_deliveries: { [defaultTag]: defaultDelivery },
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
    if (
      isUserFilial &&
      (field === 'exec_scope' || field === 'exec_unit' || field === 'delivery_unit')
    ) {
      toast({
        title: 'ALTERAÇÃO RESTRITA À MATRIZ',
        description: 'USUÁRIOS DA FILIAL NÃO PODEM ALTERAR DESTINOS OU UNIDADES DE ENTREGA.',
        variant: 'destructive',
      })
      return
    }

    setItemsAllocation((prev) => {
      const next = [...prev]
      const current = { ...next[index], [field]: value }

      // Se alterou o escopo executante do item, propaga para as tags do item como atalho (somente matriz)
      if (field === 'exec_scope') {
        const matrizUnit = units.find((u) => u.tipo === 'MATRIZ')
        const filialUnit = units.find((u) => u.tipo === 'FILIAL')
        if (value === 'MATRIZ' && matrizUnit) {
          current.exec_unit = matrizUnit.id
        } else if (value === 'FILIAL' && filialUnit) {
          current.exec_unit = filialUnit.id
        }

        const updatedTags: TagScopeMap = { ...current.tag_scopes }
        current.serviceTags.forEach((t) => {
          updatedTags[t] = value
        })
        current.tag_scopes = updatedTags
      }

      // Se alterou a unidade de entrega do item (atalho), propaga para todas as tags do item (somente matriz)
      if (field === 'delivery_unit') {
        const updatedDeliveries: TagDeliveryMap = { ...current.tag_deliveries }
        current.serviceTags.forEach((t) => {
          updatedDeliveries[t] = value
        })
        current.tag_deliveries = updatedDeliveries
      }

      // Se alterou o status do item (atalho):
      // Para matriz: propaga para todas as tags do item
      // Para filial: propaga apenas para as tags destinadas à filial
      if (field === 'status') {
        const updatedStatuses: TagStatusMap = { ...current.tag_statuses }
        current.serviceTags.forEach((t) => {
          if (isUserMatriz || isTagFilialTarget(current, t)) {
            updatedStatuses[t] = value
          }
        })
        current.tag_statuses = updatedStatuses
      }

      next[index] = current
      return next
    })
  }

  // Atualização individual do destino de uma tag específica dentro de um item (somente MATRIZ)
  const handleUpdateTagScope = (itemIndex: number, tag: string, scope: ProductionExecScope) => {
    if (isUserFilial) {
      toast({
        title: 'ALTERAÇÃO RESTRITA À MATRIZ',
        description: 'O DESTINO DA TAG DE PRODUÇÃO SÓ PODE SER ALTERADO PELA MATRIZ.',
        variant: 'destructive',
      })
      return
    }

    setItemsAllocation((prev) => {
      const next = [...prev]
      const current = { ...next[itemIndex] }
      const updatedMap: TagScopeMap = {
        ...current.tag_scopes,
        [tag]: scope,
      }
      current.tag_scopes = updatedMap

      // Se todas as tags forem FILIAL -> escopo geral vira FILIAL; caso contrário permanece MATRIZ
      const scopes = Object.values(updatedMap)
      const allFilial = scopes.length > 0 && scopes.every((s) => s === 'FILIAL')
      if (allFilial) {
        current.exec_scope = 'FILIAL'
        const fU = units.find((u) => u.tipo === 'FILIAL')
        if (fU) current.exec_unit = fU.id
      } else {
        current.exec_scope = 'MATRIZ'
        const mU = units.find((u) => u.tipo === 'MATRIZ')
        if (mU) current.exec_unit = mU.id
      }

      next[itemIndex] = current
      return next
    })
  }

  // Atualização individual do status de produção de uma tag específica
  const handleUpdateTagStatus = (
    itemIndex: number,
    tag: string,
    status: ProductionAllocationStatus,
  ) => {
    // Se o usuário for da filial, ele só pode alterar status de tags destinadas à filial
    const targetItem = itemsAllocation[itemIndex]
    if (isUserFilial && targetItem && !isTagFilialTarget(targetItem, tag)) {
      toast({
        title: 'TAG PERTENCE À MATRIZ',
        description: 'VOCÊ SÓ PODE ATUALIZAR O STATUS DE PRODUÇÃO DAS TAGS DESTINADAS À FILIAL.',
        variant: 'destructive',
      })
      return
    }

    setItemsAllocation((prev) => {
      const next = [...prev]
      const current = { ...next[itemIndex] }
      const updatedMap: TagStatusMap = {
        ...current.tag_statuses,
        [tag]: status,
      }
      current.tag_statuses = updatedMap

      // Calcula status global consolidado do item com base nas tags:
      // se todas ENTREGUE -> ENTREGUE
      // senão se todas PRONTA ou ENTREGUE -> PRONTA
      // senão se alguma EM PRODUÇÃO ou PRONTA -> EM PRODUÇÃO
      // senão PENDENTE
      const statuses = Object.values(updatedMap)
      if (statuses.length > 0 && statuses.every((s) => s === 'ENTREGUE')) {
        current.status = 'ENTREGUE'
      } else if (statuses.length > 0 && statuses.every((s) => s === 'PRONTA' || s === 'ENTREGUE')) {
        current.status = 'PRONTA'
      } else if (statuses.some((s) => s === 'EM PRODUÇÃO' || s === 'PRONTA' || s === 'ENTREGUE')) {
        current.status = 'EM PRODUÇÃO'
      } else {
        current.status = 'PENDENTE'
      }

      next[itemIndex] = current
      return next
    })
  }

  // Atualização individual da unidade de entrega de uma tag específica (somente MATRIZ)
  const handleUpdateTagDelivery = (itemIndex: number, tag: string, deliveryUnitId: string) => {
    if (isUserFilial) {
      toast({
        title: 'ALTERAÇÃO RESTRITA À MATRIZ',
        description: 'A UNIDADE DE ENTREGA SÓ PODE SER ALTERADA PELA MATRIZ.',
        variant: 'destructive',
      })
      return
    }

    setItemsAllocation((prev) => {
      const next = [...prev]
      const current = { ...next[itemIndex] }
      const updatedMap: TagDeliveryMap = {
        ...current.tag_deliveries,
        [tag]: deliveryUnitId,
      }
      current.tag_deliveries = updatedMap

      // Se todas as tags apontam para a mesma unidade, alinha o delivery_unit do item
      const deliveryValues = Object.values(updatedMap)
      if (deliveryValues.length > 0 && deliveryValues.every((d) => d === deliveryUnitId)) {
        current.delivery_unit = deliveryUnitId
      }

      next[itemIndex] = current
      return next
    })
  }

  const buildPayloadForItem = (it: EditableAllocationItem) => {
    // Se o usuário for MATRIZ, tem permissão plena para gravar tudo
    if (isUserMatriz) {
      return {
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
        tag_statuses: it.tag_statuses,
        tag_deliveries: it.tag_deliveries,
      }
    }

    // Se o usuário for FILIAL:
    // NÃO pode alterar destino/unidade executante/unidade de entrega (preserva do banco original)
    const original = originalAllocations.find(
      (a) =>
        (it.id && a.id === it.id) ||
        (a.service_order_item_id && a.service_order_item_id === it.service_order_item_id) ||
        (a.service_type && a.service_type.toUpperCase() === it.service_type.toUpperCase()),
    )

    // Preserva escopo, exec_unit, delivery_unit e tag_scopes/tag_deliveries originais definidos pela Matriz
    const preservedScope = original ? original.exec_scope : it.exec_scope
    const preservedExecUnit = original ? original.exec_unit : it.exec_unit
    const preservedDeliveryUnit = original ? original.delivery_unit : it.delivery_unit

    let preservedTagScopes: TagScopeMap = it.tag_scopes
    if (original?.tag_scopes) {
      if (typeof original.tag_scopes === 'object') {
        preservedTagScopes = { ...original.tag_scopes }
      } else if (typeof original.tag_scopes === 'string') {
        try {
          preservedTagScopes = JSON.parse(original.tag_scopes)
        } catch {
          preservedTagScopes = it.tag_scopes
        }
      }
    }

    let preservedTagDeliveries: TagDeliveryMap = it.tag_deliveries
    if (original?.tag_deliveries) {
      if (typeof original.tag_deliveries === 'object') {
        preservedTagDeliveries = { ...original.tag_deliveries }
      } else if (typeof original.tag_deliveries === 'string') {
        try {
          preservedTagDeliveries = JSON.parse(original.tag_deliveries)
        } catch {
          preservedTagDeliveries = it.tag_deliveries
        }
      }
    }

    // Para tag_statuses: a filial PODE atualizar o status das tags destinadas a ela
    // Mas para tags que NÃO pertencem à filial, preserva o status original da matriz
    let originalTagStatuses: TagStatusMap = {}
    if (original?.tag_statuses) {
      if (typeof original.tag_statuses === 'object') {
        originalTagStatuses = { ...original.tag_statuses }
      } else if (typeof original.tag_statuses === 'string') {
        try {
          originalTagStatuses = JSON.parse(original.tag_statuses)
        } catch {
          originalTagStatuses = {}
        }
      }
    }

    const mergedTagStatuses: TagStatusMap = { ...it.tag_statuses }
    it.serviceTags.forEach((t) => {
      if (!isTagFilialTarget(it, t) && originalTagStatuses[t]) {
        // Preserva o status definido pela matriz
        mergedTagStatuses[t] = originalTagStatuses[t]
      }
    })

    return {
      id: it.id,
      service_order_item_id: it.service_order_item_id,
      service_type: it.service_type,
      exec_scope: preservedScope,
      exec_unit: preservedExecUnit,
      delivery_unit: preservedDeliveryUnit,
      status: it.status,
      observacoes: it.observacoes,
      responsavel: it.responsavel,
      tag_scopes: preservedTagScopes,
      tag_statuses: mergedTagStatuses,
      tag_deliveries: preservedTagDeliveries,
    }
  }

  const handleSaveBatch = async () => {
    if (!selectedOrder) return

    try {
      setSavingAllocations(true)
      // Se for usuário FILIAL, salva apenas os itens destinados à filial (ou todos com os destinos protegidos)
      const itemsToSave = isUserFilial
        ? itemsAllocation.filter((it) => shouldDisplayItem(it))
        : itemsAllocation

      const payloads = itemsToSave.map(buildPayloadForItem)

      const saved = await saveAllocationsForOrder(selectedOrder.id, payloads)

      // Atualiza IDs no estado local
      setItemsAllocation((prev) =>
        prev.map((it) => {
          const matchSaved = saved.find(
            (s) =>
              (it.id && s.id === it.id) ||
              (it.service_order_item_id && s.service_order_item_id === it.service_order_item_id),
          )
          return matchSaved ? { ...it, id: matchSaved.id } : it
        }),
      )

      toast({
        title: isUserFilial ? 'STATUS DE PRODUÇÃO ATUALIZADOS' : 'DISTRIBUIÇÃO SALVA PELA MATRIZ',
        description: isUserFilial
          ? `STATUS DAS TAGS DA FILIAL NA OS ${formatOrderOfficialNumber(
              selectedOrder.number,
              selectedOrder.order_seq,
              selectedOrder.order_year,
            )} ATUALIZADOS COM SUCESSO.`
          : `ROTEIRIZAÇÃO DA OS ${formatOrderOfficialNumber(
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
      const payload = buildPayloadForItem(it)
      const saved = await saveAllocationsForOrder(selectedOrder.id, [payload])

      if (saved && saved[0]) {
        setItemsAllocation((prev) => {
          const next = [...prev]
          next[idx] = { ...next[idx], id: saved[0].id }
          return next
        })
      }

      toast({
        title: 'ITEM SALVO COM SUCESSO',
        description: isUserFilial
          ? `STATUS DE PRODUÇÃO DAS TAGS DA FILIAL DO ITEM ${String(idx + 1).padStart(2, '0')} ATUALIZADOS COM SUCESSO.`
          : `DESTINOS, STATUS E UNIDADES DE ENTREGA DAS TAGS DO ITEM ${String(idx + 1).padStart(2, '0')} GRAVADOS COM SUCESSO.`,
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
    // Lista de IDs das unidades do tipo FILIAL
    const filialIds = units.filter((u) => u.tipo === 'FILIAL').map((u) => u.id)

    // Mapa de ordens destinadas à FILIAL (pelo menos uma alocação ou tag filial)
    const filialOrderIds = new Set<string>()
    allocations.forEach((alloc) => {
      if (isAllocationDestinedToFilial(alloc, filialIds) && alloc.service_order) {
        filialOrderIds.add(alloc.service_order)
      }
    })

    return orders.filter((o) => {
      // Regra 2: Usuário da FILIAL vê APENAS ordens com trabalho destinado à FILIAL
      if (isUserFilial && !filialOrderIds.has(o.id)) {
        return false
      }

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
  }, [orders, allocations, units, isUserFilial, statusFilter, searchTerm])

  // IDs das unidades operacionais do tipo FILIAL
  const filialUnitIds = useMemo(() => {
    return units.filter((u) => u.tipo === 'FILIAL').map((u) => u.id)
  }, [units])

  // Helper para verificar se uma tag específica está destinada à FILIAL
  const isTagFilialTarget = (item: EditableAllocationItem, tag: string): boolean => {
    const scope = item.tag_scopes?.[tag] || item.exec_scope || 'MATRIZ'
    if (scope === 'FILIAL' || scope === 'AMBOS') return true
    const delivery = item.tag_deliveries?.[tag]
    if (delivery && filialUnitIds.includes(delivery)) return true
    return false
  }

  // Helper para verificar se um item inteiro deve ser exibido para o usuário
  const shouldDisplayItem = (item: EditableAllocationItem): boolean => {
    if (isUserMatriz) return true
    // Para usuário FILIAL:
    if (item.exec_scope === 'FILIAL' || item.exec_scope === 'AMBOS') return true
    if (item.exec_unit && filialUnitIds.includes(item.exec_unit)) return true
    if (item.delivery_unit && filialUnitIds.includes(item.delivery_unit)) return true
    if (item.serviceTags && item.serviceTags.length > 0) {
      return item.serviceTags.some((tag) => isTagFilialTarget(item, tag))
    }
    return false
  }

  return (
    <div className="space-y-3 p-2.5 sm:p-4 max-w-7xl mx-auto">
      {/* Cabeçalho da página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-[#DCE8D6] pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#5B8C51]" />
            <h1 className="text-base sm:text-lg font-serif italic font-bold text-[#22301E] uppercase">
              PRODUÇÃO — DISTRIBUIÇÃO DE SERVIÇOS
            </h1>
          </div>
          <p className="text-[11px] text-[#6E7A68] uppercase mt-0.5">
            DISTRIBUIÇÃO CENTRALIZADA DEFINIDA PELA MATRIZ POR TAG DE SERVIÇO (MATRIZ / FILIAL)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Badge indicando a Unidade do Usuário Logado */}
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold uppercase shadow-2xs ${
              isUserFilial
                ? 'bg-[#B45309] text-white border border-[#92400E]'
                : 'bg-[#2D5A27] text-white border border-[#1E3E1A]'
            }`}
          >
            <Factory className="h-3.5 w-3.5" />
            UNIDADE: {userUnidade}
            {isUserFilial ? ' (VISÃO FILIAL)' : ' (VISÃO COMPLETA)'}
          </span>

          <Link to="/producao/unidades">
            <Button
              type="button"
              variant="outline"
              className="h-8 px-3 rounded-lg border-[#8FB887] text-[#2D5A27] text-xs font-semibold uppercase flex items-center gap-1.5 shadow-2xs"
            >
              <Factory className="h-3.5 w-3.5 text-[#5B8C51]" />
              UNIDADES OPERACIONAIS
            </Button>
          </Link>
        </div>
      </div>

      {/* Painel Resumo no Topo — Compacto */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-2.5 rounded-xl bg-white border border-[#DCE8D6] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#6E7A68] uppercase">TOTAL DE ORDENS</p>
          <p className="text-lg font-serif italic font-bold text-[#22301E]">{stats.total}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#B45309] uppercase">
            PENDENTES / ENV. PRODUÇÃO
          </p>
          <p className="text-lg font-serif italic font-bold text-[#92400E]">{stats.pendentes}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#0369A1] uppercase">EM PRODUÇÃO</p>
          <p className="text-lg font-serif italic font-bold text-[#0284C7]">{stats.emProducao}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-[#15803D] uppercase">PRONTAS / ENTREGUES</p>
          <p className="text-lg font-serif italic font-bold text-[#16A34A]">
            {stats.prontas + stats.entregues}
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8FB887]" />
          <Input
            type="text"
            placeholder="BUSCAR POR N.º DA OS, CLIENTE OU TIPO DE SERVIÇO..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-8 pl-8 pr-3 rounded-lg border-[#DCE8D6] bg-white text-xs uppercase"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs font-semibold uppercase min-w-[160px]">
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
      <div className="bg-white rounded-xl border border-[#DCE8D6] overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-8 text-center text-xs font-mono text-[#6E7A68] uppercase">
            CARREGANDO ORDENS DE SERVIÇO...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6E7A68] uppercase">
            NENHUMA ORDEM DE SERVIÇO ENCONTRADA.
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[130px]">N.º DA OS</th>
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[240px]">CLIENTE</th>
                  <th className="py-2.5 px-3 font-semibold uppercase min-w-[90px]">DATA</th>
                  <th className="py-2.5 px-3 font-semibold uppercase min-w-[110px]">STATUS OS</th>
                  <th className="py-2.5 px-3 font-semibold uppercase min-w-[120px]">
                    PRAZO ENTREGA
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right uppercase min-w-[110px]">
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
                      <td className="py-2 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-[#3F6B37] bg-[#EDF4E9] px-2 py-0.5 rounded-md border border-[#DCE8D6] uppercase">
                          {offNum}
                        </span>
                      </td>

                      <td className="py-2 px-4">
                        <span className="font-bold text-[#22301E] uppercase break-words block max-w-md">
                          {ord.expand?.client?.name || 'CLIENTE NÃO INFORMADO'}
                        </span>
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap font-mono text-[11px] text-[#556350]">
                        {formatDate2Digits(ord.issue_date || (ord as any).created)}
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap">
                        <Badge className="font-bold text-[10px] uppercase bg-[#EDF4E9] text-[#2D5A27] border-[#8FB887] border px-2 py-0.5">
                          {ord.status?.toUpperCase() || 'ABERTA'}
                        </Badge>
                      </td>

                      <td className="py-2 px-3 whitespace-nowrap text-[#556350] uppercase text-[11px]">
                        {ord.execution_deadline || 'A COMBINAR'}
                      </td>

                      <td
                        className="py-2 px-4 text-right whitespace-nowrap"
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

      {/* MODAL DE DISTRIBUIÇÃO — CAIXA AUTO-AJUSTÁVEL AO CONTEÚDO E LARGURA DISPONÍVEL (SEM LARGURA FIXA QUE ESTOURA NEM ESPAÇO MORTO) */}
      <Dialog open={distributionModalOpen} onOpenChange={setDistributionModalOpen}>
        <DialogContent className="w-[98vw] max-w-[96vw] xl:max-w-7xl max-h-[92vh] rounded-2xl border-[#DCE8D6] p-0 flex flex-col bg-[#FBFDFB] shadow-2xl overflow-hidden focus:outline-none my-auto">
          {selectedOrder && (
            <div className="flex flex-col max-h-[92vh] overflow-hidden">
              {/* Cabeçalho Compacto do Modal com padding à direita para não sobrepor o botão X nativo */}
              <div className="px-4 py-2.5 sm:px-5 sm:py-2.5 pr-14 border-b border-[#DCE8D6] bg-white shrink-0">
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
                    <Badge
                      className={`font-bold uppercase text-[10px] px-2.5 py-0.5 shadow-2xs ${
                        isUserFilial
                          ? 'bg-[#B45309] text-white border border-[#92400E]'
                          : 'bg-[#2D5A27] text-white border border-[#1E3E1A]'
                      }`}
                    >
                      {isUserFilial ? 'VISÃO FILIAL — STATUS DE PRODUÇÃO' : 'DEFINIÇÃO PELA MATRIZ'}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-[#8FB887] text-[#2D5A27] font-mono text-[10px] px-2 py-0.5 uppercase"
                    >
                      {itemsAllocation.filter((it) => shouldDisplayItem(it)).length}{' '}
                      {itemsAllocation.filter((it) => shouldDisplayItem(it)).length === 1
                        ? 'ITEM'
                        : 'ITENS'}
                    </Badge>
                  </div>
                </div>

                {/* Subtítulo / Instrução */}
                <DialogDescription className="text-xs text-[#2D5A27] bg-[#EDF4E9] border border-[#C5DEC0] rounded-lg px-3 py-1.5 mt-2 flex items-center justify-between gap-2 uppercase">
                  <span>
                    {isUserFilial
                      ? 'VISUALIZAÇÃO DE SERVIÇOS DESTINADOS À FILIAL. DESTINOS DEFINIDOS PELA MATRIZ FICAM BLOQUEADOS. ATUALIZE O STATUS DA PRODUÇÃO DAS SUAS TAGS.'
                      : 'DEFINA O DESTINO (MATRIZ / FILIAL / AMBOS) DE CADA SERVIÇO E ITEM DA OS. CADA LINHA PODE SER SALVA INDIVIDUALMENTE OU EM LOTE.'}
                  </span>
                  <span className="text-[10px] text-[#556350] font-mono shrink-0 hidden md:inline">
                    {isUserFilial ? 'PRODUÇÃO FILIAL' : 'DISTRIBUIÇÃO MATRIZ'}
                  </span>
                </DialogDescription>
              </div>

              {/* Corpo com Tabela Larga Expandida e Rolagem Vertical Interna */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto p-3 sm:p-4 bg-[#F6FAF4]/40">
                {loadingAllocations ? (
                  <div className="p-8 text-center text-xs font-mono text-[#6E7A68] uppercase bg-white rounded-xl border border-[#DCE8D6]">
                    CARREGANDO ITENS DA ORDEM...
                  </div>
                ) : itemsAllocation.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#6E7A68] uppercase bg-white rounded-xl border border-[#DCE8D6]">
                    NENHUM ITEM ENCONTRADO NESTA ORDEM DE SERVIÇO.
                  </div>
                ) : (
                  <div className="border border-[#DCE8D6] rounded-xl overflow-hidden shadow-2xs bg-white">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[1240px] text-left text-xs">
                        <thead>
                          <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68] font-semibold uppercase">
                            <th className="py-2.5 px-2.5 text-center w-12">#</th>
                            <th className="py-2.5 px-2.5 text-center w-24">QUANTIDADE</th>
                            <th className="py-2.5 px-3 min-w-[340px]">
                              DESCRIÇÃO DO ITEM / SERVIÇO
                            </th>
                            <th className="py-2.5 px-3 min-w-[360px]">
                              DESTINO POR SERVIÇO (TAGS)
                            </th>
                            <th className="py-2.5 px-2.5 text-center min-w-[150px]">
                              UNIDADE EXECUTANTE
                            </th>
                            <th className="py-2.5 px-2.5 text-center min-w-[140px]">
                              STATUS DA PRODUÇÃO
                            </th>
                            <th className="py-2.5 px-2.5 text-center min-w-[155px]">
                              UNIDADE DE ENTREGA
                            </th>
                            <th className="py-2.5 px-3 text-center min-w-[100px]">AÇÕES</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EDF4E9]">
                          {itemsAllocation.map((item, idx) => {
                            // Regra 2: Usuário da FILIAL vê apenas itens destinados à filial
                            if (!shouldDisplayItem(item)) {
                              return null
                            }

                            return (
                              <tr
                                key={item.service_order_item_id || idx}
                                className="hover:bg-[#FAFDF9] transition-colors align-top"
                              >
                                {/* Número do Item */}
                                <td className="py-2 px-2.5 text-center font-mono font-bold text-xs text-[#3F6B37]">
                                  <span className="inline-flex items-center justify-center h-7 px-2 rounded-md bg-[#EDF4E9] border border-[#C5DEC0]">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                </td>

                                {/* Quantidade */}
                                <td className="py-2 px-2.5 text-center font-mono font-bold text-xs text-[#22301E]">
                                  <span className="inline-flex items-center justify-center h-7 px-2 rounded-md bg-[#F0F5EE] border border-[#DCE8D6]">
                                    {item.quantity} {item.unit || 'UN'}
                                  </span>
                                </td>

                                {/* Descrição do Item / Serviço (Completa, break-words, sem truncate) */}
                                <td className="py-2 px-3 min-w-[300px]">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-xs text-[#22301E] uppercase break-words">
                                        {item.itemName}
                                      </span>
                                      {item.code && (
                                        <span className="text-[10px] font-mono text-[#5B8C51] font-semibold uppercase bg-[#EDF4E9] px-1.5 py-0.5 rounded border border-[#C5DEC0]">
                                          [{item.code}]
                                        </span>
                                      )}
                                    </div>

                                    {item.descriptionDetails && (
                                      <p className="text-[11px] text-[#556350] uppercase break-words whitespace-normal leading-relaxed bg-[#F8FAF7] p-1.5 rounded-md border border-[#E6EFE3]">
                                        {item.descriptionDetails}
                                      </p>
                                    )}

                                    {/* Vendedor criador da OS (Substitui Responsável Técnico) */}
                                    <div className="pt-0.5">
                                      <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                        VENDEDOR:
                                      </label>
                                      <div className="h-7 px-2.5 rounded-md bg-[#EDF4E9]/60 border border-[#C5DEC0] text-[#22301E] font-bold text-[11px] uppercase flex items-center select-none shadow-2xs">
                                        {orderSeller || item.responsavel || 'NÃO INFORMADO'}
                                      </div>
                                    </div>

                                    {/* Campo OBSERVAÇÕES na parte inferior com área aumentada */}
                                    <div className="pt-1">
                                      <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                        OBSERVAÇÕES DA PRODUÇÃO:
                                      </label>
                                      <Textarea
                                        rows={3}
                                        placeholder="OBSERVAÇÕES DO ITEM..."
                                        value={item.observacoes}
                                        onChange={(e) =>
                                          handleUpdateItemAllocation(
                                            idx,
                                            'observacoes',
                                            e.target.value,
                                          )
                                        }
                                        className="w-full min-h-[72px] text-xs uppercase rounded-lg border-[#DCE8D6] bg-white p-2 leading-relaxed focus-visible:ring-1 focus-visible:ring-[#5B8C51]"
                                      />
                                    </div>
                                  </div>
                                </td>

                                {/* Destino Individual por Tag de Serviço — Bloco individual com Destino, Status e Unidade de Entrega por Tag */}
                                <td className="py-2 px-3 min-w-[360px]">
                                  <div className="flex flex-col gap-2">
                                    {item.serviceTags.map((tag) => {
                                      const tagScope =
                                        item.tag_scopes[tag] || item.exec_scope || 'MATRIZ'
                                      const tagStatus: ProductionAllocationStatus =
                                        item.tag_statuses?.[tag] || item.status || 'PENDENTE'
                                      const tagDelivery =
                                        item.tag_deliveries?.[tag] || item.delivery_unit || ''

                                      const isMatriz = tagScope === 'MATRIZ'
                                      const isFilial = tagScope === 'FILIAL'

                                      const isStatusPendente = tagStatus === 'PENDENTE'
                                      const isStatusEmProducao = tagStatus === 'EM PRODUÇÃO'
                                      const isStatusPronta = tagStatus === 'PRONTA'
                                      const isStatusEntregue = tagStatus === 'ENTREGUE'

                                      const tagIsFilialTarget = isTagFilialTarget(item, tag)

                                      // Se usuário for FILIAL, destacamos visualmente a tag dele e indicamos as tags da matriz
                                      return (
                                        <div
                                          key={tag}
                                          className={`flex flex-col gap-1.5 p-2 rounded-lg border text-xs shadow-2xs transition-colors ${
                                            isUserFilial && tagIsFilialTarget
                                              ? 'bg-[#FFFDF5] border-[#B45309] ring-1 ring-[#B45309]/30'
                                              : isMatriz
                                                ? 'bg-[#F4F9F2] border-[#8FB887]'
                                                : isFilial
                                                  ? 'bg-[#FFFDF5] border-[#FDE68A]'
                                                  : 'bg-[#F4F8FF] border-[#BFDBFE]'
                                          }`}
                                        >
                                          {/* Nome da Tag com ícone, tipografia reduzida e quebra segura de texto para caber inteiro no balão */}
                                          <div className="flex items-start justify-between gap-1.5 min-w-0 w-full">
                                            <div className="flex items-start gap-1.5 min-w-0 flex-1">
                                              <Tag className="h-3 w-3 shrink-0 mt-0.5 text-[#5B8C51]" />
                                              <span
                                                className="font-bold text-[10px] uppercase break-words leading-tight text-[#22301E] flex-1 min-w-0"
                                                title={tag}
                                              >
                                                {tag}
                                              </span>
                                            </div>
                                            {isUserFilial && (
                                              <Badge
                                                className={`text-[8px] font-bold uppercase px-1.5 py-0 h-4 shrink-0 ${
                                                  tagIsFilialTarget
                                                    ? 'bg-[#B45309] text-white border border-[#92400E]'
                                                    : 'bg-gray-100 text-gray-600 border border-gray-300'
                                                }`}
                                              >
                                                {tagIsFilialTarget ? 'SUA UNIDADE' : 'MATRIZ'}
                                              </Badge>
                                            )}
                                          </div>

                                          {/* Controles individuais da Tag: DESTINO, STATUS e ENTREGA padronizados em grade com mesma largura e rótulos alinhados */}
                                          <div className="space-y-1.5 pt-1.5 border-t border-black/5">
                                            {/* 1. Destino do Serviço (DESABILITADO PARA USUÁRIO DA FILIAL) */}
                                            <div className="grid grid-cols-[105px_1fr] items-center gap-2">
                                              <span className="text-[9px] font-bold uppercase text-[#6E7A68] truncate">
                                                DESTINO:
                                              </span>
                                              <Select
                                                value={tagScope}
                                                disabled={isUserFilial}
                                                onValueChange={(val: ProductionExecScope) =>
                                                  handleUpdateTagScope(idx, tag, val)
                                                }
                                              >
                                                <SelectTrigger
                                                  aria-label={`DESTINO DA TAG ${tag}`}
                                                  disabled={isUserFilial}
                                                  className={`h-7 w-full text-[9px] font-bold uppercase rounded-md px-2 py-0 border shadow-2xs ${
                                                    isUserFilial
                                                      ? 'opacity-80 cursor-not-allowed '
                                                      : ''
                                                  }${
                                                    isMatriz
                                                      ? 'bg-[#2D5A27] text-white border-[#2D5A27] hover:bg-[#23471f]'
                                                      : isFilial
                                                        ? 'bg-[#B45309] text-white border-[#B45309] hover:bg-[#92400e]'
                                                        : 'bg-[#1D4ED8] text-white border-[#1D4ED8] hover:bg-[#1e40af]'
                                                  }`}
                                                >
                                                  <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[140px] z-50">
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

                                            {/* 2. Status de Produção da Tag (EDITÁVEL PARA TAGS DA FILIAL) */}
                                            <div className="grid grid-cols-[105px_1fr] items-center gap-2">
                                              <span className="text-[9px] font-bold uppercase text-[#6E7A68] truncate">
                                                STATUS PRODUÇÃO:
                                              </span>
                                              <Select
                                                value={tagStatus}
                                                disabled={isUserFilial && !tagIsFilialTarget}
                                                onValueChange={(val: ProductionAllocationStatus) =>
                                                  handleUpdateTagStatus(idx, tag, val)
                                                }
                                              >
                                                <SelectTrigger
                                                  aria-label={`STATUS DA TAG ${tag}`}
                                                  disabled={isUserFilial && !tagIsFilialTarget}
                                                  className={`h-7 w-full text-[9px] font-bold uppercase rounded-md px-2 py-0 border shadow-2xs ${
                                                    isUserFilial && !tagIsFilialTarget
                                                      ? 'opacity-80 cursor-not-allowed '
                                                      : ''
                                                  }${
                                                    isStatusPendente
                                                      ? 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A] hover:bg-[#FDE68A]'
                                                      : isStatusEmProducao
                                                        ? 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD] hover:bg-[#BAE6FD]'
                                                        : isStatusPronta
                                                          ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC] hover:bg-[#86EFAC]'
                                                          : isStatusEntregue
                                                            ? 'bg-[#2D5A27] text-white border-[#2D5A27] hover:bg-[#23471f]'
                                                            : 'bg-white text-[#22301E] border-[#DCE8D6]'
                                                  }`}
                                                >
                                                  <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[145px] z-50">
                                                  <SelectItem
                                                    value="PENDENTE"
                                                    className="text-xs uppercase font-bold text-[#92400E] py-1.5"
                                                  >
                                                    ● PENDENTE
                                                  </SelectItem>
                                                  <SelectItem
                                                    value="EM PRODUÇÃO"
                                                    className="text-xs uppercase font-bold text-[#0369A1] py-1.5"
                                                  >
                                                    ● EM PRODUÇÃO
                                                  </SelectItem>
                                                  <SelectItem
                                                    value="PRONTA"
                                                    className="text-xs uppercase font-bold text-[#15803D] py-1.5"
                                                  >
                                                    ● PRONTA
                                                  </SelectItem>
                                                  <SelectItem
                                                    value="ENTREGUE"
                                                    className="text-xs uppercase font-bold text-[#2D5A27] py-1.5"
                                                  >
                                                    ● ENTREGUE
                                                  </SelectItem>
                                                </SelectContent>
                                              </Select>
                                            </div>

                                            {/* 3. Unidade de Entrega da Tag (DESABILITADO PARA USUÁRIO DA FILIAL) */}
                                            <div className="grid grid-cols-[105px_1fr] items-center gap-2">
                                              <span className="text-[9px] font-bold uppercase text-[#6E7A68] truncate">
                                                ENTREGA:
                                              </span>
                                              <Select
                                                value={tagDelivery}
                                                disabled={isUserFilial}
                                                onValueChange={(val: string) =>
                                                  handleUpdateTagDelivery(idx, tag, val)
                                                }
                                              >
                                                <SelectTrigger
                                                  aria-label={`UNIDADE DE ENTREGA DA TAG ${tag}`}
                                                  disabled={isUserFilial}
                                                  className={`h-7 w-full text-[9px] font-bold uppercase rounded-md px-2 py-0 border bg-white text-[#22301E] border-[#DCE8D6] shadow-2xs truncate ${
                                                    isUserFilial
                                                      ? 'opacity-80 cursor-not-allowed bg-gray-50'
                                                      : ''
                                                  }`}
                                                >
                                                  <SelectValue placeholder="SELECIONE..." />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[150px] z-50">
                                                  {units.map((u) => (
                                                    <SelectItem
                                                      key={u.id}
                                                      value={u.id}
                                                      className="text-xs uppercase font-medium py-1"
                                                    >
                                                      {u.nome} ({u.tipo})
                                                    </SelectItem>
                                                  ))}
                                                </SelectContent>
                                              </Select>
                                            </div>
                                          </div>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </td>

                                {/* UNIDADE EXECUTANTE (DESABILITADO PARA USUÁRIO DA FILIAL) */}
                                <td className="py-2 px-2.5 text-center">
                                  {(() => {
                                    const safeScope: 'MATRIZ' | 'FILIAL' =
                                      item.exec_scope === 'FILIAL' ? 'FILIAL' : 'MATRIZ'
                                    return (
                                      <Select
                                        value={safeScope}
                                        disabled={isUserFilial}
                                        onValueChange={(val: 'MATRIZ' | 'FILIAL') =>
                                          handleUpdateItemAllocation(idx, 'exec_scope', val)
                                        }
                                      >
                                        <SelectTrigger
                                          aria-label="UNIDADE EXECUTANTE"
                                          disabled={isUserFilial}
                                          className={`h-7 text-[10px] font-bold uppercase rounded-md px-2 py-0 border w-full max-w-[130px] mx-auto shrink-0 shadow-2xs truncate ${
                                            isUserFilial ? 'opacity-80 cursor-not-allowed ' : ''
                                          }${
                                            safeScope === 'MATRIZ'
                                              ? 'bg-[#2D5A27] text-white border-[#2D5A27] hover:bg-[#23471f]'
                                              : 'bg-[#B45309] text-white border-[#B45309] hover:bg-[#92400e]'
                                          }`}
                                        >
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[135px] z-50">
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
                                        </SelectContent>
                                      </Select>
                                    )
                                  })()}
                                </td>

                                {/* STATUS DA PRODUÇÃO (Posicionado ANTES da Unidade de Entrega conforme item 3) */}
                                <td className="py-2 px-2.5 text-center">
                                  <Select
                                    value={item.status}
                                    onValueChange={(val: ProductionAllocationStatus) =>
                                      handleUpdateItemAllocation(idx, 'status', val)
                                    }
                                  >
                                    <SelectTrigger className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs font-bold uppercase min-w-[125px] mx-auto shadow-2xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-[#DCE8D6] z-50">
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
                                </td>

                                {/* UNIDADE DE ENTREGA (DESABILITADO PARA USUÁRIO DA FILIAL) */}
                                <td className="py-2 px-2.5 text-center">
                                  <Select
                                    value={item.delivery_unit || ''}
                                    disabled={isUserFilial}
                                    onValueChange={(val) =>
                                      handleUpdateItemAllocation(idx, 'delivery_unit', val)
                                    }
                                  >
                                    <SelectTrigger
                                      disabled={isUserFilial}
                                      className={`h-8 rounded-lg border-[#DCE8D6] bg-white text-xs uppercase min-w-[135px] mx-auto shadow-2xs ${
                                        isUserFilial
                                          ? 'opacity-80 cursor-not-allowed bg-gray-50'
                                          : ''
                                      }`}
                                    >
                                      <SelectValue placeholder="SELECIONE..." />
                                    </SelectTrigger>
                                    <SelectContent className="rounded-xl border-[#DCE8D6] z-50">
                                      {units.map((u) => (
                                        <SelectItem
                                          key={u.id}
                                          value={u.id}
                                          className="text-xs uppercase font-medium"
                                        >
                                          {u.nome} ({u.tipo})
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </td>

                                {/* Ações / Salvar Linha Individual */}
                                <td className="py-2 px-3 text-center">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleSaveSingleItem(idx)}
                                    disabled={savingAllocations}
                                    title="SALVAR ESTE ITEM"
                                    className="h-8 px-2.5 rounded-lg border-[#8FB887] text-[#2D5A27] hover:bg-[#EDF4E9] text-xs font-bold uppercase shadow-2xs inline-flex items-center gap-1"
                                  >
                                    <Save className="h-3.5 w-3.5 text-[#5B8C51]" />
                                    SALVAR
                                  </Button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Bloco dedicado: ANEXOS DA ORDEM DE SERVIÇO (DWG / DXF / PDF) */}
                <div className="mt-3.5 bg-white border border-[#DCE8D6] rounded-xl p-3 sm:p-4 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#EDF4E9]">
                    <div className="flex items-center gap-2">
                      <Paperclip className="h-4 w-4 text-[#5B8C51]" />
                      <h3 className="font-bold text-xs text-[#22301E] uppercase">
                        ANEXOS DA OS (DESENHOS E DOCUMENTOS — DWG, DXF, PDF)
                      </h3>
                    </div>
                    <Badge
                      variant="outline"
                      className="border-[#8FB887] text-[#2D5A27] font-mono text-[10px] px-2 py-0.5 uppercase"
                    >
                      {orderDrawingsAttachments.length}{' '}
                      {orderDrawingsAttachments.length === 1 ? 'ARQUIVO' : 'ARQUIVOS'}
                    </Badge>
                  </div>

                  <div className="pt-2.5">
                    {orderDrawingsAttachments.length === 0 ? (
                      <p className="text-[11px] text-[#6E7A68] italic uppercase py-1">
                        NENHUM DESENHO OU DOCUMENTO NOS FORMATOS DWG, DXF OU PDF ANEXADO NESTA ORDEM
                        DE SERVIÇO.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {orderDrawingsAttachments.map((att, attIdx) => {
                          const fileExt = (att.name.split('.').pop() || '').toUpperCase()
                          const hasDirectUrl = Boolean(
                            att.file_data &&
                            (att.file_data.startsWith('http://') ||
                              att.file_data.startsWith('https://') ||
                              att.file_data.startsWith('blob:') ||
                              att.file_data.startsWith('data:')),
                          )

                          return (
                            <div
                              key={att.id || `att-${attIdx}`}
                              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6] text-xs hover:border-[#8FB887] transition-colors"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <FileText className="h-4 w-4 text-[#5B8C51] shrink-0" />
                                <div className="min-w-0">
                                  <p
                                    className="font-mono text-[11px] font-bold text-[#22301E] uppercase truncate"
                                    title={att.name}
                                  >
                                    {att.name}
                                  </p>
                                  <span className="text-[9px] font-mono text-[#6E7A68] uppercase">
                                    FORMATO: {fileExt || 'DESCONHECIDO'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {hasDirectUrl && (
                                  <a
                                    href={att.file_data}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#3F6B37] hover:text-[#2E5028] hover:bg-[#EDF4E9] p-1 rounded-md transition-colors inline-flex items-center justify-center"
                                    title="ABRIR EM NOVA ABA"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => downloadOrderAttachment(att)}
                                  className="text-[#3F6B37] hover:text-[#2E5028] hover:bg-[#EDF4E9] p-1 rounded-md transition-colors inline-flex items-center justify-center"
                                  title="BAIXAR ARQUIVO"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Rodapé Fixo do Modal — Compacto */}
              <div className="px-4 py-2 sm:px-5 sm:py-2.5 border-t border-[#DCE8D6] bg-white flex items-center justify-between gap-3 shrink-0">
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
                    className="h-8 rounded-lg border-[#DCE8D6] uppercase text-xs px-3.5 font-semibold"
                  >
                    FECHAR
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSaveBatch}
                    disabled={savingAllocations}
                    className="h-8 rounded-lg bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-1.5 px-4 shadow-2xs"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingAllocations
                      ? 'SALVANDO...'
                      : isUserFilial
                        ? 'SALVAR STATUS (LOTE)'
                        : 'SALVAR TODOS (LOTE)'}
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
