import { useState, useEffect, useRef, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FileCheck2,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Eye,
  Calendar,
  Building,
  Loader2,
  MessageCircle,
  XCircle,
  Printer,
  FileDown,
  Mail,
  AlertTriangle,
  RotateCw,
  Wrench,
  Ban,
  X,
  Paperclip,
  Upload,
  RotateCcw,
  TrendingUp,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Users,
  Filter,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  getServiceOrders,
  deleteServiceOrder,
  cancelServiceOrder,
  formatOrderOfficialNumber,
  buildOrderFinishedWhatsAppUrl,
  buildOrderFinishedMailtoUrl,
  buildOrderFinishedMessageBody,
  uploadOrderAttachment,
  recordOrderSentOrPrinted,
  type ServiceOrderModel,
  type ServiceOrderStatus,
} from '@/services/serviceOrders'
import {
  getServiceProposals,
  formatProposalOfficialNumber,
  type ServiceProposalModel,
  type ProposalAttachmentItem,
} from '@/services/serviceProposals'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  type ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import {
  EmailClientChoiceModal,
  getPreferredEmailClient,
  setPreferredEmailClient,
  openEmailComposer,
  type EmailClientOption,
} from '@/components/EmailClientChoiceModal'
import { Textarea } from '@/components/ui/textarea'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { getClients, type ClientModel } from '@/services/clients'
import { getCommercialSellers, type SellerModel } from '@/services/sellers'
import { WhatsAppRecipientModal } from '@/components/WhatsAppRecipientModal'
import { WhatsAppSendChoiceModal } from '@/components/WhatsAppSendChoiceModal'
import { getRegisteredWhatsAppNumber, openWhatsAppWebWithCopiedMessage } from '@/lib/whatsappTarget'
import { getDocumentTextByKey } from '@/services/documentTexts'
import {
  getAllocations,
  type ProductionAllocationModel,
  getExecScopeBadgeStyle,
} from '@/services/production'
import { OrderPrintView } from '@/components/OrderPrintView'
import { exportOrderToPdf } from '@/lib/pdfExport'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import type { ExportColumn } from '@/lib/exportUtils'

