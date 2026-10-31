import { useState, useEffect, useRef } from 'react'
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
    isAdmin,
  } = useModulePermission('ordens_servico')

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [clients, setClients] = useState<ClientModel[]>([])
  const [sellers, setSellers] = useState<SellerModel[]>([])
  const [proposalsList, setProposalsList] = useState<ServiceProposalModel[]>([])
  const [allocations, setAllocations] = useState<ProductionAllocationModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all')
  const [sellerFilter, setSellerFilter] = useState<string>('all')
  const [startDateFilter, setStartDateFilter] = useState<string>('')
  const [endDateFilter, setEndDateFilter] = useState<string>('')
  const [search, setSearch] = useState('')

  // Impressão rápida pela listagem
  const [printingOrder, setPrintingOrder] = useState<ServiceOrderModel | null>(null)
  const [printHidePrices, setPrintHidePrices] = useState(false)
  const [postPrintDialogOpen, setPostPrintDialogOpen] = useState(false)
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

  const executeSendWhatsApp = async (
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

    const waUrl = buildOrderFinishedWhatsAppUrl(
      order,
      client,
      collaboratorName,
      customTemplate,
      attachedFiles,
    )
    if (!waUrl) {
      toast({
        title: 'Telefone não cadastrado',
        description: 'O cliente não possui WhatsApp ou telefone informado na ficha cadastral.',
        variant: 'destructive',
      })
      return
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer')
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
        title: 'Ordem excluída',
        description: 'A ordem de serviço foi removida.',
      })
      setDeleteModalOpen(false)
      setOrderToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Exclusão bloqueada',
        description: err?.message || 'Falha ao excluir a ordem de serviço.',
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

        {canAdd && (
          <Button
            onClick={() => navigate('/ordens-servico/novo')}
            className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Nova Ordem de Serviço
          </Button>
        )}
      </div>

      {/* Barra de Filtros: STATUS DA OS, VENDEDOR/RESPONSÁVEL, PERÍODO (DATA INICIAL E FINAL) E BUSCA */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col gap-3">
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
                <SelectItem value="Enviado a Produção" className="text-xs font-semibold uppercase">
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
                  <SelectItem key={s.id} value={s.name} className="text-xs font-semibold uppercase">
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
              <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">DE</span>
              <Input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                title="DATA INICIAL DO PERÍODO"
                className="h-8 px-2 rounded-lg border-[#DCE8D6] text-xs bg-white uppercase font-mono"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
              <span className="text-[10px] font-bold text-[#6E7A68] uppercase shrink-0">ATÉ</span>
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

                    {/* 5. Ações (apenas Ver e Reenviar) */}
                    <td
                      className="py-4 px-6 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Botão EXPORTAR PDF */}
                        {(isAdmin || canPrint || canPrintWithValue) && canViewValues && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={exportingPdfId === ord.id}
                            onClick={() => handleExportOrderPdfFromList(ord)}
                            className="h-8 px-2 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] font-bold text-[11px] uppercase flex items-center gap-1 shadow-2xs"
                            title="EXPORTAR PDF"
                            aria-label="EXPORTAR PDF"
                          >
                            {exportingPdfId === ord.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2070A0]" />
                            ) : (
                              <FileDown className="h-3.5 w-3.5 text-[#2070A0]" />
                            )}
                            <span className="hidden xl:inline">EXPORTAR PDF</span>
                          </Button>
                        )}

                        {/* Botão Ver */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/ordens-servico/${ord.id}?view=1`)}
                          className="h-8 px-2.5 rounded-lg border-[#8FB887] text-[#2E7D32] hover:bg-[#E8F5E9] font-semibold text-[11px] flex items-center gap-1 shadow-2xs"
                          title="Ver ordem de serviço (modo somente-leitura)"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#5B8C51]" />
                          Ver
                        </Button>

                        {/* Botão Reenviar (Dropdown com WhatsApp e E-mail) */}
                        <div className="inline-flex items-center gap-0.5">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 px-2.5 rounded-lg border-[#8FB887] text-[#2E7D32] hover:bg-[#E8F5E9] font-semibold text-[11px] flex items-center gap-1"
                                title="Reenviar ordem de serviço ao cliente"
                              >
                                <RotateCw className="h-3.5 w-3.5 text-[#5B8C51]" />
                                Reenviar
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="rounded-xl border-[#DCE8D6] min-w-[140px]"
                            >
                              <DropdownMenuItem
                                onClick={() => handleSendWhatsApp(ord)}
                                className="text-xs font-medium cursor-pointer flex items-center gap-2 py-2"
                              >
                                <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                                WhatsApp
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleSendEmail(ord)}
                                className="text-xs font-medium cursor-pointer flex items-center gap-2 py-2"
                              >
                                <Mail className="h-3.5 w-3.5 text-[#245D9E]" />
                                E-mail
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          {getPreferredEmailClient() && (
                            <button
                              type="button"
                              onClick={() => {
                                setPreferredEmailClient(null)
                                toast({
                                  title: 'Cliente de e-mail redefinido',
                                  description:
                                    'A preferência foi limpa. Você poderá escolher o aplicativo no próximo envio.',
                                })
                              }}
                              className="h-6 w-6 rounded-md text-[#6E7A68] hover:text-[#245D9E] hover:bg-[#EFF5FC] inline-flex items-center justify-center transition-colors"
                              title="Alterar cliente de e-mail padrão (limpar preferência)"
                              aria-label="Alterar cliente de e-mail padrão"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          )}
                        </div>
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

      {/* Modal Excluir */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6">
          <DialogHeader className="space-y-2">
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja excluir esta ordem de serviço?
            </DialogDescription>
            {orderToDelete && (
              <div className="p-2.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs font-mono font-bold text-[#22301E]">
                {formatOrderOfficialNumber(
                  orderToDelete.number,
                  orderToDelete.order_seq,
                  orderToDelete.order_year,
                )}
              </div>
            )}
            {orderToDelete?.ref_proposal_number && (
              <div className="p-2.5 rounded-xl bg-[#FFF8F7] border border-[#F6C6C0] text-[11px] text-[#C76A5A] font-medium flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#C76A5A]" />
                <span>
                  Ordem de serviço vinculada à Proposta Comercial{' '}
                  <strong>{orderToDelete.ref_proposal_number}</strong>.
                </span>
              </div>
            )}
          </DialogHeader>

          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl font-semibold bg-[#C76A5A] hover:bg-[#A85244]"
            >
              {deleting ? 'Excluindo...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
