import React, { useEffect, useRef, useState, useMemo } from 'react'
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
  ImageIcon,
  Truck,
  User,
  Printer,
  Calendar,
  Loader2,
  ShieldCheck,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { SimplePdfDocument, loadImageAsRgbBytes } from '@/lib/simplePdfEngine'
import { wrapPdfText } from '@/lib/pdfTextWrap'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import { Button } from '@/components/ui/button'
import { ModuleHeader } from '@/components/ModuleHeader'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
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
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ImportDataModal } from '@/components/ImportDataModal'
import type { ExportColumn, ImportColumnDefinition } from '@/lib/exportUtils'
import { useRealtime } from '@/hooks/use-realtime'
import {
  getServiceOrders,
  getServiceOrderById,
  getOrderAttachmentRecordRef,
  type ServiceOrderModel,
  type ServiceOrderItem,
  formatOrderOfficialNumber,
  parseOrderItems,
  parseOrderAttachments,
  downloadOrderAttachment,
} from '@/services/serviceOrders'
import type { ProposalAttachmentItem } from '@/services/serviceProposals'
import { resolveOrderAttachmentBlock } from '@/lib/orderAttachmentBlocks'
import {
  getProductionUnits,
  getAllocationsByOrder,
  getAllocations,
  saveAllocationsForOrder,
  syncServiceOrderStatusFromAllocations,
  syncServiceOrdersStatusesFromAllocations,
  PRODUCTION_ALLOCATION_STATUSES_MATRIZ,
  PRODUCTION_ALLOCATION_STATUSES_FILIAL,
  type ProductionUnitModel,
  type ProductionAllocationModel,
  type ProductionExecScope,
  type ProductionAllocationStatus,
  type TagScopeMap,
  type TagStatusMap,
  type TagDeliveryMap,
  type RetiradaModo,
  type RetiradaTipo,
} from '@/services/production'
import { updateAllocation } from '@/services/production'
import { getCollaborators, type SellerModel } from '@/services/sellers'
import { hasEntregaAutorizada, type EntregaAutorizacao } from '@/lib/osItemWithdrawal'
import { getProductionTypes, type ProductionTypeModel } from '@/services/productionTypes'
import { formatDate2Digits, parseFlexibleDateToISO } from '@/lib/formatters'
import {
  EXECUTION_READY_LABEL,
  FINALIZED_TAG_STATUSES,
  isExecutionUnitReady,
  summarizeOrderAllocationRows,
  summarizeExecutionEntries,
  collectOrderExecutionEntries,
  toUnifiedOrderStatus,
  isDistributionExcludedOrderStatus,
  getUnifiedOrderStatusLabel,
  type UnifiedOrderStatus,
  type ExecutionUnitSummary,
  type ExecutionUnitEntry,
} from '@/lib/executionUnitStatus'
import { ExecutionUnitStatusBadges } from '@/components/ExecutionUnitStatusBadges'
import { OrderStatusQuickChange } from '@/components/OrderStatusQuickChange'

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
  motivo_retrabalho?: string
  retirada?: RetiradaModo | string
  data_finalizacao?: string
  portador_nome?: string
  portador_cpf?: string
  portador_placa?: string
  portador_qtd_pecas?: string
  retirada_tipo?: RetiradaTipo | string
  retirada_parcial_info?: string
  // [0.0.1320] RESP. PELA RETIRADA — nome do colaborador (opcional, '' = sem seleção)
  resp_retirada?: string
  // [0.0.1318] FATIA B parte 2 — autorização de entrega por item (espelho do
  // campo JSON entrega_autorizacao da alocação em production_allocations;
  // normalizado para objeto ao ler — ver normalizeEntregaAutorizacao)
  entrega_autorizacao?: EntregaAutorizacao | string
}

/**
 * [0.0.1318] FATIA B parte 2 — normaliza o valor cru do campo JSON
 * entrega_autorizacao do banco (objeto ou string JSON legada) para o objeto
 * EntregaAutorizacao. String vazia/inválida => undefined (sem autorização).
 */
export function normalizeEntregaAutorizacao(
  raw: EntregaAutorizacao | string | null | undefined,
): EntregaAutorizacao | undefined {
  if (!raw) return undefined
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    if (!trimmed || trimmed === '{}' || trimmed === 'null') return undefined
    try {
      const parsed = JSON.parse(trimmed)
      return parsed && typeof parsed === 'object' ? (parsed as EntregaAutorizacao) : undefined
    } catch {
      return undefined
    }
  }
  return typeof raw === 'object' ? (raw as EntregaAutorizacao) : undefined
}