export default function OrdensServico() {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const {
    canAdd,
    canUpdate,
    canDelete,
    canCancel,
    canViewValues,
    canPrint,
    canPrintWithValue,
    canPrintWithoutValue,
    canViewPaymentTerms,
    canViewTotals,
    isProductionRole,
    canonicalRole,
    canExport,
    isAdmin,
  } = useModulePermission('ordens_servico')

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [clients, setClients] = useState<ClientModel[]>([])
  const [sellers, setSellers] = useState<SellerModel[]>([])
  const [proposalsList, setProposalsList] = useState<ServiceProposalModel[]>([])
  const [allocations, setAllocations] = useState<ProductionAllocationModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all')
  const [sellerFilter, setSellerFilter] = useState<string>('all')
  const [startDateFilter, setStartDateFilter] = useState<string>('')
  const [endDateFilter, setEndDateFilter] = useState<string>('')
  const [search, setSearch] = useState('')

  // Estado do Bloco TOTAL DE VENDAS
  type SalesPeriodMode = 'dia' | 'semana' | 'quinzena' | 'mes'
  const [salesPeriodMode, setSalesPeriodMode] = useState<SalesPeriodMode>('mes')
  const [salesPeriodOffset, setSalesPeriodOffset] = useState<number>(0)

  // Cálculos do Bloco TOTAL DE VENDAS
  const { periodLabel, periodRangeOrders, salesTotalsBySeller, salesGrandTotal } = useMemo(() => {
    // Calcula a janela de datas (startStr e endStr no formato YYYY-MM-DD)
    const now = new Date()
    let startDate: Date
    let endDate: Date
    let label = ''

    if (salesPeriodMode === 'dia') {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + salesPeriodOffset)
      startDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)
      endDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)
      const dayStr = String(d.getDate()).padStart(2, '0')
      const monthStr = String(d.getMonth() + 1).padStart(2, '0')
      const yearStr = d.getFullYear()
      const isToday = salesPeriodOffset === 0
      label = isToday
        ? `HOJE (${dayStr}/${monthStr}/${yearStr})`
        : `${dayStr}/${monthStr}/${yearStr}`
    } else if (salesPeriodMode === 'semana') {
      // Semana começa na segunda-feira (ou domingo). Padrão brasileiro comercial: Segunda a Domingo
      const curr = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + salesPeriodOffset * 7,
      )
      const dayOfWeek = curr.getDay() // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
      const monday = new Date(
        curr.getFullYear(),
        curr.getMonth(),
        curr.getDate() + diffToMonday,
        0,
        0,
        0,
        0,
      )
      const sunday = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + 6,
        23,
        59,
        59,
        999,
      )
      startDate = monday
      endDate = sunday
      const mDay = String(monday.getDate()).padStart(2, '0')
      const mMonth = String(monday.getMonth() + 1).padStart(2, '0')
      const sDay = String(sunday.getDate()).padStart(2, '0')
      const sMonth = String(sunday.getMonth() + 1).padStart(2, '0')
      const sYear = sunday.getFullYear()
      label =
        salesPeriodOffset === 0
          ? `ESTA SEMANA (${mDay}/${mMonth} A ${sDay}/${sMonth}/${sYear})`
          : `SEMANA (${mDay}/${mMonth} A ${sDay}/${sMonth}/${sYear})`
    } else if (salesPeriodMode === 'quinzena') {
      // 1ª Quinzena: dias 1 a 15 | 2ª Quinzena: dia 16 até o último dia do mês
      // Desloca por quinzenas (2 por mês)
      const currentMonth = now.getMonth()
      const currentYear = now.getFullYear()
      const currentHalf = now.getDate() <= 15 ? 0 : 1
      const totalHalves = currentYear * 24 + currentMonth * 2 + currentHalf + salesPeriodOffset
      const targetYear = Math.floor(totalHalves / 24)
      const remainderMonth = totalHalves % 24
      const targetMonth = Math.floor(remainderMonth / 2)
      const targetHalf = remainderMonth % 2 // 0 = 1ª quinzena, 1 = 2ª quinzena

      const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate()
      const startDay = targetHalf === 0 ? 1 : 16
      const endDay = targetHalf === 0 ? 15 : lastDayOfMonth

      startDate = new Date(targetYear, targetMonth, startDay, 0, 0, 0, 0)
      endDate = new Date(targetYear, targetMonth, endDay, 23, 59, 59, 999)

      const mNames = [
        'JAN',
        'FEV',
        'MAR',
        'ABR',
        'MAI',
        'JUN',
        'JUL',
        'AGO',
        'SET',
        'OUT',
        'NOV',
        'DEZ',
      ]
      const halfName = targetHalf === 0 ? '1ª QUINZENA' : '2ª QUINZENA'
      label = `${halfName} DE ${mNames[targetMonth]}/${targetYear} (${String(startDay).padStart(2, '0')} A ${String(endDay).padStart(2, '0')})`
    } else {
      // Mês
      const d = new Date(now.getFullYear(), now.getMonth() + salesPeriodOffset, 1)
      const targetYear = d.getFullYear()
      const targetMonth = d.getMonth()
      const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate()
      startDate = new Date(targetYear, targetMonth, 1, 0, 0, 0, 0)
      endDate = new Date(targetYear, targetMonth, lastDay, 23, 59, 59, 999)
      const mNames = [
        'JANEIRO',
        'FEVEREIRO',
        'MARÇO',
        'ABRIL',
        'MAIO',
        'JUNHO',
        'JULHO',
        'AGOSTO',
        'SETEMBRO',
        'OUTUBRO',
        'NOVEMBRO',
        'DEZEMBRO',
      ]
      label = `${mNames[targetMonth]} DE ${targetYear}`
    }

    const toYMD = (d: Date) => {
      const y = d.getFullYear()
      const m = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return `${y}-${m}-${day}`
    }

    const startYMD = toYMD(startDate)
    const endYMD = toYMD(endDate)

    // Filtra ordens dentro do período selecionado
    // OBS: `orders` já contém apenas as ordens filtradas pela busca e filtros de status/vendedor/datas da página!
    const filteredInPeriod = orders.filter((ord) => {
      const rawIssue = ord.issue_date ? String(ord.issue_date).trim() : ''
      const rawCreated = (ord as any).created ? String((ord as any).created).trim() : ''
      const raw = rawIssue || rawCreated
      if (!raw) return false

      let ordDateYMD = ''
      const slice10 = raw.slice(0, 10)
      if (/^\d{4}-\d{2}-\d{2}$/.test(slice10)) {
        ordDateYMD = slice10
      } else {
        try {
          const dt = new Date(raw)
          if (!isNaN(dt.getTime())) {
            ordDateYMD = toYMD(dt)
          }
        } catch {
          ordDateYMD = ''
        }
      }

      if (!ordDateYMD) return false
      return ordDateYMD >= startYMD && ordDateYMD <= endYMD
    })

    // Agrupa totais por vendedor e calcula o total geral
    const sellerTotalsMap = new Map<string, { sellerName: string; total: number; count: number }>()
    let grandTotal = 0

    filteredInPeriod.forEach((ord) => {
      const val =
        typeof ord.total === 'number' ? ord.total : parseFloat(String(ord.total || 0)) || 0
      grandTotal += val

      const sellerRaw = (ord.order_responsible || ord.responsible || 'NÃO INFORMADO')
        .trim()
        .toUpperCase()
      const existing = sellerTotalsMap.get(sellerRaw)
      if (existing) {
        existing.total += val
        existing.count += 1
      } else {
        sellerTotalsMap.set(sellerRaw, {
          sellerName: sellerRaw,
          total: val,
          count: 1,
        })
      }
    })

    const sellersList = Array.from(sellerTotalsMap.values()).sort((a, b) => b.total - a.total)

    return {
      periodLabel: label,
      periodRangeOrders: filteredInPeriod,
      salesTotalsBySeller: sellersList,
      salesGrandTotal: grandTotal,
    }
  }, [orders, salesPeriodMode, salesPeriodOffset])

  // Impressão rápida pela listagem
  const [printingOrder, setPrintingOrder] = useState<ServiceOrderModel | null>(null)
  const [printHidePrices, setPrintHidePrices] = useState(false)
  const [postPrintDialogOpen, setPostPrintDialogOpen] = useState(false)
  const [whatsAppRecipientModalOpen, setWhatsAppRecipientModalOpen] = useState(false)
  const [pendingWhatsAppOrder, setPendingWhatsAppOrder] = useState<ServiceOrderModel | null>(null)
  const [pendingWhatsAppAttachments, setPendingWhatsAppAttachments] = useState<
    ProposalAttachmentItem[]
  >([])
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null)

  const handleExportOrderPdfFromList = async (ord: ServiceOrderModel) => {
    setExportingPdfId(ord.id)
    try {
      await exportOrderToPdf(ord)
      const officialNum = formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year)
      toast({
        title: 'PDF EXPORTADO COM SUCESSO',
        description: `O ARQUIVO OS-${officialNum.replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase()}.PDF FOI BAIXADO.`,
      })
    } catch (err: any) {
      console.error('Erro ao exportar OS da lista para PDF:', err)
      toast({
        title: 'ERRO AO EXPORTAR PDF',
        description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
        variant: 'destructive',
      })
    } finally {
      setExportingPdfId(null)
    }
  }

  // Modal Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [orderToDelete, setOrderToDelete] = useState<ServiceOrderModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Modal Cancelamento com senha de gerente/administrador
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [orderToCancel, setOrderToCancel] = useState<ServiceOrderModel | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelResponsibleName, setCancelResponsibleName] = useState('')
  const [managersAndAdminsList, setManagersAndAdminsList] = useState<ManagerOrAdminOption[]>([])
  const [selectedManagerOrAdminEmail, setSelectedManagerOrAdminEmail] = useState('')
  const [managerPassword, setManagerPassword] = useState('')
  const [cancelling, setCancelling] = useState(false)

  // Modal Confirmação de Reenvio de OS Cancelada
  const [resendCancelledModalOpen, setResendCancelledModalOpen] = useState(false)
  const [pendingResendAction, setPendingResendAction] = useState<{
    order: ServiceOrderModel
    channel: 'whatsapp' | 'email'
  } | null>(null)

  // Diálogo para perguntar e anexar arquivos antes do reenvio
  const [resendAttachDialogOpen, setResendAttachDialogOpen] = useState(false)
  const [pendingResendTarget, setPendingResendTarget] = useState<{
    order: ServiceOrderModel
    channel: 'whatsapp' | 'email'
  } | null>(null)
  const [resendSelectedFiles, setResendSelectedFiles] = useState<File[]>([])
  const [uploadingResendFiles, setUploadingResendFiles] = useState(false)
  const resendFilesInputRef = useRef<HTMLInputElement>(null)

  // Modal e estado para cliente de e-mail na listagem
  const [emailChoiceModalOpen, setEmailChoiceModalOpen] = useState(false)
  const [pendingEmailOrder, setPendingEmailOrder] = useState<ServiceOrderModel | null>(null)
  const [pendingEmailAttachments, setPendingEmailAttachments] = useState<ProposalAttachmentItem[]>(
    [],
  )

  // Modal de Escolha de Envio WhatsApp (Nº de Cadastro vs Outro Número)
  const [whatsAppChoiceModalOpen, setWhatsAppChoiceModalOpen] = useState(false)
  const [pendingChoiceOrder, setPendingChoiceOrder] = useState<ServiceOrderModel | null>(null)
  const [pendingChoiceAttachments, setPendingChoiceAttachments] = useState<
    ProposalAttachmentItem[]
  >([])

  const loadData = async () => {
    try {
      const [ordersData, clientsData, sellersData, proposalsData, allocsData] = await Promise.all([
        getServiceOrders({
          status: statusFilter,
          sellerName: sellerFilter !== 'all' ? sellerFilter : undefined,
          startDate: startDateFilter || undefined,
          endDate: endDateFilter || undefined,
          search,
        }),
        getClients(),
        getCommercialSellers(),
        getServiceProposals().catch(() => [] as ServiceProposalModel[]),
        getAllocations().catch(() => [] as ProductionAllocationModel[]),
      ])
      setOrders(ordersData)
      setClients(clientsData)
      setSellers(sellersData)
      setProposalsList(proposalsData)
      setAllocations(allocsData)
    } catch (err) {
      console.error('Erro ao carregar Ordens de Serviço:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar as ordens de serviço.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    getManagersAndAdminsList().then((list) => {
      setManagersAndAdminsList(list)
      if (list.length > 0 && !selectedManagerOrAdminEmail) {
        setSelectedManagerOrAdminEmail(list[0].email)
      }
    })
  }, [statusFilter, sellerFilter, startDateFilter, endDateFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('service_orders', () => loadData())
  useRealtime('service_proposals', () => loadData())
  useRealtime('production_allocations', () => loadData())

  const openWhatsAppRecipientSelectorForOrder = (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
  ) => {
    setPendingWhatsAppOrder(order)
    setPendingWhatsAppAttachments(attachedFiles || [])
    setWhatsAppRecipientModalOpen(true)
  }

  const executeSendWhatsAppDirect = async (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
    overridePhone?: string,
  ) => {
    const client = clients.find((c) => c.id === order.client) || order.expand?.client
    const collaboratorName = user?.name || user?.email?.split('@')[0] || 'MRT Busmar'
    let customTemplate: string | undefined
    try {
      const docText = await getDocumentTextByKey('conclusao_os')
      if (docText?.content) customTemplate = docText.content
    } catch {
      /* intentionally ignored */
    }

    const waUrl = buildOrderFinishedWhatsAppUrl(order, client, {
      collaboratorName,
      customTemplate,
      attachedFiles,
      overridePhone,
    })
    if (!waUrl) {
      openWhatsAppRecipientSelectorForOrder(order, attachedFiles)
      return
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer')
  }

  const executeSendWhatsAppToOtherNumber = async (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
  ) => {
    const client = clients.find((c) => c.id === order.client) || order.expand?.client
    const collaboratorName = user?.name || user?.email?.split('@')[0] || 'MRT Busmar'
    let customTemplate: string | undefined
    try {
      const docText = await getDocumentTextByKey('conclusao_os')
      if (docText?.content) customTemplate = docText.content
    } catch {
      /* intentionally ignored */
    }

    const { body } = buildOrderFinishedMessageBody(
      order,
      client,
      collaboratorName,
      customTemplate,
      attachedFiles,
    )

    await openWhatsAppWebWithCopiedMessage(body)
    toast({
      title: 'WHATSAPP WEB ABERTO',
      description:
        'MENSAGEM COPIADA! ESCOLHA O CONTATO DESEJADO NO WHATSAPP WEB E COLE A MENSAGEM NO CHAT (CTRL+V).',
    })
  }

  const executeSendWhatsApp = async (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
  ) => {
    const client = clients.find((c) => c.id === order.client) || order.expand?.client
    const registeredPhone = getRegisteredWhatsAppNumber(client)

    if (registeredPhone) {
      setPendingChoiceOrder(order)
      setPendingChoiceAttachments(attachedFiles || [])
      setWhatsAppChoiceModalOpen(true)
      return
    }

    // Cliente sem número cadastrado: abre WhatsApp Web com mensagem copiada
    await executeSendWhatsAppToOtherNumber(order, attachedFiles)
  }

  const promptResendWithAttachments = (order: ServiceOrderModel, channel: 'whatsapp' | 'email') => {
    setPendingResendTarget({ order, channel })
    setResendSelectedFiles([])
    setResendAttachDialogOpen(true)
  }

  const handleProceedResend = async (withFiles: boolean) => {
    if (!pendingResendTarget) return

    const { order, channel } = pendingResendTarget
    let finalAttachments: ProposalAttachmentItem[] = []

    if (withFiles && resendSelectedFiles.length > 0 && order.id) {
      setUploadingResendFiles(true)
      try {
        const uploaded = await uploadOrderAttachment(order.id, resendSelectedFiles, 'client_docs')
        finalAttachments = uploaded
        toast({
          title: 'Arquivos anexados',
          description: `${uploaded.length} arquivo(s) anexado(s) e incluído(s) no reenvio.`,
        })
      } catch (err: any) {
        console.warn('Erro ao anexar arquivos no reenvio:', err)
        toast({
          title: 'Aviso de anexo',
          description:
            'Houve falha ao fazer upload dos arquivos, reenviando ordem de serviço sem os novos anexos.',
          variant: 'destructive',
        })
      } finally {
        setUploadingResendFiles(false)
      }
    }

    setResendAttachDialogOpen(false)
    setPendingResendTarget(null)
    setResendSelectedFiles([])

    // Registra envio ou impressão da OS para atualizar timestamp e notas
    if (order.id) {
      recordOrderSentOrPrinted(order.id, channel, {
        currentStatus: order.status,
        currentCommercialStatus: order.commercial_status,
        currentNotes: order.notes,
      })
        .then(() => {
          loadData()
        })
        .catch(() => null)
    }

    if (channel === 'whatsapp') {
      await executeSendWhatsApp(order, finalAttachments)
    } else {
      await executeSendEmail(order, finalAttachments)
    }
  }

  const handleSendWhatsApp = async (order: ServiceOrderModel) => {
    if (order.status === 'cancelada') {
      setPendingResendAction({ order, channel: 'whatsapp' })
      setResendCancelledModalOpen(true)
      return
    }
    promptResendWithAttachments(order, 'whatsapp')
  }

  const confirmCancel = (order: ServiceOrderModel) => {
    setOrderToCancel(order)
    setCancelReason('')
    setManagerPassword('')
    setCancelResponsibleName(user?.name || user?.email || '')
    if (managersAndAdminsList.length > 0 && !selectedManagerOrAdminEmail) {
      setSelectedManagerOrAdminEmail(managersAndAdminsList[0].email)
    }
    setCancelModalOpen(true)
  }

  const handleCancelOrder = async () => {
    if (!orderToCancel) return
    const trimmed = cancelReason.trim()
    if (!trimmed) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Informe o motivo do cancelamento da ordem de serviço.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedManagerOrAdminEmail) {
      toast({
        title: 'Autorizador obrigatório',
        description: 'Selecione o gerente ou administrador responsável pela autorização.',
        variant: 'destructive',
      })
      return
    }

    if (!managerPassword) {
      toast({
        title: 'Senha obrigatória',
        description: 'Digite a senha do gerente ou administrador para autorizar o cancelamento.',
        variant: 'destructive',
      })
      return
    }

    setCancelling(true)
    try {
      const passResult = await verifyManagerOrAdminPassword(
        selectedManagerOrAdminEmail,
        managerPassword,
      )

      if (!passResult.valid) {
        toast({
          title: 'Autorização recusada',
          description:
            passResult.error || 'Senha inválida ou sem permissão de gerente/administrador.',
          variant: 'destructive',
        })
        setCancelling(false)
        return
      }

      const authorizedByName =
        passResult.authorizedBy ||
        managersAndAdminsList.find((m) => m.email === selectedManagerOrAdminEmail)?.name ||
        selectedManagerOrAdminEmail

      const respName = cancelResponsibleName.trim() || user?.name || user?.email || 'Usuário'

      await cancelServiceOrder(
        orderToCancel.id,
        `${trimmed} (Cancelado por: ${respName} - Autorizado por: ${authorizedByName})`,
      )

      toast({
        title: 'Ordem de serviço cancelada',
        description: `A ordem ${formatOrderOfficialNumber(
          orderToCancel.number,
          orderToCancel.order_seq,
          orderToCancel.order_year,
        )} foi cancelada com autorização de ${authorizedByName}.`,
      })
      setCancelModalOpen(false)
      setOrderToCancel(null)
      setCancelReason('')
      setManagerPassword('')
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar',
        description: err?.message || 'Falha ao cancelar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
  }

  const confirmDelete = (order: ServiceOrderModel) => {
    setOrderToDelete(order)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!orderToDelete) return
    setDeleting(true)
    try {
      await deleteServiceOrder(orderToDelete.id)
      toast({
        title: 'ORDEM EXCLUÍDA',
        description: 'A ORDEM DE SERVIÇO FOI REMOVIDA COM SUCESSO.',
      })
      setDeleteModalOpen(false)
      setOrderToDelete(null)
      loadData()
    } catch (err: any) {
      const errMsg = (err?.message || 'FALHA AO EXCLUIR A ORDEM DE SERVIÇO.').toUpperCase()
      toast({
        title: 'EXCLUSÃO BLOQUEADA',
        description: errMsg,
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const getStatusBadge = (status: ServiceOrderStatus) => {
    const s = String(status || '')
      .trim()
      .toLowerCase()
    switch (s) {
      case 'enviado a produção':
      case 'enviado a producao':
      case 'enviado_a_producao':
      case 'aberta':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#EFF5FC] text-[#245D9E] border border-[#BFD9F5] uppercase">
            <Clock className="h-3 w-3" /> ENVIADO A PRODUÇÃO
          </span>
        )
      case 'em producao':
      case 'em_producao':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
            <Wrench className="h-3 w-3" /> Em Produção
          </span>
        )
      case 'aguardando_material':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
            <Clock className="h-3 w-3" /> Aguardando Material
          </span>
        )
      case 'pausada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <Clock className="h-3 w-3" /> Pausada
          </span>
        )
      case 'pronta':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/50">
            <CheckCircle2 className="h-3 w-3" /> Pronta
          </span>
        )
      case 'entregue':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="h-3 w-3" /> Entregue
          </span>
        )
      case 'cancelada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-zinc-200 text-zinc-900 border border-zinc-400">
            <X className="h-3 w-3 stroke-[2.5]" /> Cancelada
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300 uppercase">
            {s || 'ENVIADO A PRODUÇÃO'}
          </span>
        )
    }
  }

  const handlePrintOrderFromList = (order: ServiceOrderModel, hidePrices: boolean) => {
    setPrintingOrder(order)
    setPrintHidePrices(hidePrices)
    setPostPrintDialogOpen(false)

    const originalTitle = document.title
    const officialNum = formatOrderOfficialNumber(order.number, order.order_seq, order.order_year)
    document.title = `Ordem de Serviço ${officialNum}`

    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(() => {
          document.title = originalTitle
        }, 1000)
      }
      if (!hidePrices) {
        setTimeout(() => {
          setPostPrintDialogOpen(true)
        }, 300)
      }
    }, 250)
  }

  const dispatchEmailWithClient = (
    clientOption: EmailClientOption,
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
  ) => {
    const client = clients.find((c) => c.id === order.client) || order.expand?.client
    const collaboratorName = user?.name || user?.email?.split('@')[0] || 'MRT Busmar'
    let customTemplate: string | undefined
    try {
      const docText = (window as any).__mrt_list_os_doc_template
      if (docText) customTemplate = docText
    } catch {
      /* intentionally ignored */
    }

    const mailtoUrl = buildOrderFinishedMailtoUrl(
      order,
      client,
      collaboratorName,
      customTemplate,
      attachedFiles,
    )

    if (!mailtoUrl) return
    const urlObj = new URL(mailtoUrl)
    const targetEmail = urlObj.pathname
    const subject = urlObj.searchParams.get('subject') || ''
    const body = (urlObj.searchParams.get('body') || '').replace(/\*/g, '')

    openEmailComposer(clientOption, targetEmail, subject, body)
  }

  const executeSendEmail = async (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
  ) => {
    const client = clients.find((c) => c.id === order.client) || order.expand?.client
    const targetEmail =
      client?.purchase_email ||
      client?.finance_email ||
      client?.invoice_email ||
      client?.email ||
      ''

    if (!targetEmail) {
      toast({
        title: 'E-mail não cadastrado',
        description: 'O cliente não possui e-mail informado na ficha cadastral.',
        variant: 'destructive',
      })
      return
    }

    try {
      const docText = await getDocumentTextByKey('conclusao_os')
      if (docText?.content) {
        ;(window as any).__mrt_list_os_doc_template = docText.content
      }
    } catch {
      /* intentionally ignored */
    }

    const preferred = getPreferredEmailClient()
    if (preferred) {
      dispatchEmailWithClient(preferred, order, attachedFiles)
    } else {
      setPendingEmailOrder(order)
      setPendingEmailAttachments(attachedFiles || [])
      setEmailChoiceModalOpen(true)
    }
  }

  const handleSendEmail = async (order: ServiceOrderModel) => {
    if (order.status === 'cancelada') {
      setPendingResendAction({ order, channel: 'email' })
      setResendCancelledModalOpen(true)
      return
    }
    promptResendWithAttachments(order, 'email')
  }

  const formatBRL = (val?: number) => formatCurrencyBRL(val)
  const formatDate = (dateStr?: string) => formatDate2Digits(dateStr)

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Operacional & Fábrica
            </span>
            <span className="text-xs text-[#6E7A68]">Corte a Laser, Plasma e Dobra CNC</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Ordem de serviço
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Acompanhe a produção de peças e serviços, consulte status operacionais e notifique a
            conclusão diretamente ao WhatsApp do cliente.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(isAdmin || canExport) && (
            <ExportDataButton
              filename="ORDENS_DE_SERVICO_MRT_BUSMAR"
              columns={[
                {
                  header: 'Nº OS',
                  formatter: (o: ServiceOrderModel) =>
                    formatOrderOfficialNumber(o.number, o.order_seq, o.order_year),
                },
                {
                  header: 'Nº PROPOSTA ORIGEM',
                  formatter: (o: ServiceOrderModel) => o.ref_proposal_number || '',
                },
                {
                  header: 'CLIENTE',
                  formatter: (o: ServiceOrderModel) =>
                    o.client_name || o.expand?.client?.name || 'NÃO INFORMADO',
                },
                {
                  header: 'DATA EMISSÃO',
                  formatter: (o: ServiceOrderModel) =>
                    formatDate(o.issue_date || (o as any).created),
                },
                {
                  header: 'STATUS OS',
                  formatter: (o: ServiceOrderModel) => (o.status || 'EM PRODUÇÃO').toUpperCase(),
                },
                {
                  header: 'RESPONSÁVEL COMERCIAL',
                  formatter: (o: ServiceOrderModel) =>
                    o.order_responsible || o.responsible || 'NÃO ATRIBUÍDO',
                },
                ...(!isProductionRole && canonicalRole !== 'PRODUÇÃO' && canViewValues
                  ? [
                      {
                        header: 'VALOR TOTAL (R$)',
                        formatter: (o: ServiceOrderModel) =>
                          o.total ? formatBRL(o.total) : 'R$ 0,00',
                      },
                    ]
                  : []),
              ]}
              data={orders}
              tooltipText="EXPORTAR ORDENS DE SERVIÇO (CSV / EXCEL)"
            />
          )}

          {canAdd && (
            <Button
              onClick={() => navigate('/ordens-servico/novo')}
              className="h-10 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185b84] text-white text-xs font-semibold shadow-sm flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              <span>NOVA ORDEM DE SERVIÇO</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros: STATUS DA OS, VENDEDOR/RESPONSÁVEL, PERÍODO (DATA INICIAL E FINAL) E BUSCA */}
      <div className="bg-white rounded-2xl border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] overflow-hidden">
        {/* Cabeçalho do Painel de Filtros (Sempre Visível com Botão Minimizar / Maximizar) */}
        <div className="px-4 py-3 bg-[#F8FAF7] border-b border-[#DCE8D6]/60 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#2070A0]" />
            <span className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
              FILTROS E PESQUISA
            </span>
            {(statusFilter !== 'all' ||
              sellerFilter !== 'all' ||
              startDateFilter ||
              endDateFilter ||
              search) && (
              <span className="text-[10px] font-mono font-bold bg-[#2070A0]/10 text-[#2070A0] px-2 py-0.5 rounded-full uppercase">
                FILTRO ATIVO
              </span>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFiltersOpen((prev) => !prev)}
            className="h-8 px-2.5 rounded-xl text-xs font-bold text-[#2070A0] hover:text-[#175377] hover:bg-[#2070A0]/10 uppercase flex items-center gap-1.5 transition-colors"
            title={filtersOpen ? 'MINIMIZAR PAINEL DE FILTROS' : 'MAXIMIZAR PAINEL DE FILTROS'}
            aria-label={filtersOpen ? 'MINIMIZAR PAINEL DE FILTROS' : 'MAXIMIZAR PAINEL DE FILTROS'}
          >
            <span>{filtersOpen ? 'MINIMIZAR FILTROS' : 'MAXIMIZAR FILTROS'}</span>
            {filtersOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>

        {/* Conteúdo Expandido dos Filtros */}
        {filtersOpen && (
          <div className="p-4 flex flex-col gap-3">
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
              {/* 1. STATUS DA OS */}
              <div className="w-full lg:w-56 shrink-0">
                <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-semibold uppercase">
                    <SelectValue placeholder="STATUS DA OS" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    <SelectItem value="all" className="text-xs font-semibold uppercase">
                      TODOS OS STATUS DA OS
                    </SelectItem>
                    <SelectItem
                      value="Enviado a Produção"
                      className="text-xs font-semibold uppercase"
                    >
                      ENVIADO A PRODUÇÃO
                    </SelectItem>
                    <SelectItem value="em producao" className="text-xs font-semibold uppercase">
                      EM PRODUÇÃO
                    </SelectItem>
                    <SelectItem value="pronta" className="text-xs font-semibold uppercase">
                      PRONTA
                    </SelectItem>
                    <SelectItem value="entregue" className="text-xs font-semibold uppercase">
                      ENTREGUE
                    </SelectItem>
                    <SelectItem value="cancelada" className="text-xs font-semibold uppercase">
                      CANCELADA
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* 2. VENDEDOR / RESPONSÁVEL DO COMERCIAL */}
              <div className="w-full lg:w-56 shrink-0">
                <Select value={sellerFilter} onValueChange={setSellerFilter}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-semibold uppercase truncate">
                    <SelectValue placeholder="PESQUISAR POR VENDEDOR" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] max-h-60">
                    <SelectItem value="all" className="text-xs font-semibold uppercase">
                      TODOS OS VENDEDORES
                    </SelectItem>
                    {sellers.map((s) => (
                      <SelectItem
                        key={s.id}
                        value={s.name}
                        className="text-xs font-semibold uppercase"
                      >
                        {s.name.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* 3. FILTRO POR DATA E PERÍODO */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-[#F8FAF7] p-1.5 rounded-xl border border-[#DCE8D6]">
                <div className="flex items-center gap-1 px-1.5 text-[#3F6B37] shrink-0">
                  <Calendar className="h-4 w-4" />
                  <span className="text-[11px] font-bold uppercase tracking-wider hidden xl:inline">
                    PERÍODO:
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                  <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">
                    DE
                  </span>
                  <Input
                    type="date"
                    value={startDateFilter}
                    onChange={(e) => setStartDateFilter(e.target.value)}
                    title="DATA INICIAL DO PERÍODO"
                    className="h-8 px-2 rounded-lg border-[#DCE8D6] text-xs bg-white uppercase font-mono"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                  <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">
                    ATÉ
                  </span>
                  <Input
                    type="date"
                    value={endDateFilter}
                    onChange={(e) => setEndDateFilter(e.target.value)}
                    title="DATA FINAL DO PERÍODO"
                    className="h-8 px-2 rounded-lg border-[#DCE8D6] text-xs bg-white uppercase font-mono"
                  />
                </div>

                {(startDateFilter || endDateFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStartDateFilter('')
                      setEndDateFilter('')
                    }}
                    className="h-8 px-2.5 rounded-lg text-[10px] font-bold text-[#C76A5A] hover:bg-[#FDF0EE] transition-colors uppercase flex items-center gap-1 shrink-0"
                    title="LIMPAR PERÍODO DE DATAS"
                  >
                    <X className="h-3 w-3" />
                    LIMPAR
                  </button>
                )}
              </div>

              {/* 4. BUSCA COMPLETA E MULTI-TERMO (Lado direito) */}
              <div className="flex-1 flex items-center gap-2 bg-[#F8FAF7] px-3 py-2 rounded-xl border border-[#DCE8D6] min-w-[240px]">
                <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
                <Input
                  type="text"
                  placeholder="BUSCA COMPLETA: CLIENTE, PRODUTO, TEL, VALOR, SOLICITANTE, OC, NF..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm bg-transparent uppercase"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="text-xs font-bold text-[#6E7A68] hover:text-[#22301E] uppercase"
                  >
                    LIMPAR
                  </button>
                )}
              </div>
            </div>

            {/* Indicador de Filtro de Período Ativo */}
            {(startDateFilter || endDateFilter) && (
              <div className="flex items-center justify-between px-3 py-1.5 bg-[#EDF4E9] rounded-xl border border-[#8FB887]/40 text-[11px] text-[#3F6B37]">
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    FILTRO POR DATA ATIVO:{' '}
                    <strong>
                      {startDateFilter && endDateFilter
                        ? `${formatDate2Digits(startDateFilter)} ATÉ ${formatDate2Digits(endDateFilter)}`
                        : startDateFilter
                          ? `A PARTIR DE ${formatDate2Digits(startDateFilter)}`
                          : `ATÉ ${formatDate2Digits(endDateFilter)}`}
                    </strong>
                    {orders.length > 0 && ` (${orders.length} ORDEM(NS) ENCONTRADA(S))`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStartDateFilter('')
                    setEndDateFilter('')
                  }}
                  className="text-[10px] font-bold text-[#3F6B37] hover:underline uppercase"
                >
                  REMOVER FILTRO DE DATA
                </button>
              </div>
            )}

            {/* BLOCO: TOTAL DE VENDAS (Apenas visível se canViewTotals && !isProductionRole && canViewValues) */}
            {!isProductionRole &&
              canonicalRole !== 'PRODUÇÃO' &&
              canViewValues &&
              (isAdmin || canViewTotals) && (
                <div className="bg-gradient-to-r from-[#F0F7FB] via-white to-[#F0F7FB] rounded-2xl border-2 border-[#2070A0]/25 p-4 shadow-sm">
                  {/* Cabeçalho do Bloco: Título, Seleção de Período e Navegação */}
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-[#2070A0]/15">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#2070A0] text-white flex items-center justify-center shrink-0 shadow-sm">
                        <TrendingUp className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#2070A0]">
                            TOTAL DE VENDAS
                          </h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#2070A0]/10 text-[#2070A0] font-bold uppercase">
                            {periodLabel}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-500 uppercase mt-0.5">
                          TOTAIS CALCULADOS CONFORME A BUSCA E FILTROS ATIVOS NA LISTA
                        </p>
                      </div>
                    </div>

                    {/* Controles de Período e Navegação */}
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Seletor de Modo: DIA / SEMANA / QUINZENA / MÊS */}
                      <div className="inline-flex rounded-xl bg-white p-1 border border-[#2070A0]/30 shadow-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setSalesPeriodMode('dia')
                            setSalesPeriodOffset(0)
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-lg transition-all ${
                            salesPeriodMode === 'dia'
                              ? 'bg-[#2070A0] text-white shadow-xs'
                              : 'text-gray-600 hover:text-[#2070A0] hover:bg-gray-50'
                          }`}
                        >
                          DIA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSalesPeriodMode('semana')
                            setSalesPeriodOffset(0)
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-lg transition-all ${
                            salesPeriodMode === 'semana'
                              ? 'bg-[#2070A0] text-white shadow-xs'
                              : 'text-gray-600 hover:text-[#2070A0] hover:bg-gray-50'
                          }`}
                        >
                          SEMANA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSalesPeriodMode('quinzena')
                            setSalesPeriodOffset(0)
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-lg transition-all ${
                            salesPeriodMode === 'quinzena'
                              ? 'bg-[#2070A0] text-white shadow-xs'
                              : 'text-gray-600 hover:text-[#2070A0] hover:bg-gray-50'
                          }`}
                        >
                          QUINZENA
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSalesPeriodMode('mes')
                            setSalesPeriodOffset(0)
                          }}
                          className={`px-2.5 py-1 text-[11px] font-bold uppercase rounded-lg transition-all ${
                            salesPeriodMode === 'mes'
                              ? 'bg-[#2070A0] text-white shadow-xs'
                              : 'text-gray-600 hover:text-[#2070A0] hover:bg-gray-50'
                          }`}
                        >
                          MÊS
                        </button>
                      </div>

                      {/* Navegação entre períodos (Anterior / Atual / Próximo) */}
                      <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-[#2070A0]/30 shadow-xs">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSalesPeriodOffset((prev) => prev - 1)}
                          className="h-7 w-7 p-0 text-[#2070A0] hover:bg-[#F0F7FB] rounded-lg"
                          title="PERÍODO ANTERIOR"
                          aria-label="PERÍODO ANTERIOR"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        {salesPeriodOffset !== 0 && (
                          <button
                            type="button"
                            onClick={() => setSalesPeriodOffset(0)}
                            className="px-2 py-0.5 text-[10px] font-bold uppercase text-[#2070A0] hover:bg-[#F0F7FB] rounded-md transition-colors"
                            title="VOLTAR AO PERÍODO ATUAL"
                          >
                            ATUAL
                          </button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSalesPeriodOffset((prev) => prev + 1)}
                          className="h-7 w-7 p-0 text-[#2070A0] hover:bg-[#F0F7FB] rounded-lg"
                          title="PRÓXIMO PERÍODO"
                          aria-label="PRÓXIMO PERÍODO"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Conteúdo: Total de Todos (Destaque) e Totais por Vendedor */}
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
                    {/* Card Destaque: VENDA DE TODOS (Total Geral do Período) */}
                    <div className="md:col-span-1 bg-white rounded-xl border-2 border-[#2070A0] p-3 shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-[#2070A0]">
                          <span className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            TOTAL DE TODOS
                          </span>
                          <span className="text-[10px] font-mono font-bold bg-[#2070A0]/10 px-1.5 py-0.5 rounded text-[#2070A0]">
                            {periodRangeOrders.length} OS
                          </span>
                        </div>
                        <div className="mt-2 text-xl sm:text-2xl font-black font-mono text-[#2070A0] tracking-tight">
                          {formatBRL(salesGrandTotal)}
                        </div>
                      </div>
                      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-500 uppercase">
                        <span>VENDAS CONSOLIDADAS</span>
                        <span className="font-bold text-gray-700">
                          {salesTotalsBySeller.length} VENDEDOR(ES)
                        </span>
                      </div>
                    </div>

                    {/* Lista / Cards de Totais Por Vendedor */}
                    <div className="md:col-span-3 bg-white rounded-xl border border-[#2070A0]/20 p-3 shadow-xs">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                          <UserCheck className="h-3.5 w-3.5 text-[#2070A0]" />
                          TOTAL POR VENDEDOR NO PERÍODO
                        </span>
                        <span className="text-[10px] font-bold text-gray-400 uppercase">
                          ORDENADO POR VALOR
                        </span>
                      </div>

                      {salesTotalsBySeller.length === 0 ? (
                        <div className="py-4 text-center text-xs text-gray-400 uppercase font-semibold">
                          NENHUMA VENDA ENCONTRADA PARA ESTE PERÍODO
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[160px] overflow-y-auto pr-1">
                          {salesTotalsBySeller.map((s) => {
                            const sharePercent =
                              salesGrandTotal > 0 ? (s.total / salesGrandTotal) * 100 : 0
                            return (
                              <div
                                key={s.sellerName}
                                className="bg-[#F8FAF7] border border-[#DCE8D6] hover:border-[#2070A0]/40 rounded-lg p-2 transition-all flex flex-col justify-between"
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <span
                                    className="text-[11px] font-bold text-[#22301E] uppercase truncate max-w-[140px]"
                                    title={s.sellerName}
                                  >
                                    {s.sellerName}
                                  </span>
                                  <span className="text-[9px] font-mono font-bold text-gray-500 bg-white px-1.5 py-0.5 rounded border border-gray-200 shrink-0">
                                    {s.count} OS
                                  </span>
                                </div>
                                <div className="mt-1 flex items-baseline justify-between">
                                  <span className="font-mono font-bold text-xs text-[#2070A0]">
                                    {formatBRL(s.total)}
                                  </span>
                                  <span className="text-[9px] font-mono text-gray-400">
                                    {sharePercent.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
          </div>
        )}
      </div>

      {/* Lista / Tabela */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando ordens de serviço...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileCheck2 className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Nenhuma ordem de serviço encontrada
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              Crie ordens de serviço para iniciar a produção de corte a laser, plasma e dobra de
              chapas industriais.
            </p>
            {canAdd && (
              <Button
                onClick={() => navigate('/ordens-servico/novo')}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
              >
                + Gerar Primeira Ordem de Serviço
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-4 px-6 font-semibold uppercase">N.º DA OS</th>
                  <th className="py-4 px-4 font-semibold uppercase">N.º DA PROPOSTA</th>
                  <th className="py-4 px-4 font-semibold uppercase">CLIENTE</th>
                  <th className="py-4 px-4 font-semibold uppercase">DATA</th>
                  <th
                    className="py-4 px-4 font-semibold uppercase"
                    title="STATUS OPERACIONAL E CONDIÇÃO DE FATURAMENTO"
                  >
                    STATUS / FATURAMENTO
                  </th>
                  <th className="py-4 px-4 font-semibold uppercase">UNIDADE DE EXECUÇÃO</th>
                  {canViewValues && (
                    <th className="py-4 px-4 font-semibold text-right uppercase">VALOR</th>
                  )}
                  <th className="py-4 px-6 font-semibold text-right uppercase">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {orders.map((ord) => (
                  <tr
                    key={ord.id}
                    onClick={() => navigate(`/ordens-servico/${ord.id}`)}
                    className="hover:bg-[#F9FCF8] transition-colors cursor-pointer"
                  >
                    {/* 1. Nº da OS */}
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-[#3F6B37] bg-[#EDF4E9] px-2 py-0.5 rounded-md border border-[#DCE8D6]">
                          {formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year)}
                        </span>
                      </div>
                    </td>

                    {/* 1.1 Coluna N.º DA PROPOSTA de origem (referência cruzada) */}
                    <td
                      className="py-4 px-4 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {(() => {
                        const offOrdNum = formatOrderOfficialNumber(
                          ord.number,
                          ord.order_seq,
                          ord.order_year,
                        )
                        const rawOrdNum = (ord.number || '').trim()
                        const refProp = (ord.ref_proposal_number || '').trim()

                        // Localiza a proposta correspondente
                        const matchedProp = proposalsList.find((p) => {
                          const offPNum = formatProposalOfficialNumber(
                            p.number,
                            p.proposal_seq,
                            p.proposal_year,
                          )
                          const rawPNum = (p.number || '').trim()
                          const refO = (p.ref_order_number || '').trim()

                          if (refProp && (refProp === offPNum || refProp === rawPNum)) {
                            return true
                          }
                          if (
                            refO &&
                            (refO === offOrdNum || refO === rawOrdNum || refO === ord.id)
                          ) {
                            return true
                          }
                          return false
                        })

                        if (matchedProp) {
                          return (
                            <Link
                              to={`/propostas/${matchedProp.id}`}
                              className="font-mono font-bold text-xs text-[#245D9E] bg-[#EFF5FC] hover:bg-[#DCE9F8] px-2 py-1 rounded-md border border-[#BFD9F5] transition-colors inline-flex items-center gap-1 uppercase"
                              title={`Abrir Proposta Comercial ${formatProposalOfficialNumber(matchedProp.number, matchedProp.proposal_seq, matchedProp.proposal_year)}`}
                            >
                              <span>
                                {formatProposalOfficialNumber(
                                  matchedProp.number,
                                  matchedProp.proposal_seq,
                                  matchedProp.proposal_year,
                                ).toUpperCase()}
                              </span>
                            </Link>
                          )
                        }

                        // Se a OS apenas guarda a string ref_proposal_number
                        if (refProp) {
                          return (
                            <span
                              className="font-mono font-bold text-xs text-[#245D9E] bg-[#EFF5FC] px-2 py-0.5 rounded-md border border-[#BFD9F5] uppercase"
                              title="Número da Proposta vinculada"
                            >
                              {refProp.toUpperCase()}
                            </span>
                          )
                        }

                        return <span className="text-[#6E7A68] font-mono text-xs">—</span>
                      })()}
                    </td>

                    {/* 2. Cliente */}
                    <td className="py-4 px-4">
                      {ord.expand?.client ? (
                        <div className="flex items-center gap-1.5">
                          <Link
                            to={`/clientes/${ord.expand.client.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 rounded-md text-[#5B8C51] hover:text-[#3F6B37] hover:bg-[#EDF4E9] transition-colors shrink-0"
                            title={`ABRIR FICHA DO CLIENTE ${ord.expand.client.name.toUpperCase()}`}
                            aria-label={`Abrir ficha do cliente ${ord.expand.client.name}`}
                          >
                            <Building className="h-3.5 w-3.5" />
                          </Link>
                          <span className="font-bold text-sm text-[#22301E] truncate max-w-[240px] uppercase">
                            {ord.expand.client.name.toUpperCase()}
                          </span>
                        </div>
                      ) : (
                        <span className="font-medium text-xs text-[#6E7A68] uppercase">
                          CLIENTE NÃO INFORMADO
                        </span>
                      )}
                    </td>

                    {/* 3. Data (issue_date ou created, pt-BR) */}
                    <td className="py-4 px-4 text-[#22301E] whitespace-nowrap font-mono text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
                        <span>{formatDate(ord.issue_date || (ord as any).created)}</span>
                      </div>
                    </td>

                    {/* 4. Status Operacional / Faturamento */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        {getStatusBadge(ord.status)}
                        {ord.authorization_status && (
                          <span
                            className="text-[10px] text-[#6E7A68] font-medium uppercase"
                            title={`CONDIÇÃO DE FATURAMENTO: ${ord.authorization_status.toUpperCase()}`}
                          >
                            {ord.authorization_status.toUpperCase()}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 4.1. Unidade de Execução (Produção) */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      {(() => {
                        const orderAllocs = allocations.filter((a) => a.service_order === ord.id)
                        if (orderAllocs.length === 0) {
                          return <span className="text-[#A7B6A4] font-mono text-xs">—</span>
                        }
                        const firstAlloc = orderAllocs[0]
                        const scopeStyle = getExecScopeBadgeStyle(firstAlloc.exec_scope)
                        const countOthers = orderAllocs.length - 1
                        return (
                          <div className="flex items-center gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-md font-bold text-[10px] border uppercase ${scopeStyle.bg} ${scopeStyle.text} ${scopeStyle.border}`}
                              title={`ESCOPO: ${firstAlloc.exec_scope}${
                                firstAlloc.expand?.exec_unit
                                  ? ` (${firstAlloc.expand.exec_unit.nome})`
                                  : ''
                              }`}
                            >
                              {firstAlloc.exec_scope === 'AMBOS' ? 'AMBOS' : firstAlloc.exec_scope}
                            </span>
                            {countOthers > 0 && (
                              <span
                                className="text-[10px] font-mono text-[#6E7A68] bg-[#F0F5EE] px-1.5 py-0.5 rounded border border-[#DCE8D6]"
                                title={`MAIS ${countOthers} ITENS COM ALOCAÇÃO`}
                              >
                                +{countOthers}
                              </span>
                            )}
                          </div>
                        )
                      })()}
                    </td>

                    {/* 4.1. Valor Total da OS (R$ alinhado à direita) */}
                    {canViewValues && (
                      <td className="py-4 px-4 text-right whitespace-nowrap font-mono text-xs font-bold text-[#22301E]">
                        {formatBRL(ord.total ?? 0)}
                      </td>
                    )}

                    {/* 5. Ações (apenas ícones com tooltip nativo em CAIXA ALTA) */}
                    <td
                      className="py-4 px-6 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Botão EXPORTAR PDF */}
                        {(isAdmin || canPrint || canPrintWithValue) && canViewValues && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={exportingPdfId === ord.id}
                            onClick={() => handleExportOrderPdfFromList(ord)}
                            className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                            title="EXPORTAR PDF"
                            aria-label="EXPORTAR PDF"
                          >
                            {exportingPdfId === ord.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                            ) : (
                              <FileDown className="h-4 w-4" />
                            )}
                          </Button>
                        )}

                        {/* Botão VER ORDEM DE SERVIÇO */}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/ordens-servico/${ord.id}?view=1`)}
                          className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                          title="VER ORDEM DE SERVIÇO"
                          aria-label="VER ORDEM DE SERVIÇO"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>

                        {/* Botão REENVIAR (Dropdown com WhatsApp e E-mail) */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                              title="REENVIAR ORDEM DE SERVIÇO"
                              aria-label="REENVIAR ORDEM DE SERVIÇO"
                            >
                              <RotateCw className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="rounded-xl border-[#DCE8D6] min-w-[150px]"
                          >
                            <DropdownMenuItem
                              onClick={() => handleSendWhatsApp(ord)}
                              className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase"
                            >
                              <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                              WHATSAPP
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleSendEmail(ord)}
                              className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase"
                            >
                              <Mail className="h-3.5 w-3.5 text-[#2070A0]" />
                              E-MAIL
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>

                        {/* Botão EXCLUIR ORDEM DE SERVIÇO (Último ícone das ações) */}
                        {(canDelete || isAdmin) && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => confirmDelete(ord)}
                            className="h-8 w-8 p-0 rounded-lg text-[#C76A5A] hover:text-[#A84B3D] hover:bg-[#FDF0EE] transition-colors flex items-center justify-center"
                            title="EXCLUIR ORDEM DE SERVIÇO"
                            aria-label="EXCLUIR ORDEM DE SERVIÇO"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Visualização de Impressão (oculta em tela, ativada no window.print) */}
      <div className="hidden print:block">
        {printingOrder && (
          <OrderPrintView
            order={printingOrder}
            hidePrices={printHidePrices || !canViewValues}
            hidePaymentTerms={!canViewPaymentTerms}
          />
        )}
      </div>

      {/* DIÁLOGO PÓS-IMPRESSÃO: "Deseja imprimir sem valor em seguida?" */}
      <Dialog open={postPrintDialogOpen} onOpenChange={setPostPrintDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#5B8C51]" />
              Impressão da Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Você acabou de imprimir a ordem de serviço com valor. Deseja realizar a impressão da
              versão técnica <strong>sem valor</strong> em seguida para a equipe de fábrica?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPostPrintDialogOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Não, apenas com valor
            </Button>
            {canPrintWithoutValue && (
              <Button
                type="button"
                onClick={() => {
                  const targetOrder = printingOrder
                  setPostPrintDialogOpen(false)
                  if (targetOrder) {
                    setTimeout(() => {
                      handlePrintOrderFromList(targetOrder, true)
                    }, 150)
                  }
                }}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
              >
                Sim, Imprimir Sem Valor
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Cancelamento da OS com Senha de Gerente/Admin */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Ban className="h-5 w-5 text-[#C76A5A]" />
              Cancelar Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja cancelar a ordem de serviço{' '}
              <strong className="text-[#22301E]">
                {orderToCancel
                  ? formatOrderOfficialNumber(
                      orderToCancel.number,
                      orderToCancel.order_seq,
                      orderToCancel.order_year,
                    )
                  : ''}
              </strong>
              ? O cancelamento exige autorização de um gerente ou administrador com validação de
              senha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#22301E]">
                Motivo do Cancelamento <span className="text-[#C76A5A]">* (obrigatório)</span>
              </label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Descreva o motivo pelo qual a ordem de serviço está sendo cancelada..."
                className="rounded-xl border-[#DCE8D6] min-h-[75px] text-xs resize-none"
              />
              {!cancelReason.trim() && (
                <p className="text-[11px] text-[#C76A5A]">
                  O motivo é obrigatório para confirmar o cancelamento.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#22301E]">
                Gerente ou Administrador autorizador <span className="text-[#C76A5A]">*</span>
              </label>
              <Select
                value={selectedManagerOrAdminEmail}
                onValueChange={setSelectedManagerOrAdminEmail}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                  <SelectValue placeholder="Selecione um gerente ou administrador..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {managersAndAdminsList.map((m) => (
                    <SelectItem key={m.email} value={m.email} className="text-xs">
                      <span className="font-medium text-[#22301E]">{m.name}</span>{' '}
                      <span className="text-[#6E7A68]">({m.roleTitle})</span>
                    </SelectItem>
                  ))}
                  {managersAndAdminsList.length === 0 && (
                    <SelectItem value={user?.email || 'admin@busmar.com'} className="text-xs">
                      {user?.name || 'Administrador Atual'} ({user?.email})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#22301E]">
                Senha do Gerente ou Administrador <span className="text-[#C76A5A]">*</span>
              </label>
              <Input
                type="password"
                value={managerPassword}
                onChange={(e) => setManagerPassword(e.target.value)}
                placeholder="Digite a senha para confirmar..."
                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                autoComplete="current-password"
              />
            </div>
          </div>

          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCancelModalOpen(false)
                setOrderToCancel(null)
                setCancelReason('')
                setManagerPassword('')
              }}
              className="h-9 rounded-xl border-[#DCE8D6]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                cancelling ||
                !cancelReason.trim() ||
                !selectedManagerOrAdminEmail ||
                !managerPassword
              }
              onClick={handleCancelOrder}
              className="h-9 px-4 rounded-xl font-semibold bg-[#C76A5A] hover:bg-[#A85244] text-white"
            >
              {cancelling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Validando e Cancelando...
                </>
              ) : (
                'Confirmar Cancelamento'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: PERGUNTAR SE QUER ANEXAR ARQUIVOS ANTES DO REENVIO (WhatsApp / E-mail) */}
      <Dialog open={resendAttachDialogOpen} onOpenChange={setResendAttachDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6 bg-white shadow-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2.5 text-[#3F6B37]">
              <div className="p-2.5 rounded-2xl bg-[#EBF3E8] border border-[#C5DDC0] shrink-0">
                <Paperclip className="h-5 w-5 text-[#3F6B37]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                  Anexar arquivos ao reenvio?
                </DialogTitle>
                <p className="text-[11px] font-mono font-bold text-[#6E7A68]">
                  {pendingResendTarget?.channel === 'whatsapp'
                    ? 'Reenvio via WhatsApp'
                    : 'Reenvio via E-mail'}
                  {pendingResendTarget?.order
                    ? ` · ${formatOrderOfficialNumber(
                        pendingResendTarget.order.number,
                        pendingResendTarget.order.order_seq,
                        pendingResendTarget.order.order_year,
                      )}`
                    : ''}
                </p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#556350] leading-relaxed pt-1">
              Deseja anexar arquivos (PDF, desenhos DWG/DXF, fotos ou comprovantes) para serem
              enviados junto abaixo da ordem de serviço?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <input
              ref={resendFilesInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.zip,.rar,.doc,.docx,.xls,.xlsx"
              className="hidden"
              onChange={(e) => {
                const files = e.target.files
                if (files && files.length > 0) {
                  const arr = Array.from(files)
                  setResendSelectedFiles((prev) => [...prev, ...arr])
                }
                if (resendFilesInputRef.current) resendFilesInputRef.current.value = ''
              }}
            />

            <Button
              type="button"
              variant="outline"
              onClick={() => resendFilesInputRef.current?.click()}
              className="w-full h-11 rounded-xl border-dashed border-2 border-[#8FB887] hover:bg-[#F4F9F2] text-xs font-semibold text-[#3F6B37] flex items-center justify-center gap-2"
            >
              <Upload className="h-4 w-4" />
              <span>Escolher Arquivos para Anexar</span>
            </Button>

            {resendSelectedFiles.length > 0 && (
              <div className="rounded-2xl border border-[#DCE8D6] bg-[#F8FAF7] p-3 space-y-1.5 max-h-40 overflow-y-auto">
                <p className="text-[11px] font-bold text-[#22301E] flex items-center justify-between">
                  <span>Arquivos selecionados ({resendSelectedFiles.length}):</span>
                  <button
                    type="button"
                    onClick={() => setResendSelectedFiles([])}
                    className="text-[10px] text-[#C76A5A] hover:underline"
                  >
                    Limpar
                  </button>
                </p>
                {resendSelectedFiles.map((file, idx) => (
                  <div
                    key={`${file.name}_${idx}`}
                    className="flex items-center justify-between text-[11px] bg-white p-1.5 rounded-lg border border-[#E3ECE0]"
                  >
                    <span className="truncate max-w-[260px] font-mono text-[#3F6B37]">
                      {file.name}
                    </span>
                    <span className="text-[10px] text-[#6E7A68]">
                      {(file.size / 1024).toFixed(0)} KB
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-2 mt-2">
            <Button
              type="button"
              variant="outline"
              disabled={uploadingResendFiles}
              onClick={() => handleProceedResend(false)}
              className="rounded-xl border-[#DCE8D6] text-xs h-10 px-4 text-[#6E7A68] hover:text-[#22301E]"
            >
              Não, Enviar sem Anexos
            </Button>
            <Button
              type="button"
              disabled={uploadingResendFiles || resendSelectedFiles.length === 0}
              onClick={() => handleProceedResend(true)}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold h-10 px-4"
            >
              {uploadingResendFiles ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Enviando...
                </>
              ) : (
                `Sim, Enviar com ${resendSelectedFiles.length} Anexo(s)`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmação de Reenvio para OS Cancelada */}
      <Dialog open={resendCancelledModalOpen} onOpenChange={setResendCancelledModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#C76A5A]" />
              Ordem de Serviço Cancelada
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Esta ordem de serviço está marcada como <strong>Cancelada</strong>. Deseja realmente
              reenviá-la ao cliente via{' '}
              {pendingResendAction?.channel === 'whatsapp' ? 'WhatsApp' : 'E-mail'}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setResendCancelledModalOpen(false)
                setPendingResendAction(null)
              }}
              className="h-9 rounded-xl border-[#DCE8D6]"
            >
              Não Reenviar
            </Button>
            <Button
              type="button"
              onClick={() => {
                const action = pendingResendAction
                setResendCancelledModalOpen(false)
                setPendingResendAction(null)
                if (action) {
                  promptResendWithAttachments(action.order, action.channel)
                }
              }}
              className="h-9 px-4 rounded-xl font-semibold bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
            >
              Sim, Reenviar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Escolha de Cliente de E-mail */}
      <EmailClientChoiceModal
        open={emailChoiceModalOpen}
        onOpenChange={setEmailChoiceModalOpen}
        currentPreference={getPreferredEmailClient()}
        onSelect={(clientOption, remember) => {
          if (remember) {
            setPreferredEmailClient(clientOption)
          }
          if (pendingEmailOrder) {
            dispatchEmailWithClient(clientOption, pendingEmailOrder, pendingEmailAttachments)
          }
          setPendingEmailOrder(null)
          setPendingEmailAttachments([])
        }}
      />

      {/* Modal de Escolha do Destino WhatsApp (Nº de Cadastro vs Outro Número) */}
      {(() => {
        const choiceClient = pendingChoiceOrder
          ? clients.find((c) => c.id === pendingChoiceOrder.client) ||
            pendingChoiceOrder.expand?.client
          : undefined
        const registeredPhone = getRegisteredWhatsAppNumber(choiceClient)
        const clientName = choiceClient?.name || choiceClient?.trade_name

        return (
          <WhatsAppSendChoiceModal
            open={whatsAppChoiceModalOpen}
            onOpenChange={(open) => {
              setWhatsAppChoiceModalOpen(open)
              if (!open) {
                setPendingChoiceOrder(null)
                setPendingChoiceAttachments([])
              }
            }}
            registeredPhone={registeredPhone}
            clientName={clientName}
            onUseRegisteredNumber={() => {
              const ord = pendingChoiceOrder
              const files = pendingChoiceAttachments
              setWhatsAppChoiceModalOpen(false)
              setPendingChoiceOrder(null)
              setPendingChoiceAttachments([])
              if (ord) {
                void executeSendWhatsAppDirect(ord, files)
              }
            }}
            onChooseOtherNumber={() => {
              const ord = pendingChoiceOrder
              const files = pendingChoiceAttachments
              setWhatsAppChoiceModalOpen(false)
              setPendingChoiceOrder(null)
              setPendingChoiceAttachments([])
              if (ord) {
                void executeSendWhatsAppToOtherNumber(ord, files)
              }
            }}
          />
        )
      })()}

      {/* Modal Escolha de Destinatário WhatsApp caso sem telefone cadastrado */}
      <WhatsAppRecipientModal
        open={whatsAppRecipientModalOpen}
        onOpenChange={setWhatsAppRecipientModalOpen}
        onSelectRecipient={async (selectedPhone, selectedName) => {
          if (!pendingWhatsAppOrder) return
          const ord = pendingWhatsAppOrder
          const files = pendingWhatsAppAttachments
          setPendingWhatsAppOrder(null)
          setPendingWhatsAppAttachments([])
          await executeSendWhatsAppDirect(ord, files, selectedPhone)
          toast({
            title: 'WHATSAPP ABERTO',
            description: `MENSAGEM ENVIADA PARA ${selectedName.toUpperCase()} (${selectedPhone}).`,
          })
        }}
      />

      {/* Modal Excluir Ordem de Serviço */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2 uppercase">
              <Trash2 className="h-5 w-5" />
              EXCLUIR ORDEM DE SERVIÇO
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              TEM CERTEZA QUE DESEJA EXCLUIR ESTA ORDEM DE SERVIÇO? ESTA AÇÃO NÃO PODERÁ SER
              DESFEITA.
            </DialogDescription>
            {orderToDelete && (
              <div className="p-2.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs font-mono font-bold text-[#22301E] uppercase">
                {formatOrderOfficialNumber(
                  orderToDelete.number,
                  orderToDelete.order_seq,
                  orderToDelete.order_year,
                )}
              </div>
            )}
            {orderToDelete?.ref_proposal_number && (
              <div className="p-2.5 rounded-xl bg-[#FFF8F7] border border-[#F6C6C0] text-[11px] text-[#C76A5A] font-semibold flex items-center gap-1.5 uppercase">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#C76A5A]" />
                <span>
                  ORDEM DE SERVIÇO VINCULADA À PROPOSTA COMERCIAL{' '}
                  <strong>{orderToDelete.ref_proposal_number.toUpperCase()}</strong>.
                </span>
              </div>
            )}
          </DialogHeader>

          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl font-bold uppercase bg-[#C76A5A] hover:bg-[#A85244] text-white"
            >
              {deleting ? 'EXCLUINDO...' : 'CONFIRMAR EXCLUSÃO'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
