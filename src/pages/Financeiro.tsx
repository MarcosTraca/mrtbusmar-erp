import { useState, useEffect, useRef, useMemo } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import {
  DollarSign,
  Plus,
  Search,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Edit2,
  Calendar,
  Building,
  Check,
  X,
  Loader2,
  ExternalLink,
  FileText,
  Paperclip,
  Upload,
  User,
  Layers,
  MessageCircle,
  Mail,
  Send,
  RotateCcw,
  History,
  Printer,
  Receipt,
  ThumbsUp,
  ThumbsDown,
  Filter,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { SimplePdfDocument, loadImageAsRgbBytes } from '@/lib/simplePdfEngine'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  getFinanceEntries,
  createFinanceEntry,
  updateFinanceEntry,
  deleteFinanceEntry,
  markFinanceEntryAsPaid,
  revertFinanceEntryQuotation,
  updateFinanceInstallments,
  getFinanceMetrics,
  getClientFinanceOverview,
  getFinanceAttachmentUrl,
  buildFinanceAttachmentWhatsAppUrl,
  buildFinanceAttachmentMailtoUrl,
  type FinanceEntryModel,
  type FinanceType,
  type FinanceStatus,
  type FinanceStatusFilter,
  type FinanceSummaryMetrics,
  type ClientFinanceOverview,
  type PayableCategory,
  type FinanceAttachmentCategory,
  type FinanceAttachmentMeta,
} from '@/services/finance'
import { getClients, type ClientModel } from '@/services/clients'
import { getSuppliers, type SupplierModel } from '@/services/suppliers'
import { FornecedorAutocomplete } from '@/components/FornecedorAutocomplete'
import { ReciboPagamentoModal } from '@/components/ReciboPagamentoModal'
import {
  getPaymentMethods,
  type PaymentMethodModel,
  formatPaymentMethodLabel,
} from '@/services/paymentMethods'
import {
  getServiceOrders,
  type ServiceOrderModel,
  isOrderAuthorized,
  parseOrderItems,
  parseOrderInstallments,
  formatOrderOfficialNumber,
} from '@/services/serviceOrders'
import { formatProposalOfficialNumber } from '@/services/serviceProposals'
import { checkBillingPermission, type BillingPermissionResult } from '@/services/billingPermissions'
import { getDocumentTextByKey } from '@/services/documentTexts'
import {
  formatCurrencyBRL,
  formatZeroPad,
  formatDate2Digits,
  formatDateTime2Digits,
  formatInstallmentLabel,
  parseCurrencyInput,
  formatCurrencyValue,
} from '@/lib/formatters'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'
import { getFinanceHistory, type FinanceHistoryModel } from '@/services/financeHistory'
import { TablePagination } from '@/components/TablePagination'
import { getActiveCostCategories, DEFAULT_COST_CATEGORIES } from '@/services/costCategories'
import { groupFinanceEntriesByMonth } from '@/lib/financeGrouping'
import { MonthSection } from '@/components/FinanceMonthSection'

const ATTACHMENT_CATEGORIES: FinanceAttachmentCategory[] = [
  'Nota Fiscal',
  'XML',
  'Boleto',
  'Outros',
]