// [0.0.1317] FATIA B parte 2 — formatador dd/mm/aaaa hh:mm da autorização
// (mesmo padrão do fmtEntregaAutorizadoEm da ficha da OS)
function fmtEntregaAutorizadoEm(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function getNowDateTimeLocal(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`
}

// [0.0.797] Formatos aceitos na exibição de anexos na distribuição:
// desenhos (DWG/DXF), documentos (PDF) e IMAGENS (visualização por thumbnail)
const ATTACHMENT_IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp']
const ATTACHMENT_DOC_EXTS = ['dwg', 'dxf', 'pdf']

export function getAttachmentExt(name?: string): string {
  return (name || '').trim().toLowerCase().split('.').pop() || ''
}

export function isImageAttachment(att: { name?: string }): boolean {
  return ATTACHMENT_IMAGE_EXTS.includes(getAttachmentExt(att.name))
}

export function isDocumentOrDrawingAttachment(att: { name?: string }): boolean {
  return ATTACHMENT_DOC_EXTS.includes(getAttachmentExt(att.name))
}

/**
 * [0.0.1240] O bloco "Desenhos e Projetos" do card 5 aceita QUALQUER tipo de
 * arquivo (ex.: .zip de projeto). Na Distribuição, TODO anexo da categoria
 * 'drawings' aparece — o filtro por extensão (DWG/DXF/PDF/imagens) só restringe
 * o modo de exibição (thumbnail de imagem vs. ícone de arquivo), nunca esconde
 * o anexo. Padrão 0.0.1236: tolerante a anexo anômalo (nome vazio/ausente).
 */
function isDistributionVisibleAttachment(att: {
  name?: string
  category?: string | null
  source?: string | null
  file_url?: string | null
  file_data?: string | null
  uploadedAt?: string | null
  created?: string | null
}): boolean {
  if (!att || typeof att !== 'object') return false
  if (isPsMirrorAttachment(att)) return false
  return resolveOrderAttachmentBlock(att.category) === 'drawings'
}

function parseJsonMapSafe(val: unknown): Record<string, any> {
  if (!val) return {}
  if (typeof val === 'string') {
    try {
      const p = JSON.parse(val)
      return p && typeof p === 'object' ? p : {}
    } catch {
      return {}
    }
  }
  return typeof val === 'object' ? (val as Record<string, any>) : {}
}

// [0.0.1241] Espelho de leitura da PS (0.0.1238) NÃO alimenta a Distribuição.
// Anexos espelhados da proposta vinculada chegam no attachments_data da OS sem
// URL própria gravada (file_url/file_data vazios) e com a marca do espelho
// (campo 'created' com timestamp ISO — os gravadores legítimos do card 5 usam
// 'uploadedAt'; as cópias da geração usam source 'ps_drawings' com URL própria).
// Regra do usuário: a Distribuição lista SOMENTE o que está fisicamente gravado
// no card 5 da OS — o espelho da PS (badge "PS") fica apenas na visualização.
const isPsMirrorAttachment = (att: unknown): boolean => {
  if (!att || typeof att !== 'object') return false
  const a = att as Record<string, any>
  if (a.source === 'ps_mirror') return true
  if (a.source) return false // 'ps_drawings' (cópia da geração) e demais origens passam
  const hasCreatedMark = typeof a.created === 'string' && a.created.includes('T')
  const hasUploadedAt = typeof a.uploadedAt === 'string' && a.uploadedAt.trim() !== ''
  const hasOwnUrl =
    String(a.file_url || '').trim() !== '' || String(a.file_data || '').trim() !== ''
  return hasCreatedMark && !hasUploadedAt && !hasOwnUrl
}

// Status aceitos na importação em lote da distribuição (mesmos da alocação de produção)
const VALID_IMPORT_ALLOCATION_STATUSES: string[] = [
  'PENDENTE',
  'EM PRODUÇÃO',
  'PRONTA',
  'RETIRADO',
  'RETRABALHO',
]

export default function ProducaoDistribuicao() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { canExport, isAdmin } = useModulePermission('producao')
  // Balão de status da OS clicável usa o MESMO gate de edição de OS da listagem
  const { canUpdate: canUpdateOS } = useModulePermission('ordens_servico')

  // Unidade do usuário logado: MATRIZ ou FILIAL (default MATRIZ)
  const userUnidade: UserUnidade = user?.unidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'
  const isUserMatriz = userUnidade === 'MATRIZ'
  const isUserFilial = userUnidade === 'FILIAL'

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [units, setUnits] = useState<ProductionUnitModel[]>([])
  const [allocations, setAllocations] = useState<ProductionAllocationModel[]>([])
  const [productionTypes, setProductionTypes] = useState<ProductionTypeModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('TODOS')
  const [startDateFilter, setStartDateFilter] = useState('')
  const [endDateFilter, setEndDateFilter] = useState('')
  const [generatingPdf, setGeneratingPdf] = useState(false)

  // Modal de distribuição de uma OS selecionada
  const [selectedOrder, setSelectedOrder] = useState<ServiceOrderModel | null>(null)
  const [distributionModalOpen, setDistributionModalOpen] = useState(false)
  const [itemsAllocation, setItemsAllocation] = useState<EditableAllocationItem[]>([])
  const [originalAllocations, setOriginalAllocations] = useState<ProductionAllocationModel[]>([])
  const [loadingAllocations, setLoadingAllocations] = useState(false)
  const [savingAllocations, setSavingAllocations] = useState(false)

  // [0.0.1320] RESP. PELA RETIRADA — colaboradores selecionáveis (cargo PRODUÇÃO,
  // COMERCIAL, GERÊNCIA ou ADMINISTRAÇÃO; inclui ADMINISTRADOR MASTER)
  const [respRetiradaOptions, setRespRetiradaOptions] = useState<string[]>([])

  // [0.0.1319] A autorização de retirada na filial SÓ é feita pela ficha da OS:
  // aqui (Distribuição/Produção) o campo entrega_autorizacao é SÓ LEITURA —
  // nada de botão de autorizar/desautorizar. O item autorizado exibe
  // "ENTREGA AUTORIZADA" + "AUTORIZADO POR ... EM ..."; o salvar do lote
  // preserva o campo (buildPayloadForItem/extraFields + buildAllocationPayload).

  // Vendedor e anexos da OS selecionada
  const [orderSeller, setOrderSeller] = useState<string>('')
  // [0.0.1210] Ref bruto (id+files) da OS selecionada — o registro da LISTAGEM vem sem
  // 'files' (fields de perf da 0.0.1185) e sem ele o resolvedor de anexos não reconstrói
  // file_url legado vazio/404. Carregado junto com a OS completa ao abrir o modal.
  const [fullOrderAttachmentRef, setFullOrderAttachmentRef] = useState<{
    id: string
    collectionId?: string
    collectionName?: string
    files?: string[] | string | null
  } | null>(null)
  const [orderDrawingsAttachments, setOrderDrawingsAttachments] = useState<
    ProposalAttachmentItem[]
  >([])
  // [0.0.797] Anexo de imagem aberto em visualização ampliada
  const [previewAttachment, setPreviewAttachment] = useState<ProposalAttachmentItem | null>(null)
  const attachmentPreviewUrl = previewAttachment?.file_data || ''
  // [0.0.797] OS selecionada não tem nenhum serviço destinado à unidade do usuário logado
  const [orderHasNoServicesForUserUnit, setOrderHasNoServicesForUserUnit] = useState(false)
  // [0.0.1167] Observações técnicas & produção da OS/PS: exibidas SEMPRE no modal
  // (o toggle SAIR NA DISTRIBUIÇÃO/print_distribuicao da OS controla apenas a impressão)
  const [orderTechNotes, setOrderTechNotes] = useState('')

  // Resumo de contadores de status de produção
  const [stats, setStats] = useState({
    pendentes: 0,
    emProducao: 0,
    finalizados: 0,
    retrabalho: 0,
  })

  // Mapa de tipo de produção cadastrado por nome (case insensitive)
  const prodTypeMap = useMemo(() => {
    const map = new Map<string, ProductionTypeModel>()
    productionTypes.forEach((pt) => {
      if (pt.name) {
        map.set(pt.name.trim().toUpperCase(), pt)
      }
    })
    return map
  }, [productionTypes])

  // Resolve a execução padrão para um nome ou tag de serviço
  const resolveDefaultScopeForService = (serviceName: string): ProductionExecScope => {
    const clean = (serviceName || '').trim().toUpperCase()
    if (!clean) return 'MATRIZ'
    const direct = prodTypeMap.get(clean)
    if (direct?.execution) {
      return direct.execution
    }
    // Procura por substring correspondente
    for (const [key, pt] of prodTypeMap.entries()) {
      if (clean.includes(key) || key.includes(clean)) {
        if (pt.execution) return pt.execution
      }
    }
    return 'MATRIZ'
  }

  // IDs das unidades operacionais do tipo FILIAL
  const filialUnitIds = useMemo(() => {
    return units.filter((u) => u.tipo === 'FILIAL').map((u) => u.id)
  }, [units])

  // Helper para verificar se uma alocação pertence à FILIAL
  // IMPORTANTE: TERCEIRIZADO nunca vai para a filial (pertence à matriz para acompanhamento e baixa)
  const checkAllocationBelongsToFilial = (alloc: ProductionAllocationModel): boolean => {
    // Se o escopo da alocação for TERCEIRIZADO, pertence estritamente à MATRIZ
    if (alloc.exec_scope === 'TERCEIRIZADO') {
      return false
    }

    if (alloc.exec_scope === 'FILIAL' || alloc.exec_scope === 'AMBOS') {
      return true
    }
    if (alloc.exec_unit && filialUnitIds.includes(alloc.exec_unit)) {
      return true
    }
    if (alloc.delivery_unit && filialUnitIds.includes(alloc.delivery_unit)) {
      return true
    }

    // Verifica por tags
    if (alloc.tag_scopes && typeof alloc.tag_scopes === 'object') {
      const scopes = Object.values(alloc.tag_scopes)
      if (scopes.some((s) => s === 'FILIAL' || s === 'AMBOS')) {
        return true
      }
    }

    if (alloc.tag_deliveries && typeof alloc.tag_deliveries === 'object') {
      const deliveries = Object.values(alloc.tag_deliveries)
      if (
        deliveries.some(
          (d) => d === 'FILIAL' || (typeof d === 'string' && filialUnitIds.includes(d)),
        )
      ) {
        return true
      }
    }

    return false
  }

  // Helper para verificar se uma ordem inteira tem trabalho para a FILIAL
  // Checa alocações salvas OU os tipos de serviço dos itens da OS
  const checkOrderHasFilialWork = (
    order: ServiceOrderModel,
    orderAllocations: ProductionAllocationModel[],
  ): boolean => {
    if (orderAllocations.length > 0) {
      return orderAllocations.some((a) => checkAllocationBelongsToFilial(a))
    }

    // Se ainda não tem alocações salvas no banco, analisa a distribuição automática dos itens
    const items = parseOrderItems(order.items)
    if (items.length === 0) {
      const scope = resolveDefaultScopeForService(order.service_type || order.description || '')
      return scope === 'FILIAL'
    }

    return items.some((item) => {
      const tags = extractServiceTagsFromItem(item, order)
      return tags.some((t) => resolveDefaultScopeForService(t) === 'FILIAL')
    })
  }

  const loadData = async () => {
    try {
      setLoading(true)
      const [allOrders, allUnits, allAllocations, allProdTypes] = await Promise.all([
        getServiceOrders(),
        getProductionUnits({ somenteAtivos: false }),
        getAllocations(),
        getProductionTypes(),
      ])
      // [0.0.884] Estática/unidades/tipos carregam UMA vez (não mudam via realtime);
      // realtime de OS/alocações não rebaixa o que já está em memória.
      if (!unitsLoadedRef.current) {
        unitsLoadedRef.current = true
        setUnits(allUnits)
        setProductionTypes(allProdTypes)
      }
      setAllocations(allAllocations)

      // Sincroniza o status consolidado da OS a partir das alocações (nunca rebaixa).
      // Garante que a listagem e os contadores reflitam a produção real das tags.
      // [0.0.1022] Sincronização ignora alocações órfãs: para cada OS o callback
      // devolve a lista ATUAL de itens e só alocações de itens existentes contam
      const allocsSyncMap = new Map<string, ProductionAllocationModel[]>()
      const itemsByOrder = new Map<
        string,
        Array<{ id?: string; name?: string; description?: string; serviceTypes?: unknown }>
      >()
      allOrders.forEach((ord) => {
        itemsByOrder.set(ord.id, parseOrderItems(ord.items))
      })
      allAllocations.forEach((alloc) => {
        if (alloc.service_order) {
          const currentItems = itemsByOrder.get(alloc.service_order)
          if (currentItems) {
            // Órfã: nenhuma referência reconhecível aos itens atuais — fora da sincronização
            const isOrphan = !collectOrderExecutionEntries([alloc], currentItems).length
            if (isOrphan) return
          }
          const list = allocsSyncMap.get(alloc.service_order) || []
          list.push(alloc)
          allocsSyncMap.set(alloc.service_order, list)
        }
      })

      const changedStatuses = await syncServiceOrdersStatusesFromAllocations(
        allOrders,
        allocsSyncMap,
      )

      // Reflete o status elevado nas ordens em memória (a listagem lê de allOrders)
      const syncedOrders = changedStatuses.size
        ? allOrders.map((o) =>
            changedStatuses.has(o.id) ? { ...o, status: changedStatuses.get(o.id)! } : o,
          )
        : allOrders
      setOrders(syncedOrders)

      // Monta mapa de alocações por OS
      const allocsByOrder = new Map<string, ProductionAllocationModel[]>()
      allAllocations.forEach((alloc) => {
        if (alloc.service_order) {
          const list = allocsByOrder.get(alloc.service_order) || []
          list.push(alloc)
          allocsByOrder.set(alloc.service_order, list)
        }
      })

      // Identifica ordens que possuem trabalho para a FILIAL
      const filialOrderIds = new Set<string>()
      allOrders.forEach((ord) => {
        const orderAllocs = allocsByOrder.get(ord.id) || []
        // Função de checagem com os tipos de produção carregados
        const prodMap = new Map<string, ProductionTypeModel>()
        allProdTypes.forEach((pt) => {
          if (pt.name) prodMap.set(pt.name.trim().toUpperCase(), pt)
        })

        const resolveScope = (name: string): ProductionExecScope => {
          const c = (name || '').trim().toUpperCase()
          if (!c) return 'MATRIZ'
          const d = prodMap.get(c)
          if (d?.execution) return d.execution
          for (const [k, pt] of prodMap.entries()) {
            if (c.includes(k) || k.includes(c)) {
              if (pt.execution) return pt.execution
            }
          }
          return 'MATRIZ'
        }

        const filialIds = allUnits.filter((u) => u.tipo === 'FILIAL').map((u) => u.id)

        let hasFilial = false
        if (orderAllocs.length > 0) {
          hasFilial = orderAllocs.some((alloc) => {
            if (alloc.exec_scope === 'TERCEIRIZADO') return false
            if (alloc.exec_scope === 'FILIAL' || alloc.exec_scope === 'AMBOS') return true
            if (alloc.exec_unit && filialIds.includes(alloc.exec_unit)) return true
            if (alloc.delivery_unit && filialIds.includes(alloc.delivery_unit)) return true
            if (alloc.tag_scopes && typeof alloc.tag_scopes === 'object') {
              const scopes = Object.values(alloc.tag_scopes)
              if (scopes.some((s) => s === 'FILIAL' || s === 'AMBOS')) return true
            }
            return false
          })
        } else {
          const items = parseOrderItems(ord.items)
          if (items.length === 0) {
            hasFilial = resolveScope(ord.service_type || ord.description || '') === 'FILIAL'
          } else {
            hasFilial = items.some((it) => {
              const tags = extractServiceTagsFromItem(it, ord)
              return tags.some((t) => resolveScope(t) === 'FILIAL')
            })
          }
        }

        if (hasFilial) {
          filialOrderIds.add(ord.id)
        }
      })

      // Base de ordens visíveis para o cálculo dos contadores
      const visibleOrdersForStats = isUserFilial
        ? allOrders.filter((o) => filialOrderIds.has(o.id))
        : allOrders

      let p = 0
      let ep = 0
      let fin = 0
      let ret = 0

      visibleOrdersForStats.forEach((o) => {
        // [0.0.1073] Status canônico unificado (mesma fonte da OS): cliente_avisado,
        // pausada, cancelada e entregue NÃO entram como pendentes na Distribuição —
        // Cliente Avisado e Entregue vivem só na OS (comercial/financeiro).
        const orderStatus = toUnifiedOrderStatus(o.status)
        const isDistributionExcluded =
          isDistributionExcludedOrderStatus(orderStatus) || orderStatus === 'pausada'
        if (isDistributionExcluded) return
        const oAllocs = allocsByOrder.get(o.id) || []
        const isRetrabalho =
          orderStatus === 'retrabalho' ||
          oAllocs.some((a) => {
            if (a.status === 'RETRABALHO') return true
            const tagStatuses = parseJsonMapSafe(a.tag_statuses)
            return Object.values(tagStatuses).some((s) => String(s).toUpperCase() === 'RETRABALHO')
          })

        if (orderStatus === 'retrabalho' || (isRetrabalho && !isDistributionExcluded)) {
          ret++
          return
        }

        const isRetirado =
          o.status === 'entregue' ||
          (o.status as any) === 'retirado' ||
          (oAllocs.length > 0 &&
            oAllocs.every((a) => {
              const tagStatuses = Object.values(parseJsonMapSafe(a.tag_statuses))
              if (tagStatuses.length > 0) {
                return tagStatuses.every((s) => s === 'RETIRADO' || s === 'ENTREGUE')
              }
              return a.status === 'RETIRADO' || a.status === 'ENTREGUE'
            }))

        if (isRetirado) {
          // Retirado não conta como FINALIZADO
          return
        }

        const isFinalizado =
          o.status === 'pronta' ||
          (oAllocs.length > 0 &&
            oAllocs.every((a) => {
              const tagStatuses = Object.values(parseJsonMapSafe(a.tag_statuses))
              if (tagStatuses.length > 0) {
                return tagStatuses.every(
                  (s) => s === 'PRONTA' || s === 'RETIRADO' || s === 'ENTREGUE',
                )
              }
              return a.status === 'PRONTA' || a.status === 'RETIRADO' || a.status === 'ENTREGUE'
            }))

        if (isFinalizado) {
          fin++
          return
        }

        const isEmProducao =
          o.status === 'em_producao' ||
          oAllocs.some((a) => {
            const tagStatuses = Object.values(parseJsonMapSafe(a.tag_statuses))
            return a.status === 'EM PRODUÇÃO' || tagStatuses.some((s) => s === 'EM PRODUÇÃO')
          })

        if (isEmProducao) {
          ep++
          return
        }

        p++
      })

      setStats({
        pendentes: p,
        emProducao: ep,
        finalizados: fin,
        retrabalho: ret,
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

  const unitsLoadedRef = useRef(false)

  useEffect(() => {
    loadData()
  }, [])

  // [0.0.1320] RESP. PELA RETIRADA — carrega UMA vez a lista de colaboradores
  // (sellers) dos setores PRODUÇÃO, COMERCIAL, GERÊNCIA e ADMINISTRAÇÃO
  // (Administrativo/Administrador). [0.0.1321] CORREÇÃO: no cadastro o campo
  // role é o CARGO LIVRE (ex.: "Operador de Guilhotina", "Contas a Receber",
  // "Vendas Interna") — o setor real está no DEPARTAMENTO (Comercial,
  // PRODUÇÃO MATRIZ/FILIAL, Administrativo, GERENCIA). O filtro passa a ler o
  // nome do departamento (expand.department.name), usando role apenas como
  // reforço; administrador master entra sempre. Vazio/opcional por padrão:
  // a UI oferece a opção "—".
  useEffect(() => {
    let active = true
    const stripAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const loadRespRetiradaOptions = async () => {
      try {
        const cols = await getCollaborators()
        if (!active) return
        const names = new Set<string>()
        cols.forEach((c) => {
          const rawRole = (c.role || '').trim().toUpperCase()
          const role = stripAccents(rawRole)
          const dept = stripAccents((c.expand?.department?.name || '').trim().toUpperCase())
          const isProducao = dept.includes('PRODU') || role.includes('PRODU')
          const isComercial =
            dept.includes('COMERC') ||
            dept.includes('VEND') ||
            role.includes('COMERC') ||
            role.includes('VEND')
          const isGerencia = dept.includes('GERENC') || role.includes('GERENC')
          const isAdministracao =
            dept.includes('ADMINISTR') || role.includes('ADMINISTR') || role === 'ADMIN'
          const isMaster = role.includes('ADMINISTRADOR MASTER') || rawRole === 'MASTER'
          if (
            (isProducao || isComercial || isGerencia || isAdministracao || isMaster) &&
            c.name &&
            c.name.trim()
          ) {
            names.add(c.name.trim().toUpperCase())
          }
        })
        setRespRetiradaOptions(Array.from(names).sort((a, b) => a.localeCompare(b)))
      } catch (err) {
        console.warn('Falha ao carregar colaboradores p/ RESP. PELA RETIRADA:', err)
      }
    }
    loadRespRetiradaOptions()
    return () => {
      active = false
    }
  }, [])

  useRealtime('service_orders', () => loadData(), true)
  useRealtime('production_allocations', () => loadData(), true)
  useRealtime('production_types', () => loadData(), true)

  // Helper para extrair tags/tipos de serviço a partir de um item de OS
  // [0.0.815] A PEÇA (item.name) NÃO é serviço: nunca mais vira tag. Itens legados gravavam
  // a descrição como "PEÇA; SERVIÇO1; SERVIÇO2" — o fragmento idêntico ao nome da peça
  // (tag-fantasma) é descartado na leitura, em qualquer OS.
  const extractServiceTagsFromItem = (
    item: ServiceOrderItem,
    order: ServiceOrderModel,
  ): string[] => {
    const tagsSet = new Set<string>()
    const pieceName = (item.name || '').trim().toUpperCase()

    const addServiceTag = (s: string) => {
      const t = (s || '').trim().toUpperCase()
      if (!t) return
      // Tag-fantasma: fragmento idêntico ao nome da peça não é serviço
      if (pieceName && t === pieceName) return
      tagsSet.add(t)
    }

    // 1. Tags na descrição separadas por ponto e vírgula (formato legado "PEÇA; SERV1; SERV2")
    if (item.description && typeof item.description === 'string') {
      item.description
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach(addServiceTag)
    }

    // 1b. Tipos de serviço canônicos do item (serviceTypes vindos da proposta/OS)
    const rawServiceTypes = (item as any).serviceTypes
    if (Array.isArray(rawServiceTypes)) {
      rawServiceTypes.forEach((s: any) => {
        if (typeof s === 'string') addServiceTag(s)
      })
    }

    // 2. Campo production_type do item
    if (item.production_type && typeof item.production_type === 'string') {
      item.production_type
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach(addServiceTag)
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
            if (s && s.trim()) addServiceTag(s)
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
              if (s && s.trim()) addServiceTag(s)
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
        .forEach(addServiceTag)
    }

    // 5. [0.0.815] Fallback: NUNCA usar o nome da peça nem a descrição como tag.
    // Se houver um service_type real no cabeçalho da OS, usa ele; caso contrário, sem tags.
    if (tagsSet.size === 0) {
      const headerService = (order.service_type || '').trim()
      if (headerService) addServiceTag(headerService)
    }

    return Array.from(tagsSet)
  }

  // [0.0.818] Remove o prefixo do NOME DA PEÇA do início da descrição de serviço.
  // Itens legados gravavam "PEÇA; SERVIÇO1; SERVIÇO2" — a peça não é serviço.
  const stripPieceNamePrefix = (desc: string, name: string): string => {
    const d = (desc || '').trim()
    const n = (name || '').trim()
    if (!d || !n) return d
    const upD = d.toUpperCase()
    const upN = n.toUpperCase()
    if (upD === upN) return ''
    if (upD.startsWith(upN)) {
      return d
        .slice(n.length)
        .replace(/^[\s;:]+/, '')
        .trim()
    }
    return d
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

    // [0.0.797] Filtrar anexos DWG, DXF, PDF e IMAGENS (png/jpg/jpeg/webp/gif/svg/bmp)
    // [0.0.800] Somente os anexos do bloco 'drawings' (Anexar desenhos DWG/DXF/PDF + IMG)
    // [0.0.1195] recordRef: reconstrói file_url vazio a partir do campo 'files' (legado
    // 0.0.1194) — sem isso o anexo convertido não tinha URL e o download caía no fallback.
    const allAttachments = parseOrderAttachments(order.attachments_data, order as any)
    // [0.0.1240] Tudo da categoria 'drawings' (incl. .zip e outros tipos que o card 5
    // aceita) — o filtro por extensão só muda a exibição, nunca esconde o anexo.
    // [0.0.1241] O espelho de leitura da PS (0.0.1238) NÃO alimenta a Distribuição —
    // só anexo fisicamente gravado no card 5 da OS (direto ou cópia 'ps_drawings').
    const drawingsAndDocs = allAttachments.filter(isDistributionVisibleAttachment)
    setOrderDrawingsAttachments(drawingsAndDocs)
    setOrderTechNotes(order.notes || '')
    setOrderHasNoServicesForUserUnit(false)
    setFullOrderAttachmentRef(null)

    // [0.0.1210] A listagem NÃO traz attachments_data/files (fields de perf da 0.0.1185):
    // o registro da listagem chega SEM OS ANEXOS, e o card de desenhos ficava vazio.
    // Recarrega a OS completa (getServiceOrderById) e repõe os anexos dela; o ref bruto
    // (id+files) cobre o download dos anexos legados (file_url vazio/404).
    if (order.id) {
      try {
        const [fullOrder, recordRef] = await Promise.all([
          getServiceOrderById(order.id),
          getOrderAttachmentRecordRef(order.id),
        ])
        // [0.0.1377] Fallback de download PS→OS precisa da REFERÊNCIA da PS de origem
        // (ref_proposal_number/description) no registro passado ao download.
        const recordRefWithProposal = {
          ...(recordRef || {}),
          description: (fullOrder as any).description,
          ref_proposal_number: (fullOrder as any).ref_proposal_number,
        } as any
        if (recordRef) {
          setFullOrderAttachmentRef(recordRefWithProposal)
        }
        const fullAttachments = parseOrderAttachments(
          (fullOrder as any).attachments_data,
          (recordRef as any) || (fullOrder as any),
        )
        // [0.0.1240] Tudo da categoria 'drawings' (incl. .zip e outros tipos que o
        // card 5 aceita); dedupe por id — o mesmo anexo pode chegar pela listagem
        // E pela recarga completa. [0.0.1241] espelho da PS (0.0.1238) excluído aqui.
        const fullDrawingsAndDocs = fullAttachments.filter(isDistributionVisibleAttachment)
        if (fullDrawingsAndDocs.length > 0 || fullAttachments.length > 0) {
          setOrderDrawingsAttachments((prev) => {
            const seen = new Set(fullDrawingsAndDocs.map((a) => String(a.id || a.name)))
            const merged = [...fullDrawingsAndDocs]
            for (const p of prev) {
              const k = String(p.id || p.name)
              if (!seen.has(k)) {
                seen.add(k)
                merged.push(p)
              }
            }
            return merged
          })
        }
        setFullOrderAttachmentRef((recordRef as any) || null)
      } catch (err) {
        console.warn('[0.0.1210] Recarga completa da OS para anexos falhou:', err)
      }
    }

    try {
      const parsedItems = parseOrderItems(order.items)
      const existingAllocations = await getAllocationsByOrder(order.id)
      setOriginalAllocations(existingAllocations)

      // [0.0.797] Usuário de FILIAL: se nenhum serviço desta OS está destinado à
      // filial, esconder os anexos e mostrar o aviso correspondente
      if (isUserFilial) {
        const hasFilialService =
          existingAllocations.length > 0
            ? existingAllocations.some((a) => checkAllocationBelongsToFilial(a))
            : checkOrderHasFilialWork(order, [])
        setOrderHasNoServicesForUserUnit(!hasFilialService)
      }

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

        const serviceTags = extractServiceTagsFromItem(item, order)

        // Se o item já tem alocação manual salva no banco, preserva o destino salvo
        // Se NÃO tem alocação salva, aplica a DISTRIBUIÇÃO AUTOMÁTICA conforme o tipo de serviço
        // [0.0.818] Fallback nunca usa o nome da peça como "serviço"
        const autoScopeForItem = resolveDefaultScopeForService(
          serviceTags[0] || order.service_type || '',
        )

        // [0.0.1015] OS 10/26: alocação salva com o MATRIZ-padrão da geração antiga
        // (nunca ajustada manualmente) é realinhada ao LOCAL do cadastro do serviço.
        // Registro touched (ajuste manual) tem o destino PRESERVADO.
        const realignSavedScope = (saved: ProductionExecScope): ProductionExecScope =>
          !existing?.touched && saved === 'MATRIZ' && autoScopeForItem !== 'MATRIZ'
            ? autoScopeForItem
            : saved

        const defaultScope: ProductionExecScope = realignSavedScope(
          existing ? existing.exec_scope : autoScopeForItem,
        )

        const defaultExecUnit = existing?.exec_unit
          ? defaultScope !== existing.exec_scope
            ? defaultScope === 'FILIAL'
              ? filialUnit?.id
              : matrizUnit?.id
            : existing.exec_unit
          : defaultScope === 'FILIAL'
            ? filialUnit?.id
            : matrizUnit?.id

        const defaultDeliveryUnit = existing?.delivery_unit
          ? existing.delivery_unit
          : matrizUnit?.id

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
          // Garante escopos válidos (MATRIZ, FILIAL, TERCEIRIZADO; converte AMBOS para MATRIZ)
          Object.keys(parsedTagScopes).forEach((k) => {
            const rawVal = String(parsedTagScopes[k] || '').toUpperCase()
            // [0.0.1015] MATRIZ-padrão salvo (registro não ajustado) volta ao LOCAL
            // do cadastro do serviço — ex.: corte a laser cadastrado FILIAL
            if (
              !existing?.touched &&
              (rawVal === 'MATRIZ' || rawVal === '') &&
              resolveDefaultScopeForService(k) !== 'MATRIZ'
            ) {
              parsedTagScopes[k] = resolveDefaultScopeForService(k)
              return
            }
            if (rawVal === 'AMBOS') {
              parsedTagScopes[k] = 'MATRIZ'
            } else if (rawVal !== 'FILIAL' && rawVal !== 'MATRIZ' && rawVal !== 'TERCEIRIZADO') {
              parsedTagScopes[k] = 'MATRIZ'
            }
          })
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
        // Para tags sem destino salvo previamente, aplica a distribuição automática conforme o tipo de serviço da tag
        serviceTags.forEach((tag) => {
          if (!parsedTagScopes[tag]) {
            // Distribuição automática por tag do cadastro de tipos de serviço
            parsedTagScopes[tag] = resolveDefaultScopeForService(tag)
          }
          if (!parsedTagStatuses[tag]) {
            parsedTagStatuses[tag] = defaultItemStatus
          }
          if (!parsedTagDeliveries[tag]) {
            // [0.0.1015] entrega da tag segue o LOCAL do cadastro do serviço
            const tagScope = String(parsedTagScopes[tag] || '').toUpperCase()
            parsedTagDeliveries[tag] =
              tagScope === 'FILIAL'
                ? filialUnit?.id || defaultDeliveryUnit || matrizUnit?.id || ''
                : defaultDeliveryUnit || matrizUnit?.id || ''
          }
        })

        // [0.0.815] Descarta chaves de tag-fantasma (nome da peça) gravadas no banco
        // em rodadas anteriores — os status das tags REAIS são preservados.
        const validTags = new Set(serviceTags)
        Object.keys(parsedTagScopes).forEach((k) => {
          if (!validTags.has(k)) delete parsedTagScopes[k]
        })
        Object.keys(parsedTagStatuses).forEach((k) => {
          if (!validTags.has(k)) delete parsedTagStatuses[k]
        })
        Object.keys(parsedTagDeliveries).forEach((k) => {
          if (!validTags.has(k)) delete parsedTagDeliveries[k]
        })

        return {
          id: existing?.id,
          itemIndex: idx,
          service_order_item_id: itemKey,
          service_type: fullDisplayTitle,
          itemName: fullDisplayTitle,
          // [0.0.818] SERVIÇO sem o nome da peça no início: se sobrar vazio,
          // a renderização cai para item.serviceTags.join('; ') (já sem tag-fantasma)
          descriptionDetails: stripPieceNamePrefix(descDetails, primaryName),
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
          motivo_retrabalho: existing?.motivo_retrabalho || '',
          retirada: (existing?.retirada as RetiradaModo) || 'NOSSO CARRO',
          data_finalizacao: existing?.data_finalizacao || '',
          portador_nome: existing?.portador_nome || '',
          portador_cpf: existing?.portador_cpf || '',
          portador_placa: existing?.portador_placa || '',
          portador_qtd_pecas: existing?.portador_qtd_pecas || '',
          retirada_tipo: (existing?.retirada_tipo as RetiradaTipo) || 'TOTAL',
          retirada_parcial_info: existing?.retirada_parcial_info || '',
          // [0.0.1320] RESP. PELA RETIRADA — nome do colaborador escolhido (opcional)
          resp_retirada: existing?.resp_retirada || '',
          // [0.0.1318] FATIA B parte 2 — autorização de entrega do item vem da
          // própria alocação (gravada pela OS ou pela distribuição — mesmo campo);
          // normalizada p/ objeto (legado pode vir como string JSON)
          entrega_autorizacao: normalizeEntregaAutorizacao(existing?.entrega_autorizacao),
        }
      })

      // Se a OS não tinha itens discriminados no array, cria pelo serviço geral da OS
      if (mapped.length === 0) {
        const fallbackTitle = order.service_type || order.description || 'SERVIÇO DA ORDEM'
        const defaultTag = fallbackTitle.toUpperCase().trim()
        const autoScope = resolveDefaultScopeForService(defaultTag)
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
          exec_scope: autoScope,
          exec_unit: autoScope === 'FILIAL' ? filialUnit?.id : matrizUnit?.id,
          delivery_unit: defaultDelivery,
          status: 'PENDENTE',
          observacoes: '',
          responsavel: resolvedSeller,
          serviceTags: [defaultTag],
          tag_scopes: { [defaultTag]: autoScope },
          tag_statuses: { [defaultTag]: 'PENDENTE' },
          tag_deliveries: { [defaultTag]: defaultDelivery },
          motivo_retrabalho: '',
          retirada: 'NOSSO CARRO',
          data_finalizacao: '',
          portador_nome: '',
          portador_cpf: '',
          portador_placa: '',
          portador_qtd_pecas: '',
          retirada_tipo: 'TOTAL',
          retirada_parcial_info: '',
          resp_retirada: '',
          entrega_autorizacao: undefined,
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
        } else if (value === 'TERCEIRIZADO' && matrizUnit) {
          current.exec_unit = matrizUnit.id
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

        // Preenche automaticamente data_finalizacao quando item fica pronto/finalizado
        // [0.0.780] A data de retirada só é gravada para saída RETIRADA / RETIRADA NA FILIAL;
        // PRONTA/ENTREGUE ficam com a data em branco.
        if (
          (value === 'PRONTA' || value === 'RETIRADO' || value === 'ENTREGUE') &&
          !current.data_finalizacao &&
          String(current.retirada || '').toUpperCase() !== 'CLIENTE'
        ) {
          current.data_finalizacao = getNowDateTimeLocal()
        }
      }

      next[index] = current
      return next
    })
  }

  // Atualização individual do destino de uma tag específica dentro de um item (somente MATRIZ)
  // Suporta MATRIZ, FILIAL e TERCEIRIZADO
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

      // Se todas as tags forem FILIAL -> escopo geral vira FILIAL;
      // se todas forem TERCEIRIZADO -> TERCEIRIZADO; caso contrário MATRIZ
      const scopes = Object.values(updatedMap)
      const allFilial = scopes.length > 0 && scopes.every((s) => s === 'FILIAL')
      const allTerceirizado = scopes.length > 0 && scopes.every((s) => s === 'TERCEIRIZADO')
      if (allFilial) {
        current.exec_scope = 'FILIAL'
        const fU = units.find((u) => u.tipo === 'FILIAL')
        if (fU) current.exec_unit = fU.id
      } else if (allTerceirizado) {
        current.exec_scope = 'TERCEIRIZADO'
        const mU = units.find((u) => u.tipo === 'MATRIZ')
        if (mU) current.exec_unit = mU.id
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
  // A filial só pode dar baixa/atualizar tags da filial. A matriz faz a baixa de matriz e terceirizados.
  const handleUpdateTagStatus = (
    itemIndex: number,
    tag: string,
    status: ProductionAllocationStatus,
  ) => {
    const targetItem = itemsAllocation[itemIndex]
    if (isUserFilial && targetItem && !isTagFilialTarget(targetItem, tag)) {
      toast({
        title: 'TAG PERTENCE À MATRIZ OU TERCEIRIZADO',
        description:
          'VOCÊ SÓ PODE ATUALIZAR O STATUS DE PRODUÇÃO DAS TAGS DESTINADAS À FILIAL. BAIXAS DE MATRIZ E TERCEIRIZADOS SÃO FEITAS PELA MATRIZ.',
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

      // Calcula status global consolidado do item com base nas tags
      const statuses = Object.values(updatedMap)
      const allDone =
        statuses.length > 0 && statuses.every((s) => s === 'ENTREGUE' || s === 'RETIRADO')
      if (allDone) {
        current.status = 'RETIRADO'
      } else if (
        statuses.length > 0 &&
        statuses.every((s) => s === 'PRONTA' || s === 'ENTREGUE' || s === 'RETIRADO')
      ) {
        current.status = 'PRONTA'
      } else if (statuses.includes('RETRABALHO')) {
        current.status = 'RETRABALHO'
      } else if (
        statuses.some(
          (s) => s === 'EM PRODUÇÃO' || s === 'PRONTA' || s === 'ENTREGUE' || s === 'RETIRADO',
        )
      ) {
        current.status = 'EM PRODUÇÃO'
      } else {
        current.status = 'PENDENTE'
      }

      // Preenchimento automático da data de finalização quando item fica pronto/finalizado
      // [0.0.780] A data de retirada só é gravada para saída RETIRADA / RETIRADA NA FILIAL
      // (NOSSO CARRO / RETIRADA NA FILIAL); saída CLIENTE fica com a data em branco.
      if (
        (current.status === 'PRONTA' ||
          current.status === 'RETIRADO' ||
          status === 'PRONTA' ||
          status === 'RETIRADO') &&
        !current.data_finalizacao &&
        String(current.retirada || '').toUpperCase() !== 'CLIENTE'
      ) {
        current.data_finalizacao = getNowDateTimeLocal()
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

      const deliveryValues = Object.values(updatedMap).filter(Boolean)
      if (deliveryValues.length > 0) {
        current.delivery_unit = deliveryValues[0]
      }

      next[itemIndex] = current
      return next
    })
  }

  const buildPayloadForItem = (it: EditableAllocationItem) => {
    // [0.0.815] Grava somente as tags de serviço reais: descarta tag-fantasma (nome da
    // peça) que possa ter ficado gravada no banco em rodadas anteriores.
    const savedTags = new Set(it.serviceTags || [])
    const cleanScopes: TagScopeMap = {}
    const cleanStatuses: TagStatusMap = {}
    const cleanDeliveries: TagDeliveryMap = {}
    Object.entries(it.tag_scopes || {}).forEach(([k, v]) => {
      if (savedTags.has(k)) cleanScopes[k] = v
    })
    Object.entries(it.tag_statuses || {}).forEach(([k, v]) => {
      if (savedTags.has(k)) cleanStatuses[k] = v
    })
    Object.entries(it.tag_deliveries || {}).forEach(([k, v]) => {
      if (savedTags.has(k)) cleanDeliveries[k] = v
    })

    const tagStatusesList = Object.values(cleanStatuses)
    let derivedStatus: ProductionAllocationStatus = it.status || 'PENDENTE'
    if (tagStatusesList.length > 0) {
      if (tagStatusesList.every((s) => s === 'RETIRADO' || s === 'ENTREGUE')) {
        derivedStatus = 'RETIRADO'
      } else if (
        tagStatusesList.every((s) => s === 'PRONTA' || s === 'RETIRADO' || s === 'ENTREGUE')
      ) {
        derivedStatus = 'PRONTA'
      } else if (
        tagStatusesList.some(
          (s) => s === 'EM PRODUÇÃO' || s === 'PRONTA' || s === 'RETIRADO' || s === 'ENTREGUE',
        )
      ) {
        derivedStatus = 'EM PRODUÇÃO'
      } else {
        derivedStatus = 'PENDENTE'
      }
    }

    const tagDeliveriesList = Object.values(cleanDeliveries).filter(Boolean)
    const derivedDeliveryUnit =
      tagDeliveriesList.length > 0 ? tagDeliveriesList[0] : it.delivery_unit

    const extraFields = {
      motivo_retrabalho: it.motivo_retrabalho
        ? String(it.motivo_retrabalho).toUpperCase().trim()
        : '',
      retirada: it.retirada || 'NOSSO CARRO',
      data_finalizacao: it.data_finalizacao || '',
      portador_nome: it.portador_nome ? String(it.portador_nome).toUpperCase().trim() : '',
      portador_cpf: it.portador_cpf ? String(it.portador_cpf).trim() : '',
      portador_placa: it.portador_placa ? String(it.portador_placa).toUpperCase().trim() : '',
      portador_qtd_pecas: it.portador_qtd_pecas ? String(it.portador_qtd_pecas).trim() : '',
      retirada_tipo: it.retirada_tipo || 'TOTAL',
      retirada_parcial_info: it.retirada_parcial_info
        ? String(it.retirada_parcial_info).toUpperCase().trim()
        : '',
      // [0.0.1320] RESP. PELA RETIRADA — persiste junto do item (MATRIZ e FILIAL);
      // '' grava vazio no banco (sem seleção) e não apaga o dos demais itens
      resp_retirada: it.resp_retirada ? String(it.resp_retirada).toUpperCase().trim() : '',
      // [0.0.1318] FATIA B parte 2 — preserva a autorização de entrega do item
      // (gravada pela OS ou pela distribuição) para o payload não apagar o campo;
      // normaliza objeto/string legada e repassa cru (buildAllocationPayload
      // serializa objeto => JSON, '' => limpa o campo no banco)
      entrega_autorizacao: normalizeEntregaAutorizacao(it.entrega_autorizacao) || ('' as const),
    }

    // Se o usuário for MATRIZ, tem permissão plena para gravar tudo
    if (isUserMatriz) {
      return {
        id: it.id,
        service_order_item_id: it.service_order_item_id,
        service_type: it.service_type,
        exec_scope: it.exec_scope,
        exec_unit: it.exec_unit,
        delivery_unit: derivedDeliveryUnit,
        status: derivedStatus,
        observacoes: it.observacoes,
        responsavel: it.responsavel,
        tag_scopes: cleanScopes,
        tag_statuses: cleanStatuses,
        tag_deliveries: cleanDeliveries,
        ...extraFields,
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

    Object.keys(preservedTagScopes).forEach((k) => {
      if (!savedTags.has(k)) delete preservedTagScopes[k]
    })
    Object.keys(preservedTagDeliveries).forEach((k) => {
      if (!savedTags.has(k)) delete preservedTagDeliveries[k]
    })

    const mergedTagStatuses: TagStatusMap = { ...cleanStatuses }
    it.serviceTags.forEach((t) => {
      if (!isTagFilialTarget(it, t) && originalTagStatuses[t]) {
        // Preserva o status definido pela matriz
        mergedTagStatuses[t] = originalTagStatuses[t]
      }
    })
    // [0.0.815] Descarta status de tag-fantasma herdados do banco
    Object.keys(mergedTagStatuses).forEach((k) => {
      if (!savedTags.has(k)) delete mergedTagStatuses[k]
    })

    return {
      id: it.id,
      service_order_item_id: it.service_order_item_id,
      service_type: it.service_type,
      exec_scope: preservedScope,
      exec_unit: preservedExecUnit,
      delivery_unit: preservedDeliveryUnit,
      status: derivedStatus,
      observacoes: it.observacoes,
      responsavel: it.responsavel,
      tag_scopes: preservedTagScopes,
      tag_statuses: mergedTagStatuses,
      tag_deliveries: preservedTagDeliveries,
      ...extraFields,
    }
  }

  const handleSaveBatch = async () => {
    if (!selectedOrder) return

    const itemsToSave = isUserFilial
      ? itemsAllocation.filter((it) => shouldDisplayItem(it))
      : itemsAllocation

    // Validação: se status = RETRABALHO (no item ou em alguma tag), campo MOTIVO é obrigatório
    for (const it of itemsToSave) {
      const isRetrabalho =
        it.status === 'RETRABALHO' ||
        Object.values(it.tag_statuses || {}).some((s) => s === 'RETRABALHO')
      if (isRetrabalho && !String(it.motivo_retrabalho || '').trim()) {
        toast({
          title: 'MOTIVO DO RETRABALHO OBRIGATÓRIO',
          description: `INFORME O MOTIVO DO RETRABALHO PARA O ITEM ${String(it.itemIndex + 1).padStart(2, '0')}.`,
          variant: 'destructive',
        })
        return
      }
    }

    try {
      setSavingAllocations(true)
      const payloads = itemsToSave.map(buildPayloadForItem)

      const saved = await saveAllocationsForOrder(selectedOrder.id, payloads)
      // Eleva o status da própria OS conforme o consolidado das alocações (nunca rebaixa)
      await syncServiceOrderStatusFromAllocations(selectedOrder.id)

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
          : `DISTRIBUIÇÃO DA OS ${formatOrderOfficialNumber(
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

    // Validação: se status = RETRABALHO (no item ou em alguma tag), campo MOTIVO é obrigatório
    const isRetrabalho =
      it.status === 'RETRABALHO' ||
      Object.values(it.tag_statuses || {}).some((s) => s === 'RETRABALHO')
    if (isRetrabalho && !String(it.motivo_retrabalho || '').trim()) {
      toast({
        title: 'MOTIVO DO RETRABALHO OBRIGATÓRIO',
        description: `INFORME O MOTIVO DO RETRABALHO PARA O ITEM ${String(idx + 1).padStart(2, '0')}.`,
        variant: 'destructive',
      })
      return
    }

    try {
      setSavingAllocations(true)
      const payload = buildPayloadForItem(it)
      const saved = await saveAllocationsForOrder(selectedOrder.id, [payload])
      // Eleva o status da própria OS conforme o consolidado das alocações (nunca rebaixa)
      await syncServiceOrderStatusFromAllocations(selectedOrder.id)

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

  // Helper para determinar a unidade de execução do serviço de uma OS na listagem
  // Resumo das unidades de execução da OS e se cada unidade já está finalizada
  const getOrderExecutionSummary = (order: ServiceOrderModel): ExecutionUnitSummary => {
    const orderAllocs = allocations.filter((a) => a.service_order === order.id)
    // [0.0.1022] Lista atual de itens da OS — alocações de itens antigos (órfãs) saem
    // do cálculo de pendência
    const currentItems = parseOrderItems(order.items)

    // Se já existem alocações salvas no banco, resume descartando linhas fantasmas,
    // alocações órfãs e deduplicando por (item, tag) — executionUnitStatus
    if (orderAllocs.length > 0) {
      return summarizeOrderAllocationRows(orderAllocs, currentItems)
    }

    // Automático pelos itens (ainda sem alocação salva)
    const entries: ExecutionUnitEntry[] = []
    const items = parseOrderItems(order.items)
    if (items.length === 0) {
      entries.push({
        scope: resolveDefaultScopeForService(order.service_type || order.description || ''),
        finalized: false,
      })
    } else {
      items.forEach((it) => {
        extractServiceTagsFromItem(it, order).forEach((t) => {
          entries.push({ scope: resolveDefaultScopeForService(t), finalized: false })
        })
      })
    }

    return summarizeExecutionEntries(entries)
  }

  // Texto da unidade de execução: MATRIZ, FILIAL ou MATRIZ E FILIAL (+ TERCEIRIZADO)
  const getOrderExecutionUnitDisplay = (order: ServiceOrderModel): string => {
    const summary = getOrderExecutionSummary(order)
    const parts: string[] = []
    if (summary.hasMatriz && summary.hasFilial) parts.push('MATRIZ E FILIAL')
    else if (summary.hasFilial) parts.push('FILIAL')
    else if (summary.hasMatriz || !summary.hasTerc) parts.push('MATRIZ')
    if (summary.hasTerc) parts.push('TERCEIRIZADO')
    return parts.join(' / ')
  }

  const filteredOrders = useMemo(() => {
    // Mapa de alocações por OS
    const allocsByOrder = new Map<string, ProductionAllocationModel[]>()
    allocations.forEach((alloc) => {
      if (alloc.service_order) {
        const list = allocsByOrder.get(alloc.service_order) || []
        list.push(alloc)
        allocsByOrder.set(alloc.service_order, list)
      }
    })

    return orders.filter((o) => {
      // Regra 2: Usuário da FILIAL vê APENAS ordens com trabalho destinado à FILIAL
      if (isUserFilial) {
        const orderAllocs = allocsByOrder.get(o.id) || []
        const hasFilial = checkOrderHasFilialWork(o, orderAllocs)
        if (!hasFilial) return false
      }

      if (statusFilter !== 'TODOS') {
        // [0.0.1073] Normaliza pelo valor canônico unificado (mesma fonte da OS).
        const os = toUnifiedOrderStatus(o.status)
        if (
          statusFilter === 'PENDENTES' &&
          !['enviado a producao', 'aberta', 'em_aberto'].includes(os)
        )
          return false
        if (statusFilter === 'EM PRODUÇÃO' && os !== 'em_producao') return false
        if (statusFilter === 'RETRABALHO' && os !== 'retrabalho') return false
        if (statusFilter === 'PRONTAS' && os !== 'pronta') return false
        if (statusFilter === 'RETIRADAS' && os !== 'entregue') return false
      }

      if (searchTerm.trim()) {
        const official = formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)
        const clientName = o.expand?.client?.name || ''
        const svc = o.service_type || ''
        const execUnit = getOrderExecutionUnitDisplay(o)
        const hay = `${o.number || ''} ${official} ${clientName} ${svc} ${execUnit} ${o.description || ''} ${o.notes || ''}`
        if (!matchesSearch(hay, searchTerm)) {
          return false
        }
      }

      // Filtro por período de data da OS (data inicial e data final)
      const orderDateStr = (o.issue_date || (o as any).created || '').slice(0, 10)
      if (startDateFilter && orderDateStr && orderDateStr < startDateFilter) return false
      if (endDateFilter && orderDateStr && orderDateStr > endDateFilter) return false

      return true
    })
  }, [
    orders,
    allocations,
    units,
    isUserFilial,
    statusFilter,
    searchTerm,
    prodTypeMap,
    startDateFilter,
    endDateFilter,
  ])

  // Lista de status disponíveis conforme unidade do usuário
  const availableStatuses: ProductionAllocationStatus[] = useMemo(() => {
    return isUserFilial
      ? PRODUCTION_ALLOCATION_STATUSES_FILIAL
      : PRODUCTION_ALLOCATION_STATUSES_MATRIZ
  }, [isUserFilial])

  // Helper para obter a forma de retirada predominante de uma OS na listagem
  const getOrderRetiradaDisplay = (orderId: string): string => {
    const orderAllocs = allocations.filter((a) => a.service_order === orderId)
    if (orderAllocs.length === 0) return 'NOSSO CARRO'
    if (orderAllocs.some((a) => a.retirada === 'CLIENTE')) return 'CLIENTE'
    if (orderAllocs.some((a) => a.retirada === 'RETIRADA NA FILIAL')) return 'RETIRADA NA FILIAL'
    return 'NOSSO CARRO'
  }

  // Helper para truncar texto no PDF (limita a largura da coluna sem quebrar o layout)
  const truncatePdfText = (text: string, maxChars: number): string => {
    const clean = String(text || '').toUpperCase()
    return clean.length > maxChars ? `${clean.slice(0, maxChars - 1)}…` : clean
  }

  // Impressão da listagem filtrada da distribuição (PDF retrato, padrão do financeiro)
  const handlePrintFilteredList = async () => {
    if (generatingPdf) return
    setGeneratingPdf(true)
    try {
      let companyProfile: CompanyProfileModel | null = null
      try {
        companyProfile = await getCompanyProfile()
      } catch (err) {
        console.warn('Não foi possível carregar company_profile:', err)
      }

      let logoObj: { rgbBytes: Uint8Array; width: number; height: number } | null = null
      const logoUrl = getCompanyLogoUrl(companyProfile)
      if (logoUrl) {
        try {
          logoObj = await loadImageAsRgbBytes(logoUrl, 160)
        } catch {
          logoObj = null
        }
      }

      const doc = new SimplePdfDocument('landscape')
      const marginX = 36
      const contentWidth = doc.pageWidth - marginX * 2
      let currentY = 36

      const COLOR_BLUE: [number, number, number] = [0x20 / 255, 0x70 / 255, 0xa0 / 255]
      const COLOR_DARK: [number, number, number] = [0x22 / 255, 0x30 / 255, 0x1e / 255]
      const COLOR_MUTED: [number, number, number] = [0x6e / 255, 0x7a / 255, 0x68 / 255]
      const COLOR_BORDER: [number, number, number] = [0xdc / 255, 0xe8 / 255, 0xd6 / 255]
      const COLOR_BG_LIGHT: [number, number, number] = [0xf8 / 255, 0xfa / 255, 0xf7 / 255]

      const periodText =
        startDateFilter || endDateFilter
          ? `PERÍODO: ${startDateFilter ? formatDate2Digits(startDateFilter) : '—'} A ${endDateFilter ? formatDate2Digits(endDateFilter) : '—'}`
          : 'PERÍODO: COMPLETO'

      const drawHeader = () => {
        const headerHeight = 65
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: headerHeight,
          fillColor: [1, 1, 1],
        })

        if (logoObj) {
          const targetW = 60
          const targetH = (logoObj.height / logoObj.width) * targetW
          doc.drawImage({
            x: marginX,
            y: currentY + 2,
            width: targetW,
            height: Math.min(targetH, 48),
            imgWidth: logoObj.width,
            imgHeight: logoObj.height,
            rgbBytes: logoObj.rgbBytes,
          })
        } else {
          doc.drawRect({
            x: marginX,
            y: currentY + 2,
            width: 44,
            height: 44,
            fillColor: COLOR_BLUE,
          })
          doc.drawText({
            text: 'MB',
            x: marginX + 11,
            y: currentY + 30,
            fontSize: 16,
            font: 'F2',
            color: [1, 1, 1],
          })
        }

        const textStartX = marginX + (logoObj ? 68 : 52)
        const legalName = (companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()
        doc.drawText({
          text: legalName,
          x: textStartX,
          y: currentY + 14,
          fontSize: 13,
          font: 'F2',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: 'SOLUÇÃO EM CORTE E DOBRA',
          x: textStartX,
          y: currentY + 26,
          fontSize: 8.5,
          font: 'F1',
          color: COLOR_BLUE,
        })

        const formatAddr = (profile?: CompanyProfileModel | null) => {
          if (!profile) return ''
          const parts: string[] = []
          let street = profile.address?.trim() || ''
          if (profile.number?.trim()) {
            street = street ? `${street}, ${profile.number.trim()}` : profile.number.trim()
          }
          if (profile.complement?.trim()) {
            street = street ? `${street} - ${profile.complement.trim()}` : profile.complement.trim()
          }
          if (street) parts.push(street)
          if (profile.neighborhood?.trim()) parts.push(profile.neighborhood.trim())
          const cityState = [profile.city?.trim(), profile.state?.trim()]
            .filter(Boolean)
            .join(' - ')
          if (cityState) parts.push(cityState)
          if (profile.postal_code?.trim()) parts.push(`CEP ${profile.postal_code.trim()}`)
          return parts.join(' · ').toUpperCase()
        }

        const addr = formatAddr(companyProfile)
        if (addr) {
          doc.drawText({
            text: addr.slice(0, 85),
            x: textStartX,
            y: currentY + 38,
            fontSize: 7,
            font: 'F1',
            color: COLOR_MUTED,
          })
        }

        const companyPhone = companyProfile?.whatsapp?.trim() || companyProfile?.phone?.trim() || ''
        const companyEmail = companyProfile?.email?.trim() || ''
        const contactLine = [
          companyPhone ? `WHATSAPP: ${companyPhone}` : '',
          companyEmail ? `E-MAIL: ${companyEmail}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
          .toUpperCase()

        if (contactLine) {
          doc.drawText({
            text: contactLine.slice(0, 85),
            x: textStartX,
            y: currentY + 48,
            fontSize: 7,
            font: 'F1',
            color: COLOR_MUTED,
          })
        }

        const rightBoxW = 160
        const rightBoxX = marginX + contentWidth - rightBoxW
        doc.drawRect({
          x: rightBoxX,
          y: currentY + 2,
          width: rightBoxW,
          height: 44,
          fillColor: COLOR_BG_LIGHT,
          strokeColor: COLOR_BLUE,
          lineWidth: 1,
        })

        const cnpjLine = companyProfile?.cnpj?.trim() ? `CNPJ ${companyProfile.cnpj.trim()}` : ''
        doc.drawText({
          text: cnpjLine,
          x: rightBoxX + 10,
          y: currentY + 12,
          fontSize: 7.5,
          font: 'F2',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: 'DISTRIBUICAO DE SERVICOS',
          x: rightBoxX + 10,
          y: currentY + 22,
          fontSize: 8.5,
          font: 'F2',
          color: COLOR_BLUE,
        })

        const nowStr = formatDate2Digits(new Date().toISOString())
        doc.drawText({
          text: `DATA: ${nowStr}`,
          x: rightBoxX + 10,
          y: currentY + 29,
          fontSize: 8,
          font: 'F1',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: `REGISTROS: ${filteredOrders.length}`,
          x: rightBoxX + 10,
          y: currentY + 43,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_MUTED,
        })

        // Linha de filtros aplicados (busca e período) logo abaixo do cabeçalho
        const periodText =
          startDateFilter || endDateFilter
            ? `PERÍODO: ${startDateFilter ? formatDate2Digits(startDateFilter) : '—'} A ${endDateFilter ? formatDate2Digits(endDateFilter) : '—'}`
            : 'PERÍODO: COMPLETO'
        const filterLine = searchTerm.trim()
          ? `${periodText} · BUSCA: ${truncatePdfText(searchTerm, 28)}`
          : periodText
        doc.drawText({
          text: truncatePdfText(filterLine, 90),
          x: marginX + 4,
          y: currentY + headerHeight + 8,
          fontSize: 7,
          font: 'F2',
          color: COLOR_DARK,
        })

        currentY += headerHeight
        doc.drawLine({
          x1: marginX,
          y1: currentY,
          x2: marginX + contentWidth,
          y2: currentY,
          color: COLOR_BLUE,
          lineWidth: 1.5,
        })
        currentY += 10
      }

      const drawTableHeaders = () => {
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: 18,
          fillColor: COLOR_BG_LIGHT,
          strokeColor: COLOR_BORDER,
          lineWidth: 0.5,
        })

        const headers: Array<[string, number, number]> = [
          ['OS', colX.os, COL_W.os],
          ['DATA', colX.data, COL_W.data],
          ['RET', colX.ret, COL_W.ret],
          ['CLIENTE', colX.cliente, COL_W.cliente],
          ['ITEM (PEÇA / SERVIÇO)', colX.item, COL_W.item],
          ['UND. EXECUÇÃO', colX.und, COL_W.und],
          ['RETIRADA', colX.retirada, COL_W.retirada],
          ['STATUS', colX.status, COL_W.status],
        ]
        headers.forEach(([label, x, w]) => {
          const lines = wrapPdfText(label, w - 8, 7, true, 2)
          const top = (18 - lines.length * 8) / 2
          lines.forEach((line, idx) => {
            doc.drawText({
              text: line,
              x: x + 4,
              y: currentY + top + (idx + 1) * 8 - 1.5,
              fontSize: 7,
              font: 'F2',
              color: COLOR_BLUE,
            })
          })
        })
        drawColumnSeparators(currentY, 18)

        currentY += 18
      }

      // Larguras para orientação paisagem (pageWidth 841.89, marginX 36, área útil ~769.89).
      // Cada coluna é contida na própria largura: o texto quebra em linhas internas à célula.
      const COL_W = {
        os: 62,
        data: 50,
        ret: 66,
        cliente: 160,
        item: 220,
        und: 66,
        retirada: 56,
        status: 89,
      }
      // Posições x das colunas (acumuladas a partir de marginX)
      const colX = {
        os: marginX,
        data: marginX + COL_W.os,
        ret: marginX + COL_W.os + COL_W.data,
        cliente: marginX + COL_W.os + COL_W.data + COL_W.ret,
        item: marginX + COL_W.os + COL_W.data + COL_W.ret + COL_W.cliente,
        und: marginX + COL_W.os + COL_W.data + COL_W.ret + COL_W.cliente + COL_W.item,
        retirada:
          marginX + COL_W.os + COL_W.data + COL_W.ret + COL_W.cliente + COL_W.item + COL_W.und,
        status:
          marginX +
          COL_W.os +
          COL_W.data +
          COL_W.ret +
          COL_W.cliente +
          COL_W.item +
          COL_W.und +
          COL_W.retirada,
      }

      // Separadores verticais de coluna, fechando exatamente nas bordas de cada célula
      const drawColumnSeparators = (top: number, height: number) => {
        ;[
          colX.data,
          colX.ret,
          colX.cliente,
          colX.item,
          colX.und,
          colX.retirada,
          colX.status,
        ].forEach((x) => {
          doc.drawLine({
            x1: x,
            y1: top,
            x2: x,
            y2: top + height,
            color: COLOR_BORDER,
            lineWidth: 0.5,
          })
        })
      }

      drawHeader()
      drawTableHeaders()

      if (filteredOrders.length === 0) {
        doc.drawText({
          text: 'NENHUMA ORDEM DE SERVIÇO ENCONTRADA PARA OS FILTROS APLICADOS.',
          x: marginX + 4,
          y: currentY + 14,
          fontSize: 8,
          font: 'F1',
          color: COLOR_MUTED,
        })
      }

      const drawStatusBadge = (
        x: number,
        y: number,
        width: number,
        label: string,
        color: [number, number, number],
      ) => {
        doc.drawRect({
          x,
          y,
          width,
          height: 10,
          fillColor: [1, 1, 1],
          strokeColor: color,
          lineWidth: 0.6,
        })
        doc.drawText({
          text: label,
          x: x + 2,
          y: y + 7,
          fontSize: 6,
          font: 'F2',
          color,
        })
      }

      const CELL_LINE_H = 9
      for (let i = 0; i < filteredOrders.length; i++) {
        const ord = filteredOrders[i]

        const offNum = formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year)
        const orderAllocs = allocations.filter((a) => a.service_order === ord.id)
        const orderDataRetirada = orderAllocs
          .map((a) => a.data_finalizacao)
          .filter(Boolean)
          .sort()
          .reverse()[0]
        const clientName = ord.client_name || ord.expand?.client?.name || '-'
        const itemText = ord.service_type || ord.description || '-'
        const execSummary = getOrderExecutionSummary(ord)
        // [0.0.1073] Rótulo do PDF usa a lista unificada (mesmos nomes da OS)
        const ordStatusPdf = toUnifiedOrderStatus(ord.status)
        const isRetrabalhoOrd =
          ordStatusPdf === 'retrabalho' ||
          orderAllocs.some((a) => {
            if (a.status === 'RETRABALHO') return true
            const tagStatuses = parseJsonMapSafe(a.tag_statuses)
            return Object.values(tagStatuses).some((s) => String(s).toUpperCase() === 'RETRABALHO')
          })
        const orderRetirada = getOrderRetiradaDisplay(ord.id)
        // [0.0.1075] O status REAL da OS gravado no banco vence (mesma regra da tabela):
        // PAUSADA/RETRABALHO/CLIENTE AVISADO manuais não são tapados pela unidade
        // de execução finalizada. Cliente Avisado e Entregue seguem fora dos pendentes.
        const isPronta = isExecutionUnitReady(execSummary) || ordStatusPdf === 'pronta'
        const statusLabel =
          ordStatusPdf === 'pausada'
            ? 'PAUSADA'
            : ordStatusPdf === 'retrabalho' || (isRetrabalhoOrd && ordStatusPdf !== 'pronta')
              ? 'RETRABALHO'
              : ordStatusPdf === 'cliente_avisado' || ordStatusPdf === 'avisado_cliente'
                ? getUnifiedOrderStatusLabel(ordStatusPdf) || 'ABERTA'
                : ordStatusPdf === 'entregue'
                  ? 'ENTREGUE'
                  : isPronta
                    ? 'FINALIZADO'
                    : getUnifiedOrderStatusLabel(ordStatusPdf) || 'ABERTA'
        const statusColor: [number, number, number] =
          ordStatusPdf === 'pausada'
            ? [0x33 / 255, 0x41 / 255, 0x55 / 255]
            : ordStatusPdf === 'retrabalho' || (isRetrabalhoOrd && ordStatusPdf !== 'pronta')
              ? [0xc2 / 255, 0x41 / 255, 0x0c / 255]
              : isPronta
                ? [0x15 / 255, 0x80 / 255, 0x3d / 255]
                : COLOR_BLUE

        const cellSpecs: Array<{
          text: string
          col: keyof typeof COL_W
          size: number
          font: 'F1' | 'F2'
        }> = [
          { text: offNum, col: 'os', size: 7.5, font: 'F2' },
          {
            text: formatDate2Digits(ord.issue_date || (ord as any).created),
            col: 'data',
            size: 7.5,
            font: 'F1',
          },
          {
            text: orderDataRetirada ? `RET: ${formatDate2Digits(orderDataRetirada)}` : '-',
            col: 'ret',
            size: 7.5,
            font: 'F1',
          },
          { text: clientName, col: 'cliente', size: 7.5, font: 'F1' },
          { text: itemText, col: 'item', size: 7, font: 'F1' },
          { text: getOrderExecutionUnitDisplay(ord), col: 'und', size: 7, font: 'F1' },
          { text: orderRetirada, col: 'retirada', size: 7, font: 'F1' },
        ]
        // Quebra cada célula dentro da própria largura; a linha do registro cresce pela célula mais alta
        const wrapped = cellSpecs.map((c) => ({
          ...c,
          lines: wrapPdfText(
            String(c.text || '-').toUpperCase(),
            COL_W[c.col] - 8,
            c.size,
            c.font === 'F2',
          ),
        }))
        const maxLines = Math.max(1, ...wrapped.map((c) => c.lines.length))
        const rowH = Math.max(18, maxLines * CELL_LINE_H + 6)

        if (currentY + rowH > doc.pageHeight - 50) {
          doc.addPage()
          currentY = 36
          drawHeader()
          drawTableHeaders()
        }

        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: rowH,
          fillColor: i % 2 === 0 ? [1, 1, 1] : [0.98, 0.99, 0.98],
          strokeColor: COLOR_BORDER,
          lineWidth: 0.5,
        })

        wrapped.forEach((c) => {
          const x = colX[c.col]
          const blockTop = (rowH - c.lines.length * CELL_LINE_H) / 2
          c.lines.forEach((line, idx) => {
            doc.drawText({
              text: line,
              x: x + 4,
              y: currentY + blockTop + (idx + 1) * CELL_LINE_H - 2,
              fontSize: c.size,
              font: c.font,
              color: COLOR_DARK,
            })
          })
        })
        drawColumnSeparators(currentY, rowH)

        drawStatusBadge(
          colX.status + 4,
          currentY + (rowH - 10) / 2,
          78,
          statusLabel.slice(0, 14),
          statusColor,
        )

        currentY += rowH
      }

      // Rodapé da última página
      doc.drawText({
        text: `${(companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()} · SISTEMA ERP MRT BUSMAR · DOCUMENTO GERADO EM ${formatDate2Digits(new Date().toISOString())}`.slice(
          0,
          95,
        ),
        x: marginX,
        y: doc.pageHeight - 22,
        fontSize: 6.5,
        font: 'F1',
        color: COLOR_MUTED,
      })

      const pdfBytes = doc.buildPdf()
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `DISTRIBUICAO_SERVICOS_${new Date().toISOString().slice(0, 10)}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 3000)

      toast({
        title: 'PDF GERADO',
        description: 'LISTA DA DISTRIBUIÇÃO GERADA COM SUCESSO.',
      })
    } catch (err: any) {
      console.error('Erro ao gerar PDF da distribuição:', err)
      toast({
        title: 'ERRO AO GERAR PDF',
        description: err?.message || 'FALHA AO GERAR O PDF DA LISTA.',
        variant: 'destructive',
      })
    } finally {
      setGeneratingPdf(false)
    }
  }

  // Helper para verificar se uma tag específica está destinada à FILIAL
  const isTagFilialTarget = (item: EditableAllocationItem, tag: string): boolean => {
    const scope = item.tag_scopes?.[tag] || item.exec_scope || 'MATRIZ'
    if (scope === 'FILIAL') return true
    const delivery = item.tag_deliveries?.[tag] || item.delivery_unit
    if (delivery && (delivery === 'FILIAL' || filialUnitIds.includes(delivery))) return true
    return false
  }

  // Helper para verificar se um item inteiro deve ser exibido para o usuário
  // Usuário FILIAL nunca vê serviços de matriz nem terceirizados
  const shouldDisplayItem = (item: EditableAllocationItem): boolean => {
    if (isUserMatriz) return true
    // Para usuário FILIAL:
    if (item.exec_scope === 'FILIAL') return true
    if (item.exec_unit && filialUnitIds.includes(item.exec_unit)) return true
    if (
      item.delivery_unit &&
      (item.delivery_unit === 'FILIAL' || filialUnitIds.includes(item.delivery_unit))
    ) {
      return true
    }
    if (item.serviceTags && item.serviceTags.length > 0) {
      return item.serviceTags.some((tag) => isTagFilialTarget(item, tag))
    }
    return false
  }

  // Modal de importação em lote da distribuição (status/unidade/retirada por Nº OS)
  const distributionImportColumns: ImportColumnDefinition[] = [
    {
      key: 'order_number',
      label: 'Nº OS',
      required: true,
      example: 'OS 0001/2026',
    },
    {
      key: 'issue_date',
      label: 'DATA (DD/MM/AAAA)',
      example: '12/11/2026',
      validate: (v) => {
        if (v.trim() && !parseFlexibleDateToISO(v)) return 'DATA INVÁLIDA (USE DD/MM/AAAA)'
        return null
      },
    },
    {
      key: 'status',
      label: 'STATUS',
      example: 'EM PRODUÇÃO',
      validate: (v) => {
        const s = v.trim().toUpperCase()
        if (s && !VALID_IMPORT_ALLOCATION_STATUSES.includes(s)) {
          return 'STATUS INVÁLIDO (USE: PENDENTE, EM PRODUÇÃO, PRONTA, RETIRADO OU RETRABALHO)'
        }
        return null
      },
    },
    {
      key: 'exec_unit',
      label: 'UND. EXECUÇÃO DO SERVIÇO',
      example: 'MATRIZ',
    },
    {
      key: 'retirada',
      label: 'RETIRADA',
      example: 'NOSSO CARRO',
      validate: (v) => {
        const s = v.trim().toUpperCase()
        if (s && s !== 'NOSSO CARRO' && s !== 'CLIENTE' && s !== 'RETIRADA NA FILIAL') {
          return 'RETIRADA DEVE SER "NOSSO CARRO", "CLIENTE" OU "RETIRADA NA FILIAL"'
        }
        return null
      },
    },
  ]

  const handleBatchImportDistribution = async (rows: Record<string, string>[]) => {
    let imported = 0
    let failed = 0
    const errors: string[] = []

    for (const r of rows) {
      try {
        const num = (r.order_number || '').trim().toUpperCase()
        if (!num) throw new Error('INFORME O Nº DA OS')

        // Localiza a OS pelo número oficial OU pelo número puro (só dígitos)
        const digits = num.replace(/\D/g, '')
        const ord = orders.find((o) => {
          const officialDigits = formatOrderOfficialNumber(
            o.number,
            o.order_seq,
            o.order_year,
          ).replace(/\D/g, '')
          return (
            (o.number || '').replace(/\D/g, '') === digits ||
            officialDigits === digits ||
            formatOrderOfficialNumber(o.number, o.order_seq, o.order_year).trim().toUpperCase() ===
              num
          )
        })
        if (!ord) throw new Error(`OS "${num}" NÃO ENCONTRADA NA LISTA`)

        const orderAllocs = allocations.filter((a) => a.service_order === ord.id)
        if (orderAllocs.length === 0) {
          throw new Error('OS SEM ITENS DISTRIBUÍDOS — ABRA A OS E DISTRIBUA OS SERVIÇOS PRIMEIRO')
        }

        const statusInput = (r.status || '').trim().toUpperCase()
        if (statusInput && !VALID_IMPORT_ALLOCATION_STATUSES.includes(statusInput)) {
          throw new Error(
            'STATUS INVÁLIDO (USE: PENDENTE, EM PRODUÇÃO, PRONTA, RETIRADO OU RETRABALHO)',
          )
        }

        const retiradaInput = (r.retirada || '').trim().toUpperCase()
        if (
          retiradaInput &&
          retiradaInput !== 'NOSSO CARRO' &&
          retiradaInput !== 'CLIENTE' &&
          retiradaInput !== 'RETIRADA NA FILIAL'
        ) {
          throw new Error('RETIRADA DEVE SER "NOSSO CARRO", "CLIENTE" OU "RETIRADA NA FILIAL"')
        }

        // Unidade de execução informada: aceita NOME da unidade operacional ou TIPO (MATRIZ/FILIAL)
        const execName = (r.exec_unit || '').trim().toUpperCase()
        let execUnitId: string | undefined
        if (execName) {
          const unit = units.find(
            (u) =>
              (u.nome || '').trim().toUpperCase() === execName ||
              (u.tipo || '').trim().toUpperCase() === execName,
          )
          if (!unit) {
            throw new Error(`UNIDADE DE EXECUÇÃO "${execName}" NÃO ENCONTRADA NO CADASTRO`)
          }
          execUnitId = unit.id
        }

        // Atualiza todas as alocações (e tags) da OS com o status/retirada/unidade informados
        await saveAllocationsForOrder(
          ord.id,
          orderAllocs.map((a) => {
            const tagStatuses = parseJsonMapSafe(a.tag_statuses)
            const nextTagStatuses: TagStatusMap = {}
            Object.keys(tagStatuses).forEach((tag) => {
              nextTagStatuses[tag] = (statusInput || tagStatuses[tag]) as ProductionAllocationStatus
            })
            return {
              id: a.id,
              service_order_item_id: a.service_order_item_id,
              service_type: a.service_type,
              exec_scope: a.exec_scope,
              exec_unit: execUnitId || a.exec_unit,
              delivery_unit: a.delivery_unit,
              status: (statusInput || a.status) as ProductionAllocationStatus,
              observacoes: a.observacoes,
              responsavel: a.responsavel,
              touched: true,
              tag_scopes: parseJsonMapSafe(a.tag_scopes) as TagScopeMap,
              tag_statuses: nextTagStatuses,
              tag_deliveries: parseJsonMapSafe(a.tag_deliveries) as TagDeliveryMap,
              retirada: retiradaInput || a.retirada || 'NOSSO CARRO',
            }
          }),
        )
        imported++
      } catch (err: any) {
        failed++
        errors.push(`LINHA "${r.order_number || '?'}": ${err?.message || 'FALHA AO GRAVAR'}`)
      }
    }

    return { imported, failed, errors }
  }

  return (
    <div className="space-y-3 p-2.5 sm:p-4 max-w-7xl mx-auto uppercase">
      {/* Cabeçalho da página — padrão azul sólido (0.0.722) */}
      <ModuleHeader
        badge="PRODUÇÃO"
        context="DISTRIBUIÇÃO · MRT BUSMAR"
        title="Produção — Distribuição de Serviços"
        description="DISTRIBUIÇÃO AUTOMÁTICA POR TIPO DE SERVIÇO COM AJUSTE MANUAL (MATRIZ / FILIAL / TERCEIRIZADO)."
        actions={
          <>
            {(isAdmin || canExport) && (
              <ExportDataButton
                filename="PRODUCAO_DISTRIBUICAO_MRT_BUSMAR"
                headerAction
                columns={[
                  {
                    header: 'Nº OS',
                    formatter: (ord: ServiceOrderModel) =>
                      formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year),
                  },
                  {
                    header: 'DATA',
                    formatter: (ord: ServiceOrderModel) =>
                      formatDate2Digits(ord.issue_date || (ord as any).created),
                  },
                  {
                    header: 'STATUS DA PRODUÇÃO',
                    formatter: (ord: ServiceOrderModel) =>
                      getUnifiedOrderStatusLabel(toUnifiedOrderStatus(ord.status)) || 'ABERTA',
                  },
                  {
                    header: 'UNIDADE DE EXECUÇÃO',
                    formatter: (ord: ServiceOrderModel) =>
                      getOrderExecutionUnitDisplay(ord).toUpperCase(),
                  },
                  {
                    header: 'CLIENTE',
                    formatter: (ord: ServiceOrderModel) =>
                      ord.client_name || ord.expand?.client?.name || '-',
                  },
                ]}
                data={filteredOrders}
                tooltipText="EXPORTAR PRODUÇÃO (CSV / EXCEL)"
              />
            )}

            <ImportDataModal
              title="IMPORTAR DISTRIBUIÇÃO DE PRODUÇÃO"
              templateFilename="MODELO_IMPORTACAO_DISTRIBUICAO_PRODUCAO"
              columns={distributionImportColumns}
              examples={[
                {
                  'Nº OS': 'OS 0001/2026',
                  'DATA (DD/MM/AAAA)': '12/11/2026',
                  STATUS: 'EM PRODUÇÃO',
                  'UND. EXECUÇÃO DO SERVIÇO': 'MATRIZ',
                  RETIRADA: 'NOSSO CARRO',
                },
              ]}
              onImport={handleBatchImportDistribution}
              onSuccess={loadData}
              buttonTooltip="IMPORTAR DISTRIBUIÇÃO (STATUS / UND. EXECUÇÃO / RETIRADA POR Nº OS)"
              headerAction
            />

            {/* Badge indicando a Unidade do Usuário Logado */}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold uppercase shadow-2xs ${
                isUserFilial
                  ? 'bg-[#B45309] text-white border border-[#92400E]'
                  : 'bg-white/15 text-white border border-white/40'
              }`}
            >
              <Factory className="h-3.5 w-3.5" />
              UNIDADE: {userUnidade}
              {isUserFilial ? ' (VISÃO FILIAL)' : ' (VISÃO COMPLETA MATRIZ)'}
            </span>

            <Link to="/producao/unidades">
              <Button
                type="button"
                className="h-10 px-4 rounded-xl bg-transparent border border-white text-white text-xs font-bold uppercase flex items-center gap-2 shadow-none hover:!bg-[rgba(255,255,255,0.12)] hover:!text-white"
              >
                <Factory className="h-3.5 w-3.5 text-white" />
                <span>UNIDADES OPERACIONAIS</span>
              </Button>
            </Link>
          </>
        }
      />

      {/* Painel Resumo no Topo — Padrão azul #2070A0 com escrita branca (identidade do sistema) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-2.5 rounded-xl bg-[#2070A0] border border-[#154C6D] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-white uppercase">PENDENTES / ENV. PRODUÇÃO</p>
          <p className="text-lg font-serif italic font-bold text-white">{stats.pendentes}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#2070A0] border border-[#154C6D] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-white uppercase">EM PRODUÇÃO</p>
          <p className="text-lg font-serif italic font-bold text-white">{stats.emProducao}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#2070A0] border border-[#154C6D] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-white uppercase">FINALIZADO</p>
          <p className="text-lg font-serif italic font-bold text-white">{stats.finalizados}</p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#2070A0] border border-[#154C6D] shadow-2xs space-y-0.5">
          <p className="text-[10px] font-bold text-white uppercase">RETRABALHO</p>
          <p className="text-lg font-serif italic font-bold text-white">{stats.retrabalho}</p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#2070A0]" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: N.º DA OS, STATUS OU UND. EXECUÇÃO..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value.toUpperCase())}
            className="h-8 pl-8 pr-3 rounded-lg border-[#DCE8D6] bg-white text-xs uppercase"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filtro por Período de Data da OS (mesmo padrão do financeiro) */}
          <div className="flex items-center gap-1.5 bg-[#F2F7FA] px-2.5 py-1.5 rounded-xl border border-[#D6E3EE] shrink-0">
            <Calendar className="h-3.5 w-3.5 text-[#2070A0] shrink-0" />
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">DE:</span>
              <Input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                className="h-7 w-28 sm:w-32 border-0 bg-transparent p-0 text-xs font-semibold text-[#22301E] uppercase focus-visible:ring-0"
                title="Data inicial da OS"
              />
            </div>
            <span className="text-[#6E7A68] text-xs">·</span>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">ATÉ:</span>
              <Input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                className="h-7 w-28 sm:w-32 border-0 bg-transparent p-0 text-xs font-semibold text-[#22301E] uppercase focus-visible:ring-0"
                title="Data final da OS"
              />
            </div>
            {(startDateFilter || endDateFilter) && (
              <button
                type="button"
                onClick={() => {
                  setStartDateFilter('')
                  setEndDateFilter('')
                }}
                className="text-[10px] font-bold text-[#C76A5A] hover:underline uppercase ml-1"
                title="Limpar período"
              >
                LIMPAR
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 rounded-lg border-[#DCE8D6] bg-white text-xs font-semibold uppercase min-w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6] uppercase">
                <SelectItem value="TODOS" className="text-xs uppercase">
                  TODOS OS STATUS
                </SelectItem>
                <SelectItem value="PENDENTES" className="text-xs uppercase">
                  PENDENTES
                </SelectItem>
                <SelectItem value="EM PRODUÇÃO" className="text-xs uppercase">
                  EM PRODUÇÃO
                </SelectItem>
                <SelectItem value="RETRABALHO" className="text-xs uppercase">
                  RETRABALHO
                </SelectItem>
                <SelectItem value="PRONTAS" className="text-xs uppercase">
                  PRONTAS
                </SelectItem>
                <SelectItem value="RETIRADAS" className="text-xs uppercase">
                  RETIRADAS
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Botão de impressão da lista filtrada (ao lado dos filtros, fora da caixa de busca) */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={generatingPdf}
                  onClick={handlePrintFilteredList}
                  className="h-8 w-8 rounded-lg border-[#DCE8D6] text-[#2070A0] hover:bg-[#EFF6FA] shrink-0 font-bold uppercase transition-all"
                  aria-label="IMPRIMIR BUSCA"
                >
                  {generatingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2070A0]" />
                  ) : (
                    <Printer className="h-3.5 w-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="uppercase">IMPRIMIR BUSCA (PDF)</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Listagem de Ordens de Serviço — COLUNAS: N.º OS / CLIENTE / DATA / STATUS / UND. EXECUÇÃO DO SERVIÇO */}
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
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="bg-[#2070A0] border-b border-[#154C6D] text-white font-semibold uppercase sticky top-0 z-10">
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[150px]">Nº OS</th>
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[180px]">CLIENTE</th>
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[120px]">DATA</th>
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[140px]">STATUS</th>
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[220px]">
                    UND. EXECUÇÃO DO SERVIÇO
                  </th>
                  <th className="py-2.5 px-4 font-semibold uppercase min-w-[140px]">RETIRADA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF4]">
                {filteredOrders.map((ord) => {
                  const offNum = formatOrderOfficialNumber(
                    ord.number,
                    ord.order_seq,
                    ord.order_year,
                  )
                  const execSummary = getOrderExecutionSummary(ord)
                  const ordStatus = toUnifiedOrderStatus(ord.status) as UnifiedOrderStatus
                  const orderAllocs = allocations.filter((a) => a.service_order === ord.id)
                  const isRetrabalhoOrd =
                    ordStatus === 'retrabalho' ||
                    orderAllocs.some((a) => {
                      if (a.status === 'RETRABALHO') return true
                      const tagStatuses = parseJsonMapSafe(a.tag_statuses)
                      return Object.values(tagStatuses).some(
                        (s) => String(s).toUpperCase() === 'RETRABALHO',
                      )
                    })
                  const orderRetirada = getOrderRetiradaDisplay(ord.id)
                  const orderDataRetirada = orderAllocs
                    .map((a) => a.data_finalizacao)
                    .filter(Boolean)
                    .sort()
                    .reverse()[0]

                  return (
                    <tr
                      key={ord.id}
                      onClick={() => handleOpenDistribution(ord)}
                      className="hover:bg-[#F2F7FA] transition-colors cursor-pointer group"
                      title="CLIQUE PARA ABRIR A DISTRIBUIÇÃO DESTA OS"
                    >
                      {/* N.º OS */}
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-[#2070A0] bg-[#EFF6FA] px-2.5 py-1 rounded-md border border-[#A5CBE3] uppercase group-hover:border-[#2070A0]">
                          {offNum}
                        </span>
                      </td>

                      {/* CLIENTE — [0.0.1156] nome do cliente da OS (expand reidratado pelo getServiceOrders) */}
                      <td className="py-2.5 px-4 max-w-[220px]">
                        <span
                          className="font-medium text-xs text-[#22301E] dark:text-[#E1EAF2] uppercase truncate block"
                          title={ord.expand?.client?.name || ''}
                        >
                          {ord.expand?.client?.name?.toUpperCase() || '—'}
                        </span>
                      </td>

                      {/* DATA */}
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-[#556350]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{formatDate2Digits(ord.issue_date || (ord as any).created)}</span>
                          {orderDataRetirada && (
                            <span
                              className="text-[10px] text-[#1B5E86] font-bold bg-[#E3EEF6] px-1.5 py-0.5 rounded border border-[#D6E3EE]"
                              title="DATA DA RETIRADA"
                            >
                              RET: {formatDate2Digits(orderDataRetirada)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* STATUS — [0.0.1075] reflete o status REAL da OS gravado no banco
                          (lista unificada, mesmos nomes da OS). O status manual da OS
                          (PAUSADA/RETRABALHO/CLIENTE AVISADO) vence a unidade de execução
                          finalizada — nunca mais "FINALIZADO" para uma OS PAUSADA. Cliente
                          Cliente e Entregue continuam fora dos pendentes da lista. */}
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <OrderStatusQuickChange
                          orderId={ord.id}
                          currentStatus={ord.status}
                          canEdit={canUpdateOS}
                          onChanged={(updated) =>
                            setOrders((prev) =>
                              prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
                            )
                          }
                        >
                          {ordStatus === 'pausada' ? (
                            <Badge className="font-bold text-[10px] uppercase bg-[#E2E8F0] text-[#334155] border-[#CBD5E1] border px-2.5 py-0.5">
                              PAUSADA
                            </Badge>
                          ) : ordStatus === 'retrabalho' ||
                            (isRetrabalhoOrd && ordStatus !== 'pronta') ? (
                            <Badge className="font-bold text-[10px] uppercase bg-[#FFEDD5] text-[#C2410C] border-[#FDBA74] border px-2.5 py-0.5">
                              RETRABALHO
                            </Badge>
                          ) : ordStatus === 'cliente_avisado' ? (
                            <Badge className="font-bold text-[10px] uppercase bg-[#F3E8FF] text-[#7C3AED] border-[#DDD6FE] border px-2.5 py-0.5">
                              {getUnifiedOrderStatusLabel(ordStatus)}
                            </Badge>
                          ) : ordStatus === 'entregue' ? (
                            <Badge className="font-bold text-[10px] uppercase bg-[#E0E7FF] text-[#4338CA] border-[#C7D2FE] border px-2.5 py-0.5">
                              ENTREGUE
                            </Badge>
                          ) : isExecutionUnitReady(execSummary) || ordStatus === 'pronta' ? (
                            <Badge className="font-bold text-[10px] uppercase bg-[#DCFCE7] text-[#15803D] border-[#86EFAC] border px-2.5 py-0.5">
                              {EXECUTION_READY_LABEL}
                            </Badge>
                          ) : (
                            <Badge className="font-bold text-[10px] uppercase bg-[#E3EEF6] text-[#1B5E86] border-[#D6E3EE] border px-2.5 py-0.5">
                              {getUnifiedOrderStatusLabel(ordStatus) || 'ABERTA'}
                            </Badge>
                          )}
                        </OrderStatusQuickChange>
                      </td>

                      {/* UND. EXECUÇÃO DO SERVIÇO */}
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <ExecutionUnitStatusBadges summary={execSummary} hideReadyLabel />
                      </td>

                      {/* RETIRADA */}
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <Badge
                          className={`font-bold text-[10px] uppercase border px-2.5 py-0.5 ${
                            orderRetirada === 'CLIENTE'
                              ? 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
                              : 'bg-[#E3EEF6] text-[#1B5E86] border-[#D6E3EE]'
                          }`}
                        >
                          {orderRetirada}
                        </Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL DE DISTRIBUIÇÃO */}
      <Dialog open={distributionModalOpen} onOpenChange={setDistributionModalOpen}>
        <DialogContent className="distrib-modal w-[98vw] max-w-[96vw] xl:max-w-7xl max-h-[92vh] rounded-2xl border-[#D6E3EE] p-0 flex flex-col bg-[#F9FBFD] shadow-2xl overflow-hidden focus:outline-none my-auto uppercase">
          {selectedOrder && (
            <div className="flex flex-col max-h-[92vh] overflow-hidden uppercase">
              {/* Cabeçalho Compacto do Modal — Azul Oficial #2070A0 com texto/ícones brancos */}
              <div className="px-4 py-2.5 sm:px-5 sm:py-2.5 pr-14 border-b border-[#154C6D] bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] shrink-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <Layers className="h-5 w-5 text-white shrink-0" />
                    {/* 0.0.1310: formatOrderOfficialNumber já retorna "OS 0001/2026" — não repetir o prefixo (ficava "OS OS") */}
                    <DialogTitle className="font-serif italic font-bold text-base sm:text-lg text-white uppercase truncate">
                      DISTRIBUIÇÃO{' '}
                      {formatOrderOfficialNumber(
                        selectedOrder.number,
                        selectedOrder.order_seq,
                        selectedOrder.order_year,
                      )}
                    </DialogTitle>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      className={`font-bold uppercase text-[10px] px-2.5 py-0.5 shadow-2xs ${
                        isUserFilial
                          ? 'bg-white/20 text-white border border-white/40'
                          : 'bg-white/25 text-white border border-white/50'
                      }`}
                    >
                      {isUserFilial ? 'VISÃO FILIAL — STATUS DE PRODUÇÃO' : 'DEFINIÇÃO PELA MATRIZ'}
                    </Badge>
                    <Badge
                      variant="outline"
                      className="border-white/40 bg-white/15 text-white font-mono text-[10px] px-2 py-0.5 uppercase"
                    >
                      {itemsAllocation.filter((it) => shouldDisplayItem(it)).length}{' '}
                      {itemsAllocation.filter((it) => shouldDisplayItem(it)).length === 1
                        ? 'ITEM'
                        : 'ITENS'}
                    </Badge>
                  </div>
                </div>

                {/* Subtítulo / Instrução */}
                <DialogDescription className="text-xs text-white/90 bg-white/10 border border-white/25 rounded-lg px-3 py-1.5 mt-2 flex items-center justify-between gap-2 uppercase">
                  <span>
                    {isUserFilial
                      ? 'VISUALIZAÇÃO EXCLUSIVA DE SERVIÇOS DESTINADOS À FILIAL. DESTINOS DEFINIDOS PELA MATRIZ FICAM BLOQUEADOS. ATUALIZE O STATUS DA PRODUÇÃO DAS SUAS TAGS.'
                      : 'DISTRIBUIÇÃO AUTOMÁTICA CONFORME O CADASTRO DO TIPO DE SERVIÇO (MATRIZ / FILIAL / TERCEIRIZADO). ALTERAÇÕES MANUAIS PERSISTEM E A BAIXA DO TERCEIRIZADO É FEITA PELA MATRIZ.'}
                  </span>
                  <span className="text-[10px] text-white font-mono shrink-0 hidden md:inline">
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
                      <table className="w-full min-w-[900px] text-left text-xs">
                        <thead>
                          <tr className="bg-[#2070A0] border-b border-[#154C6D] text-white font-semibold uppercase sticky top-0 z-10">
                            <th className="py-2.5 px-2.5 text-center w-12">#</th>
                            <th className="py-2.5 px-2.5 text-center w-24">QUANTIDADE</th>
                            <th className="py-2.5 px-3 min-w-[360px]">
                              DESCRIÇÃO DO ITEM / SERVIÇO
                            </th>
                            <th className="py-2.5 px-3 min-w-[420px]">
                              DESTINO POR SERVIÇO (TAGS)
                            </th>
                            <th className="py-2.5 px-3 text-center w-28">SALVAR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E3EEF6]">
                          {itemsAllocation.map((item, idx) => {
                            // Regra de isolamento: FILIAL só vê serviços destinados à filial (nunca matriz nem terceirizados)
                            if (!shouldDisplayItem(item)) {
                              return null
                            }

                            return (
                              <tr
                                key={item.service_order_item_id || idx}
                                className="hover:bg-[#FAFDF9] transition-colors align-top"
                              >
                                {/* Número do Item */}
                                <td className="py-2 px-2.5 text-center font-mono font-bold text-xs text-[#2070A0]">
                                  <span className="inline-flex items-center justify-center h-7 px-2 rounded-md bg-[#EFF6FA] border border-[#A5CBE3]">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                </td>

                                {/* Quantidade */}
                                <td className="py-2 px-2.5 text-center font-mono font-bold text-xs text-[#22301E]">
                                  <span className="inline-flex items-center justify-center h-7 px-2 rounded-md bg-[#E3EEF6] border border-[#D6E3EE]">
                                    {item.quantity} {item.unit || 'UN'}
                                  </span>
                                </td>

                                {/* Descrição do Item / Serviço (Sem R$) */}
                                <td className="py-2 px-3 min-w-[300px]">
                                  <div className="space-y-1.5">
                                    {/* Linha 1: Descrição da PEÇA */}
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-[9px] font-bold text-[#6E7A68] uppercase">
                                        PEÇA:
                                      </span>
                                      <span className="font-bold text-xs text-[#22301E] uppercase break-words">
                                        {item.itemName}
                                      </span>
                                      {item.code && (
                                        <span className="text-[10px] font-mono text-[#2070A0] font-semibold uppercase bg-[#EFF6FA] px-1.5 py-0.5 rounded border border-[#A5CBE3]">
                                          [{item.code}]
                                        </span>
                                      )}
                                    </div>

                                    {/* Linha 2: Descrição do SERVIÇO */}
                                    <div className="pt-0.5">
                                      <span className="text-[9px] font-bold text-[#2070A0] uppercase block mb-0.5">
                                        SERVIÇO:
                                      </span>
                                      <p className="text-[11px] text-[#1B5E86] uppercase break-words whitespace-normal leading-relaxed bg-[#F8FAFC] p-1.5 rounded-md border border-[#E3EEF6]">
                                        {item.descriptionDetails ||
                                          (item.serviceTags && item.serviceTags.length > 0
                                            ? item.serviceTags.join('; ')
                                            : item.service_type || '-')}
                                      </p>
                                    </div>

                                    {/* Vendedor criador da OS */}
                                    <div className="pt-0.5">
                                      <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                        VENDEDOR:
                                      </label>
                                      <div className="h-7 px-2.5 rounded-md bg-[#EFF6FA]/60 border border-[#A5CBE3] text-[#22301E] font-bold text-[11px] uppercase flex items-center select-none shadow-2xs">
                                        {orderSeller || item.responsavel || 'NÃO INFORMADO'}
                                      </div>
                                    </div>

                                    {/* Campo OBSERVAÇÕES */}
                                    <div className="pt-0.5">
                                      <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                        OBSERVAÇÕES DA PRODUÇÃO:
                                      </label>
                                      <Textarea
                                        rows={2}
                                        placeholder="OBSERVAÇÕES DO ITEM..."
                                        value={item.observacoes}
                                        onChange={(e) =>
                                          handleUpdateItemAllocation(
                                            idx,
                                            'observacoes',
                                            e.target.value.toUpperCase(),
                                          )
                                        }
                                        className="w-full min-h-[56px] text-xs uppercase rounded-lg border-[#DCE8D6] bg-white p-2 leading-relaxed focus-visible:ring-1 focus-visible:ring-[#2070A0]"
                                      />
                                    </div>

                                    {/* [0.0.1319] FATIA B — ENTREGA AUTORIZADA: badge SÓ
                                        LEITURA. Autorizar/desautorizar é feito APENAS na
                                        ficha da OS (card 2); aqui a distribuição apenas
                                        exibe o campo entrega_autorizacao gravado pela OS. */}
                                    <div className="pt-0.5 flex flex-wrap items-center gap-1.5">
                                      {hasEntregaAutorizada(
                                        normalizeEntregaAutorizacao(item.entrega_autorizacao),
                                      ) && (
                                        <span
                                          className="h-7 px-2.5 rounded-lg bg-[#16A34A] border-[#15803D] text-white text-[10px] font-bold uppercase inline-flex items-center gap-1 select-none shadow-2xs"
                                          title="Retirada na filial autorizada pela ficha da OS (somente leitura)"
                                        >
                                          <Check className="h-3 w-3" />
                                          ENTREGA AUTORIZADA
                                        </span>
                                      )}
                                      {hasEntregaAutorizada(
                                        normalizeEntregaAutorizacao(item.entrega_autorizacao),
                                      ) && (
                                        <span className="text-[10px] font-semibold uppercase text-[#2E7D32]">
                                          AUTORIZADO POR{' '}
                                          {String(
                                            normalizeEntregaAutorizacao(item.entrega_autorizacao)
                                              ?.autorizador_nome || '',
                                          ).toUpperCase()}{' '}
                                          EM{' '}
                                          {fmtEntregaAutorizadoEm(
                                            normalizeEntregaAutorizacao(item.entrega_autorizacao)
                                              ?.autorizado_em || '',
                                          )}
                                        </span>
                                      )}
                                    </div>

                                    {/* MOTIVO DO RETRABALHO (obrigatório se status for RETRABALHO) */}
                                    {(item.status === 'RETRABALHO' ||
                                      Object.values(item.tag_statuses || {}).some(
                                        (st) => st === 'RETRABALHO',
                                      )) && (
                                      <div className="pt-1.5 p-2 rounded-lg bg-[#FFF7ED] border border-[#FDBA74]">
                                        <label className="text-[9px] font-bold text-[#C2410C] uppercase block mb-0.5">
                                          MOTIVO DO RETRABALHO: O QUE ACONTECEU / INSTRUÇÃO PARA O
                                          OPERADOR <span className="text-red-600">*</span>
                                        </label>
                                        <Textarea
                                          rows={4}
                                          placeholder="INFORME O MOTIVO DO RETRABALHO / O QUE ACONTECEU..."
                                          value={item.motivo_retrabalho || ''}
                                          onChange={(e) =>
                                            handleUpdateItemAllocation(
                                              idx,
                                              'motivo_retrabalho',
                                              e.target.value.toUpperCase(),
                                            )
                                          }
                                          className="w-full min-h-[96px] text-xs uppercase bg-white border-[#FDBA74] text-[#C2410C] focus-visible:ring-[#C2410C] resize-y leading-relaxed p-2"
                                        />
                                      </div>
                                    )}

                                    {/* LOCAL DA RETIRADA (movido da coluna da direita) E STATUS DA PRODUÇÃO DO ITEM */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                      <div>
                                        <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                          LOCAL DA RETIRADA:
                                        </label>
                                        <Select
                                          value={item.delivery_unit || ''}
                                          disabled={isUserFilial}
                                          onValueChange={(val: string) =>
                                            handleUpdateItemAllocation(idx, 'delivery_unit', val)
                                          }
                                        >
                                          <SelectTrigger
                                            aria-label="LOCAL DA RETIRADA"
                                            disabled={isUserFilial}
                                            className={`h-8 w-full text-xs font-bold uppercase rounded-md px-2 py-0 border bg-white text-[#22301E] border-[#DCE8D6] shadow-2xs truncate ${
                                              isUserFilial
                                                ? 'opacity-80 cursor-not-allowed bg-gray-50'
                                                : ''
                                            }`}
                                          >
                                            <SelectValue placeholder="SELECIONE..." />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[150px] z-50 uppercase">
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

                                      <div>
                                        <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                          STATUS PRODUÇÃO:
                                        </label>
                                        <Select
                                          value={
                                            item.status === 'ENTREGUE'
                                              ? 'RETIRADO'
                                              : item.status || 'PENDENTE'
                                          }
                                          onValueChange={(val: ProductionAllocationStatus) =>
                                            handleUpdateItemAllocation(idx, 'status', val)
                                          }
                                        >
                                          <SelectTrigger className="h-8 text-xs font-bold uppercase bg-white border-[#DCE8D6]">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[145px] z-50 uppercase">
                                            {availableStatuses.map((st) => (
                                              <SelectItem
                                                key={st}
                                                value={st}
                                                className={`text-xs uppercase font-bold py-1.5 ${
                                                  st === 'PENDENTE'
                                                    ? 'text-[#92400E]'
                                                    : st === 'EM PRODUÇÃO'
                                                      ? 'text-[#0369A1]'
                                                      : st === 'PRONTA'
                                                        ? 'text-[#15803D]'
                                                        : st === 'RETRABALHO'
                                                          ? 'text-[#C2410C]'
                                                          : 'text-[#2D5A27]'
                                                }`}
                                              >
                                                ● {st === 'PRONTA' ? 'FINALIZADO' : st}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      </div>
                                    </div>

                                    {/* RETIRADA E DATA DA RETIRADA */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                      <div>
                                        <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                          RETIRADA:
                                        </label>
                                        <Select
                                          value={item.retirada || 'NOSSO CARRO'}
                                          onValueChange={(val: RetiradaModo) =>
                                            handleUpdateItemAllocation(idx, 'retirada', val)
                                          }
                                        >
                                          <SelectTrigger className="h-8 text-xs font-bold uppercase bg-white border-[#DCE8D6]">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl border-[#DCE8D6] uppercase">
                                            <SelectItem
                                              value="NOSSO CARRO"
                                              className="text-xs uppercase font-bold text-[#2D5A27]"
                                            >
                                              NOSSO CARRO
                                            </SelectItem>
                                            <SelectItem
                                              value="CLIENTE"
                                              className="text-xs uppercase font-bold text-[#2070A0]"
                                            >
                                              CLIENTE
                                            </SelectItem>
                                          </SelectContent>
                                        </Select>
                                      </div>

                                      {/* [0.0.1320] RESP. PELA RETIRADA — logo ABAIXO do seletor RETIRADA */}
                                      <div className="sm:col-span-2">
                                        <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                          RESP. PELA RETIRADA:
                                        </label>
                                        <Select
                                          value={item.resp_retirada || '—'}
                                          onValueChange={(val) =>
                                            handleUpdateItemAllocation(
                                              idx,
                                              'resp_retirada',
                                              val === '—' ? '' : val,
                                            )
                                          }
                                        >
                                          <SelectTrigger className="h-8 text-xs font-bold uppercase bg-white border-[#DCE8D6]">
                                            <SelectValue />
                                          </SelectTrigger>
                                          <SelectContent className="rounded-xl border-[#DCE8D6] uppercase">
                                            <SelectItem
                                              value="—"
                                              className="text-xs uppercase font-bold text-[#6E7A68]"
                                            >
                                              —
                                            </SelectItem>
                                            {respRetiradaOptions.map((name) => (
                                              <SelectItem
                                                key={name}
                                                value={name}
                                                className="text-xs uppercase font-bold text-[#2D5A27]"
                                              >
                                                {name}
                                              </SelectItem>
                                            ))}
                                          </SelectContent>
                                        </Select>
                                      </div>

                                      <div>
                                        <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                          DATA DA RETIRADA:
                                        </label>
                                        <Input
                                          type="datetime-local"
                                          value={item.data_finalizacao || ''}
                                          onChange={(e) =>
                                            handleUpdateItemAllocation(
                                              idx,
                                              'data_finalizacao',
                                              e.target.value,
                                            )
                                          }
                                          className="h-8 text-xs font-mono uppercase bg-white border-[#DCE8D6]"
                                        />
                                      </div>
                                    </div>

                                    {/* DADOS DO PORTADOR (SE RETIRADA = CLIENTE) */}
                                    {item.retirada === 'CLIENTE' && (
                                      <div className="mt-1.5 p-2 rounded-lg bg-[#EFF6FA]/70 border border-[#A5CBE3] space-y-2">
                                        <div className="flex items-center gap-1.5 pb-1 border-b border-[#A5CBE3]/50">
                                          <User className="h-3.5 w-3.5 text-[#2070A0]" />
                                          <span className="text-[10px] font-bold uppercase text-[#2070A0]">
                                            DADOS DO PORTADOR
                                          </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                          <div>
                                            <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                              NOME:
                                            </label>
                                            <Input
                                              type="text"
                                              placeholder="NOME DO PORTADOR..."
                                              value={item.portador_nome || ''}
                                              onChange={(e) =>
                                                handleUpdateItemAllocation(
                                                  idx,
                                                  'portador_nome',
                                                  e.target.value.toUpperCase(),
                                                )
                                              }
                                              className="h-7 text-xs uppercase bg-white border-[#A5CBE3]"
                                            />
                                          </div>

                                          <div>
                                            <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                              CPF:
                                            </label>
                                            <Input
                                              type="text"
                                              placeholder="CPF..."
                                              value={item.portador_cpf || ''}
                                              onChange={(e) =>
                                                handleUpdateItemAllocation(
                                                  idx,
                                                  'portador_cpf',
                                                  e.target.value,
                                                )
                                              }
                                              className="h-7 text-xs uppercase bg-white border-[#A5CBE3]"
                                            />
                                          </div>

                                          <div>
                                            <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                              PLACA DO CARRO:
                                            </label>
                                            <Input
                                              type="text"
                                              placeholder="PLACA DO CARRO..."
                                              value={item.portador_placa || ''}
                                              onChange={(e) =>
                                                handleUpdateItemAllocation(
                                                  idx,
                                                  'portador_placa',
                                                  e.target.value.toUpperCase(),
                                                )
                                              }
                                              className="h-7 text-xs uppercase bg-white border-[#A5CBE3]"
                                            />
                                          </div>

                                          <div>
                                            <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                              QT DE PEÇAS:
                                            </label>
                                            <Input
                                              type="text"
                                              placeholder="QT DE PEÇAS..."
                                              value={item.portador_qtd_pecas || ''}
                                              onChange={(e) =>
                                                handleUpdateItemAllocation(
                                                  idx,
                                                  'portador_qtd_pecas',
                                                  e.target.value,
                                                )
                                              }
                                              className="h-7 text-xs uppercase bg-white border-[#A5CBE3]"
                                            />
                                          </div>
                                        </div>

                                        <div>
                                          <label className="text-[9px] font-bold text-[#6E7A68] uppercase block mb-0.5">
                                            RETIRADA TOTAL OU PARCIAL:
                                          </label>
                                          <Select
                                            value={item.retirada_tipo || 'TOTAL'}
                                            onValueChange={(val: RetiradaTipo) =>
                                              handleUpdateItemAllocation(idx, 'retirada_tipo', val)
                                            }
                                          >
                                            <SelectTrigger className="h-7 text-xs font-bold uppercase bg-white border-[#A5CBE3]">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="rounded-xl border-[#A5CBE3] uppercase">
                                              <SelectItem
                                                value="TOTAL"
                                                className="text-xs uppercase font-bold text-[#2D5A27]"
                                              >
                                                TOTAL
                                              </SelectItem>
                                              <SelectItem
                                                value="PARCIAL"
                                                className="text-xs uppercase font-bold text-[#B45309]"
                                              >
                                                PARCIAL
                                              </SelectItem>
                                            </SelectContent>
                                          </Select>
                                        </div>

                                        {item.retirada_tipo === 'PARCIAL' && (
                                          <div>
                                            <label className="text-[9px] font-bold text-[#B45309] uppercase block mb-0.5">
                                              INFORME O RETIRADO E QUANTIDADE:
                                            </label>
                                            <Textarea
                                              rows={2}
                                              placeholder="INFORME QUAIS ITENS/PEÇAS FORAM RETIRADOS E QUANTIDADE..."
                                              value={item.retirada_parcial_info || ''}
                                              onChange={(e) =>
                                                handleUpdateItemAllocation(
                                                  idx,
                                                  'retirada_parcial_info',
                                                  e.target.value.toUpperCase(),
                                                )
                                              }
                                              className="w-full text-xs uppercase rounded-lg border-[#A5CBE3] bg-white p-2"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </td>

                                {/* Destino Individual por Tag de Serviço */}
                                <td className="py-2 px-3 min-w-[380px]">
                                  <div className="flex flex-col gap-2">
                                    {item.serviceTags.map((tag) => {
                                      // Se usuário for filial, não exibe tags de matriz ou terceirizado
                                      if (isUserFilial && !isTagFilialTarget(item, tag)) {
                                        return null
                                      }

                                      const rawTagScope =
                                        item.tag_scopes[tag] ||
                                        item.exec_scope ||
                                        resolveDefaultScopeForService(tag)

                                      const safeTagScope: ProductionExecScope =
                                        rawTagScope === 'FILIAL'
                                          ? 'FILIAL'
                                          : rawTagScope === 'TERCEIRIZADO'
                                            ? 'TERCEIRIZADO'
                                            : 'MATRIZ'

                                      const tagStatus: ProductionAllocationStatus =
                                        item.tag_statuses?.[tag] || item.status || 'PENDENTE'
                                      const tagDelivery =
                                        item.tag_deliveries?.[tag] || item.delivery_unit || ''

                                      const isMatriz = safeTagScope === 'MATRIZ'
                                      const isFilial = safeTagScope === 'FILIAL'
                                      const isTerceirizado = safeTagScope === 'TERCEIRIZADO'

                                      const isStatusPendente = tagStatus === 'PENDENTE'
                                      const isStatusEmProducao = tagStatus === 'EM PRODUÇÃO'
                                      const isStatusPronta = tagStatus === 'PRONTA'
                                      const isStatusRetirado =
                                        tagStatus === 'RETIRADO' || tagStatus === 'ENTREGUE'

                                      const tagIsFilialTarget = isTagFilialTarget(item, tag)

                                      return (
                                        <div
                                          key={tag}
                                          className={`flex flex-col gap-1.5 p-2 rounded-lg border text-xs shadow-2xs transition-colors ${
                                            isUserFilial && tagIsFilialTarget
                                              ? 'bg-[#FFFDF5] border-[#B45309] ring-1 ring-[#B45309]/30'
                                              : isTerceirizado
                                                ? 'bg-[#EFF6FA] border-[#A5CBE3]'
                                                : isMatriz
                                                  ? 'bg-[#F4F9F2] border-[#8FB887]'
                                                  : 'bg-[#FFFDF5] border-[#FDE68A]'
                                          }`}
                                        >
                                          {/* Nome da Tag com ícone */}
                                          <div className="flex items-start justify-between gap-1.5 min-w-0 w-full">
                                            <div className="flex items-start gap-1.5 min-w-0 flex-1">
                                              {isTerceirizado ? (
                                                <Truck className="h-3 w-3 shrink-0 mt-0.5 text-[#2070A0]" />
                                              ) : (
                                                <Tag className="h-3 w-3 shrink-0 mt-0.5 text-[#2070A0]" />
                                              )}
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
                                            {isTerceirizado && (
                                              <Badge className="text-[8px] font-bold uppercase px-1.5 py-0 h-4 shrink-0 bg-[#2070A0] text-white border border-[#185880]">
                                                TERCEIRIZADO
                                              </Badge>
                                            )}
                                          </div>

                                          {/* Controles individuais da Tag */}
                                          <div className="space-y-1.5 pt-1.5 border-t border-black/5">
                                            {/* 1. Destino do Serviço (MATRIZ / FILIAL / TERCEIRIZADO) */}
                                            <div className="grid grid-cols-[105px_1fr] items-center gap-2">
                                              <span className="text-[9px] font-bold uppercase text-[#6E7A68] truncate">
                                                LOCAL:
                                              </span>
                                              <Select
                                                value={safeTagScope}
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
                                                    isTerceirizado
                                                      ? 'bg-[#2070A0] !text-white border-[#2070A0] hover:bg-[#185880]'
                                                      : isMatriz
                                                        ? 'bg-[#1B5E86] !text-white border-[#1B5E86] hover:bg-[#154C6D]'
                                                        : 'bg-[#B45309] !text-white border-[#B45309] hover:bg-[#92400e]'
                                                  }`}
                                                >
                                                  {/* [0.0.1020] O span do SelectValue do Radix NÃO recebe className/style
                                                      (o primitive descarta) nem atributo data-slot — e a regra global de
                                                      contraste de modal ([role='dialog'] span → #1e293b, main.css) pinta esse
                                                      span com cor DIRETA, vencendo o text-white herdado do trigger. O valor
                                                      é renderizado como children com estilo INLINE branco, que vence qualquer
                                                      regra de autor sem !important — à prova de especificidade. O "● " mantém
                                                      o formato do item do dropdown (ex.: "● MATRIZ"). */}
                                                  <SelectValue>
                                                    <span style={{ color: '#FFFFFF' }}>
                                                      ● {safeTagScope}
                                                    </span>
                                                  </SelectValue>
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[150px] z-50 uppercase">
                                                  <SelectItem
                                                    value="MATRIZ"
                                                    className="text-xs uppercase font-bold text-[#1B5E86] py-1.5"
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
                                                    value="TERCEIRIZADO"
                                                    className="text-xs uppercase font-bold text-[#2070A0] py-1.5"
                                                  >
                                                    ● TERCEIRIZADO
                                                  </SelectItem>
                                                </SelectContent>
                                              </Select>
                                            </div>

                                            {/* 2. Status de Produção da Tag */}
                                            <div className="grid grid-cols-[105px_1fr] items-center gap-2">
                                              <span className="text-[9px] font-bold uppercase text-[#6E7A68] truncate">
                                                STATUS PRODUÇÃO:
                                              </span>
                                              <Select
                                                value={
                                                  tagStatus === 'ENTREGUE' ? 'RETIRADO' : tagStatus
                                                }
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
                                                          : isStatusRetirado
                                                            ? 'bg-[#E3EEF6] text-[#1B5E86] border-[#D6E3EE] hover:bg-[#D6E3EE]'
                                                            : tagStatus === 'RETRABALHO'
                                                              ? 'bg-[#FFEDD5] text-[#C2410C] border-[#FDBA74] hover:bg-[#FED7AA]'
                                                              : 'bg-white text-[#1B5E86] border-[#D6E3EE]'
                                                  }`}
                                                >
                                                  <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="rounded-xl border-[#DCE8D6] min-w-[145px] z-50 uppercase">
                                                  {availableStatuses.map((st) => (
                                                    <SelectItem
                                                      key={st}
                                                      value={st}
                                                      className={`text-xs uppercase font-bold py-1.5 ${
                                                        st === 'PENDENTE'
                                                          ? 'text-[#92400E]'
                                                          : st === 'EM PRODUÇÃO'
                                                            ? 'text-[#0369A1]'
                                                            : st === 'PRONTA'
                                                              ? 'text-[#15803D]'
                                                              : st === 'RETRABALHO'
                                                                ? 'text-[#C2410C]'
                                                                : 'text-[#1B5E86]'
                                                      }`}
                                                    >
                                                      ● {st === 'PRONTA' ? 'FINALIZADO' : st}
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

                                {/* Ações / Salvar Linha Individual */}
                                <td className="py-2 px-3 text-center">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleSaveSingleItem(idx)}
                                    disabled={savingAllocations}
                                    title="SALVAR ESTE ITEM"
                                    className="h-8 px-2.5 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-bold uppercase shadow-2xs inline-flex items-center gap-1"
                                  >
                                    <Save className="h-3.5 w-3.5 text-[#2070A0]" />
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
                {/* [0.0.1167] OBSERVAÇÕES TÉCNICAS & PRODUÇÃO da OS/PS voltam a aparecer
                    sempre — o gate print_distribuicao (toggle SAIR NA DISTRIBUIÇÃO da OS,
                    que controla só a IMPRESSÃO) escondia o bloco no modal e o texto da
                    OS/PS "sumia" atrás do campo de motivo do retrabalho. */}
                {!orderHasNoServicesForUserUnit && (
                  <div className="mt-3.5 bg-white border border-[#DCE8D6] rounded-xl p-3 sm:p-4 shadow-2xs">
                    <h3 className="font-bold text-xs text-[#1B5E86] uppercase pb-2 border-b border-[#E3EEF6]">
                      OBSERVAÇÕES TÉCNICAS &amp; PRODUÇÃO
                    </h3>
                    <p className="pt-2.5 text-[11px] text-[#22301E] whitespace-pre-wrap">
                      {orderTechNotes || 'SEM OBSERVAÇÕES'}
                    </p>
                  </div>
                )}
                <div className="mt-3.5 bg-white border border-[#DCE8D6] rounded-xl p-3 sm:p-4 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E3EEF6]">
                    <div className="flex items-center gap-2">
                      <Paperclip className="h-4 w-4 text-[#2070A0]" />
                      <h3 className="font-bold text-xs text-[#1B5E86] uppercase">
                        ANEXOS DA OS (DESENHOS, IMAGENS E DOCUMENTOS — DWG, DXF, PDF, PNG, JPG)
                      </h3>
                    </div>
                    {!orderHasNoServicesForUserUnit && (
                      <Badge
                        variant="outline"
                        className="border-[#A5CBE3] text-[#2070A0] font-mono text-[10px] px-2 py-0.5 uppercase"
                      >
                        {orderDrawingsAttachments.length}{' '}
                        {orderDrawingsAttachments.length === 1 ? 'ARQUIVO' : 'ARQUIVOS'}
                      </Badge>
                    )}
                  </div>

                  <div className="pt-2.5">
                    {orderHasNoServicesForUserUnit ? (
                      <div className="flex items-center gap-2 py-2.5 px-3 rounded-lg bg-[#FFF7ED] border border-[#FDBA74]">
                        <AlertTriangle className="h-4 w-4 text-[#C2410C] shrink-0" />
                        <p className="text-[11px] font-bold text-[#C2410C] uppercase">
                          ESTA OS NÃO TEM SERVIÇOS PARA A FILIAL
                        </p>
                      </div>
                    ) : orderDrawingsAttachments.length === 0 ? (
                      <p className="text-[11px] text-[#6E7A68] italic uppercase py-1">
                        NENHUM DESENHO, IMAGEM OU DOCUMENTO (DWG, DXF, PDF, PNG, JPG) ANEXADO NESTA
                        ORDEM DE SERVIÇO.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {orderDrawingsAttachments.map((att, attIdx) => {
                          const fileExt = getAttachmentExt(att.name).toUpperCase()
                          const attIsImage = isImageAttachment(att)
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
                              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#F8FAFC] border border-[#D6E3EE] text-xs hover:border-[#2070A0] transition-colors uppercase"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {attIsImage ? (
                                  hasDirectUrl ? (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewAttachment(att)}
                                      className="h-10 w-10 rounded-md overflow-hidden border border-[#D6E3EE] shrink-0 bg-white hover:border-[#2070A0] transition-colors"
                                      title="VISUALIZAR IMAGEM"
                                    >
                                      <img
                                        src={att.file_data}
                                        alt={att.name}
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  ) : (
                                    <ImageIcon className="h-4 w-4 text-[#2070A0] shrink-0" />
                                  )
                                ) : (
                                  <FileText className="h-4 w-4 text-[#2070A0] shrink-0" />
                                )}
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
                                {attIsImage && hasDirectUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewAttachment(att)}
                                    className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors inline-flex items-center justify-center"
                                    title="VISUALIZAR IMAGEM"
                                  >
                                    <ImageIcon className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {hasDirectUrl && (
                                  <a
                                    href={att.file_data}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors inline-flex items-center justify-center"
                                    title="ABRIR EM NOVA ABA"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadOrderAttachment(
                                      att,
                                      fullOrderAttachmentRef || (selectedOrder as any),
                                    )
                                  }
                                  className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors inline-flex items-center justify-center"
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

              {/* Rodapé Fixo do Modal */}
              <div className="px-4 py-2 sm:px-5 sm:py-2.5 border-t border-[#DCE8D6] bg-white flex items-center justify-between gap-3 shrink-0 uppercase">
                <div className="text-[11px] text-[#6E7A68] uppercase flex items-center gap-1.5 truncate">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2070A0] shrink-0" />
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
                    className="h-8 rounded-lg bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-1.5 px-4 shadow-2xs"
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

          {/* [0.0.797] Visualização ampliada de imagem anexada */}
          {previewAttachment && attachmentPreviewUrl && (
            <div
              className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center p-4 gap-3"
              onClick={() => setPreviewAttachment(null)}
            >
              <div className="flex items-center justify-between w-full max-w-4xl">
                <p className="text-white text-xs font-bold uppercase truncate">
                  {previewAttachment.name}
                </p>
                <button
                  type="button"
                  className="text-white/80 hover:text-white p-1 rounded-md hover:bg-white/10 transition-colors"
                  onClick={(e) => {
                    e.stopPropagation()
                    setPreviewAttachment(null)
                  }}
                  title="FECHAR"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <img
                src={attachmentPreviewUrl}
                alt={previewAttachment.name}
                className="max-h-[80vh] max-w-full object-contain rounded-lg shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  downloadOrderAttachment(
                    previewAttachment,
                    fullOrderAttachmentRef || (selectedOrder as any),
                  )
                }}
                className="text-white text-xs font-bold uppercase border border-white/40 hover:bg-white/10 rounded-lg px-3 py-1.5 transition-colors"
              >
                BAIXAR IMAGEM
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