export default function Financeiro() {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const {
    canAdd,
    canUpdate,
    canDelete,
    canViewValues,
    canSettlePayable,
    canSettleReceivable,
    canViewFiles,
    canDeleteFiles,
    canExport,
    isAdmin,
  } = useModulePermission('financeiro')

  const urlClientId = searchParams.get('client') || ''

  // Aba ativa: 'all' | 'receivable' | 'payable' | 'paid'
  const initialTabParam = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<'receivable' | 'payable' | 'all' | 'paid'>(
    initialTabParam === 'receivable' ||
      initialTabParam === 'payable' ||
      initialTabParam === 'all' ||
      initialTabParam === 'paid'
      ? initialTabParam
      : 'receivable',
  )

  const [entries, setEntries] = useState<FinanceEntryModel[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [metrics, setMetrics] = useState<FinanceSummaryMetrics>({
    totalReceivableOpen: 0,
    totalReceivableOverdue: 0,
    totalReceivablePaidThisMonth: 0,
    totalPayableOpen: 0,
    totalReceivableOpenCount: 0,
    totalReceivableOverdueCount: 0,
  })
  const [clients, setClients] = useState<ClientModel[]>([])
  const [suppliers, setSuppliers] = useState<SupplierModel[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodModel[]>([])
  const [serviceOrders, setServiceOrders] = useState<ServiceOrderModel[]>([])
  // Categorias de custo vindas da coleção cost_categories (SISTEMA > TIPO CATEGORIA DE CUSTO), com fallback para o padrão do sistema
  const [costCategoryOptions, setCostCategoryOptions] = useState<string[]>([
    ...DEFAULT_COST_CATEGORIES,
  ])
  const [userPermission, setUserPermission] = useState<BillingPermissionResult>({
    canRelease: false,
    isAdmin: false,
    isFinanceRole: false,
    isSellerRole: false,
    canViewBillingConditions: false,
    canManageBillingConditions: false,
    roleTitle: '',
  })
  const [loading, setLoading] = useState(true)

  // Filtros
  const [statusFilter, setStatusFilter] = useState<FinanceStatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [search, setSearch] = useState<string>(searchParams.get('search') || '')
  const [startDateFilter, setStartDateFilter] = useState<string>('')
  const [endDateFilter, setEndDateFilter] = useState<string>('')

  // Overview financeiro do cliente quando em contexto de cliente filtrado
  const [clientOverview, setClientOverview] = useState<ClientFinanceOverview | null>(null)

  // Modal Criar/Editar
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<FinanceEntryModel | null>(null)
  const [saving, setSaving] = useState(false)
  const [revertingQuotation, setRevertingQuotation] = useState(false)

  // Lançamentos irmãos da mesma OS/faturamento (grade de parcelas)
  const [relatedInstallmentEntries, setRelatedInstallmentEntries] = useState<FinanceEntryModel[]>(
    [],
  )
  const [loadingRelatedInstallments, setLoadingRelatedInstallments] = useState(false)

  // Visão consolidada por cliente: lista de todos os lançamentos abertos/pendentes do mesmo cliente
  const [clientReceivableEntries, setClientReceivableEntries] = useState<FinanceEntryModel[]>([])
  const [loadingClientReceivables, setLoadingClientReceivables] = useState(false)

  // Estado local para edição das parcelas filhas na grade
  const [editableInstallments, setEditableInstallments] = useState<
    Array<{
      id: string
      installment_number?: number
      total_installments?: number
      due_date: string
      amount: string
      paid_at?: string
    }>
  >([])

  // Histórico de alterações do lançamento em edição
  const [entryHistoryList, setEntryHistoryList] = useState<FinanceHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Campos do formulário
  const [formType, setFormType] = useState<FinanceType>('payable')
  const [formCategory, setFormCategory] = useState<PayableCategory>('Fornecedor')
  const [formProviderName, setFormProviderName] = useState<string>('')
  const [formSupplierId, setFormSupplierId] = useState<string>('')
  const [formInvoiceNumber, setFormInvoiceNumber] = useState<string>('')
  const [formClientId, setFormClientId] = useState<string>('')
  const [formDescription, setFormDescription] = useState<string>('')
  const [formAmount, setFormAmount] = useState<string>('')
  const [formDueDate, setFormDueDate] = useState<string>('')
  const [formPaidAt, setFormPaidAt] = useState<string>('')
  const [formPaymentMethodId, setFormPaymentMethodId] = useState<string>('')
  const [formNotes, setFormNotes] = useState<string>('')

  // Vínculo com Ordem de Serviço (no Contas a Receber)
  const [formServiceOrderId, setFormServiceOrderId] = useState<string>('')
  const [formOrderNumber, setFormOrderNumber] = useState<string>('')

  // Anexos do formulário
  const [pendingFiles, setPendingFiles] = useState<
    Array<{ file: File; category: FinanceAttachmentCategory }>
  >([])
  const [selectedFileCategory, setSelectedFileCategory] =
    useState<FinanceAttachmentCategory>('Nota Fiscal')
  const [existingAttachments, setExistingAttachments] = useState<string[]>([])
  const [existingAttachmentsMeta, setExistingAttachmentsMeta] = useState<FinanceAttachmentMeta[]>(
    [],
  )
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Modal de Envio de Anexo ao Cliente (WhatsApp / E-mail)
  const [sendAttachmentModalOpen, setSendAttachmentModalOpen] = useState(false)
  const [sendAttachmentTarget, setSendAttachmentTarget] = useState<{
    entry: FinanceEntryModel
    fileName: string
    category: FinanceAttachmentCategory
  } | null>(null)
  const [financeCustomNotes, setFinanceCustomNotes] = useState('')

  // Modal Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [entryToDelete, setEntryToDelete] = useState<FinanceEntryModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Modal Impressão de Recibo
  const [reciboModalOpen, setReciboModalOpen] = useState(false)
  const [reciboTargetEntry, setReciboTargetEntry] = useState<FinanceEntryModel | null>(null)
  const [reciboRelatedEntries, setReciboRelatedEntries] = useState<FinanceEntryModel[]>([])

  const handleOpenSendAttachmentModal = (
    entry: FinanceEntryModel,
    fileName: string,
    category: FinanceAttachmentCategory,
  ) => {
    setSendAttachmentTarget({
      entry,
      fileName,
      category,
    })
    setFinanceCustomNotes('')
    setSendAttachmentModalOpen(true)
  }

  // Permissões de exclusão: respeita matriz de permissões canDelete + admin + regras de faturamento
  const canDeleteEntries =
    isAdmin || canDelete || userPermission.isAdmin || userPermission.isFinanceRole

  // Checa permissão do usuário
  useEffect(() => {
    checkBillingPermission(user).then((res) => setUserPermission(res))
  }, [user])

  // Sincroniza query params (?client=<id>, ?tab=..., ?search=...) com os filtros da tela no carregamento inicial
  useEffect(() => {
    const tabParam = searchParams.get('tab')
    if (
      tabParam === 'receivable' ||
      tabParam === 'payable' ||
      tabParam === 'all' ||
      tabParam === 'paid'
    ) {
      setActiveTab(tabParam)
    }

    const searchParam = searchParams.get('search')
    if (searchParam !== null) {
      setSearch(searchParam)
    }

    if (urlClientId) {
      setClientFilter(urlClientId)
      setActiveTab('receivable')
      if (searchParam === null) {
        setSearch('')
      }
      setStatusFilter('all')
    } else {
      setClientFilter('all')
    }
  }, [urlClientId, searchParams])

  // Busca overview consolidado do cliente filtrado
  useEffect(() => {
    const activeClientId = clientFilter !== 'all' ? clientFilter : urlClientId
    if (activeClientId) {
      getClientFinanceOverview(activeClientId)
        .then((res) => setClientOverview(res))
        .catch(() => setClientOverview(null))
    } else {
      setClientOverview(null)
    }
  }, [clientFilter, urlClientId])

  const selectedClient = clients.find(
    (c) => c.id === (clientFilter !== 'all' ? clientFilter : urlClientId),
  )

  const handleClearClientFilter = () => {
    setClientFilter('all')
    setActiveTab('all')
    setStatusFilter('all')
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('client')
    setSearchParams(nextParams, { replace: true })
  }

  const handleSelectClientFilter = (val: string) => {
    setClientFilter(val)
    const nextParams = new URLSearchParams(searchParams)
    if (val === 'all') {
      nextParams.delete('client')
    } else {
      nextParams.set('client', val)
    }
    setSearchParams(nextParams, { replace: true })
  }

  // Alterna entre abas isolando o estado: ao mudar de aba, abre em branco (limpa formulário/edição, busca e filtros herdados)
  const handleSwitchTab = (newTab: 'receivable' | 'payable' | 'all' | 'paid') => {
    if (activeTab === newTab) return
    setActiveTab(newTab)
    setSearch('')
    setStatusFilter('all')
    setCategoryFilter('all')
    setStartDateFilter('')
    setEndDateFilter('')
    setModalOpen(false)
    setEditingEntry(null)
    setRelatedInstallmentEntries([])
    setEditableInstallments([])
    setClientReceivableEntries([])
    setEntryHistoryList([])
    setPendingFiles([])
    setExistingAttachments([])
    setExistingAttachmentsMeta([])
    setReciboModalOpen(false)
    setReciboTargetEntry(null)
    setReciboRelatedEntries([])
    // Se a aba destino não for contas a receber, desmarca cliente selecionado por URL para não herdar
    if (newTab === 'payable') {
      setClientFilter('all')
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete('client')
      nextParams.set('tab', 'payable')
      nextParams.delete('search')
      setSearchParams(nextParams, { replace: true })
    } else {
      const nextParams = new URLSearchParams(searchParams)
      nextParams.set('tab', newTab)
      nextParams.delete('search')
      setSearchParams(nextParams, { replace: true })
    }
  }

  const activeClientId = clientFilter !== 'all' ? clientFilter : ''

  const loadData = async () => {
    try {
      const isPaidTab = activeTab === 'paid'
      const computedType = isPaidTab ? 'all' : activeTab === 'all' ? 'all' : activeTab
      const computedStatus = isPaidTab ? 'pago' : statusFilter

      const [
        entriesData,
        metricsData,
        clientsData,
        suppliersData,
        methodsData,
        ordersData,
        costCategoriesData,
      ] = await Promise.all([
        getFinanceEntries({
          type: computedType,
          status: computedStatus,
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
          clientId: activeClientId || undefined,
          search,
          startDate: startDateFilter || undefined,
          endDate: endDateFilter || undefined,
        }),
        getFinanceMetrics(),
        getClients(),
        getSuppliers().catch(() => []),
        getPaymentMethods().catch(() => []),
        getServiceOrders().catch(() => []),
        getActiveCostCategories().catch(() => []),
      ])

      setEntries(entriesData)
      setMetrics(metricsData)
      setClients(clientsData)
      setSuppliers(suppliersData)
      setPaymentMethods(methodsData)
      setServiceOrders(ordersData)

      // Fonte do seletor de categoria = coleção cost_categories; fallback seguro se vazia/erro
      if (costCategoriesData.length > 0) {
        setCostCategoryOptions(costCategoriesData.map((c) => c.name.toUpperCase()))
      }
    } catch (err) {
      console.error('Erro ao carregar dados financeiros:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar as informações do módulo financeiro.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setCurrentPage(1)
    loadData()
  }, [activeTab, statusFilter, categoryFilter, clientFilter, startDateFilter, endDateFilter])

  useEffect(() => {
    setCurrentPage(1)
    const timer = setTimeout(() => {
      loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('finance_entries', () => loadData())

  // Filtragem de OS autorizadas para vincular no contas a receber
  const authorizedOrders = useMemo(() => {
    return serviceOrders.filter((so) => isOrderAuthorized(so))
  }, [serviceOrders])

  // Agrupamento dos lançamentos por mês (Janeiro a Dezembro) em todas as visões
  const monthlyGroups = useMemo(() => {
    return groupFinanceEntriesByMonth(entries)
  }, [entries])

  const loadEntryHistory = async (entryId: string) => {
    if (!entryId) {
      setEntryHistoryList([])
      return
    }
    setLoadingHistory(true)
    try {
      const records = await getFinanceHistory(entryId)
      setEntryHistoryList(records)
    } catch (err) {
      console.warn('Erro ao carregar histórico do lançamento:', err)
      setEntryHistoryList([])
    } finally {
      setLoadingHistory(false)
    }
  }

  const loadRelatedInstallments = async (entry: FinanceEntryModel) => {
    // Se a entrada tiver vínculo com OS ou order_number, busca todas as parcelas dessa OS
    if (entry.service_order || entry.order_number) {
      setLoadingRelatedInstallments(true)
      try {
        const list = await getFinanceEntries({
          type: entry.type,
          search: '',
        })
        const filtered = list.filter((e) => {
          if (entry.service_order && e.service_order === entry.service_order) return true
          if (entry.order_number && e.order_number === entry.order_number) return true
          return false
        })
        if (filtered.length > 0) {
          filtered.sort((a, b) => (a.installment_number || 1) - (b.installment_number || 1))
          setRelatedInstallmentEntries(filtered)
          setEditableInstallments(
            filtered.map((item) => ({
              id: item.id,
              installment_number: item.installment_number,
              total_installments: item.total_installments,
              due_date: item.due_date ? item.due_date.slice(0, 10) : '',
              amount: formatCurrencyValue(item.amount),
              paid_at: item.paid_at,
            })),
          )
          return
        }
      } catch (err) {
        console.warn('Erro ao carregar parcelas vinculadas:', err)
      } finally {
        setLoadingRelatedInstallments(false)
      }
    }
    setRelatedInstallmentEntries([])
    setEditableInstallments([
      {
        id: entry.id,
        installment_number: entry.installment_number || 1,
        total_installments: entry.total_installments || 1,
        due_date: entry.due_date ? entry.due_date.slice(0, 10) : '',
        amount: formatCurrencyValue(entry.amount),
        paid_at: entry.paid_at,
      },
    ])
  }

  const openNewEntryModal = (initialType: FinanceType = 'payable') => {
    setEditingEntry(null)
    setEntryHistoryList([])
    setRelatedInstallmentEntries([])
    setFormType(initialType)
    setFormCategory('Fornecedor')
    setFormProviderName('')
    setFormSupplierId('')
    setFormInvoiceNumber('')
    setFormClientId(initialType === 'receivable' && activeClientId ? activeClientId : '')
    setFormDescription('')
    setFormAmount('')
    // Default data de vencimento: hoje + 15 dias
    const d = new Date()
    d.setDate(d.getDate() + 15)
    setFormDueDate(d.toISOString().slice(0, 10))
    setFormPaidAt('')
    setFormPaymentMethodId('')
    setFormNotes('')
    setFormServiceOrderId('')
    setFormOrderNumber('')
    setPendingFiles([])
    setExistingAttachments([])
    setExistingAttachmentsMeta([])
    setModalOpen(true)
  }

  const loadClientReceivables = async (clientId: string) => {
    if (!clientId) {
      setClientReceivableEntries([])
      return
    }
    setLoadingClientReceivables(true)
    try {
      const allClientEntries = await getFinanceEntries({
        type: 'receivable',
        clientId,
        status: 'all',
      })
      allClientEntries.sort((a, b) => {
        const da = a.due_date ? new Date(a.due_date).getTime() : 0
        const db = b.due_date ? new Date(b.due_date).getTime() : 0
        return da - db
      })
      setClientReceivableEntries(allClientEntries)
    } catch (err) {
      console.warn('Erro ao carregar lançamentos do cliente:', err)
      setClientReceivableEntries([])
    } finally {
      setLoadingClientReceivables(false)
    }
  }

  const openEditModal = (entry: FinanceEntryModel) => {
    setEditingEntry(entry)
    setFormType(entry.type)
    setFormCategory(
      (entry.category as PayableCategory) || (entry.type === 'payable' ? 'Fornecedor' : 'Outros'),
    )
    setFormProviderName(entry.provider_name || '')
    setFormSupplierId(
      entry.supplier ||
        (typeof entry.expand?.supplier?.id === 'string' ? entry.expand.supplier.id : ''),
    )
    setFormInvoiceNumber(entry.invoice_number || '')
    setFormClientId(entry.client || '')
    setFormDescription(entry.description || '')
    setFormAmount(formatCurrencyValue(entry.amount))
    setFormDueDate(entry.due_date ? entry.due_date.slice(0, 10) : '')
    setFormPaidAt(entry.paid_at ? entry.paid_at.slice(0, 10) : '')
    setFormPaymentMethodId(entry.payment_method || '')
    setFormNotes(entry.notes || '')
    setFormServiceOrderId(entry.service_order || '')
    setFormOrderNumber(entry.order_number || '')
    setPendingFiles([])
    setExistingAttachments(entry.attachments || [])
    setExistingAttachmentsMeta((entry.attachments_meta as FinanceAttachmentMeta[]) || [])
    loadEntryHistory(entry.id)
    loadRelatedInstallments(entry)
    if (entry.type === 'receivable' && entry.client) {
      loadClientReceivables(entry.client)
    } else {
      setClientReceivableEntries([])
    }
    setModalOpen(true)
  }

  // Ao selecionar uma OS autorizada para o Contas a Receber:
  // "no contas a receber vai trazer os dados da ordem de serviço quando autorizado trazer todos os dados como forma de pagamento"
  const handleSelectServiceOrder = (orderId: string) => {
    setFormServiceOrderId(orderId)
    if (!orderId) {
      setFormOrderNumber('')
      return
    }

    const order = serviceOrders.find((o) => o.id === orderId)
    if (!order) return

    setFormOrderNumber(order.number)

    // Preenche cliente da OS
    if (order.client) {
      setFormClientId(order.client)
    }

    // Preenche valor total da OS se não digitado
    if (order.total && (!formAmount || parseCurrencyInput(formAmount) === 0)) {
      setFormAmount(formatCurrencyValue(order.total))
    }

    // Descrição padrão com os itens e número da OS
    const items = parseOrderItems(order.items)
    const itemsSummary = items.map((it) => `${it.quantity}x ${it.name}`).join(', ')
    setFormDescription(`Recebimento ${order.number}${itemsSummary ? ` · ${itemsSummary}` : ''}`)

    // Nota fiscal se informada na OS
    if (order.invoice_number) {
      setFormInvoiceNumber(order.invoice_number)
    }

    // Data de vencimento
    if (order.due_date) {
      setFormDueDate(order.due_date.slice(0, 10))
    }

    // Forma e condição de pagamento da OS
    if (order.payment_term) {
      // Tenta mapear com método de pagamento cadastrado
      const pm = paymentMethods.find(
        (m) => m.name.toLowerCase().trim() === order.payment_term?.toLowerCase().trim(),
      )
      if (pm) {
        setFormPaymentMethodId(pm.id)
      }
      setFormNotes((prev) => {
        const line = `Condição de Pagamento da OS: ${order.payment_term}`
        return prev ? `${prev}\n${line}` : line
      })
    }

    toast({
      title: 'Dados da OS importados',
      description: `Cliente, itens, valor R$ ${order.total || 0} e condições de ${order.number} preenchidos.`,
    })
  }

  // Upload de arquivos
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const newPending = Array.from(files).map((f) => ({
      file: f,
      category: selectedFileCategory,
    }))
    setPendingFiles((prev) => [...prev, ...newPending])

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleRemovePendingFile = (idx: number) => {
    setPendingFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleRemoveExistingAttachment = (fileName: string) => {
    setExistingAttachments((prev) => prev.filter((f) => f !== fileName))
    setExistingAttachmentsMeta((prev) => prev.filter((m) => m.fileName !== fileName))
  }

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validações
    const isSpecialCategory =
      formType === 'payable' &&
      (formCategory === 'Custos Fixos' ||
        formCategory === 'Custos Variáveis' ||
        formCategory === 'Folha de Pagamento')

    if (isSpecialCategory && !formProviderName.trim()) {
      toast({
        title: 'Nome do prestador obrigatório',
        description: `Para lançamentos de "${formCategory}", informe o nome do prestador/colaborador.`,
        variant: 'destructive',
      })
      return
    }

    if (!formDescription.trim()) {
      toast({
        title: 'Descrição obrigatória',
        description: 'Informe a descrição do lançamento financeiro.',
        variant: 'destructive',
      })
      return
    }

    const num = parseCurrencyInput(formAmount)
    if (isNaN(num) || num <= 0) {
      toast({
        title: 'VALOR INVÁLIDO',
        description: 'INFORME UM VALOR POSITIVO PARA O LANÇAMENTO.',
        variant: 'destructive',
      })
      return
    }

    if (!formDueDate) {
      toast({
        title: 'DATA DE VENCIMENTO OBRIGATÓRIA',
        description: 'INFORME A DATA DE VENCIMENTO.',
        variant: 'destructive',
      })
      return
    }

    // Se estiver editando e houver parcelas na grade, valida se a soma bate com o total
    if (editingEntry && editableInstallments.length > 1) {
      // Checa se todas as parcelas têm valor e data válidos
      for (let i = 0; i < editableInstallments.length; i++) {
        const item = editableInstallments[i]
        const itemVal = parseFloat(String(item.amount).replace(/\./g, '').replace(',', '.'))
        if (isNaN(itemVal) || itemVal <= 0) {
          toast({
            title: 'VALOR DE PARCELA INVÁLIDO',
            description: `A PARCELA ${i + 1} DEVE TER UM VALOR POSITIVO.`,
            variant: 'destructive',
          })
          return
        }
        if (!item.due_date) {
          toast({
            title: 'DATA DE VENCIMENTO OBRIGATÓRIA',
            description: `A PARCELA ${i + 1} DEVE TER UMA DATA DE VENCIMENTO INFORMADA.`,
            variant: 'destructive',
          })
          return
        }
      }

      const sumCents = editableInstallments.reduce((acc, curr) => {
        const v = parseFloat(String(curr.amount).replace(/\./g, '').replace(',', '.')) || 0
        return acc + Math.round(v * 100)
      }, 0)
      const totalCents = Math.round(num * 100)

      if (Math.abs(sumCents - totalCents) > 1) {
        const sumFormatted = formatCurrencyBRL(sumCents / 100)
        const totalFormatted = formatCurrencyBRL(num)
        toast({
          title: 'DIVERGÊNCIA NA SOMA DAS PARCELAS',
          description: `A SOMA DAS PARCELAS (${sumFormatted}) DIVERGE DO TOTAL DO LANÇAMENTO (${totalFormatted}). AJUSTE OS VALORES ATÉ FECHAR O TOTAL.`,
          variant: 'destructive',
        })
        return
      }
    }

    setSaving(true)
    try {
      // Monta metadata dos anexos
      const newMeta: FinanceAttachmentMeta[] = pendingFiles.map((p) => ({
        fileName: p.file.name,
        category: p.category,
        uploadedAt: new Date().toISOString(),
        size: p.file.size,
      }))
      const finalMeta = [...existingAttachmentsMeta, ...newMeta]

      // Se a entrada atual foi editada na grade de parcelas, sincroniza amount e due_date
      let currentAmount = num
      let currentDueDate = formDueDate
      if (editingEntry && editableInstallments.length > 0) {
        const currentInGrid = editableInstallments.find((it) => it.id === editingEntry.id)
        if (currentInGrid) {
          const gridVal = parseFloat(
            String(currentInGrid.amount).replace(/\./g, '').replace(',', '.'),
          )
          if (!isNaN(gridVal) && gridVal > 0) {
            currentAmount = gridVal
          }
          if (currentInGrid.due_date) {
            currentDueDate = currentInGrid.due_date
          }
        }
      }

      const payload: Partial<FinanceEntryModel> = {
        type: formType,
        category: formType === 'payable' ? formCategory : 'Recebimento Comercial',
        supplier: formSupplierId || undefined,
        provider_name: formProviderName.trim() || undefined,
        invoice_number: formInvoiceNumber.trim() || undefined,
        client: formClientId || undefined,
        description: formDescription.trim(),
        amount: currentAmount,
        due_date: new Date(currentDueDate).toISOString(),
        paid_at: formPaidAt ? new Date(formPaidAt).toISOString() : undefined,
        payment_method: formPaymentMethodId || undefined,
        notes: formNotes.trim() || undefined,
        service_order: formServiceOrderId || undefined,
        order_number: formOrderNumber.trim() || undefined,
        attachments_meta: finalMeta,
      }

      const filesToUpload = pendingFiles.map((p) => p.file)

      if (editingEntry) {
        await updateFinanceEntry(
          editingEntry.id,
          payload,
          filesToUpload.length > 0 ? filesToUpload : undefined,
          existingAttachments,
        )

        // Se houver múltiplas parcelas editadas na grade, persiste as irmãs também
        if (editableInstallments.length > 1) {
          const siblingUpdates = editableInstallments
            .filter((item) => item.id !== editingEntry.id)
            .map((item) => ({
              id: item.id,
              due_date: item.due_date,
              amount: parseFloat(String(item.amount).replace(/\./g, '').replace(',', '.')),
            }))
          if (siblingUpdates.length > 0) {
            await updateFinanceInstallments(siblingUpdates)
          }
        }

        toast({
          title: 'LANÇAMENTO ATUALIZADO',
          description: 'REGISTRO FINANCEIRO E PARCELAS SALVAS COM SUCESSO.',
        })
        await loadEntryHistory(editingEntry.id)
      } else {
        await createFinanceEntry(payload, filesToUpload.length > 0 ? filesToUpload : undefined)
        toast({
          title: 'LANÇAMENTO REGISTRADO',
          description: 'NOVA ENTRADA FINANCEIRA CRIADA COM SUCESSO.',
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar o lançamento financeiro.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleQuickMarkAsPaid = async (entry: FinanceEntryModel) => {
    try {
      await markFinanceEntryAsPaid(entry.id)
      toast({
        title: 'TÍTULO QUITADO / PAGO',
        description: `LANÇAMENTO "${entry.description.toUpperCase()}" MARCADO COMO QUITADO.`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO MARCAR COMO PAGO',
        description: err?.message || 'FALHA AO MARCAR TÍTULO COMO PAGO.',
        variant: 'destructive',
      })
    }
  }

  const handleOpenReceiptModal = async (entry: FinanceEntryModel) => {
    setReciboTargetEntry(entry)
    // Busca parcelas irmãs se houver vínculo com OS ou número de ordem
    if (entry.service_order || entry.order_number) {
      try {
        const list = await getFinanceEntries({
          type: entry.type,
          search: '',
        })
        const siblings = list.filter((e) => {
          if (entry.service_order && e.service_order === entry.service_order) return true
          if (entry.order_number && e.order_number === entry.order_number) return true
          return false
        })
        if (siblings.length > 0) {
          siblings.sort((a, b) => (a.installment_number || 1) - (b.installment_number || 1))
          setReciboRelatedEntries(siblings)
          setReciboModalOpen(true)
          return
        }
      } catch (err) {
        console.warn('Erro ao carregar parcelas irmãs para o recibo:', err)
      }
    }
    setReciboRelatedEntries([entry])
    setReciboModalOpen(true)
  }

  const handleRevertQuotation = async (entry: FinanceEntryModel) => {
    const ok = window.confirm(
      `DESEJA REALMENTE REVERTER A QUITAÇÃO DO LANÇAMENTO "${(entry.description || '').toUpperCase()}"?\n\nO STATUS VOLTARÁ PARA ABERTO/PENDENTE E A DATA DE PAGAMENTO SERÁ REMOVIDA.`,
    )
    if (!ok) return

    setRevertingQuotation(true)
    try {
      const updated = await revertFinanceEntryQuotation(entry.id)
      toast({
        title: 'QUITAÇÃO REVERTIDA',
        description: `O LANÇAMENTO "${(entry.description || '').toUpperCase()}" RETORNOU AO STATUS ABERTO.`,
      })
      setFormPaidAt('')
      if (editingEntry && editingEntry.id === entry.id) {
        setEditingEntry(updated)
        await loadEntryHistory(entry.id)
      }
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO REVERTER QUITAÇÃO',
        description: err?.message || 'FALHA AO REVERTER A QUITAÇÃO DO LANÇAMENTO.',
        variant: 'destructive',
      })
    } finally {
      setRevertingQuotation(false)
    }
  }

  const confirmDelete = (entry: FinanceEntryModel) => {
    if (!canDeleteEntries) {
      toast({
        title: 'Permissão negada',
        description:
          'A exclusão só pode ser realizada pelo administrador ou por colaboradores autorizados do departamento Financeiro.',
        variant: 'destructive',
      })
      return
    }
    setEntryToDelete(entry)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!entryToDelete) return
    setDeleting(true)
    try {
      await deleteFinanceEntry(entryToDelete.id)
      toast({
        title: 'Lançamento excluído',
        description: 'O registro foi removido com sucesso.',
      })
      setDeleteModalOpen(false)
      setEntryToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível excluir o lançamento.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const formatBRL = (val: number) => formatCurrencyBRL(val)

  const formatDate = (dateStr?: string) => formatDate2Digits(dateStr)

  const formatDateTime = (dateStr?: string) => formatDateTime2Digits(dateStr)

  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [generatingEntryPdf, setGeneratingEntryPdf] = useState(false)

  const handlePrintEditingEntry = async () => {
    if (!editingEntry || generatingEntryPdf) return
    setGeneratingEntryPdf(true)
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

      const doc = new SimplePdfDocument()
      const marginX = 36
      const contentWidth = doc.pageWidth - marginX * 2
      let currentY = 36

      const COLOR_BLUE: [number, number, number] = [0x20 / 255, 0x70 / 255, 0xa0 / 255]
      const COLOR_DARK: [number, number, number] = [0x22 / 255, 0x30 / 255, 0x1e / 255]
      const COLOR_MUTED: [number, number, number] = [0x6e / 255, 0x7a / 255, 0x68 / 255]
      const COLOR_BORDER: [number, number, number] = [0xdc / 255, 0xe8 / 255, 0xd6 / 255]
      const COLOR_BG_LIGHT: [number, number, number] = [0xf8 / 255, 0xfa / 255, 0xf7 / 255]

      // Identifica OS e Proposta vinculadas
      const soExpand = editingEntry.expand?.service_order
      const matchedSo =
        soExpand ||
        (formServiceOrderId
          ? serviceOrders.find((so) => so.id === formServiceOrderId)
          : undefined) ||
        (editingEntry.service_order
          ? serviceOrders.find((so) => so.id === editingEntry.service_order)
          : undefined) ||
        (formOrderNumber ? serviceOrders.find((so) => so.number === formOrderNumber) : undefined) ||
        (editingEntry.order_number
          ? serviceOrders.find((so) => so.number === editingEntry.order_number)
          : undefined)

      const rawOrderNum =
        formOrderNumber || editingEntry.order_number || matchedSo?.number || soExpand?.number || ''
      const orderSeq = matchedSo?.order_seq
      const orderYear = matchedSo?.order_year
      const officialOrder = rawOrderNum
        ? formatOrderOfficialNumber(rawOrderNum, orderSeq, orderYear)
        : ''

      let fallbackRefProp = matchedSo?.ref_proposal_number || soExpand?.ref_proposal_number || ''
      const notesToSearch = formNotes || editingEntry.notes || ''
      if (!fallbackRefProp && notesToSearch) {
        const propMatch = notesToSearch.match(/Proposta\s+([^·)]+)/i)
        if (propMatch && propMatch[1]) {
          fallbackRefProp = propMatch[1].trim()
        }
      }
      const descToSearch = formDescription || editingEntry.description || ''
      if (!fallbackRefProp && descToSearch) {
        const descMatch = descToSearch.match(/Ref\.\s*([^·\n]+)/i)
        if (descMatch && descMatch[1]) {
          fallbackRefProp = descMatch[1].trim()
        }
      }
      const officialProposal = fallbackRefProp ? formatProposalOfficialNumber(fallbackRefProp) : ''

      let officialReferenceText = ''
      if (officialOrder && officialProposal) {
        officialReferenceText = `${officialOrder} (${officialProposal})`
      } else if (officialOrder) {
        officialReferenceText = officialOrder
      } else if (officialProposal) {
        officialReferenceText = `(${officialProposal})`
      }

      // Cabeçalho da Empresa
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

      const rightBoxW = 160
      const rightBoxX = marginX + contentWidth - rightBoxW
      doc.drawRect({
        x: rightBoxX,
        y: currentY + 2,
        width: rightBoxW,
        height: 48,
        fillColor: COLOR_BG_LIGHT,
        strokeColor: COLOR_BLUE,
        lineWidth: 1,
      })

      const rightTitle =
        formType === 'receivable' ? 'CONTAS A RECEBER — LANÇAMENTO' : 'CONTAS A PAGAR — LANÇAMENTO'

      doc.drawText({
        text: rightTitle,
        x: rightBoxX + 8,
        y: currentY + 15,
        fontSize: 7.2,
        font: 'F2',
        color: COLOR_BLUE,
      })

      const textStartX = marginX + (logoObj ? 68 : 52)
      const legalName = (companyProfile?.legal_name || 'MRT BUSMAR').toUpperCase()

      // Dimensionamento calibrado para a razão social não estourar nem ser ultrapassada pela caixa da direita
      const isLongName = legalName.length > 28
      if (isLongName) {
        const words = legalName.split(' ')
        let line1 = ''
        let line2 = ''
        for (const w of words) {
          if ((line1 + ' ' + w).trim().length <= 28) {
            line1 = (line1 + ' ' + w).trim()
          } else if ((line2 + ' ' + w).trim().length <= 28) {
            line2 = (line2 + ' ' + w).trim()
          }
        }
        if (!line2 && legalName.length > 28) {
          line1 = legalName.slice(0, 28)
          line2 = legalName.slice(28, 56)
        }
        doc.drawText({
          text: line1,
          x: textStartX,
          y: currentY + 11,
          fontSize: 10,
          font: 'F2',
          color: COLOR_DARK,
        })
        if (line2) {
          doc.drawText({
            text: line2,
            x: textStartX,
            y: currentY + 21,
            fontSize: 10,
            font: 'F2',
            color: COLOR_DARK,
          })
        }
        doc.drawText({
          text: 'SOLUÇÃO EM CORTE E DOBRA',
          x: textStartX,
          y: currentY + (line2 ? 31 : 23),
          fontSize: 8,
          font: 'F1',
          color: COLOR_BLUE,
        })
      } else {
        doc.drawText({
          text: legalName,
          x: textStartX,
          y: currentY + 14,
          fontSize: 12,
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
      }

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
        const cityState = [profile.city?.trim(), profile.state?.trim()].filter(Boolean).join(' - ')
        if (cityState) parts.push(cityState)
        if (profile.postal_code?.trim()) parts.push(`CEP ${profile.postal_code.trim()}`)
        return parts.join(' · ').toUpperCase()
      }

      const addr = formatAddr(companyProfile)
      if (addr) {
        doc.drawText({
          text: addr.slice(0, 52),
          x: textStartX,
          y: currentY + 39,
          fontSize: 6.5,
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
          text: contactLine.slice(0, 52),
          x: textStartX,
          y: currentY + 48,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_MUTED,
        })
      }

      if (officialReferenceText) {
        doc.drawText({
          text: `REF.: ${officialReferenceText}`.slice(0, 32),
          x: rightBoxX + 8,
          y: currentY + 27,
          fontSize: 7.5,
          font: 'F2',
          color: COLOR_DARK,
        })
      }

      const nowStr = formatDate2Digits(new Date().toISOString())
      doc.drawText({
        text: `EMISSÃO DO RELATÓRIO: ${nowStr}`,
        x: rightBoxX + 8,
        y: currentY + (officialReferenceText ? 40 : 30),
        fontSize: 7,
        font: 'F1',
        color: COLOR_MUTED,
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
      currentY += 12

      // Determina dados do cliente
      const selectedClientObj =
        clients.find((c) => c.id === formClientId) ||
        editingEntry.expand?.client ||
        (editingEntry.client ? clients.find((c) => c.id === editingEntry.client) : undefined)
      const clientNameStr = (
        selectedClientObj?.name ||
        selectedClientObj?.trade_name ||
        formProviderName ||
        editingEntry.provider_name ||
        'NÃO INFORMADO'
      ).toUpperCase()
      const clientDocStr = (selectedClientObj?.cnpj || selectedClientObj?.cpf || '').trim()

      // Determina status atual exibido
      const isPaidNow = Boolean(formPaidAt)
      let statusStr = 'A VENCER'
      if (isPaidNow) {
        statusStr = 'QUITADO'
      } else if (formDueDate) {
        const dueObj = new Date(formDueDate)
        dueObj.setHours(0, 0, 0, 0)
        const todayObj = new Date()
        todayObj.setHours(0, 0, 0, 0)
        if (dueObj < todayObj) {
          statusStr = 'VENCIDO'
        }
      }

      // Determina forma / condição de pagamento
      const selectedPm = paymentMethods.find((p) => p.id === formPaymentMethodId)
      const paymentMethodStr = (
        selectedPm ? formatPaymentMethodLabel(selectedPm) : 'NÃO INFORMADA'
      ).toUpperCase()

      let paymentConditionStr = 'À VISTA (1X)'
      const countParcels =
        editableInstallments.length > 0
          ? editableInstallments.length
          : relatedInstallmentEntries.length
      if (countParcels > 1) {
        paymentConditionStr = `PARCELADO — ${countParcels}X`
      } else if (editingEntry.total_installments && editingEntry.total_installments > 1) {
        paymentConditionStr = `PARCELADO — ${editingEntry.total_installments}X`
      }

      // Bloco 1: DADOS DO LANÇAMENTO
      const drawSectionBanner = (title: string) => {
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: 18,
          fillColor: COLOR_BLUE,
        })
        doc.drawText({
          text: title,
          x: marginX + 8,
          y: currentY + 12.5,
          fontSize: 8.5,
          font: 'F2',
          color: [1, 1, 1],
        })
        currentY += 18
      }

      drawSectionBanner('DADOS PRINCIPAIS DO LANÇAMENTO')

      const drawInfoRow = (
        label1: string,
        val1: string,
        label2: string,
        val2: string,
        isHighlight = false,
      ) => {
        const rowH = 22
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: rowH,
          fillColor: isHighlight ? [0.95, 0.98, 1] : [1, 1, 1],
          strokeColor: COLOR_BORDER,
          lineWidth: 0.5,
        })

        const halfW = contentWidth / 2

        // Coluna 1
        doc.drawText({
          text: label1,
          x: marginX + 8,
          y: currentY + 9,
          fontSize: 6.5,
          font: 'F2',
          color: COLOR_MUTED,
        })
        doc.drawText({
          text: (val1 || '—').slice(0, 50),
          x: marginX + 8,
          y: currentY + 18,
          fontSize: 8,
          font: 'F1',
          color: COLOR_DARK,
        })

        // Linha divisória vertical
        doc.drawLine({
          x1: marginX + halfW,
          y1: currentY,
          x2: marginX + halfW,
          y2: currentY + rowH,
          color: COLOR_BORDER,
          lineWidth: 0.5,
        })

        // Coluna 2
        doc.drawText({
          text: label2,
          x: marginX + halfW + 8,
          y: currentY + 9,
          fontSize: 6.5,
          font: 'F2',
          color: COLOR_MUTED,
        })
        doc.drawText({
          text: (val2 || '—').slice(0, 50),
          x: marginX + halfW + 8,
          y: currentY + 18,
          fontSize: 8,
          font: 'F1',
          color: COLOR_DARK,
        })

        currentY += rowH
      }

      const clientLabelVal = clientDocStr ? `${clientNameStr} (${clientDocStr})` : clientNameStr
      drawInfoRow(
        formType === 'receivable' ? 'CLIENTE VINCULADO:' : 'FORNECEDOR / FAVORECIDO:',
        clientLabelVal,
        'ORDEM DE SERVIÇO / PROPOSTA:',
        officialReferenceText || formOrderNumber || 'NÃO VINCULADA',
      )

      drawInfoRow(
        'TIPO DE LANÇAMENTO:',
        formType === 'receivable' ? 'CONTA A RECEBER (CLIENTE / OS)' : 'CONTA A PAGAR (DESPESA)',
        'CATEGORIA / CLASSIFICAÇÃO:',
        formType === 'receivable' ? 'RECEBIMENTO COMERCIAL' : formCategory.toUpperCase(),
      )

      drawInfoRow(
        'DESCRIÇÃO:',
        formDescription.toUpperCase(),
        'NÚMERO DA NOTA FISCAL (NF):',
        formInvoiceNumber || 'NÃO INFORMADA',
      )

      const amountVal = parseCurrencyInput(formAmount) || editingEntry.amount || 0
      drawInfoRow(
        'VALOR DO LANÇAMENTO (R$):',
        formatCurrencyBRL(amountVal),
        'STATUS ATUAL:',
        statusStr,
        true,
      )

      drawInfoRow(
        'DATA DE VENCIMENTO:',
        formDueDate ? formatDate2Digits(formDueDate) : 'NÃO INFORMADA',
        'DATA DE PAGAMENTO (QUITAÇÃO):',
        formPaidAt ? formatDate2Digits(formPaidAt) : 'PENDENTE (SEM QUITAÇÃO)',
      )

      drawInfoRow(
        'CONDIÇÃO DE PAGAMENTO:',
        paymentConditionStr,
        'FORMA DE PAGAMENTO:',
        paymentMethodStr,
      )

      if (formNotes.trim()) {
        const notesBoxH = 26
        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: notesBoxH,
          fillColor: COLOR_BG_LIGHT,
          strokeColor: COLOR_BORDER,
          lineWidth: 0.5,
        })
        doc.drawText({
          text: 'OBSERVAÇÕES:',
          x: marginX + 8,
          y: currentY + 9,
          fontSize: 6.5,
          font: 'F2',
          color: COLOR_MUTED,
        })
        doc.drawText({
          text: formNotes.trim().toUpperCase().slice(0, 110),
          x: marginX + 8,
          y: currentY + 20,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_DARK,
        })
        currentY += notesBoxH
      }

      currentY += 12

      // Bloco 2: GRADE COM A DIVISÃO DAS PARCELAS
      const parcelRows =
        editableInstallments.length > 0
          ? editableInstallments
          : [
              {
                id: editingEntry.id,
                installment_number: editingEntry.installment_number || 1,
                total_installments: editingEntry.total_installments || 1,
                due_date: formDueDate,
                amount: formatCurrencyValue(formAmount),
                paid_at: formPaidAt || editingEntry.paid_at,
              },
            ]

      drawSectionBanner('DIVISÃO DAS PARCELAS DO LANÇAMENTO')

      // Cabeçalho da tabela de parcelas
      const thH = 16
      doc.drawRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: thH,
        fillColor: COLOR_BG_LIGHT,
        strokeColor: COLOR_BORDER,
        lineWidth: 0.5,
      })

      const colP = {
        parcela: marginX + 8,
        vencimento: marginX + 160,
        valor: marginX + 310,
        status: marginX + 440,
      }

      doc.drawText({
        text: 'PARCELA',
        x: colP.parcela,
        y: currentY + 11,
        fontSize: 7,
        font: 'F2',
        color: COLOR_MUTED,
      })
      doc.drawText({
        text: 'DATA DE VENCIMENTO',
        x: colP.vencimento,
        y: currentY + 11,
        fontSize: 7,
        font: 'F2',
        color: COLOR_MUTED,
      })
      doc.drawText({
        text: 'VALOR (R$)',
        x: colP.valor,
        y: currentY + 11,
        fontSize: 7,
        font: 'F2',
        color: COLOR_MUTED,
      })
      doc.drawText({
        text: 'STATUS',
        x: colP.status,
        y: currentY + 11,
        fontSize: 7,
        font: 'F2',
        color: COLOR_MUTED,
      })

      currentY += thH

      let sumParcels = 0
      parcelRows.forEach((pRow, idx) => {
        const rowH = 18
        const isCurrent = pRow.id === editingEntry.id
        const pPaid = Boolean(pRow.paid_at)
        let pStatus = 'A VENCER'
        if (pPaid) {
          pStatus = 'QUITADO'
        } else if (pRow.due_date) {
          const dObj = new Date(pRow.due_date)
          dObj.setHours(0, 0, 0, 0)
          const tObj = new Date()
          tObj.setHours(0, 0, 0, 0)
          if (dObj < tObj) {
            pStatus = 'VENCIDO'
          }
        }

        const pNum = pRow.installment_number || idx + 1
        const pTotal = pRow.total_installments || parcelRows.length
        const pLabel =
          parcelRows.length > 1
            ? `PARCELA ${formatZeroPad(pNum, 2)}/${formatZeroPad(pTotal, 2)}${isCurrent ? ' (ATUAL)' : ''}`
            : 'PARCELA ÚNICA (01/01)'

        const pAmountNum =
          typeof pRow.amount === 'number'
            ? pRow.amount
            : parseFloat(String(pRow.amount).replace(/\./g, '').replace(',', '.')) || 0
        sumParcels += pAmountNum

        doc.drawRect({
          x: marginX,
          y: currentY,
          width: contentWidth,
          height: rowH,
          fillColor: isCurrent
            ? [0.94, 0.98, 0.94]
            : idx % 2 === 0
              ? [1, 1, 1]
              : [0.98, 0.99, 0.98],
          strokeColor: COLOR_BORDER,
          lineWidth: 0.5,
        })

        doc.drawText({
          text: pLabel,
          x: colP.parcela,
          y: currentY + 12,
          fontSize: 7.5,
          font: isCurrent ? 'F2' : 'F1',
          color: isCurrent ? COLOR_BLUE : COLOR_DARK,
        })

        doc.drawText({
          text: pRow.due_date ? formatDate2Digits(pRow.due_date) : '—',
          x: colP.vencimento,
          y: currentY + 12,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: formatCurrencyBRL(pAmountNum),
          x: colP.valor,
          y: currentY + 12,
          fontSize: 7.5,
          font: 'F2',
          color: COLOR_DARK,
        })

        doc.drawText({
          text: pStatus,
          x: colP.status,
          y: currentY + 12,
          fontSize: 7.5,
          font: 'F2',
          color:
            pStatus === 'QUITADO'
              ? [0x2e / 255, 0x7d / 255, 0x32 / 255]
              : pStatus === 'VENCIDO'
                ? [0xc7 / 255, 0x6a / 255, 0x5a / 255]
                : COLOR_DARK,
        })

        currentY += rowH
      })

      // Linha de total das parcelas
      const totalRowH = 20
      doc.drawRect({
        x: marginX,
        y: currentY,
        width: contentWidth,
        height: totalRowH,
        fillColor: COLOR_BG_LIGHT,
        strokeColor: COLOR_BLUE,
        lineWidth: 1,
      })

      doc.drawText({
        text: `TOTAL DO DESMEMBRAMENTO (${parcelRows.length} PARCELA${parcelRows.length > 1 ? 'S' : ''}):`,
        x: colP.parcela,
        y: currentY + 13.5,
        fontSize: 8,
        font: 'F2',
        color: COLOR_BLUE,
      })

      doc.drawText({
        text: formatCurrencyBRL(sumParcels),
        x: colP.valor,
        y: currentY + 13.5,
        fontSize: 8.5,
        font: 'F2',
        color: COLOR_DARK,
      })

      currentY += totalRowH + 12

      // Bloco 3: ANEXOS VINCULADOS
      if (existingAttachments.length > 0 || pendingFiles.length > 0) {
        drawSectionBanner('ANEXOS VINCULADOS AO LANÇAMENTO')
        const attItems = [
          ...existingAttachments.map((att) => {
            const meta = existingAttachmentsMeta.find((m) => m.fileName === att)
            return {
              name: att,
              cat: meta?.category || 'Anexo',
            }
          }),
          ...pendingFiles.map((p) => ({
            name: p.file.name,
            cat: p.category,
          })),
        ]

        attItems.forEach((att, idx) => {
          const rowH = 16
          doc.drawRect({
            x: marginX,
            y: currentY,
            width: contentWidth,
            height: rowH,
            fillColor: idx % 2 === 0 ? [1, 1, 1] : [0.98, 0.99, 0.98],
            strokeColor: COLOR_BORDER,
            lineWidth: 0.5,
          })
          doc.drawText({
            text: `[${att.cat.toUpperCase()}] ${att.name}`.slice(0, 75),
            x: marginX + 8,
            y: currentY + 11,
            fontSize: 7,
            font: 'F1',
            color: COLOR_DARK,
          })
          currentY += rowH
        })
      }

      // Rodapé
      const footerY = doc.pageHeight - 32
      doc.drawLine({
        x1: marginX,
        y1: footerY - 8,
        x2: marginX + contentWidth,
        y2: footerY - 8,
        color: COLOR_BORDER,
        lineWidth: 0.5,
      })
      doc.drawText({
        text: `${legalName} · SISTEMA ERP MRT BUSMAR · DOCUMENTO GERADO EM ${nowStr}`.slice(0, 95),
        x: marginX,
        y: footerY,
        fontSize: 7,
        font: 'F1',
        color: COLOR_MUTED,
      })

      const pdfBytes = doc.buildPdf()
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const safeRef = (officialOrder || 'LANCAMENTO').replace(/[^a-zA-Z0-9_-]/g, '_')
      a.download = `CONTA_A_RECEBER_${safeRef}_${new Date().toISOString().slice(0, 10)}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 3000)

      toast({
        title: 'PDF GERADO',
        description: 'DADOS DO LANÇAMENTO GERADOS COM SUCESSO.',
      })
    } catch (err: any) {
      console.error('Erro ao gerar PDF do lançamento:', err)
      toast({
        title: 'ERRO AO GERAR PDF',
        description: err?.message || 'FALHA AO GERAR O PDF DO LANÇAMENTO.',
        variant: 'destructive',
      })
    } finally {
      setGeneratingEntryPdf(false)
    }
  }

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

      const doc = new SimplePdfDocument()
      const marginX = 36
      const contentWidth = doc.pageWidth - marginX * 2
      let currentY = 36

      const COLOR_BLUE: [number, number, number] = [0x20 / 255, 0x70 / 255, 0xa0 / 255]
      const COLOR_DARK: [number, number, number] = [0x22 / 255, 0x30 / 255, 0x1e / 255]
      const COLOR_MUTED: [number, number, number] = [0x6e / 255, 0x7a / 255, 0x68 / 255]
      const COLOR_BORDER: [number, number, number] = [0xdc / 255, 0xe8 / 255, 0xd6 / 255]
      const COLOR_BG_LIGHT: [number, number, number] = [0xf8 / 255, 0xfa / 255, 0xf7 / 255]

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

        const titleText =
          activeTab === 'payable'
            ? 'CONTAS A PAGAR'
            : activeTab === 'paid'
              ? 'TÍTULOS QUITADOS'
              : 'CONTAS A RECEBER'

        doc.drawText({
          text: titleText,
          x: rightBoxX + 10,
          y: currentY + 16,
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
          text: `REGISTROS: ${entries.length}`,
          x: rightBoxX + 10,
          y: currentY + 40,
          fontSize: 7.5,
          font: 'F1',
          color: COLOR_MUTED,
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

        doc.drawText({
          text: 'REFERÊNCIA / CLIENTE',
          x: colX.refCliente,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'DT COMPRA',
          x: colX.dtCompra,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'VENCIMENTO',
          x: colX.vencimento,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'ATRASO',
          x: colX.atraso,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'VALOR',
          x: colX.valor,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: 'STATUS',
          x: colX.status,
          y: currentY + 12,
          fontSize: 7,
          font: 'F2',
          color: COLOR_BLUE,
        })

        currentY += 18
      }

      // Larguras pensadas para orientacao retrato (pageWidth 595, marginX 36, contentWidth 523)
      const colX = {
        refCliente: marginX + 4,
        dtCompra: marginX + 242,
        vencimento: marginX + 298,
        atraso: marginX + 356,
        valor: marginX + 400,
        status: marginX + 468,
      }

      drawHeader()
      drawTableHeaders()

      let totalAmount = 0
      const todayDate = new Date()
      todayDate.setHours(0, 0, 0, 0)

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i]
        totalAmount += entry.amount || 0

        const rowH = 18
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

        // Identifica OS e Proposta vinculadas
        const soExpand = entry.expand?.service_order
        const matchedSo =
          soExpand ||
          (entry.service_order
            ? serviceOrders.find((so) => so.id === entry.service_order)
            : undefined) ||
          (entry.order_number
            ? serviceOrders.find((so) => so.number === entry.order_number)
            : undefined)

        const rawOrderNum = matchedSo?.number || entry.order_number || soExpand?.number || ''
        const orderSeq = matchedSo?.order_seq
        const orderYear = matchedSo?.order_year
        const officialOrder = rawOrderNum
          ? formatOrderOfficialNumber(rawOrderNum, orderSeq, orderYear)
          : ''

        let fallbackRefProp = matchedSo?.ref_proposal_number || soExpand?.ref_proposal_number || ''
        if (!fallbackRefProp && entry.notes) {
          const propMatch = entry.notes.match(/Proposta\s+([^·)]+)/i)
          if (propMatch && propMatch[1]) {
            fallbackRefProp = propMatch[1].trim()
          }
        }
        if (!fallbackRefProp && entry.description) {
          const descMatch = entry.description.match(/Ref\.\s*([^·\n]+)/i)
          if (descMatch && descMatch[1]) {
            fallbackRefProp = descMatch[1].trim()
          }
        }
        const officialProposal = fallbackRefProp
          ? formatProposalOfficialNumber(fallbackRefProp)
          : ''

        let refPrefix = ''
        if (officialOrder && officialProposal) {
          refPrefix = `${officialOrder} (${officialProposal}) - `
        } else if (officialOrder) {
          refPrefix = `${officialOrder} - `
        } else if (officialProposal) {
          refPrefix = `(${officialProposal}) - `
        }

        const clientName = (
          entry.expand?.client?.name ||
          entry.expand?.supplier?.name ||
          entry.provider_name ||
          'NÃO INFORMADO'
        ).toUpperCase()

        const refClienteText = `${refPrefix}${clientName}`.slice(0, 48)

        doc.drawText({
          text: refClienteText,
          x: colX.refCliente,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_DARK,
        })

        // Data da compra (emissão/compra do lançamento: purchase_date ou issue_date ou created)
        const rawPurchaseDate =
          (entry as any).purchase_date ||
          (entry as any).issue_date ||
          entry.created ||
          entry.due_date
        const purchaseStr = rawPurchaseDate ? formatDate2Digits(rawPurchaseDate) : '-'
        doc.drawText({
          text: purchaseStr,
          x: colX.dtCompra,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_MUTED,
        })

        // Vencimento
        const dueStr = entry.due_date ? formatDate2Digits(entry.due_date) : '-'
        doc.drawText({
          text: dueStr,
          x: colX.vencimento,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F1',
          color: COLOR_DARK,
        })

        // Dias em atraso: dias corridos entre vencimento e hoje quando vencido; 0 ou "-" quando não vencido/pago
        let delayText = '—'
        if (entry.status === 'vencido' && entry.due_date) {
          const dueDateObj = new Date(entry.due_date)
          dueDateObj.setHours(0, 0, 0, 0)
          const diffMs = todayDate.getTime() - dueDateObj.getTime()
          const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
          if (diffDays > 0) {
            delayText = `${diffDays} D`
          }
        } else if (entry.status !== 'pago' && entry.due_date) {
          const dueDateObj = new Date(entry.due_date)
          dueDateObj.setHours(0, 0, 0, 0)
          if (dueDateObj.getTime() < todayDate.getTime()) {
            const diffMs = todayDate.getTime() - dueDateObj.getTime()
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
            delayText = diffDays > 0 ? `${diffDays} D` : '—'
          }
        }

        doc.drawText({
          text: delayText,
          x: colX.atraso,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: delayText !== '—' ? 'F2' : 'F1',
          color: delayText !== '—' ? [0xc7 / 255, 0x6a / 255, 0x5a / 255] : COLOR_MUTED,
        })

        // Valor
        const valStr = canViewValues ? formatCurrencyBRL(entry.amount || 0) : 'R$ ***'
        doc.drawText({
          text: valStr,
          x: colX.valor,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F2',
          color: COLOR_DARK,
        })

        // Status
        const statusLabel = (entry.status || 'ABERTO').toUpperCase()
        doc.drawText({
          text: statusLabel.slice(0, 10),
          x: colX.status,
          y: currentY + 11.5,
          fontSize: 6.5,
          font: 'F1',
          color:
            entry.status === 'pago'
              ? [0x2e / 255, 0x7d / 255, 0x32 / 255]
              : entry.status === 'vencido'
                ? [0xc7 / 255, 0x6a / 255, 0x5a / 255]
                : COLOR_DARK,
        })

        currentY += rowH
      }

      // Linha de totalizadores se houver espaço ou quebra
      if (canViewValues) {
        if (currentY + 26 > doc.pageHeight - 50) {
          doc.addPage()
          currentY = 36
        }
        doc.drawRect({
          x: marginX,
          y: currentY + 4,
          width: contentWidth,
          height: 22,
          fillColor: COLOR_BG_LIGHT,
          strokeColor: COLOR_BLUE,
          lineWidth: 1,
        })
        doc.drawText({
          text: `TOTAL GERAL (${entries.length} REGISTROS):`,
          x: marginX + 10,
          y: currentY + 18,
          fontSize: 8,
          font: 'F2',
          color: COLOR_BLUE,
        })
        doc.drawText({
          text: formatCurrencyBRL(totalAmount),
          x: colX.valor,
          y: currentY + 18,
          fontSize: 8.5,
          font: 'F2',
          color: COLOR_DARK,
        })
      }

      const pdfBytes = doc.buildPdf()
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const filePrefix =
        activeTab === 'payable'
          ? 'CONTAS_A_PAGAR'
          : activeTab === 'paid'
            ? 'TITULOS_QUITADOS'
            : 'CONTAS_A_RECEBER'
      a.download = `${filePrefix}_${new Date().toISOString().slice(0, 10)}.pdf`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 3000)

      toast({
        title: 'PDF GERADO',
        description: 'LISTA DE CONTAS GERADA COM SUCESSO.',
      })
    } catch (err: any) {
      console.error('Erro ao gerar PDF da busca:', err)
      toast({
        title: 'ERRO AO GERAR PDF',
        description: err?.message || 'FALHA AO GERAR O PDF DA LISTA.',
        variant: 'destructive',
      })
    } finally {
      setGeneratingPdf(false)
    }
  }

  // Verifica se a categoria selecionada exige prestador/descrição
  const isSpecialCategorySelected =
    formType === 'payable' &&
    (formCategory === 'Custos Fixos' ||
      formCategory === 'Custos Variáveis' ||
      formCategory === 'Folha de Pagamento')

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* BARRA SUPERIOR DE RETORNO / NAVEGAÇÃO CONTEXTUAL */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white dark:bg-[#1A2018] rounded-2xl p-3 sm:px-5 sm:py-3.5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_2px_12px_rgba(91,140,81,0.04)]">
        <div className="flex items-center gap-2.5">
          {selectedClient ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/clientes/${selectedClient.id}`)}
              className="h-9 px-3.5 rounded-xl border-[#8FB887] bg-[#EDF4E9] dark:bg-[#232E20] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#DCE8D6] text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Voltar para Ficha de {selectedClient.name}</span>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/painel')}
              className="h-9 px-3 rounded-xl text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E] dark:hover:text-white hover:bg-[#F8FAF7] dark:hover:bg-[#242D21] text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar ao Painel</span>
            </Button>
          )}

          {selectedClient && (
            <>
              <span className="text-[#B5C9B0] dark:text-[#3B4A37] hidden md:inline">|</span>
              <span className="text-xs text-[#6E7A68] dark:text-[#9AAB96] hidden md:inline truncate max-w-sm">
                Exibindo títulos vinculados a{' '}
                <strong className="text-[#22301E] dark:text-white">{selectedClient.name}</strong>
              </span>
            </>
          )}
        </div>

        {selectedClient && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearClientFilter}
              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E] dark:hover:text-white hover:bg-[#F0F5EE] dark:hover:bg-[#232D20]"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Limpar filtro (ver todos)
            </Button>
            <Link
              to={`/clientes/${selectedClient.id}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#3F6B37] dark:text-[#8FC982] hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              Ver cadastro
            </Link>
          </div>
        )}
      </div>

      {/* Topo / Apresentação do Módulo — Padrão Azul MRT Busmar (#2070A0) idêntico a Relatórios */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-3xl p-6 sm:p-8 text-white shadow-[0_8px_30px_rgba(32,112,160,0.22)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              Contas a Pagar & Contas a Receber
            </span>
            <span className="text-xs text-white/80 uppercase font-semibold">
              GESTÃO FINANCEIRA · MRT BUSMAR
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-white mt-1 uppercase">
            {selectedClient ? `Financeiro · ${selectedClient.name}` : 'Módulo Financeiro'}
          </h1>
          <p className="text-xs sm:text-sm text-white/90 mt-1 max-w-2xl">
            {selectedClient
              ? `Títulos a receber do cliente ${selectedClient.name}. Acompanhe os débitos em atraso (vencidos) e as faturas que ainda vão vencer.`
              : 'Controle integrado de contas a pagar (fornecedores, terceirizados, custos e folha) e contas a receber vinculadas às Ordens de Serviço autorizadas.'}
          </p>
        </div>

        {!selectedClient && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {(isAdmin || canExport) && (
              <ExportDataButton
                filename="FINANCEIRO_MRT_BUSMAR"
                columns={[
                  {
                    header: 'TIPO',
                    formatter: (e: FinanceEntryModel) =>
                      e.type === 'receivable' ? 'A RECEBER' : 'A PAGAR',
                  },
                  {
                    header: 'DESCRIÇÃO',
                    key: 'description',
                  },
                  {
                    header: 'CLIENTE / FORNECEDOR',
                    formatter: (e: FinanceEntryModel) =>
                      e.expand?.client?.name ||
                      e.expand?.supplier?.name ||
                      e.provider_name ||
                      'NÃO INFORMADO',
                  },
                  {
                    header: 'CATEGORIA',
                    key: 'category',
                  },
                  {
                    header: 'Nº OS / NF',
                    formatter: (e: FinanceEntryModel) =>
                      [e.order_number, e.invoice_number].filter(Boolean).join(' / ') || '-',
                  },
                  {
                    header: 'VENCIMENTO',
                    formatter: (e: FinanceEntryModel) =>
                      e.due_date ? formatDate(e.due_date) : '-',
                  },
                  {
                    header: 'PAGAMENTO',
                    formatter: (e: FinanceEntryModel) => (e.paid_at ? formatDate(e.paid_at) : '-'),
                  },
                  {
                    header: 'STATUS',
                    formatter: (e: FinanceEntryModel) => (e.status || 'ABERTO').toUpperCase(),
                  },
                  ...(canViewValues
                    ? [
                        {
                          header: 'VALOR (R$)',
                          formatter: (e: FinanceEntryModel) =>
                            e.amount ? formatBRL(e.amount) : 'R$ 0,00',
                        },
                      ]
                    : []),
                ]}
                data={entries}
                tooltipText="EXPORTAR FINANCEIRO (CSV / EXCEL)"
              />
            )}

            {canAdd && (
              <>
                <Button
                  onClick={() => openNewEntryModal('payable')}
                  variant="outline"
                  className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/30 text-xs font-bold uppercase flex items-center gap-2 backdrop-blur-xs"
                >
                  <ArrowDownRight className="h-4 w-4 text-white" />
                  <span>NOVA CONTA A PAGAR</span>
                </Button>

                <Button
                  onClick={() => openNewEntryModal('receivable')}
                  className="h-10 px-4 rounded-xl bg-white hover:bg-[#E5EFF6] text-[#2070A0] text-xs font-bold uppercase shadow-md flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>NOVA CONTA A RECEBER</span>
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* NAVEGAÇÃO EM ABAS PRINCIPAIS: CONTAS A RECEBER / CONTAS A PAGAR / VISÃO CONSOLIDADA / PAGO */}
      {!selectedClient && (
        <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-white dark:bg-[#141E2B] border border-[#D6E3EE] dark:border-[#203144] shadow-xs">
          <button
            type="button"
            onClick={() => handleSwitchTab('receivable')}
            className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${
              activeTab === 'receivable'
                ? 'bg-[#2070A0] text-white shadow-xs'
                : 'text-[#5A6D80] dark:text-[#8EABC0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]'
            }`}
          >
            <ArrowUpRight className="h-4 w-4" />
            <span>CONTAS A RECEBER (OS / CLIENTES)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab('payable')}
            className={`flex-1 min-w-[160px] py-2.5 px-4 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${
              activeTab === 'payable'
                ? 'bg-[#2070A0] text-white shadow-xs'
                : 'text-[#5A6D80] dark:text-[#8EABC0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]'
            }`}
          >
            <ArrowDownRight className="h-4 w-4" />
            <span>CONTAS A PAGAR (DESPESAS & FORNECEDORES)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchTab('all')}
            className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 ${
              activeTab === 'all'
                ? 'bg-[#154C6D] dark:bg-[#203144] text-white shadow-xs'
                : 'text-[#5A6D80] dark:text-[#8EABC0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>VISÃO CONSOLIDADA</span>
          </button>

          {/* Seletor de Status ao lado de Visão Consolidada: PAGO, EM ABERTO, A VENCER (e TODOS) */}
          <div className="min-w-[170px] sm:w-auto">
            <Select
              value={statusFilter}
              onValueChange={(val: any) => {
                setStatusFilter(val)
                if (activeTab === 'paid' && val !== 'pago') {
                  setActiveTab('all')
                }
              }}
            >
              <SelectTrigger
                className={`py-2.5 px-3 rounded-xl text-xs font-bold uppercase transition-all flex items-center justify-between border ${
                  statusFilter === 'pago'
                    ? 'bg-[#2E7D32] text-white border-[#2E7D32] shadow-xs'
                    : statusFilter === 'pendentes'
                      ? 'bg-[#2070A0] text-white border-[#2070A0] shadow-xs'
                      : statusFilter === 'aberto'
                        ? 'bg-[#A66C06] text-white border-[#A66C06] shadow-xs'
                        : 'bg-white dark:bg-[#1A2018] text-[#22301E] dark:text-[#E2ECE0] border-[#DCE8D6] dark:border-[#2C3629]'
                }`}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <Filter className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {statusFilter === 'pago'
                      ? 'STATUS: PAGO'
                      : statusFilter === 'pendentes'
                        ? 'STATUS: EM ABERTO'
                        : statusFilter === 'aberto'
                          ? 'STATUS: A VENCER'
                          : statusFilter === 'vencido'
                            ? 'STATUS: VENCIDO'
                            : 'STATUS: TODOS'}
                  </span>
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                <SelectItem value="all" className="uppercase font-bold text-xs">
                  TODOS OS STATUS
                </SelectItem>
                <SelectItem value="pago" className="uppercase font-bold text-xs text-[#2E7D32]">
                  PAGO
                </SelectItem>
                <SelectItem
                  value="pendentes"
                  className="uppercase font-bold text-xs text-[#2070A0]"
                >
                  EM ABERTO
                </SelectItem>
                <SelectItem value="aberto" className="uppercase font-bold text-xs text-[#A66C06]">
                  A VENCER
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* BANNER EM DESTAQUE QUANDO HÁ CLIENTE SELECIONADO: DUAS SITUAÇÕES VISÍVEIS (VENCIDOS/ATRASO E A VENCER) */}
      {selectedClient && clientOverview && (
        <div className="bg-[#FAFDF9] dark:bg-[#161D14] border border-[#8FB887] dark:border-[#384A34] rounded-3xl p-5 shadow-[0_4px_24px_rgba(91,140,81,0.1)] space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE8D6] dark:border-[#2C3629]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[#EDF4E9] dark:bg-[#222E1F] text-[#5B8C51] flex items-center justify-center shrink-0 border border-[#8FB887]/40">
                <Building className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-white">
                    {selectedClient.name}
                  </h3>
                  {selectedClient.cnpj && (
                    <span className="font-mono text-xs text-[#6E7A68] dark:text-[#9AAB96]">
                      CNPJ: {selectedClient.cnpj}
                    </span>
                  )}
                  {clientOverview.hasDebts ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#FFEBEE] dark:bg-[#341B1B] text-[#C62828] dark:text-[#EF9A9A] border border-[#FFCDD2] dark:border-[#5C2B2B] animate-pulse">
                      <AlertTriangle className="h-3 w-3" /> Cliente em atraso
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F5E9] dark:bg-[#1C2C1D] text-[#2E7D32] dark:text-[#81C784] border border-[#A5D6A7] dark:border-[#365538]">
                      <CheckCircle2 className="h-3 w-3" /> Situação regular
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-0.5">
                  Visualização restrita aos títulos deste cliente, destacando valores vencidos e a
                  vencer.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/clientes/${selectedClient.id}`)}
                className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] text-xs font-bold flex items-center gap-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Retornar à Ficha
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Situação 1: Em Atraso / Vencidos */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'vencido' ? 'all' : 'vencido')}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                statusFilter === 'vencido'
                  ? 'bg-[#FFEBEE] dark:bg-[#381B1B] border-[#D32F2F] shadow-md ring-2 ring-[#D32F2F]/30'
                  : clientOverview.hasDebts
                    ? 'bg-[#FFF5F3] dark:bg-[#2C1818] border-[#E57373] hover:border-[#D32F2F]'
                    : 'bg-white dark:bg-[#1E251C] border-[#DCE8D6] dark:border-[#2C3629] hover:border-[#8FB887]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-[#B71C1C] dark:text-[#FF8A80] flex items-center gap-1.5 min-w-0 break-words leading-snug">
                  <AlertTriangle className="h-4 w-4 text-[#D32F2F] shrink-0" />
                  1. Títulos Vencidos (Em Atraso)
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#FFEBEE] dark:bg-[#461F1F] text-[#C62828] dark:text-[#FF8A80] border border-[#FFCDD2] dark:border-[#5E2B2B] whitespace-nowrap shrink-0">
                  {statusFilter === 'vencido' ? 'Filtro Ativo' : 'Filtrar'}
                </span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="font-serif italic font-bold text-base text-[#D32F2F] dark:text-[#FF8A80] block break-words leading-tight">
                  {formatBRL(clientOverview.overdueTotal)}
                </span>
                <p className="text-xs text-[#880E4F] dark:text-[#F48FB1] mt-1 font-medium">
                  {clientOverview.overdueCount}{' '}
                  {clientOverview.overdueCount === 1 ? 'título vencido' : 'títulos vencidos'}
                  {clientOverview.overdueCount > 0 && ' que bloqueiam crédito para faturamento'}
                </p>
              </div>
            </div>

            {/* Situação 2: A Vencer / Em Aberto Regular */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'aberto' ? 'all' : 'aberto')}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                statusFilter === 'aberto'
                  ? 'bg-[#EDF4E9] dark:bg-[#22301E] border-[#5B8C51] shadow-md ring-2 ring-[#5B8C51]/30'
                  : 'bg-white dark:bg-[#1E251C] border-[#DCE8D6] dark:border-[#2C3629] hover:border-[#8FB887]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-[#22301E] dark:text-[#D4DFD2] flex items-center gap-1.5 min-w-0 break-words leading-snug">
                  <Clock className="h-4 w-4 text-[#5B8C51] shrink-0" />
                  2. Títulos a Vencer (No Prazo)
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border border-[#8FB887]/40 dark:border-[#354332] whitespace-nowrap shrink-0">
                  {statusFilter === 'aberto' ? 'Filtro Ativo' : 'Filtrar'}
                </span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="font-serif italic font-bold text-base text-[#22301E] dark:text-white block break-words leading-tight">
                  {formatBRL(clientOverview.openTotal)}
                </span>
                <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-1 font-medium">
                  {clientOverview.openCount}{' '}
                  {clientOverview.openCount === 1 ? 'título a vencer' : 'títulos a vencer'}
                </p>
              </div>
            </div>

            {/* Total Consolidado Pendente */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'pendentes' ? 'all' : 'pendentes')}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                statusFilter === 'pendentes'
                  ? 'bg-[#EDF4E9] dark:bg-[#22301E] border-[#3F6B37] shadow-md ring-2 ring-[#3F6B37]/30'
                  : 'bg-white dark:bg-[#1E251C] border-[#DCE8D6] dark:border-[#2C3629] hover:border-[#8FB887]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-[#3F6B37] dark:text-[#8FC982] flex items-center gap-1.5 min-w-0 break-words leading-snug">
                  <ArrowUpRight className="h-4 w-4 text-[#5B8C51] shrink-0" />
                  Total a Receber do Cliente
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#F8FAF7] dark:bg-[#242D21] text-[#6E7A68] dark:text-[#9AAB96] border border-[#DCE8D6] dark:border-[#2C3629] whitespace-nowrap shrink-0">
                  {statusFilter === 'pendentes' ? 'Filtro: Pendentes' : 'Vencidos + A Vencer'}
                </span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="font-serif italic font-bold text-base text-[#3F6B37] dark:text-[#8FC982] block break-words leading-tight">
                  {formatBRL(clientOverview.overdueTotal + clientOverview.openTotal)}
                </span>
                <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-1">
                  {clientOverview.overdueCount + clientOverview.openCount} título(s) pendente(s) ·{' '}
                  {clientOverview.paidCount} já quitado(s)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cards de Resumo no Topo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total a Receber em Aberto */}
        <div className="bg-white dark:bg-[#1A2018] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96] min-w-0 break-words leading-snug">
              A Receber em Aberto (OS)
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#EDF4E9] dark:bg-[#222E1F] text-[#5B8C51] flex items-center justify-center shrink-0">
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-base text-[#22301E] dark:text-white block break-words leading-tight">
              {formatBRL(metrics.totalReceivableOpen)}
            </span>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              {metrics.totalReceivableOpenCount} título(s) pendente(s)
            </p>
          </div>
        </div>

        {/* Card 2: Total Vencido (Alerta) */}
        <div className="bg-[#FFF5F3] dark:bg-[#2C1818] rounded-3xl p-5 border-2 border-[#E57373] dark:border-[#773333] shadow-[0_4px_20px_rgba(229,115,115,0.12)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-bold text-[#B71C1C] dark:text-[#FF8A80] flex items-center gap-1 min-w-0 break-words leading-snug">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Total Vencido em Atraso
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#FFEBEE] dark:bg-[#461F1F] text-[#D32F2F] dark:text-[#FF8A80] flex items-center justify-center border border-[#FFCDD2] dark:border-[#5E2B2B] shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-base text-[#D32F2F] dark:text-[#FF8A80] block break-words leading-tight">
              {formatBRL(metrics.totalReceivableOverdue)}
            </span>
            <p className="text-[11px] text-[#880E4F] dark:text-[#F48FB1] mt-1 font-medium">
              {metrics.totalReceivableOverdueCount} título(s) com clientes em atraso
            </p>
          </div>
        </div>

        {/* Card 3: Total Recebido no Mês */}
        <div className="bg-white dark:bg-[#1A2018] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96] min-w-0 break-words leading-snug">
              Recebido neste Mês
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#E8F5E9] dark:bg-[#1C2C1D] text-[#2E7D32] dark:text-[#81C784] flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-base text-[#2E7D32] dark:text-[#81C784] block break-words leading-tight">
              {formatBRL(metrics.totalReceivablePaidThisMonth)}
            </span>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              Valores liquidados no mês corrente
            </p>
          </div>
        </div>

        {/* Card 4: Total a Pagar em Aberto */}
        <div className="bg-white dark:bg-[#1A2018] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6E7A68] dark:text-[#9AAB96] min-w-0 break-words leading-snug">
              A Pagar em Aberto (Despesas)
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#FBE9E7] dark:bg-[#341F1C] text-[#C76A5A] flex items-center justify-center shrink-0">
              <ArrowDownRight className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-base text-[#B85D19] dark:text-[#FFAB91] block break-words leading-tight">
              {formatBRL(metrics.totalPayableOpen)}
            </span>
            <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] mt-1">
              Despesas, fornecedores e folha a quitar
            </p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Busca — Estilizada no Azul Oficial #2070A0 padrão Relatório Financeiro */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 text-white shadow-[0_6px_20px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Busca textual */}
          <div className="flex-1 min-w-0 flex items-center gap-2 bg-white/10 dark:bg-black/20 px-3 py-2 rounded-xl border border-white/20 backdrop-blur-xs">
            <Search className="h-4 w-4 text-white/80 shrink-0" />
            <Input
              type="text"
              placeholder={
                selectedClient
                  ? `BUSCAR NOS TÍTULOS DE ${selectedClient.name.toUpperCase()} (VALOR, VENCIMENTO, NF, OS, TELEFONE)...`
                  : activeTab === 'payable'
                    ? 'BUSCAR CONTA A PAGAR (NOME, FORNECEDOR, CNPJ, ENDEREÇO, VALOR, VENCIMENTO, NF)...'
                    : activeTab === 'paid'
                      ? 'BUSCAR TÍTULOS QUITADOS / PAGOS (NOME, VALOR, DATA DE PAGAMENTO, OS, NF)...'
                      : 'BUSCAR (NOME, CPF, CNPJ, ENDEREÇO, CEP, TEL, WHATSAPP, VALOR, VENCIMENTO, PGTO, OS, PROPOSTA)...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm bg-transparent min-w-0 text-white placeholder:text-white/60 uppercase placeholder:normal-case"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="text-xs text-white/80 hover:text-white underline font-semibold"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Filtro por Período de Vencimento */}
          <div className="flex items-center gap-1.5 bg-white/10 dark:bg-black/20 px-2.5 py-1.5 rounded-xl border border-white/20 shrink-0">
            <Calendar className="h-4 w-4 text-white shrink-0" />
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-white/80 uppercase shrink-0">DE:</span>
              <Input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                className="h-7 w-28 sm:w-32 border-0 bg-transparent p-0 text-xs font-semibold text-white uppercase focus-visible:ring-0"
                title="Data inicial de vencimento"
              />
            </div>
            <span className="text-white/60 text-xs">·</span>
            <div className="flex items-center gap-1">
              <span className="text-[10px] font-bold text-white/80 uppercase shrink-0">ATÉ:</span>
              <Input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                className="h-7 w-28 sm:w-32 border-0 bg-transparent p-0 text-xs font-semibold text-white uppercase focus-visible:ring-0"
                title="Data final de vencimento"
              />
            </div>
            {(startDateFilter || endDateFilter) && (
              <button
                type="button"
                onClick={() => {
                  setStartDateFilter('')
                  setEndDateFilter('')
                }}
                className="text-[10px] font-bold text-amber-200 hover:text-white hover:underline uppercase ml-1"
                title="Limpar período"
              >
                LIMPAR
              </button>
            )}
          </div>

          {/* Filtro por Categoria de Contas a Pagar (se na aba a pagar, todos ou pagos) */}
          {(activeTab === 'payable' || activeTab === 'all' || activeTab === 'paid') && (
            <div className="w-full md:w-52">
              <Select value={categoryFilter} onValueChange={(v: any) => setCategoryFilter(v)}>
                <SelectTrigger className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs uppercase">
                  <SelectValue placeholder="CATEGORIA / DESPESA" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                  <SelectItem value="all" className="uppercase">
                    TODAS AS CATEGORIAS
                  </SelectItem>
                  {costCategoryOptions.map((cat) => (
                    <SelectItem key={cat} value={cat} className="uppercase">
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Filtro por Status (oculto na aba PAGO pois já é restrita a quitados) */}
          {activeTab !== 'paid' && (
            <div className="w-full md:w-48">
              <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
                <SelectTrigger className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs uppercase">
                  <SelectValue placeholder="STATUS" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                  <SelectItem value="all" className="uppercase">
                    TODOS OS STATUS
                  </SelectItem>
                  <SelectItem value="pendentes" className="uppercase">
                    PENDENTES (VENCIDOS + A VENCER)
                  </SelectItem>
                  <SelectItem value="vencido" className="uppercase">
                    VENCIDOS (EM ATRASO)
                  </SelectItem>
                  <SelectItem value="aberto" className="uppercase">
                    A VENCER (NO PRAZO)
                  </SelectItem>
                  <SelectItem value="pago" className="uppercase">
                    QUITADOS / PAGOS
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Filtro por Cliente */}
          {selectedClient ? (
            <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-white/20 border border-white/30 text-white md:w-72 min-w-0">
              <Building className="h-4 w-4 text-white shrink-0" />
              <div className="flex flex-col min-w-0 leading-tight">
                <span className="text-[9px] font-bold uppercase tracking-wide text-white/80 truncate">
                  Consulta restrita
                </span>
                <span className="text-xs font-bold text-white truncate">{selectedClient.name}</span>
              </div>
            </div>
          ) : (
            <div className="w-full md:w-60">
              <Select value={clientFilter} onValueChange={handleSelectClientFilter}>
                <SelectTrigger className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs truncate">
                  <SelectValue placeholder="Filtrar por cliente" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] max-h-60">
                  <SelectItem value="all">Todos os clientes</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Botão de impressão da lista filtrada (no canto direito após todos os filtros) */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={generatingPdf || entries.length === 0}
                  onClick={handlePrintFilteredList}
                  className="h-10 w-10 rounded-xl bg-white/10 border-white/20 text-white hover:bg-white/20 shrink-0 font-bold uppercase ml-auto transition-all"
                  aria-label="IMPRIMIR BUSCA"
                >
                  {generatingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <Printer className="h-4 w-4" />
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

      {/* Tabela de Lançamentos Financeiros */}
      <div className="bg-white dark:bg-[#1A2018] rounded-3xl border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden min-w-0">
        {selectedClient && (
          <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border border-[#8FB887]/40">
              <Building className="h-3 w-3" />
              Exibindo somente títulos de {selectedClient.name}
            </span>
          </div>
        )}
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Carregando lançamentos financeiros...
            </p>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-16 text-center px-4">
            <DollarSign className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E] dark:text-white">
              {selectedClient
                ? `Nenhum título de ${selectedClient.name} encontrado`
                : activeTab === 'payable'
                  ? 'Nenhuma conta a pagar encontrada'
                  : activeTab === 'paid'
                    ? 'Nenhum lançamento quitado / pago encontrado'
                    : 'Nenhum lançamento financeiro encontrado'}
            </h3>
            <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] max-w-sm mx-auto mt-1 mb-4 uppercase">
              {activeTab === 'payable'
                ? 'Cadastre despesas com fornecedores, custos fixos/variáveis ou folha para acompanhar o fluxo de caixa.'
                : activeTab === 'paid'
                  ? 'Lançamentos quitados e pagos aparecerão nesta aba automaticamente.'
                  : 'Crie uma conta a receber vinculada a uma OS ou uma conta a pagar para manter o controle atualizado.'}
            </p>
            {!selectedClient && activeTab !== 'paid' && (
              <Button
                onClick={() =>
                  openNewEntryModal(activeTab === 'payable' ? 'payable' : 'receivable')
                }
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase"
              >
                + NOVO LANÇAMENTO
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] dark:bg-[#161B14] border-b border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] dark:text-[#9AAB96] uppercase text-[11px]">
                  <th className="py-4 px-6 font-bold whitespace-nowrap">TIPO</th>
                  <th className="py-4 px-4 font-bold">CLIENTE</th>
                  <th className="py-4 px-4 font-bold whitespace-nowrap">VENCIMENTO</th>
                  <th className="py-4 px-4 font-bold text-right whitespace-nowrap">VALOR</th>
                  <th className="py-4 px-4 font-bold text-center whitespace-nowrap">RESPONSÁVEL</th>
                  <th className="py-4 px-4 font-bold text-center whitespace-nowrap">BAIXA</th>
                  <th className="py-4 px-6 font-bold text-right whitespace-nowrap">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#232B20]">
                {entries
                  .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                  .map((entry) => {
                    const isReceivable = entry.type === 'receivable'
                    const isPaid = entry.status === 'pago'
                    const isOverdue = entry.status === 'vencido'
                    const attachments = entry.attachments || []
                    const attachmentsMeta =
                      (entry.attachments_meta as FinanceAttachmentMeta[]) || []
                    const canSettle = isReceivable ? canSettleReceivable : canSettlePayable

                    return (
                      <tr
                        key={entry.id}
                        onClick={() => openEditModal(entry)}
                        className="cursor-pointer hover:bg-[#F9FCF8] dark:hover:bg-[#1E251B] transition-colors"
                      >
                        {/* Tipo */}
                        <td className="py-4 px-6 whitespace-nowrap">
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border w-fit uppercase ${
                                isReceivable
                                  ? 'bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border-[#8FB887]/50'
                                  : 'bg-[#FFF7ED] dark:bg-[#341F1C] text-[#B85D19] dark:text-[#FFAB91] border-[#FED7AA]'
                              }`}
                            >
                              {isReceivable ? (
                                <>
                                  <ArrowUpRight className="h-3 w-3" /> A RECEBER
                                </>
                              ) : (
                                <>
                                  <ArrowDownRight className="h-3 w-3" /> A PAGAR
                                </>
                              )}
                            </span>
                          </div>
                        </td>

                        {/* Favorecido / Cliente */}
                        <td className="py-4 px-4 text-[#22301E] dark:text-[#E2ECE0] max-w-[280px]">
                          {isReceivable ? (
                            <div className="space-y-0.5">
                              {(() => {
                                const soExpand = entry.expand?.service_order
                                const matchedSo =
                                  soExpand ||
                                  (entry.service_order
                                    ? serviceOrders.find((so) => so.id === entry.service_order)
                                    : undefined) ||
                                  (entry.order_number
                                    ? serviceOrders.find((so) => so.number === entry.order_number)
                                    : undefined)

                                const rawOrderNum =
                                  matchedSo?.number || entry.order_number || soExpand?.number || ''
                                const orderSeq = matchedSo?.order_seq
                                const orderYear = matchedSo?.order_year

                                let officialOrder = rawOrderNum
                                  ? formatOrderOfficialNumber(rawOrderNum, orderSeq, orderYear)
                                  : ''

                                const rawRefProp =
                                  matchedSo?.ref_proposal_number ||
                                  soExpand?.ref_proposal_number ||
                                  ''

                                // Extrai número da proposta das notas/descrição se ref_proposal_number não vier preenchido
                                let fallbackRefProp = rawRefProp
                                if (!fallbackRefProp && entry.notes) {
                                  const propMatch = entry.notes.match(/Proposta\s+([^·)]+)/i)
                                  if (propMatch && propMatch[1]) {
                                    fallbackRefProp = propMatch[1].trim()
                                  }
                                }
                                if (!fallbackRefProp && entry.description) {
                                  const descMatch = entry.description.match(/Ref\.\s*([^·\n]+)/i)
                                  if (descMatch && descMatch[1]) {
                                    fallbackRefProp = descMatch[1].trim()
                                  }
                                }

                                const officialProposal = fallbackRefProp
                                  ? formatProposalOfficialNumber(fallbackRefProp)
                                  : ''

                                // Linha 1: Nome do cliente em destaque (peso maior)
                                const clientObj =
                                  entry.expand?.client ||
                                  (entry.client
                                    ? clients.find((c) => c.id === entry.client)
                                    : undefined)
                                const clientDisplayName = (
                                  clientObj?.name ||
                                  clientObj?.trade_name ||
                                  entry.provider_name ||
                                  'CLIENTE NÃO INFORMADO'
                                ).toUpperCase()

                                // Linha 2: Status com a referência ("A VENCER · OS nº x/26 (PS nº x/26)" ou VENCIDO / QUITADO)
                                const statusLabel = isPaid
                                  ? 'QUITADO'
                                  : isOverdue
                                    ? 'VENCIDO'
                                    : 'A VENCER'
                                let refText = ''
                                if (officialOrder && officialProposal) {
                                  refText = `${officialOrder} (${officialProposal})`
                                } else if (officialOrder) {
                                  refText = officialOrder
                                } else if (officialProposal) {
                                  refText = `(${officialProposal})`
                                } else if (entry.description) {
                                  refText = entry.description.toUpperCase()
                                }

                                const line2Text = refText
                                  ? `${statusLabel} · ${refText}`
                                  : statusLabel
                                const fullTooltip = `${clientDisplayName} — ${line2Text}`

                                return (
                                  <div className="flex flex-col min-w-0" title={fullTooltip}>
                                    {clientObj ? (
                                      <Link
                                        to={`/clientes/${clientObj.id}`}
                                        onClick={(e) => e.stopPropagation()}
                                        className="font-bold text-xs text-[#22301E] dark:text-[#E2ECE0] hover:text-[#2070A0] dark:hover:text-[#64B5F6] truncate tracking-tight uppercase transition-colors"
                                      >
                                        {clientDisplayName}
                                      </Link>
                                    ) : (
                                      <span className="font-bold text-xs text-[#22301E] dark:text-[#E2ECE0] truncate tracking-tight uppercase">
                                        {clientDisplayName}
                                      </span>
                                    )}
                                    <span
                                      className={`font-semibold text-[11px] truncate tracking-tight uppercase ${
                                        isPaid
                                          ? 'text-[#2E7D32] dark:text-[#81C784]'
                                          : isOverdue
                                            ? 'text-[#C62828] dark:text-[#EF9A9A]'
                                            : 'text-[#2070A0] dark:text-[#64B5F6]'
                                      }`}
                                    >
                                      {line2Text}
                                    </span>
                                  </div>
                                )
                              })()}
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              {entry.supplier || entry.expand?.supplier ? (
                                <Link
                                  to={`/fornecedores/${entry.supplier || entry.expand?.supplier?.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  title={`IR PARA O FORNECEDOR ${(entry.expand?.supplier?.name || entry.provider_name || 'FORNECEDOR VINCULADO').toUpperCase()}`}
                                  className="font-semibold text-xs text-[#22301E] dark:text-[#E2ECE0] hover:text-[#3F6B37] dark:hover:text-[#8FC982] underline decoration-[#8FB887] decoration-1 underline-offset-2 flex items-center gap-1.5 truncate group uppercase"
                                >
                                  <Building className="h-3.5 w-3.5 text-[#5B8C51] group-hover:text-[#3F6B37] dark:group-hover:text-[#8FC982] shrink-0 transition-colors" />
                                  <span className="truncate">
                                    {entry.expand?.supplier?.name ||
                                      entry.provider_name ||
                                      'FORNECEDOR VINCULADO'}
                                  </span>
                                </Link>
                              ) : (
                                <span
                                  className="font-semibold text-xs block truncate uppercase"
                                  title={(
                                    entry.provider_name || 'DESPESA OPERACIONAL'
                                  ).toUpperCase()}
                                >
                                  {entry.provider_name || 'DESPESA OPERACIONAL'}
                                </span>
                              )}
                              {entry.description && (
                                <span
                                  className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] truncate block uppercase"
                                  title={entry.description.toUpperCase()}
                                >
                                  {entry.description}
                                </span>
                              )}
                              {entry.expand?.client && (
                                <Link
                                  to={`/clientes/${entry.expand.client.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#3F6B37] dark:hover:text-[#8FC982] underline decoration-[#8FB887] decoration-1 underline-offset-2 flex items-center gap-1 truncate group uppercase"
                                  title={`IR PARA O CLIENTE ${entry.expand.client.name.toUpperCase()}`}
                                >
                                  <Building className="h-3 w-3 text-[#5B8C51] group-hover:text-[#3F6B37] dark:group-hover:text-[#8FC982] shrink-0 transition-colors" />
                                  <span className="truncate">
                                    REF. CLIENTE: {entry.expand.client.name}
                                  </span>
                                </Link>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Vencimento */}
                        <td className="py-4 px-4 text-[#6E7A68] dark:text-[#9AAB96] whitespace-nowrap font-mono text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
                            <span>{formatDate(entry.due_date)}</span>
                          </div>
                          {isPaid && entry.paid_at && (
                            <span className="text-[10px] text-[#2E7D32] dark:text-[#81C784] font-medium uppercase">
                              PAGO EM {formatDate(entry.paid_at)}
                            </span>
                          )}
                        </td>

                        {/* Valor */}
                        <td className="py-4 px-4 text-right font-semibold whitespace-nowrap text-xs">
                          <span
                            className={
                              isOverdue
                                ? 'text-[#C62828] dark:text-[#EF9A9A] font-bold'
                                : isPaid
                                  ? 'text-[#2E7D32] dark:text-[#81C784]'
                                  : 'text-[#22301E] dark:text-white'
                            }
                          >
                            {canViewValues ? formatBRL(entry.amount) : '—'}
                          </span>
                        </td>

                        {/* Responsável e Rastreabilidade */}
                        <td className="py-4 px-4 text-center whitespace-nowrap text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                          <div className="flex flex-col items-center leading-tight">
                            <span
                              className="font-medium text-[#22301E] dark:text-[#E2ECE0] max-w-[100px] truncate uppercase"
                              title={`INCLUÍDO POR: ${entry.created_by_name || 'FINANCEIRO'}`}
                            >
                              {entry.created_by_name || 'FINANCEIRO'}
                            </span>
                            <span
                              className="text-[9px] text-[#8FB887]"
                              title={`CRIADO EM: ${formatDateTime(entry.created)}`}
                            >
                              {formatDate(entry.created)}
                            </span>
                            {entry.updated_by_name && entry.updated !== entry.created && (
                              <span
                                className="text-[9px] italic text-[#6E7A68] dark:text-[#9AAB96] truncate max-w-[90px] uppercase"
                                title={`ÚLTIMA ALTERAÇÃO POR ${entry.updated_by_name} EM ${formatDateTime(entry.updated)}`}
                              >
                                ALT: {entry.updated_by_name}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Quitação / Baixa: Mantido apenas o botão da mão (a caixa de status foi movida para a coluna CLIENTE) */}
                        <td className="py-4 px-4 whitespace-nowrap text-center">
                          <div className="flex items-center justify-center">
                            {isPaid ? (
                              <button
                                type="button"
                                title="QUITADO — CLIQUE PARA REVERTER BAIXA (VOLTAR PARA EM ABERTO)"
                                aria-label="QUITADO — CLIQUE PARA REVERTER BAIXA (VOLTAR PARA EM ABERTO)"
                                disabled={!canSettle || revertingQuotation}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  if (!canSettle) return
                                  handleRevertQuotation(entry)
                                }}
                                className={`h-7 w-7 rounded-lg flex items-center justify-center bg-[#E8F5E9] dark:bg-[#1E2E1F] text-[#2E7D32] dark:text-[#81C784] border border-[#A5D6A7] dark:border-[#335634] shadow-2xs transition-all ${
                                  canSettle
                                    ? 'hover:bg-[#C8E6C9] hover:scale-105 cursor-pointer'
                                    : 'opacity-60 cursor-not-allowed'
                                }`}
                              >
                                <ThumbsUp className="h-3.5 w-3.5 fill-current" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                title="EM ABERTO — CLIQUE PARA MARCAR COMO PAGO / LIQUIDAR"
                                aria-label="EM ABERTO — CLIQUE PARA MARCAR COMO PAGO / LIQUIDAR"
                                disabled={!canSettle}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  if (!canSettle) return
                                  handleQuickMarkAsPaid(entry)
                                }}
                                className={`h-7 w-7 rounded-lg flex items-center justify-center bg-[#FFEBEE] dark:bg-[#341B1B] text-[#C62828] dark:text-[#EF9A9A] border border-[#FFCDD2] dark:border-[#5C2B2B] shadow-2xs transition-all ${
                                  canSettle
                                    ? 'hover:bg-[#FFCDD2] hover:scale-105 cursor-pointer'
                                    : 'opacity-60 cursor-not-allowed'
                                }`}
                              >
                                <ThumbsDown className="h-3.5 w-3.5 fill-current" />
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Ações */}
                        <td className="py-4 px-6 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Ação de Recibo: apenas ícone Receipt, sem texto adicional */}
                            <Button
                              variant="ghost"
                              size="sm"
                              title="IMPRIMIR RECIBO DE PAGAMENTO (INTEGRAL OU PARCELA)"
                              aria-label="IMPRIMIR RECIBO DE PAGAMENTO"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleOpenReceiptModal(entry)
                              }}
                              className="h-8 w-8 p-0 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D]"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                            </Button>

                            {canUpdate && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="EDITAR LANÇAMENTO"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  openEditModal(entry)
                                }}
                                className="h-8 w-8 p-0 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D]"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            <Button
                              variant="ghost"
                              size="sm"
                              title={
                                canDeleteEntries
                                  ? 'EXCLUIR LANÇAMENTO'
                                  : 'EXCLUSÃO PERMITIDA APENAS PARA ADMINISTRADOR OU FINANCEIRO'
                              }
                              onClick={(e) => {
                                e.stopPropagation()
                                confirmDelete(entry)
                              }}
                              className={`h-8 w-8 p-0 rounded-lg transition-colors ${
                                canDeleteEntries
                                  ? 'text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#341F1C]'
                                  : 'text-[#A0ACA0] dark:text-[#556350] opacity-50 cursor-not-allowed'
                              }`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
            <TablePagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(entries.length / pageSize))}
              totalItems={entries.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </div>
        )}{' '}
      </div>

      {/* Modal Criar / Editar Lançamento */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C221A] p-4 sm:p-6">
          <form onSubmit={handleSaveEntry} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-white uppercase">
                {editingEntry
                  ? formType === 'payable'
                    ? 'EDITAR CONTA A PAGAR'
                    : 'EDITAR CONTA A RECEBER'
                  : formType === 'payable'
                    ? 'NOVA CONTA A PAGAR'
                    : 'NOVA CONTA A RECEBER'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                {formType === 'payable'
                  ? 'CADASTRE DESPESAS OPERACIONAIS, FORNECEDORES, TERCEIRIZADOS OU FOLHA DE PAGAMENTO.'
                  : 'CADASTRE RECEBIMENTOS DE CLIENTES OU IMPORTE DADOS DE UMA ORDEM DE SERVIÇO AUTORIZADA.'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              {/* Tipo de Lançamento (Receber vs Pagar) */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                  TIPO DE LANÇAMENTO
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormType('receivable')
                    }}
                    className={`h-10 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition-all uppercase ${
                      formType === 'receivable'
                        ? 'bg-[#5B8C51] text-white border-[#5B8C51] shadow-xs'
                        : 'bg-white dark:bg-[#161B14] text-[#6E7A68] dark:text-[#9AAB96] border-[#DCE8D6] dark:border-[#2C3629] hover:bg-[#F8FAF7]'
                    }`}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                    CONTA A RECEBER (CLIENTE / OS)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormType('payable')
                    }}
                    className={`h-10 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition-all uppercase ${
                      formType === 'payable'
                        ? 'bg-[#C76A5A] text-white border-[#C76A5A] shadow-xs'
                        : 'bg-white dark:bg-[#161B14] text-[#6E7A68] dark:text-[#9AAB96] border-[#DCE8D6] dark:border-[#2C3629] hover:bg-[#F8FAF7]'
                    }`}
                  >
                    <ArrowDownRight className="h-4 w-4" />
                    CONTA A PAGAR (DESPESA)
                  </button>
                </div>
              </div>

              {/* BLOCO 2 ESPECÍFICO: TIPO / CATEGORIA DO CONTAS A PAGAR */}
              {formType === 'payable' && (
                <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
                  <div className="space-y-1.5">
                    <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                      TIPO / CATEGORIA DE CUSTO *
                    </Label>
                    <Select value={formCategory} onValueChange={(val: any) => setFormCategory(val)}>
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] uppercase">
                        <SelectValue placeholder="SELECIONE A CATEGORIA..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                        {costCategoryOptions.map((cat) => (
                          <SelectItem key={cat} value={cat} className="uppercase">
                            {cat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Campos específicos: quando Custos Fixos, Custos Variáveis ou Folha de Pagamento */}
                  {isSpecialCategorySelected && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#DCE8D6]/70 dark:border-[#2C3629] animate-fade-in">
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label className="font-semibold text-[#22301E] dark:text-white flex items-center gap-1 uppercase">
                          <User className="h-3.5 w-3.5 text-[#5B8C51]" />
                          NOME DO PRESTADOR / COLABORADOR *
                        </Label>
                        <Input
                          type="text"
                          placeholder="NOME DO PRESTADOR DE SERVIÇO, FUNCIONÁRIO OU EMPRESA..."
                          value={formProviderName}
                          onChange={(e) => setFormProviderName(e.target.value.toUpperCase())}
                          className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] uppercase"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {/* Se Fornecedor ou Terceirizado: Autocomplete com Fornecedores Cadastrados */}
                  {!isSpecialCategorySelected && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                          FORNECEDOR / FAVORECIDO
                        </Label>
                        {formSupplierId && (
                          <span className="text-[10px] text-[#2E7D32] dark:text-[#81C784] font-bold uppercase flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> FORNECEDOR VINCULADO
                          </span>
                        )}
                      </div>
                      <FornecedorAutocomplete
                        suppliers={suppliers}
                        value={formSupplierId}
                        providerName={formProviderName}
                        onChange={(supId, supObj) => {
                          setFormSupplierId(supId)
                          if (supObj) {
                            setFormProviderName(supObj.name)
                            // Se tiver dados bancários do fornecedor, preenche observações se estiverem vazias
                            if (supObj.pix_key || supObj.bank_name) {
                              setFormNotes((prev) => {
                                if (prev) return prev
                                const bankInfo: string[] = []
                                if (supObj.bank_name) bankInfo.push(`BANCO: ${supObj.bank_name}`)
                                if (supObj.bank_agency) bankInfo.push(`AG: ${supObj.bank_agency}`)
                                if (supObj.bank_account) bankInfo.push(`CC: ${supObj.bank_account}`)
                                if (supObj.pix_key)
                                  bankInfo.push(
                                    `PIX (${supObj.pix_key_type || 'CHAVE'}): ${supObj.pix_key}`,
                                  )
                                return bankInfo.join(' | ').toUpperCase()
                              })
                            }
                          }
                        }}
                        onProviderNameChange={(name) => {
                          setFormProviderName(name.toUpperCase())
                        }}
                        placeholder="BUSCAR OU DIGITAR FORNECEDOR..."
                      />
                      <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                        COMECE A DIGITAR PARA SELECIONAR UM FORNECEDOR CADASTRADO OU DIGITE UM TEXTO
                        LIVRE.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* BLOCO ESPECÍFICO: CRIAÇÃO OU EXIBIÇÃO SIMPLES DE VÍNCULO DE ORDEM DE SERVIÇO */}
              {!editingEntry && formType === 'receivable' && (
                <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="font-semibold text-[#22301E] dark:text-white flex items-center gap-1.5 uppercase">
                        <FileText className="h-4 w-4 text-[#5B8C51]" />
                        VINCULAR A UMA ORDEM DE SERVIÇO (OS AUTORIZADA)
                      </Label>
                      <span className="text-[10px] text-[#3F6B37] dark:text-[#8FC982] font-semibold uppercase">
                        PRÉ-PREENCHE DADOS & PARCELAS
                      </span>
                    </div>
                    <Select value={formServiceOrderId} onValueChange={handleSelectServiceOrder}>
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] uppercase">
                        <SelectValue placeholder="SELECIONE UMA OS AUTORIZADA PARA PUXAR OS DADOS..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] max-h-56">
                        <SelectItem value="" className="uppercase">
                          NENHUMA OS VINCULADA (LANÇAMENTO AVULSO)
                        </SelectItem>
                        {authorizedOrders.map((so) => (
                          <SelectItem key={so.id} value={so.id} className="uppercase">
                            <span className="font-bold">{so.number}</span> ·{' '}
                            {so.expand?.client?.name || 'CLIENTE'} · {formatCurrencyBRL(so.total)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                      AO ESCOLHER UMA OS AUTORIZADA, OS DADOS DO CLIENTE, ITENS/VALOR TOTAL E
                      CONDIÇÃO/FORMA DE PAGAMENTO SÃO TRAZIDOS AUTOMATICAMENTE.
                    </p>
                  </div>
                </div>
              )}

              {/* No modal de edição: exibe apenas texto informativo do vínculo de OS (sem caixa/seletor) */}
              {editingEntry && (formOrderNumber || formServiceOrderId) && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[#EDF4E9]/60 dark:bg-[#1C241A] border border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between text-xs">
                  <span className="text-[#4A5745] dark:text-[#9AAB96] flex items-center gap-1.5 font-bold uppercase text-[11px]">
                    <FileText className="h-3.5 w-3.5 text-[#5B8C51]" />
                    ORDEM DE SERVIÇO VINCULADA:
                  </span>
                  <span className="font-mono font-bold text-[#22301E] dark:text-white uppercase bg-white dark:bg-[#242E21] px-2 py-0.5 rounded border border-[#DCE8D6] dark:border-[#2C3629]">
                    {formOrderNumber || 'OS VINCULADA'}
                  </span>
                </div>
              )}

              {/* Cliente Vinculado */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                  CLIENTE VINCULADO {formType === 'receivable' ? '*' : '(OPCIONAL)'}
                </Label>
                <Select value={formClientId} onValueChange={setFormClientId}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] uppercase">
                    <SelectValue placeholder="SELECIONE O CLIENTE..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] max-h-56">
                    <SelectItem value="" className="uppercase">
                      NENHUM CLIENTE SELECIONADO
                    </SelectItem>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="uppercase">
                        {c.name} {c.cnpj ? `(${c.cnpj})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Descrição & Número da NF */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                    DESCRIÇÃO *
                  </Label>
                  <Input
                    type="text"
                    placeholder="EX.: CORTE A LASER DE CALHAS / MANUTENÇÃO PREVENTIVA..."
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value.toUpperCase())}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] uppercase"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                    NÚMERO DA NF
                  </Label>
                  <Input
                    type="text"
                    placeholder="0000"
                    value={formInvoiceNumber}
                    onChange={(e) => setFormInvoiceNumber(e.target.value.toUpperCase())}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] font-mono bg-white dark:bg-[#20271E] uppercase"
                  />
                </div>
              </div>

              {/* Valor e Data de Vencimento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                    VALOR (R$) *
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#6E7A68] dark:text-[#9AAB96] font-bold">
                      R$
                    </span>
                    <Input
                      type="text"
                      inputMode="decimal"
                      placeholder="0,00"
                      value={formAmount}
                      onChange={(e) => {
                        const newAmt = e.target.value
                        setFormAmount(newAmt)
                        // Se só houver 1 parcela, sincroniza com editableInstallments
                        if (editableInstallments.length <= 1) {
                          setEditableInstallments((prev) =>
                            prev.map((it) => ({ ...it, amount: newAmt })),
                          )
                        }
                      }}
                      onBlur={() => {
                        const parsed = parseCurrencyInput(formAmount)
                        const formatted = parsed > 0 ? formatCurrencyValue(parsed) : ''
                        setFormAmount(formatted)
                        if (editableInstallments.length <= 1) {
                          setEditableInstallments((prev) =>
                            prev.map((it) => ({ ...it, amount: formatted })),
                          )
                        }
                      }}
                      className="h-10 pl-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] font-semibold bg-white dark:bg-[#20271E]"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                    DATA DE VENCIMENTO *
                  </Label>
                  <Input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => {
                      const newDue = e.target.value
                      setFormDueDate(newDue)
                      // Se só houver 1 parcela, sincroniza com editableInstallments
                      if (editableInstallments.length <= 1) {
                        setEditableInstallments((prev) =>
                          prev.map((it) => ({ ...it, due_date: newDue })),
                        )
                      }
                    }}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E]"
                    required
                  />
                </div>
              </div>

              {/* Data de Pagamento & Forma de Pagamento + Botão Reverter Quitação */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="font-semibold text-[#22301E] dark:text-white">
                      DATA DE PAGAMENTO (QUITAÇÃO)
                    </Label>
                    {editingEntry && (formPaidAt || editingEntry.paid_at) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={revertingQuotation}
                        onClick={() => handleRevertQuotation(editingEntry)}
                        className="h-6 px-2 text-[10px] font-bold rounded-lg border-[#E57373] text-[#C62828] hover:bg-[#FFEBEE] dark:hover:bg-[#341B1B] flex items-center gap-1 shadow-2xs"
                        title="REVERTER QUITAÇÃO E VOLTAR O STATUS PARA ABERTO"
                      >
                        <RotateCcw className="h-3 w-3" />
                        REVERTER QUITAÇÃO
                      </Button>
                    )}
                  </div>
                  <Input
                    type="date"
                    value={formPaidAt}
                    onChange={(e) => setFormPaidAt(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E]"
                  />
                  <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                    REGRA AUTOMÁTICA: COM DATA DE PAGAMENTO PREENCHIDA → QUITADO; SEM DATA → A
                    VENCER / VENCIDO.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E] dark:text-white">
                    FORMA DE PAGAMENTO
                  </Label>
                  <Select value={formPaymentMethodId} onValueChange={setFormPaymentMethodId}>
                    <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E]">
                      <SelectValue placeholder="SELECIONE..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                      <SelectItem value="">NÃO INFORMADA</SelectItem>
                      {paymentMethods.map((pm) => (
                        <SelectItem key={pm.id} value={pm.id}>
                          {formatPaymentMethodLabel(pm)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* CONDIÇÃO DE PAGAMENTO (ITEM 2 DO PEDIDO) */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E] dark:text-white">
                  CONDIÇÃO DE PAGAMENTO
                </Label>
                <div className="h-10 px-3 rounded-xl border border-[#DCE8D6] dark:border-[#2C3629] bg-[#F8FAF7] dark:bg-[#1A2117] flex items-center justify-between text-xs font-mono font-bold text-[#22301E] dark:text-white uppercase">
                  <span>
                    {(() => {
                      // 1. Tenta pegar do método de pagamento selecionado se houver
                      const selectedPm = paymentMethods.find((p) => p.id === formPaymentMethodId)
                      if (selectedPm) {
                        return formatPaymentMethodLabel(selectedPm).toUpperCase()
                      }
                      // 2. Tenta inferir da quantidade de parcelas da grade
                      const count =
                        editableInstallments.length > 0
                          ? editableInstallments.length
                          : relatedInstallmentEntries.length
                      if (count > 1) {
                        return `PARCELADO — ${count}X`
                      }
                      if (editingEntry?.total_installments && editingEntry.total_installments > 1) {
                        return `PARCELADO — ${editingEntry.total_installments}X`
                      }
                      return 'À VISTA (1X)'
                    })()}
                  </span>
                  <span className="text-[10px] font-sans font-semibold text-[#5B8C51] bg-[#EDF4E9] dark:bg-[#232F21] px-2 py-0.5 rounded">
                    CONDIÇÃO DO LANÇAMENTO
                  </span>
                </div>
              </div>

              {/* Observações */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E] dark:text-white uppercase">
                  OBSERVAÇÕES
                </Label>
                <Textarea
                  rows={2}
                  placeholder="INFORMAÇÕES ADICIONAIS, BANCO, CHAVE PIX, NÚMERO DO BOLETO OU INSTRUÇÕES..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value.toUpperCase())}
                  className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs resize-none bg-white dark:bg-[#20271E] uppercase"
                />
              </div>

              {/* ANEXOS POR TIPO: NOTA FISCAL, XML, BOLETO, OUTROS (Respeita canViewFiles / canDeleteFiles) */}
              {canViewFiles && (
                <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="font-semibold text-[#22301E] dark:text-white flex items-center gap-1.5 uppercase">
                      <Paperclip className="h-4 w-4 text-[#5B8C51]" />
                      ANEXOS POR TIPO (NOTA FISCAL, XML, BOLETO, OUTROS)
                    </Label>
                    <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                      FORMATOS ACEITOS: PDF, XML, IMAGENS
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="w-full sm:w-44">
                      <Select
                        value={selectedFileCategory}
                        onValueChange={(val: any) => setSelectedFileCategory(val)}
                      >
                        <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] text-xs uppercase">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629]">
                          {ATTACHMENT_CATEGORIES.map((c) => (
                            <SelectItem key={c} value={c} className="uppercase">
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={handleFileChange}
                    />

                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-9 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D] text-xs font-semibold flex items-center gap-1.5 uppercase"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      ANEXAR COMO {selectedFileCategory.toUpperCase()}
                    </Button>
                  </div>

                  {/* Lista de anexos existentes e pendentes */}
                  <div className="space-y-1.5 pt-1">
                    {existingAttachments.map((attName, idx) => {
                      const meta = existingAttachmentsMeta.find((m) => m.fileName === attName)
                      const cat = meta?.category || 'Nota Fiscal'
                      return (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-[#20271E] border border-[#DCE8D6] dark:border-[#2C3629] text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EDF4E9] dark:bg-[#293526] text-[#3F6B37] dark:text-[#8FC982]">
                              {cat}
                            </span>
                            <span className="truncate max-w-xs">{attName}</span>
                          </div>
                          {canDeleteFiles && (
                            <button
                              type="button"
                              onClick={() => handleRemoveExistingAttachment(attName)}
                              className="p-1 text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#341F1C] rounded"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    })}

                    {pendingFiles.map((item, idx) => (
                      <div
                        key={`pending-${idx}`}
                        className="flex items-center justify-between p-2 rounded-xl bg-[#EDF4E9]/60 dark:bg-[#232F21] border border-[#8FB887]/40 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#5B8C51] text-white">
                            {item.category}
                          </span>
                          <span className="truncate max-w-xs">{item.file.name}</span>
                          <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
                            ({Math.round(item.file.size / 1024)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemovePendingFile(idx)}
                          className="p-1 text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#341F1C] rounded"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    {existingAttachments.length === 0 && pendingFiles.length === 0 && (
                      <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] italic text-center py-2">
                        NENHUM ANEXO INSERIDO NESTE LANÇAMENTO.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* VISÃO CONSOLIDADA POR CLIENTE: OUTROS TÍTULOS DO CLIENTE (SEM DUPLICAR O TÍTULO/PARCELAS EM EDIÇÃO) */}
              {editingEntry &&
                formType === 'receivable' &&
                (formClientId || editingEntry.client) &&
                (() => {
                  const otherClientEntries = clientReceivableEntries.filter(
                    (e) =>
                      e.id !== editingEntry.id &&
                      !(
                        e.service_order &&
                        editingEntry.service_order &&
                        e.service_order === editingEntry.service_order
                      ) &&
                      !(
                        e.order_number &&
                        editingEntry.order_number &&
                        e.order_number === editingEntry.order_number
                      ),
                  )

                  if (!loadingClientReceivables && otherClientEntries.length === 0) {
                    return null
                  }

                  return (
                    <div className="p-4 rounded-2xl bg-[#F4F9F2] dark:bg-[#161E14] border-2 border-[#8FB887] dark:border-[#384A34] space-y-3 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#DCE8D6] dark:border-[#2C3629]">
                        <div className="flex items-center gap-2">
                          <Building className="h-4 w-4 text-[#3F6B37] dark:text-[#8FC982]" />
                          <div>
                            <Label className="font-black text-xs text-[#22301E] dark:text-white uppercase tracking-wide block">
                              TELA ÚNICA DO CLIENTE · OUTROS LANÇAMENTOS E DIVISÃO DAS PARCELAS
                            </Label>
                            <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase font-medium">
                              OUTROS RECEBIMENTOS DO CLIENTE COM A DIVISÃO DE PARCELAS VISÍVEL
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] uppercase border border-[#8FB887]/50 whitespace-nowrap self-start sm:self-auto">
                          {otherClientEntries.length} LANÇAMENTO(S) DO CLIENTE
                        </span>
                      </div>

                      {loadingClientReceivables ? (
                        <div className="flex items-center justify-center py-4 text-xs text-[#6E7A68] dark:text-[#9AAB96] gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                          <span>CARREGANDO LANÇAMENTOS CONSOLIDADOS DO CLIENTE...</span>
                        </div>
                      ) : otherClientEntries.length === 0 ? (
                        <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] italic text-center py-2 uppercase">
                          NENHUM OUTRO LANÇAMENTO ENCONTRADO PARA ESTE CLIENTE.
                        </p>
                      ) : (
                        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                          {otherClientEntries.map((cEntry) => {
                            const isCurrent = cEntry.id === editingEntry.id
                            const isEntryPaid = Boolean(cEntry.paid_at)
                            const isEntryOverdue =
                              !isEntryPaid &&
                              cEntry.due_date &&
                              new Date(cEntry.due_date) < new Date(new Date().setHours(0, 0, 0, 0))
                            const parcelText =
                              cEntry.installment_number && cEntry.total_installments
                                ? `PARCELA ${formatZeroPad(cEntry.installment_number, 2)}/${formatZeroPad(cEntry.total_installments, 2)}`
                                : cEntry.total_installments && cEntry.total_installments > 1
                                  ? `PARCELA 01/${formatZeroPad(cEntry.total_installments, 2)}`
                                  : 'PARCELA ÚNICA'

                            return (
                              <div
                                key={cEntry.id}
                                className={`p-3 rounded-xl border transition-all text-xs ${
                                  isCurrent
                                    ? 'bg-white dark:bg-[#1E251B] border-[#5B8C51] ring-2 ring-[#5B8C51]/20 shadow-xs'
                                    : 'bg-white/80 dark:bg-[#1C221A] border-[#DCE8D6] dark:border-[#2C3629] hover:border-[#8FB887]'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-mono font-bold text-[11px] text-[#3F6B37] dark:text-[#8FC982] bg-[#EDF4E9] dark:bg-[#20291D] px-2 py-0.5 rounded border border-[#8FB887]/40 uppercase">
                                      {parcelText}
                                    </span>
                                    {cEntry.order_number && (
                                      <span className="font-mono text-[10px] text-[#22301E] dark:text-[#E2ECE0] font-semibold bg-[#F0F5EE] dark:bg-[#242D21] px-1.5 py-0.5 rounded uppercase">
                                        OS: {cEntry.order_number}
                                      </span>
                                    )}
                                    <span className="font-bold text-[#22301E] dark:text-white uppercase truncate max-w-xs">
                                      {cEntry.description}
                                    </span>
                                    {isCurrent && (
                                      <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-[#5B8C51] text-white uppercase">
                                        EM EDIÇÃO
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-xs text-[#22301E] dark:text-white">
                                      {formatCurrencyBRL(cEntry.amount)}
                                    </span>
                                    {isEntryPaid ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#E8F5E9] dark:bg-[#1E2E1F] text-[#2E7D32] dark:text-[#81C784] border border-[#A5D6A7] uppercase">
                                        <Check className="h-2.5 w-2.5" /> QUITADO
                                      </span>
                                    ) : isEntryOverdue ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#FFEBEE] dark:bg-[#341B1B] text-[#C62828] dark:text-[#EF9A9A] border border-[#FFCDD2] uppercase">
                                        <AlertTriangle className="h-2.5 w-2.5" /> VENCIDO
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#FFF8E6] dark:bg-[#2C2415] text-[#A66C06] dark:text-[#FFD54F] border border-[#FCE19D] uppercase">
                                        <Clock className="h-2.5 w-2.5" /> A VENCER
                                      </span>
                                    )}

                                    {!isCurrent && (
                                      <button
                                        type="button"
                                        onClick={() => openEditModal(cEntry)}
                                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#DCE8D6] uppercase border border-[#8FB887]/50"
                                      >
                                        EDITAR ESTE
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between text-[10px] text-[#6E7A68] dark:text-[#9AAB96] pt-1 mt-1 border-t border-[#F0F5EE] dark:border-[#242D21]">
                                  <span className="font-mono uppercase">
                                    VENCIMENTO: {formatDate2Digits(cEntry.due_date)}
                                    {cEntry.paid_at &&
                                      ` · PAGO EM: ${formatDate2Digits(cEntry.paid_at)}`}
                                  </span>
                                  {cEntry.invoice_number && (
                                    <span className="font-mono uppercase">
                                      NF: {cEntry.invoice_number}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })()}

              {/* ITENS 1 & 3 DO USUÁRIO: GRADE COM A DIVISÃO DAS PARCELAS EDITÁVEIS (VENCIMENTO + VALOR COM SOMA TOTAL) */}
              {editingEntry && (
                <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-[#DCE8D6] dark:border-[#2C3629]">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[#5B8C51]" />
                      <Label className="font-bold text-xs text-[#22301E] dark:text-white uppercase tracking-wide">
                        DIVISÃO DAS PARCELAS DO LANÇAMENTO
                      </Label>
                    </div>
                    <span className="text-[10px] font-mono text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                      {editableInstallments.length > 1
                        ? `${editableInstallments.length} PARCELAS VINCULADAS`
                        : editingEntry.total_installments && editingEntry.total_installments > 1
                          ? `PARCELA ${editingEntry.installment_number || 1} DE ${editingEntry.total_installments}`
                          : 'PARCELA ÚNICA (1/1)'}
                    </span>
                  </div>

                  {loadingRelatedInstallments ? (
                    <div className="flex items-center justify-center py-4 text-xs text-[#6E7A68] dark:text-[#9AAB96] gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                      <span>CARREGANDO GRADE DE PARCELAS...</span>
                    </div>
                  ) : (
                    (() => {
                      const rows =
                        editableInstallments.length > 0
                          ? editableInstallments
                          : [
                              {
                                id: editingEntry.id,
                                installment_number: editingEntry.installment_number || 1,
                                total_installments: editingEntry.total_installments || 1,
                                due_date: formDueDate,
                                amount: formatCurrencyValue(formAmount),
                                paid_at: editingEntry.paid_at,
                              },
                            ]

                      const totalSum = rows.reduce((acc, curr) => {
                        const v =
                          parseFloat(String(curr.amount).replace(/\./g, '').replace(',', '.')) || 0
                        return acc + v
                      }, 0)

                      const entryTotal =
                        parseFloat(formAmount.replace(/\./g, '').replace(',', '.')) || 0
                      const sumCents = Math.round(totalSum * 100)
                      const totalCents = Math.round(entryTotal * 100)
                      const isDivergent = rows.length > 1 && Math.abs(sumCents - totalCents) > 1

                      return (
                        <div className="space-y-3">
                          <div className="border border-[#DCE8D6] dark:border-[#2C3629] rounded-xl overflow-hidden bg-white dark:bg-[#1E251B] shadow-2xs">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="bg-[#EDF4E9]/70 dark:bg-[#20291D] border-b border-[#DCE8D6] dark:border-[#2C3629] text-[#4A5745] dark:text-[#9AAB96]">
                                  <th className="py-2.5 px-3 font-bold uppercase text-[11px]">
                                    PARCELA
                                  </th>
                                  <th className="py-2.5 px-3 font-bold uppercase text-[11px] w-40">
                                    VENCIMENTO
                                  </th>
                                  <th className="py-2.5 px-3 font-bold uppercase text-[11px] text-right w-40">
                                    VALOR R$
                                  </th>
                                  <th className="py-2.5 px-3 font-bold uppercase text-[11px] text-center w-28">
                                    STATUS
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F0F5EE] dark:divide-[#263122]">
                                {rows.map((rowItem, idx) => {
                                  const isCurrentRow = rowItem.id === editingEntry.id
                                  const isRowPaid = Boolean(rowItem.paid_at)
                                  const isRowOverdue =
                                    !isRowPaid &&
                                    rowItem.due_date &&
                                    new Date(rowItem.due_date) <
                                      new Date(new Date().setHours(0, 0, 0, 0))

                                  const labelText =
                                    rowItem.installment_number && rowItem.total_installments
                                      ? `PARCELA ${formatZeroPad(rowItem.installment_number, 2)} / ${formatZeroPad(rowItem.total_installments, 2)}`
                                      : rows.length > 1
                                        ? `PARCELA ${formatZeroPad(idx + 1, 2)} / ${formatZeroPad(rows.length, 2)}`
                                        : 'PARCELA ÚNICA (01/01)'

                                  return (
                                    <tr
                                      key={rowItem.id || idx}
                                      className={`transition-colors ${
                                        isCurrentRow
                                          ? 'bg-[#F2F8EE] dark:bg-[#253322]'
                                          : 'hover:bg-[#FAFCF9] dark:hover:bg-[#20291D]'
                                      }`}
                                    >
                                      <td className="py-2 px-3 text-[#22301E] dark:text-[#E2ECE0]">
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-mono text-[11px] font-bold">
                                            {labelText}
                                          </span>
                                          {isCurrentRow && (
                                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#5B8C51] text-white">
                                              ATUAL
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="py-2 px-3">
                                        <Input
                                          type="date"
                                          value={rowItem.due_date}
                                          onChange={(e) => {
                                            const newDueDate = e.target.value
                                            setEditableInstallments((prev) =>
                                              prev.map((it) =>
                                                it.id === rowItem.id
                                                  ? { ...it, due_date: newDueDate }
                                                  : it,
                                              ),
                                            )
                                            if (isCurrentRow) {
                                              setFormDueDate(newDueDate)
                                            }
                                          }}
                                          className="h-8 text-xs font-mono rounded-lg border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E]"
                                        />
                                      </td>
                                      <td className="py-2 px-3 text-right">
                                        <div className="relative">
                                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-[#6E7A68] dark:text-[#9AAB96] font-bold">
                                            R$
                                          </span>
                                          <Input
                                            type="text"
                                            inputMode="decimal"
                                            placeholder="0,00"
                                            value={rowItem.amount}
                                            onChange={(e) => {
                                              const newAmount = e.target.value
                                              setEditableInstallments((prev) =>
                                                prev.map((it) =>
                                                  it.id === rowItem.id
                                                    ? { ...it, amount: newAmount }
                                                    : it,
                                                ),
                                              )
                                              if (isCurrentRow && rows.length === 1) {
                                                setFormAmount(newAmount)
                                              }
                                            }}
                                            onBlur={() => {
                                              const parsed = parseCurrencyInput(rowItem.amount)
                                              const formatted =
                                                parsed > 0 ? formatCurrencyValue(parsed) : ''
                                              setEditableInstallments((prev) =>
                                                prev.map((it) =>
                                                  it.id === rowItem.id
                                                    ? { ...it, amount: formatted }
                                                    : it,
                                                ),
                                              )
                                              if (isCurrentRow && rows.length === 1) {
                                                setFormAmount(formatted)
                                              }
                                            }}
                                            className="h-8 pl-7 text-xs font-mono font-bold text-right rounded-lg border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E]"
                                          />
                                        </div>
                                      </td>
                                      <td className="py-2 px-3 text-center">
                                        {isRowPaid ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#E8F5E9] dark:bg-[#1E2E1F] text-[#2E7D32] dark:text-[#81C784] border border-[#A5D6A7]">
                                            <Check className="h-2.5 w-2.5" /> QUITADO
                                          </span>
                                        ) : isRowOverdue ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#FFEBEE] dark:bg-[#341B1B] text-[#C62828] dark:text-[#EF9A9A] border border-[#FFCDD2]">
                                            <AlertTriangle className="h-2.5 w-2.5" /> VENCIDO
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#FFF8E6] dark:bg-[#2C2415] text-[#A66C06] dark:text-[#FFD54F] border border-[#FCE19D]">
                                            <Clock className="h-2.5 w-2.5" /> A VENCER
                                          </span>
                                        )}
                                      </td>
                                    </tr>
                                  )
                                })}
                              </tbody>
                              <tfoot>
                                <tr className="bg-[#F8FAF7] dark:bg-[#1E251B] border-t-2 border-[#DCE8D6] dark:border-[#2C3629] font-mono text-xs">
                                  <td
                                    colSpan={2}
                                    className="py-2.5 px-3 font-bold text-[#22301E] dark:text-white uppercase"
                                  >
                                    TOTAL DO DESMEMBRAMENTO
                                  </td>
                                  <td
                                    className={`py-2.5 px-3 text-right font-bold ${
                                      isDivergent
                                        ? 'text-[#C62828] dark:text-[#EF9A9A]'
                                        : 'text-[#2E7D32] dark:text-[#81C784]'
                                    }`}
                                  >
                                    {formatCurrencyBRL(totalSum)}
                                  </td>
                                  <td className="py-2.5 px-3 text-center text-[10px] font-bold">
                                    {isDivergent ? (
                                      <span className="text-[#C62828] dark:text-[#EF9A9A]">
                                        DIVERGE
                                      </span>
                                    ) : (
                                      <span className="text-[#5B8C51]">CONFERIDO</span>
                                    )}
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>

                          {/* AVISO CLARO SE A SOMA DIVERGIR DO TOTAL */}
                          {isDivergent && (
                            <div className="p-3 rounded-xl bg-[#FFEBEE] dark:bg-[#341B1B] border border-[#FFCDD2] dark:border-[#632323] text-[#C62828] dark:text-[#EF9A9A] flex items-start gap-2 text-xs">
                              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                              <div className="space-y-0.5 font-bold uppercase text-[11px]">
                                <p>
                                  A SOMA DAS PARCELAS ({formatCurrencyBRL(totalSum)}) DIVERGE DO
                                  TOTAL DO LANÇAMENTO ({formatCurrencyBRL(entryTotal)}).
                                </p>
                                <p className="font-normal text-[10px] normal-case">
                                  Ajuste o valor das parcelas para que a soma feche exatamente com o
                                  total antes de salvar.
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      )
                    })()
                  )}
                </div>
              )}

              {/* ITEM 3 DO USUÁRIO: TÓPICO HISTÓRICO COM AUTORIA DO USUÁRIO LOGADO */}
              {editingEntry && (
                <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#DCE8D6] dark:border-[#2C3629]">
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-[#5B8C51]" />
                      <Label className="font-bold text-xs text-[#22301E] dark:text-white uppercase tracking-wide">
                        HISTÓRICO DE ALTERAÇÕES & AUDITORIA
                      </Label>
                    </div>
                    <span className="text-[10px] font-mono text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                      AUTORIA REGISTRADA
                    </span>
                  </div>

                  {loadingHistory ? (
                    <div className="flex items-center justify-center py-4 text-xs text-[#6E7A68] dark:text-[#9AAB96] gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                      <span>CARREGANDO HISTÓRICO...</span>
                    </div>
                  ) : entryHistoryList.length === 0 ? (
                    <div className="p-3 rounded-xl bg-white dark:bg-[#1E251B] border border-dashed border-[#DCE8D6] dark:border-[#2C3629] text-center">
                      <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] uppercase font-semibold">
                        NENHUMA ALTERAÇÃO REGISTRADA AINDA PARA ESTE LANÇAMENTO.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {entryHistoryList.map((hist) => (
                        <div
                          key={hist.id}
                          className="p-2.5 rounded-xl bg-white dark:bg-[#1E251B] border border-[#DCE8D6] dark:border-[#2C3629] text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold text-[11px] text-[#22301E] dark:text-white uppercase flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#5B8C51] inline-block" />
                              {hist.acao}
                            </span>
                            <span className="text-[10px] font-mono text-[#6E7A68] dark:text-[#9AAB96]">
                              {formatDateTime2Digits(hist.created)}
                            </span>
                          </div>
                          {hist.detalhe && (
                            <p className="text-[11px] text-[#4A5745] dark:text-[#B4C5B0] font-mono leading-relaxed bg-[#F8FAF7] dark:bg-[#161B14] p-1.5 rounded-lg border border-[#E3EDE0] dark:border-[#263122]">
                              {hist.detalhe}
                            </p>
                          )}
                          <div className="flex items-center justify-between text-[10px] pt-0.5 text-[#6E7A68] dark:text-[#9AAB96]">
                            <span className="flex items-center gap-1">
                              <User className="h-3 w-3 text-[#5B8C51]" />
                              RESPONSÁVEL:{' '}
                              <strong className="text-[#22301E] dark:text-white">
                                {hist.usuario}
                              </strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <DialogFooter className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                {editingEntry && editingEntry.type === 'receivable' && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={generatingEntryPdf}
                    onClick={handlePrintEditingEntry}
                    title="IMPRIMIR DADOS DO LANÇAMENTO"
                    className="h-9 px-3 rounded-xl border-[#2070A0]/40 text-[#2070A0] hover:bg-[#EAF3FA] dark:hover:bg-[#1A2633] text-xs font-bold uppercase flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {generatingEntryPdf ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Printer className="h-3.5 w-3.5" />
                    )}
                    {generatingEntryPdf ? 'GERANDO...' : 'IMPRIMIR'}
                  </Button>
                )}
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629]"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={
                    saving ||
                    Boolean(
                      editingEntry &&
                      editableInstallments.length > 1 &&
                      Math.abs(
                        editableInstallments.reduce((acc, curr) => {
                          const v =
                            parseFloat(String(curr.amount).replace(/\./g, '').replace(',', '.')) ||
                            0
                          return acc + Math.round(v * 100)
                        }, 0) -
                          Math.round(
                            (parseFloat(formAmount.replace(/\./g, '').replace(',', '.')) || 0) *
                              100,
                          ),
                      ) > 1,
                    )
                  }
                  className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold uppercase disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      SALVANDO...
                    </>
                  ) : editingEntry ? (
                    'SALVAR ALTERAÇÕES'
                  ) : (
                    'CRIAR LANÇAMENTO'
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Envio de Anexo aos Cadastros do Cliente */}
      <Dialog open={sendAttachmentModalOpen} onOpenChange={setSendAttachmentModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C221A] p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] dark:text-white flex items-center gap-2">
              <Send className="h-5 w-5 text-[#5B8C51]" />
              Enviar {sendAttachmentTarget?.category} ao Cliente
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              O envio é permitido apenas para os dados cadastrados na ficha do cliente (WhatsApp ou
              E-mail).
            </DialogDescription>
          </DialogHeader>

          {sendAttachmentTarget &&
            (() => {
              const entry = sendAttachmentTarget.entry
              const client = entry.expand?.client || clients.find((c) => c.id === entry.client)
              const clientName = client?.trade_name || client?.name || 'Cliente'

              const whatsappContact =
                client?.finance_whatsapp ||
                client?.purchase_whatsapp ||
                client?.whatsapp ||
                client?.finance_phone ||
                client?.phone ||
                ''

              const emailContact =
                client?.finance_email ||
                client?.invoice_email ||
                client?.purchase_email ||
                client?.email ||
                ''

              const whatsappUrl = client
                ? buildFinanceAttachmentWhatsAppUrl(
                    entry,
                    sendAttachmentTarget.fileName,
                    sendAttachmentTarget.category,
                    client,
                    user?.name || 'Financeiro MRT Busmar',
                    financeCustomNotes,
                  )
                : null

              const mailtoUrl = client
                ? buildFinanceAttachmentMailtoUrl(
                    entry,
                    sendAttachmentTarget.fileName,
                    sendAttachmentTarget.category,
                    client,
                    user?.name || 'Financeiro MRT Busmar',
                    financeCustomNotes,
                  )
                : null

              const hasWhatsApp = Boolean(whatsappContact)
              const hasEmail = Boolean(emailContact)

              return (
                <div className="space-y-4 py-2 text-xs">
                  {/* Resumo do Documento e Cliente */}
                  <div className="p-3 rounded-2xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#22301E] dark:text-white">{clientName}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982]">
                        {sendAttachmentTarget.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] space-y-1">
                      <p>
                        <strong>Arquivo:</strong> {sendAttachmentTarget.fileName}
                      </p>
                      <p>
                        <strong>Lançamento:</strong> {entry.description} (Valor:{' '}
                        {formatBRL(entry.amount)})
                      </p>
                    </div>
                  </div>

                  {/* Canal de Envio: Depto. Financeiro */}
                  <div className="p-2.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-[11px] flex items-center justify-between text-blue-900 dark:text-blue-200">
                    <span className="font-semibold flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-blue-600 inline-block" />
                      Canal de Envio Ativo: Linha Depto. Financeiro & Cobrança
                    </span>
                    <span className="font-mono text-[10px] text-blue-700 dark:text-blue-300">
                      (21) 97993-0116
                    </span>
                  </div>

                  {/* Contatos Oficiais Cadastrados */}
                  <div className="p-3.5 rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#1E251B] space-y-2">
                    <p className="font-semibold text-[#22301E] dark:text-white text-xs">
                      Destinatários cadastrados na ficha:
                    </p>
                    <div className="space-y-1.5 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6E7A68] dark:text-[#9AAB96]">
                          WhatsApp (preferencial):
                        </span>
                        <strong
                          className={
                            hasWhatsApp ? 'text-[#22301E] dark:text-white' : 'text-[#C76A5A] italic'
                          }
                        >
                          {whatsappContact || 'Não cadastrado'}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6E7A68] dark:text-[#9AAB96]">
                          E-mail de Faturamento:
                        </span>
                        <strong
                          className={
                            hasEmail ? 'text-[#22301E] dark:text-white' : 'text-[#C76A5A] italic'
                          }
                        >
                          {emailContact || 'Não cadastrado'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Avisos */}
                  {!hasWhatsApp && !hasEmail && (
                    <div className="p-3 rounded-xl bg-[#FFF8E6] dark:bg-[#2A2315] border border-[#FCE19D] dark:border-[#52441D] text-[#8C6514] dark:text-[#FFD54F] flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <p className="text-[11px]">
                        Este cliente não possui telefone/WhatsApp nem e-mail cadastrados na ficha.
                        Não é possível realizar o envio direto pelo sistema sem um contato
                        cadastrado.
                      </p>
                    </div>
                  )}

                  {/* Ações de envio */}
                  <div className="flex flex-col sm:flex-row items-stretch gap-2 pt-2">
                    {hasWhatsApp && whatsappUrl ? (
                      <Button
                        type="button"
                        onClick={() => {
                          window.open(whatsappUrl, '_blank')
                          setSendAttachmentModalOpen(false)
                          toast({
                            title: 'WhatsApp aberto',
                            description: `Link com o arquivo ${sendAttachmentTarget.category} pronto para envio.`,
                          })
                        }}
                        className="flex-1 h-10 rounded-xl bg-[#25D366] hover:bg-[#20BA5A] text-white font-semibold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Enviar por WhatsApp
                      </Button>
                    ) : null}

                    {hasEmail && mailtoUrl ? (
                      <Button
                        type="button"
                        variant={hasWhatsApp ? 'outline' : 'default'}
                        onClick={() => {
                          window.location.href = mailtoUrl
                          setSendAttachmentModalOpen(false)
                          toast({
                            title: 'E-mail preparado',
                            description: `Link do anexo montado para envio por e-mail.`,
                          })
                        }}
                        className={`flex-1 h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 ${
                          hasWhatsApp
                            ? 'border-[#DCE8D6] text-[#22301E] dark:text-white hover:bg-[#F8FAF7]'
                            : 'bg-[#5B8C51] hover:bg-[#3F6B37] text-white'
                        }`}
                      >
                        <Mail className="h-4 w-4 text-[#5B8C51]" />
                        Enviar por E-mail
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })()}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSendAttachmentModalOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629]"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmar Exclusão com Regra de Permissão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#1C221A] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Lançamento Financeiro
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Tem certeza que deseja excluir o lançamento "
              <strong className="text-[#22301E] dark:text-white">
                {entryToDelete?.description}
              </strong>
              "? Esta ação só pode ser realizada pelo Administrador ou por colaboradores autorizados
              do Financeiro.
            </DialogDescription>
          </DialogHeader>

          {entryToDelete && (
            <div className="p-3 rounded-xl bg-[#F8FAF7] dark:bg-[#161B14] border border-[#DCE8D6] dark:border-[#2C3629] text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#6E7A68] dark:text-[#9AAB96]">Valor:</span>
                <strong className="text-[#22301E] dark:text-white">
                  {formatBRL(entryToDelete.amount)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7A68] dark:text-[#9AAB96]">Cadastrado por:</span>
                <span className="text-[#22301E] dark:text-white font-medium">
                  {entryToDelete.created_by_name || 'Financeiro'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7A68] dark:text-[#9AAB96]">Data do cadastro:</span>
                <span className="text-[#22301E] dark:text-white">
                  {formatDateTime(entryToDelete.created)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs font-bold uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl font-bold uppercase bg-[#C76A5A] hover:bg-[#A85244] text-xs"
            >
              {deleting ? 'EXCLUINDO...' : 'SIM, EXCLUIR'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Item 3: Modal de Impressão de Recibo Integral ou Parcela */}
      <ReciboPagamentoModal
        open={reciboModalOpen}
        onOpenChange={setReciboModalOpen}
        entry={reciboTargetEntry}
        relatedEntries={reciboRelatedEntries}
        paymentMethodName={
          paymentMethods.find((pm) => pm.id === (reciboTargetEntry?.payment_method || ''))?.name
        }
      />
    </div>
  )
}
