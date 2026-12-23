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
import { TablePagination } from '@/components/TablePagination'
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
  getOrderPublicUrl,
  uploadOrderAttachment,
  recordOrderSentOrPrinted,
  createServiceOrder,
  type ServiceOrderModel,
  type ServiceOrderStatus,
  preloadCompanyPickupHours,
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
import {
  formatCurrencyBRL,
  formatDate2Digits,
  formatDateTime2Digits,
  parseCurrencyInput,
  parseFlexibleDateToISO,
} from '@/lib/formatters'
import { ensureClientWithContacts, getClients, type ClientModel } from '@/services/clients'
import {
  SendRecipientModal,
  type SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import { collectClientRecipients, type ClientRecipientOption } from '@/lib/clientRecipients'
import { normalizeWaNumber } from '@/lib/recipientUtils'
import { getCommercialSellers, type SellerModel } from '@/services/sellers'
import { getReceivablesByServiceOrder, type FinanceEntryModel } from '@/services/finance'
import { FiscalDocsSendModal } from '@/components/FiscalDocsSendModal'
import { FileText } from 'lucide-react'
import pb from '@/lib/pocketbase/client'

import { getDocumentTextByKey } from '@/services/documentTexts'
import { getCompanyProfile } from '@/services/companyProfile'
import { getAllocations, type ProductionAllocationModel } from '@/services/production'
import { OrderPrintView } from '@/components/OrderPrintView'
import { installOrderPrintPageRule, uninstallOrderPrintPageRule } from '@/lib/orderPrintPageRule'
import { ExecutionUnitStatusBadges } from '@/components/ExecutionUnitStatusBadges'
import {
  EXECUTION_READY_LABEL,
  isExecutionUnitReady,
  summarizeOrderAllocationRows,
} from '@/lib/executionUnitStatus'
import { parseOrderItems } from '@/services/serviceOrders'
import { recordOrderHistory } from '@/services/orderHistory'
import { exportOrderToPdf } from '@/lib/pdfExport'
import {
  buildOrderWithdrawalHistoryPdf,
  collectOrderWithdrawalRows,
} from '@/lib/withdrawalHistoryPdf'
import {
  deliverWithdrawalHistoryWhatsApp,
  deliverWithdrawalHistoryEmail,
  downloadWithdrawalHistoryPdfBytes,
} from '@/lib/withdrawalHistorySend'
import { exportFilteredListToPdf, printFilteredList, osListColumns } from '@/lib/listPdfExport'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { ToastAction } from '@/components/ui/toast'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ImportDataModal } from '@/components/ImportDataModal'
import type { ExportColumn, ImportColumnDefinition } from '@/lib/exportUtils'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { isCashOrDividedCash } from '@/services/serviceProposals'
import { OrderStatusQuickChange } from '@/components/OrderStatusQuickChange'
// [0.0.1401] Assinatura de e-mail do colaborador logado nos envios da LISTAGEM
import { loadEmailSignatureData } from '@/lib/emailSignature'

// Badge verde PRONTA / FINALIZADO — mesmo padrão visual dos chips da unidade de execução
const CHIP_READY_CLASS =
  'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border uppercase whitespace-nowrap bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'

export default function OrdensServico() {
  const { user } = useAuth()
  const { toast } = useToast()
  // [0.0.1401] Assinatura textual do colaborador logado (nome, ramal, celular,
  // empresa) anexada ao FIM dos envios de OS da listagem — mesmo padrão do
  // OrdemServicoForm (0.0.1400)
  const emailSignatureTextRef = useRef('')
  useEffect(() => {
    let isCurrent = true
    loadEmailSignatureData(user)
      .then((sig) => {
        if (isCurrent) emailSignatureTextRef.current = sig.text || ''
      })
      .catch(() => null)
    return () => {
      isCurrent = false
    }
  }, [user])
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
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [clients, setClients] = useState<ClientModel[]>([])
  const [sellers, setSellers] = useState<SellerModel[]>([])
  const [proposalsList, setProposalsList] = useState<ServiceProposalModel[]>([])
  const [allocations, setAllocations] = useState<ProductionAllocationModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all')
  // [0.0.804] Filtro de rastreamento de visualização pelo cliente (link público da OS)
  const [viewedFilter, setViewedFilter] = useState<'all' | 'viewed' | 'not_viewed'>('all')
  const [sellerFilter, setSellerFilter] = useState<string>('all')
  const [startDateFilter, setStartDateFilter] = useState<string>('')
  const [endDateFilter, setEndDateFilter] = useState<string>('')
  const [search, setSearch] = useState('')

  // Estado do Bloco TOTAL DE VENDAS
  type SalesPeriodMode = 'dia' | 'semana' | 'quinzena' | 'mes'
  const [salesPeriodMode, setSalesPeriodMode] = useState<SalesPeriodMode>('mes')
  const [salesPeriodOffset, setSalesPeriodOffset] = useState<number>(0)
  // [0.0.1304] Quadro TOTAL DE VENDAS: nasce MINIMIZADO por padrão e abre/fecha
  // ao clicar no cabeçalho (padrão dos cards colapsáveis de /envios).
  const [salesTotalsOpen, setSalesTotalsOpen] = useState(false)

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

  // Mapa de Nº DE NF por OS (das entradas de contas a receber vinculadas) — UMA busca única
  const [invoiceNumbersByOrder, setInvoiceNumbersByOrder] = useState<Record<string, string[]>>({})
  // [0.0.957] Mapa de confirmação de recebimento da NF por OS (nf_confirmed_at das
  // mesmas entradas de contas a receber) — alimenta o ✔ verde ao lado do NF Nº.
  const [nfConfirmedByOrder, setNfConfirmedByOrder] = useState<
    Record<string, { at: string; by: string }>
  >({})
  const [fiscalDocsModalOpen, setFiscalDocsModalOpen] = useState(false)
  const [fiscalDocsOrder, setFiscalDocsOrder] = useState<ServiceOrderModel | null>(null)
  const [fiscalDocsEntries, setFiscalDocsEntries] = useState<FinanceEntryModel[]>([])
  const [fiscalDocsLoading, setFiscalDocsLoading] = useState(false)

  // Carrega TODAS as NFs de contas a receber de uma vez (nunca uma query por linha)
  useEffect(() => {
    let cancelled = false
    const loadInvoiceNumbers = async () => {
      try {
        const list = await pb.collection('finance_entries').getFullList({
          filter: `type = 'receivable' && invoice_number != ''`,
          fields: 'id,service_order,order_number,invoice_number,nf_confirmed_at,nf_confirmed_by',
        })
        if (cancelled) return
        const map: Record<string, string[]> = {}
        const confirmedMap: Record<string, { at: string; by: string }> = {}
        for (const r of list as any[]) {
          const keys = [String(r.service_order || '').trim(), String(r.order_number || '').trim()]
            .filter(Boolean)
            .map((k) => k.toLowerCase())
          if (keys.length === 0) continue
          const invoice = String(r.invoice_number || '').trim()
          if (!invoice) continue
          const confirmedAt = String(r.nf_confirmed_at || '').trim()
          for (const key of keys) {
            if (confirmedAt && !confirmedMap[key]) {
              confirmedMap[key] = {
                at: confirmedAt,
                by: String(r.nf_confirmed_by || '').trim(),
              }
            }
          }
          for (const key of keys) {
            map[key] = map[key] || []
            if (!map[key].includes(invoice)) map[key].push(invoice)
          }
        }
        setNfConfirmedByOrder(confirmedMap)
        setInvoiceNumbersByOrder(map)
      } catch (err) {
        console.warn('Erro ao carregar NFs das OSs:', err)
      }
    }
    loadInvoiceNumbers()
    return () => {
      cancelled = true
    }
  }, [])

  // Abre o modal Enviar NF / XML / Boleto com os recebíveis da OS (mesmo padrão do formulário da OS)
  const handleOpenFiscalDocsFromList = async (ord: ServiceOrderModel) => {
    const offNum = formatOrderOfficialNumber(ord.number, ord.order_seq, ord.order_year)
    setFiscalDocsOrder(ord)
    setFiscalDocsEntries([])
    setFiscalDocsModalOpen(true)
    setFiscalDocsLoading(true)
    try {
      const entriesList = await getReceivablesByServiceOrder(ord.id, offNum)
      setFiscalDocsEntries(entriesList)
    } catch (err) {
      console.warn('Erro ao carregar lançamentos da OS para envio fiscal:', err)
      setFiscalDocsEntries([])
    } finally {
      setFiscalDocsLoading(false)
    }
  }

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

  // [0.0.840] Exportar PDF / Imprimir a LISTA FILTRADA atual (não a página) — ícones na barra de filtros
  const handleExportFilteredListPdf = () => {
    if (filteredByViewed.length === 0) {
      toast({
        title: 'NADA PARA EXPORTAR',
        description: 'NENHUMA ORDEM DE SERVIÇO ENCONTRADA PELOS FILTROS ATIVOS.',
        variant: 'destructive',
      })
      return
    }
    try {
      exportFilteredListToPdf({
        title: 'Lista de Ordens de Serviço',
        filename: `LISTA_OS_${new Date().toISOString().slice(0, 10)}.pdf`,
        rows: filteredByViewed,
        columns: osListColumns(canViewValues),
        rowKey: (o) => o.id,
        subValue: (o) => {
          const offNum = formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)
          const nfs =
            invoiceNumbersByOrder[o.id] ||
            invoiceNumbersByOrder[offNum.toLowerCase()] ||
            invoiceNumbersByOrder[(o.number || '').trim().toLowerCase()] ||
            []
          return nfs.map((nf) => `NF Nº ${nf}`).join(' / ')
        },
      })
      toast({
        title: 'PDF EXPORTADO COM SUCESSO',
        description: `${filteredByViewed.length} ORDEM(S) DA LISTA FILTRADA FORAM EXPORTADAS.`,
      })
    } catch (err: any) {
      console.error('Erro ao exportar lista filtrada de OS para PDF:', err)
      toast({
        title: 'ERRO AO EXPORTAR PDF',
        description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
        variant: 'destructive',
      })
    }
  }

  const handlePrintFilteredList = () => {
    if (filteredByViewed.length === 0) {
      toast({
        title: 'NADA PARA IMPRIMIR',
        description: 'NENHUMA ORDEM DE SERVIÇO ENCONTRADA PELOS FILTROS ATIVOS.',
        variant: 'destructive',
      })
      return
    }
    printFilteredList({
      title: 'Lista de Ordens de Serviço',
      rows: filteredByViewed,
      columns: osListColumns(canViewValues),
      rowKey: (o) => o.id,
      subValue: (o) => {
        const offNum = formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)
        const nfs =
          invoiceNumbersByOrder[o.id] ||
          invoiceNumbersByOrder[offNum.toLowerCase()] ||
          invoiceNumbersByOrder[(o.number || '').trim().toLowerCase()] ||
          []
        return nfs.map((nf) => `NF Nº ${nf}`).join(' / ')
      },
    })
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
  const [pendingEmailRecipient, setPendingEmailRecipient] = useState('')
  const [pendingEmailCcList, setPendingEmailCcList] = useState<string[]>([])

  // [0.0.1252] REENVIO da OS pela LISTAGEM: quando há mais de um contato elegível
  // no canal, o SendRecipientModal escolhe a pessoa antes do disparo (mesmo
  // comportamento do ícone superior/balão inferior do cadastro)
  const [resendDocModalOpen, setResendDocModalOpen] = useState(false)
  const [resendDocTarget, setResendDocTarget] = useState<{
    order: ServiceOrderModel
    channel: 'whatsapp' | 'email'
    attachments: ProposalAttachmentItem[]
  } | null>(null)
  const [resendDocOptions, setResendDocOptions] = useState<ClientRecipientOption[]>([])
  const [resendDocDefaultPhone, setResendDocDefaultPhone] = useState('')
  const [resendDocDefaultEmail, setResendDocDefaultEmail] = useState('')

  // [0.0.884] PERFORMANCE: dados de suporte (clientes/vendedores/PS/alocações) carregam
  // UMA vez; a cada filtro/tecla/realtime só a lista de OS recarrega (antes: 5 coleções
  // inteiras rebaixadas a cada busca — causa da lentidão ao abrir/filtrar).
  const supportLoadedRef = useRef(false)
  const supportInFlightRef = useRef(false)
  // [0.0.1116] Guard de corrida + dados stale: só a carga MAIS RECENTE pode alterar o
  // estado (resposta velha de realtime/filtro não sobrescreve dado novo); falha pontual
  // tem 1 retry com backoff curto e, persistindo, NUNCA limpa a lista já exibida.
  const fetchRequestRef = useRef(0)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadSupportData = async () => {
    supportInFlightRef.current = true
    try {
      const [clientsData, sellersData, proposalsData, allocsData] = await Promise.all([
        getClients(),
        getCommercialSellers(),
        getServiceProposals().catch(() => [] as ServiceProposalModel[]),
        getAllocations().catch(() => [] as ProductionAllocationModel[]),
      ])
      if (!mountedRef.current) return
      supportLoadedRef.current = true
      setClients(clientsData)
      setSellers(sellersData)
      setProposalsList(proposalsData)
      setAllocations(allocsData)
    } catch (err) {
      console.error('Erro ao carregar dados de suporte das Ordens de Serviço:', err)
    } finally {
      supportInFlightRef.current = false
    }
  }

  const loadData = async (attempt = 0) => {
    const requestId = ++fetchRequestRef.current
    const isStale = () => !mountedRef.current || requestId !== fetchRequestRef.current
    try {
      const ordersPromise = getServiceOrders({
        status: statusFilter,
        sellerName: sellerFilter !== 'all' ? sellerFilter : undefined,
        startDate: startDateFilter || undefined,
        endDate: endDateFilter || undefined,
        search,
        // [0.0.1180] Carregamento progressivo: lotes seguintes entram na tela sem
        // recarregar tudo (o gate por requestId evita atualização de carga velha).
        onBatch: (batch) => {
          if (isStale() || batch.length === 0) return
          setOrders((prev) => {
            const seen = new Set(prev.map((o) => o.id))
            const fresh = batch.filter((o) => !seen.has(o.id))
            return fresh.length > 0 ? [...prev, ...fresh] : prev
          })
        },
      })
      // [0.0.1182] PERFORMANCE: a tabela NÃO espera os dados de suporte (clientes, vendedores,
      // PS e alocações). Na 1ª carga, a lista de OS é desenhada assim que chega e o suporte
      // carrega em segundo plano (ver loadSupportData).
      const ordersData = await ordersPromise
      if (isStale()) return
      setOrders(ordersData)
      if (!supportLoadedRef.current && !supportInFlightRef.current) {
        void loadSupportData()
      }
    } catch (err) {
      if (isStale()) return
      console.error('Erro ao carregar Ordens de Serviço:', err)
      if (attempt < 1) {
        // 1 retry automático (backoff ~500ms) para absorver falha pontual/429
        await new Promise((resolve) => setTimeout(resolve, 500))
        if (!mountedRef.current || requestId !== fetchRequestRef.current) return
        return loadData(attempt + 1)
      }
      if (supportLoadedRef.current) {
        // Dados stale são melhores que lista vazia: mantém o que já está na tela
        toast({
          title: 'FALHA TEMPORÁRIA AO ATUALIZAR',
          description:
            'EXIBINDO OS DADOS ANTERIORES. A LISTA SERÁ ATUALIZADA NA PRÓXIMA TENTATIVA.',
        })
      } else {
        toast({
          title: 'Erro ao carregar',
          description: 'Não foi possível carregar as ordens de serviço.',
          variant: 'destructive',
        })
      }
    } finally {
      // Só a carga vigente encerra o spinner (retry/carga nova assumem o controle)
      if (requestId === fetchRequestRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    setCurrentPage(1)
  }, [search, statusFilter, sellerFilter, startDateFilter, endDateFilter, viewedFilter])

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

  // [0.0.804] Ordena por visualização (mais recente primeiro) e aplica o filtro "Visualizada"
  const isOrderViewed = (o: ServiceOrderModel) =>
    Boolean((o as { viewed_at?: string | null }).viewed_at)

  const filteredByViewed = useMemo(() => {
    if (viewedFilter === 'all') return orders
    return orders.filter((o) => (viewedFilter === 'viewed' ? isOrderViewed(o) : !isOrderViewed(o)))
  }, [orders, viewedFilter])

  const totalPages = Math.max(1, Math.ceil(filteredByViewed.length / pageSize))
  const paginatedOrders = filteredByViewed.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  )

  const executeSendWhatsApp = async (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
    // [0.0.1252] Destinatário confirmado no SendRecipientModal do reenvio (opcional)
    recipientOverride?: string,
    copyRecipients?: SendExtrasPayload['copyRecipients'],
    // [0.0.1267] Linha extra do HISTÓRICO DE RETIRADA anexada ao fim do corpo
    extraMessageLine?: string,
  ) => {
    // [0.0.1250] GARANTIA: cliente da listagem sem campos de contato (fallback
    // expand?.client de projeção antiga) é recarregado completo antes da mensagem
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === order.client) || order.expand?.client,
      order.client,
    )
    const collaboratorName = user?.name || user?.email?.split('@')[0] || 'MRT Busmar'
    let customTemplate: string | undefined
    // [0.0.1291] dizeres corretos: key 'os_finalizada_notificacao' em /dizeres
    try {
      const docText = await getDocumentTextByKey('os_finalizada_notificacao')
      if (docText?.content) customTemplate = docText.content
    } catch {
      /* intentionally ignored */
    }
    // [0.0.1355] horários de Minha Empresa no corpo da mensagem (pickup/operating)
    try {
      await preloadCompanyPickupHours()
    } catch {
      /* intentionally ignored — builder cai nos textos padrão */
    }
    // [0.0.1291] link público da OS no rodapé da mensagem da LISTAGEM
    let publicLink = ''
    try {
      if (order.id) publicLink = await getOrderPublicUrl(order.id)
    } catch {
      publicLink = ''
    }

    const buildWa = (phone?: string) =>
      buildOrderFinishedWhatsAppUrl(order, client, {
        collaboratorName,
        customTemplate,
        attachedFiles,
        overridePhone: phone,
        extraBodyLine: extraMessageLine,
        publicLink,
        // [0.0.1401] Assinatura textual do colaborador logado no fim do corpo
        signatureText: emailSignatureTextRef.current || undefined,
      })

    const waUrl = buildWa(recipientOverride)

    if (waUrl) {
      window.open(waUrl, '_blank', 'noopener,noreferrer')
      toast({
        title: 'WHATSAPP ABERTO',
        description: 'MENSAGEM DA ORDEM DE SERVIÇO CARREGADA NO WHATSAPP.',
      })
      // [0.0.1252] Cópias: um wa.me por pessoa marcada, com a MESMA mensagem
      for (const c of copyRecipients || []) {
        const copyNumber = normalizeWaNumber(c.whatsapp || '')
        if (!copyNumber || copyNumber === normalizeWaNumber(recipientOverride || '')) continue
        const copyUrl = buildWa(copyNumber)
        if (copyUrl) window.open(copyUrl, '_blank', 'noopener,noreferrer')
      }
    }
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

    // [0.0.1252] Mesma regra do cadastro: havendo MAIS DE 1 contato elegível no
    // canal (contato principal + cards 3/4/5), abre o SendRecipientModal para o
    // usuário escolher a pessoa antes de disparar; com 1 ou nenhum, envia direto.
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === order.client) || order.expand?.client,
      order.client,
    )
    const options = collectClientRecipients(client)
    const channelOptions =
      channel === 'whatsapp'
        ? options.filter((o) => o.whatsapp || o.phone)
        : options.filter((o) => o.email)

    if (channelOptions.length > 1) {
      setResendDocTarget({ order, channel, attachments: finalAttachments })
      setResendDocOptions(options)
      setResendDocDefaultPhone(
        channel === 'whatsapp'
          ? client?.purchase_whatsapp ||
              client?.finance_whatsapp ||
              client?.whatsapp ||
              client?.purchase_phone ||
              client?.phone ||
              ''
          : '',
      )
      setResendDocDefaultEmail(
        channel === 'email'
          ? client?.purchase_email ||
              client?.finance_email ||
              client?.invoice_email ||
              client?.email ||
              ''
          : '',
      )
      setResendDocModalOpen(true)
      return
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

  // [0.0.1252] onSend do SendRecipientModal do REENVIO pela LISTAGEM: dispara com
  // o destinatário confirmado (e cópias marcadas).
  const handleResendDocSend = async (
    channel: SendChannel,
    recipient: string,
    extras?: SendExtrasPayload,
  ) => {
    const target = resendDocTarget
    if (!target) return
    const { order, attachments } = target

    // [0.0.1267] HISTÓRICO DE RETIRADA marcado no reenvio: gera e baixa o PDF
    // dedicado (anexo prático — mesmo padrão do cadastro da OS) e injeta a linha
    // do bloco na mensagem base (mesmo texto de composeFinalMessage/sendPayloads).
    const includeWithdrawalHistory = extras?.includeWithdrawalHistory === true
    const withdrawalRows = includeWithdrawalHistory ? collectOrderWithdrawalRows(order) : []
    const withdrawalHistoryLine = includeWithdrawalHistory
      ? channel === 'whatsapp'
        ? '*HISTÓRICO DE RETIRADA:* segue em anexo o histórico de retiradas de mercadorias desta OS (PDF).'
        : 'HISTÓRICO DE RETIRADA: segue em anexo o histórico de retiradas de mercadorias desta OS (PDF).'
      : ''
    // [0.0.1276] WhatsApp já entregou mensagem+PDF juntos via Web Share? Não abre
    // o wa.me duplicado depois. Declarado ANTES de qualquer uso (TDZ).
    let whatsappShared = false

    if (includeWithdrawalHistory && withdrawalRows.length > 0) {
      try {
        const clientForPdf =
          clients.find((c) => c.id === order.client) || order.expand?.client || null
        const companyProfile = await getCompanyProfile().catch(() => null)
        const built = await buildOrderWithdrawalHistoryPdf(
          order,
          withdrawalRows,
          clientForPdf,
          companyProfile,
          formatOrderOfficialNumber(order.number, order.order_seq, order.order_year),
        )
        // [0.0.1275] PDF sai JUNTO à MESMA ação do envio — nada de download separado.
        // WhatsApp tenta Web Share nível 2 (texto + PDF na mesma folha); e-mail
        // mantém o canal com o texto e baixa o PDF (com aviso) para anexo manual.
        if (channel === 'whatsapp') {
          const result = await deliverWithdrawalHistoryWhatsApp(
            built.bytes,
            built.filename,
            withdrawalHistoryLine,
            '', // recipient resolvido dentro de executeSendWhatsApp
          )
          // [0.0.1418] download do PDF pode ter sido bloqueado — aviso honesto
          const pdfDownloaded = result.pdfDownloaded !== false
          if (result.delivery === 'shared') {
            toast({
              title: 'HISTÓRICO DE RETIRADA ENVIADO',
              description: 'MENSAGEM E PDF SAIRAM JUNTOS (WEB SHARE).',
            })
            setResendDocTarget(null)
            whatsappShared = true
            return
          }
          // Sem Web Share (ex.: desktop): PDF baixado + canal normal com o texto
          // (wa.me completo com a linha do histórico, aberto pelo
          // executeSendWhatsApp abaixo) — nunca em silêncio.
          toast({
            title: 'ANEXO NÃO SUPORTADO NESTE NAVEGADOR',
            description: pdfDownloaded
              ? 'O PDF DO HISTÓRICO FOI BAIXADO PARA ANEXO MANUAL. A MENSAGEM FOI ABERTA NO WHATSAPP SEM O ARQUIVO.'
              : 'O NAVEGADOR NÃO LIBEROU O DOWNLOAD DO PDF — USE O BOTÃO "BAIXAR PDF DO HISTÓRICO".',
            variant: 'destructive',
            action: pdfDownloaded ? undefined : (
              <ToastAction
                altText="Baixar PDF do histórico"
                onClick={() => {
                  downloadWithdrawalHistoryPdfBytes(built.bytes, built.filename)
                }}
              >
                Baixar PDF do histórico
              </ToastAction>
            ),
          })
        } else {
          const emailResult = await deliverWithdrawalHistoryEmail(
            built.bytes,
            built.filename,
            '',
            '',
            '',
          )
          toast({
            title: 'ANEXO NÃO SUPORTADO EM E-MAIL',
            description:
              emailResult.pdfDownloaded === false
                ? 'O NAVEGADOR NÃO LIBEROU O DOWNLOAD DO PDF — USE O BOTÃO "BAIXAR PDF DO HISTÓRICO".'
                : 'O PDF DO HISTÓRICO FOI BAIXADO — ANEXE-O AO E-MAIL ABERTO.',
            variant: 'destructive',
            action:
              emailResult.pdfDownloaded === false ? (
                <ToastAction
                  altText="Baixar PDF do histórico"
                  onClick={() => {
                    downloadWithdrawalHistoryPdfBytes(built.bytes, built.filename)
                  }}
                >
                  Baixar PDF do histórico
                </ToastAction>
              ) : undefined,
          })
        }
      } catch (err: any) {
        console.error('Erro ao gerar PDF do histórico de retirada:', err)
        toast({
          title: 'ERRO AO GERAR PDF DO HISTÓRICO',
          description: err?.message || 'NÃO FOI POSSÍVEL GERAR O PDF DO HISTÓRICO DE RETIRADA.',
          variant: 'destructive',
        })
        setResendDocTarget(null)
        return
      }
    }

    // Mensagem base com a linha do histórico (reenvio: WhatsApp/e-mail por OS concluída)
    const messageOverride = withdrawalHistoryLine
      ? ({ [channel]: withdrawalHistoryLine } as const)
      : null

    if (channel === 'whatsapp') {
      // [0.0.1275] Quando o Web Share já entregou mensagem+PDF juntos, não abre
      // o wa.me de novo (evita mensagem duplicada).
      if (whatsappShared) return
      await executeSendWhatsApp(
        order,
        attachments,
        recipient,
        extras?.copyRecipients,
        messageOverride?.whatsapp,
      )
    } else {
      const ccList = (extras?.copyRecipients || [])
        .map((c) => (c.email || '').trim())
        .filter(Boolean)
        .filter((e) => e.toLowerCase() !== recipient.toLowerCase())
      const preferred = getPreferredEmailClient()
      if (preferred) {
        await dispatchEmailWithClient(
          preferred,
          order,
          attachments,
          recipient,
          ccList,
          withdrawalHistoryLine || undefined,
        )
      } else {
        ;(window as any).__mrt_pending_extra_message_line = withdrawalHistoryLine || undefined
        setPendingEmailOrder(order)
        setPendingEmailAttachments(attachments)
        setPendingEmailRecipient(recipient)
        setPendingEmailCcList(ccList)
        setEmailChoiceModalOpen(true)
      }
    }

    // [0.0.1299] Ajuste 3: INCLUIR LINK PÚBLICO marcado no reenvio da listagem —
    // grava o histórico com canal, destinatário e o link público da OS (mesmo
    // padrão recordOrderHistory do cartão MATERIAL FINALIZADO em /envios).
    if (extras?.includePublicLink === true) {
      try {
        await recordOrderHistory({
          order_id: order.id,
          usuario: user?.name || user?.email || 'Equipe MRT Busmar',
          acao: channel === 'whatsapp' ? 'ENVIO DA OS POR WHATSAPP' : 'ENVIO DA OS POR E-MAIL',
          detalhe: `OS ENVIADA AO DESTINATÁRIO ${recipient} INCLUINDO O LINK PÚBLICO DA OS.`,
        })
      } catch (histLinkErr) {
        console.warn('Erro ao gravar histórico do reenvio com link público:', histLinkErr)
      }
    }
    setResendDocTarget(null)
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
      // [0.0.976] apagar a OS apaga também a DISTRIBUIÇÃO DE PRODUÇÃO vinculada
      await deleteServiceOrder(orderToDelete.id, {
        deletedBy: user?.name || user?.email || 'Usuário',
      })
      toast({
        title: 'ORDEM EXCLUÍDA',
        description: allocations.some((a) => String(a.service_order) === orderToDelete.id)
          ? 'A ORDEM DE SERVIÇO E A DISTRIBUIÇÃO DE PRODUÇÃO VINCULADA FORAM REMOVIDAS COM SUCESSO.'
          : 'A ORDEM DE SERVIÇO FOI REMOVIDA COM SUCESSO.',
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
      case 'retrabalho':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
            <RotateCw className="h-3 w-3" /> Retrabalho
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

    // [0.0.892] Cabeçalho de continuação (páginas 2+) via @page margin boxes
    // (logo DATA URI) — desenhado PELO NAVEGADOR na margem das folhas 2+,
    // SUPRIMIDO na folha 1 (sem duplicar/sobrepor o cabeçalho do fluxo).
    // Nada é instalado no fluxo (sem fixed, sem thead, sem break-forçado):
    // paginação natural — 1 item = 1 folha, itens começam na folha 1.
    // Instalado na sessão de impressão, removido 1s após o afterprint.
    installOrderPrintPageRule({ orderLabel: officialNum })
    const cleanup = () => {
      uninstallOrderPrintPageRule()
    }

    setTimeout(() => {
      try {
        window.print()
      } finally {
        setTimeout(() => {
          document.title = originalTitle
          cleanup()
        }, 1000)
      }
      if (!hidePrices) {
        setTimeout(() => {
          setPostPrintDialogOpen(true)
        }, 300)
      }
    }, 250)
  }

  const dispatchEmailWithClient = async (
    clientOption: EmailClientOption,
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
    // [0.0.1252] Destinatário confirmado no SendRecipientModal do reenvio (opcional)
    recipientOverride?: string,
    ccList?: string[],
    // [0.0.1267] Linha extra do HISTÓRICO DE RETIRADA anexada ao fim do corpo
    extraMessageLine?: string,
  ) => {
    // [0.0.1250] GARANTIA de contatos completos (ver executeSendWhatsApp)
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === order.client) || order.expand?.client,
      order.client,
    )
    const collaboratorName = user?.name || user?.email?.split('@')[0] || 'MRT Busmar'
    let customTemplate: string | undefined
    try {
      const docText = (window as any).__mrt_list_os_doc_template
      if (docText) customTemplate = docText
    } catch {
      /* intentionally ignored */
    }

    const mailtoUrl = await buildOrderFinishedMailtoUrl(
      order,
      client,
      collaboratorName,
      customTemplate,
      attachedFiles,
      extraMessageLine,
      (window as any).__mrt_list_os_public_link || '',
      // [0.0.1401] Assinatura textual do colaborador logado no fim do corpo
      emailSignatureTextRef.current || undefined,
    )

    if (!mailtoUrl) return
    const urlObj = new URL(mailtoUrl)
    const subject = urlObj.searchParams.get('subject') || ''
    const body = (urlObj.searchParams.get('body') || '').replace(/\*/g, '')
    // [0.0.1407] O mailto volta a abrir SEMPRE com o corpo completo (texto +
    // link público + assinatura). [0.0.1408] O HTML rico (logo + QR Code) volta
    // como cópia OPCIONAL — gerado a partir do MESMO corpo completo do mailto
    // (texto + link + assinatura), sem corpo vazio e sem perder o link. Quando a
    // cópia não é permitida pelo navegador, o toast traz o botão "COPIAR COM
    // LOGO" para o usuário escolher colar o HTML rico por cima (Ctrl+V).
    const targetEmail = (recipientOverride || '').trim() || urlObj.pathname
    const ccSuffix =
      ccList && ccList.length
        ? `,${ccList.filter((e) => e.toLowerCase() !== targetEmail.toLowerCase()).join(',')}`
        : ''
    const { copySignatureEmailHtml } = await import('@/lib/emailSignature')
    let richCopied = false
    try {
      richCopied = await copySignatureEmailHtml(body, user)
    } catch {
      richCopied = false
    }
    toast({
      title: 'E-mail preparado',
      description: richCopied
        ? 'Abrindo cliente de e-mail com o corpo completo. Se quiser a versão com LOGO e QR CODE, cole (Ctrl+V) no campo da mensagem.'
        : 'Abrindo cliente de e-mail com o corpo completo (texto + link + assinatura).',
      action: richCopied ? undefined : (
        <ToastAction
          altText="Copiar versão com logo e QR Code"
          onClick={() => {
            void copySignatureEmailHtml(body, user)
          }}
        >
          Copiar com logo
        </ToastAction>
      ),
    })
    openEmailComposer(clientOption, `${targetEmail}${ccSuffix}`, subject, body)
  }

  const executeSendEmail = async (
    order: ServiceOrderModel,
    attachedFiles?: ProposalAttachmentItem[],
    // [0.0.1252] Destinatário confirmado no SendRecipientModal do reenvio (opcional)
    recipientOverride?: string,
    ccList?: string[],
  ) => {
    // [0.0.1250] GARANTIA de contatos completos (ver executeSendWhatsApp)
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === order.client) || order.expand?.client,
      order.client,
    )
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
      // [0.0.1291] dizeres corretos: key 'os_finalizada_notificacao' em /dizeres
      const docText = await getDocumentTextByKey('os_finalizada_notificacao')
      if (docText?.content) {
        ;(window as any).__mrt_list_os_doc_template = docText.content
      }
    } catch {
      /* intentionally ignored */
    }
    // [0.0.1355] horários de Minha Empresa no corpo do e-mail (pickup/operating)
    try {
      await preloadCompanyPickupHours()
    } catch {
      /* intentionally ignored — builder cai nos textos padrão */
    }
    // [0.0.1291] link público da OS injetado no rodapé do corpo do e-mail
    try {
      ;(window as any).__mrt_list_os_public_link = order.id ? await getOrderPublicUrl(order.id) : ''
    } catch {
      ;(window as any).__mrt_list_os_public_link = ''
    }

    const preferred = getPreferredEmailClient()
    if (preferred) {
      await dispatchEmailWithClient(preferred, order, attachedFiles, recipientOverride, ccList)
    } else {
      setPendingEmailOrder(order)
      setPendingEmailAttachments(attachedFiles || [])
      setPendingEmailRecipient(recipientOverride || '')
      setPendingEmailCcList(ccList || [])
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

  // Modal de importação em lote de ordens de serviço
  const orderImportColumns: ImportColumnDefinition[] = [
    {
      key: 'client_name',
      label: 'CLIENTE (NOME EXATO DO CADASTRO)',
      required: true,
      example: 'INDÚSTRIA E COMÉRCIO SILVA LTDA',
    },
    {
      key: 'issue_date',
      label: 'DATA EMISSÃO (DD/MM/AAAA)',
      example: '12/11/2026',
      validate: (v) => {
        if (v.trim() && !parseFlexibleDateToISO(v)) return 'DATA INVÁLIDA (USE DD/MM/AAAA)'
        return null
      },
    },
    { key: 'service_type', label: 'TIPO DE SERVIÇO', example: 'CORTE' },
    {
      key: 'item_name',
      label: 'ITEM / SERVIÇO',
      required: true,
      example: 'CORTE CHAPA 250X120',
    },
    { key: 'quantity', label: 'QUANTIDADE', required: true, example: '10' },
    { key: 'unit_price', label: 'VALOR UNITÁRIO (R$)', example: '125,50' },
    { key: 'payment_term', label: 'CONDIÇÃO DE PAGAMENTO', example: 'À VISTA INTEGRAL' },
    { key: 'order_responsible', label: 'RESPONSÁVEL COMERCIAL', example: 'JOAO DA SILVA' },
  ]

  const handleBatchImportOrders = async (rows: Record<string, string>[]) => {
    let imported = 0
    let failed = 0
    const errors: string[] = []

    for (const r of rows) {
      try {
        const clientName = (r.client_name || '').trim().toUpperCase()
        if (!clientName) throw new Error('INFORME O CLIENTE')
        const client = clients.find((c) => (c.name || '').trim().toUpperCase() === clientName)
        if (!client) {
          throw new Error(`CLIENTE "${clientName}" NÃO ENCONTRADO NO CADASTRO`)
        }

        const quantity = parseCurrencyInput(r.quantity)
        if (quantity <= 0) throw new Error('QUANTIDADE DEVE SER MAIOR QUE ZERO')

        const unitPrice = parseCurrencyInput(r.unit_price)
        const issueDateISO =
          parseFlexibleDateToISO(r.issue_date) || new Date().toISOString().slice(0, 10)
        // 0.0.760: default de importação também gravado como 'À VISTA INTEGRAL'
        const paymentTerm = (r.payment_term || '').trim().toUpperCase() || 'À VISTA INTEGRAL'

        const item = {
          name: (r.item_name || 'ITEM IMPORTADO').trim().toUpperCase(),
          quantity,
          unitPrice,
          subtotal: quantity * unitPrice,
          serviceTypes: r.service_type ? [r.service_type.trim().toUpperCase()] : [],
        }
        const total = item.subtotal

        await createServiceOrder({
          client: client.id,
          issue_date: issueDateISO,
          service_type: (r.service_type || '').trim().toUpperCase(),
          payment_term: paymentTerm,
          payment_modality: isCashOrDividedCash(paymentTerm) ? 'A VISTA' : undefined,
          order_responsible: (r.order_responsible || '').trim().toUpperCase(),
          responsible: (r.order_responsible || '').trim().toUpperCase(),
          status: 'EM PRODUÇÃO',
          description: item.name,
          items: [item],
          total,
        } as any)
        imported++
      } catch (err: any) {
        failed++
        errors.push(
          `LINHA "${r.client_name || r.item_name || '?'}": ${err?.message || 'FALHA AO GRAVAR'}`,
        )
      }
    }

    return { imported, failed, errors }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Topo — Cabeçalho Azul Oficial MRT Busmar #2070A0 (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              Operacional & Fábrica
            </span>
            <span className="text-[11px] text-white/80 font-semibold uppercase">
              Corte a Laser, Plasma e Dobra CNC
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase">
            Ordem de serviço
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl">
            Acompanhe a produção de peças e serviços, consulte status operacionais e notifique a
            conclusão diretamente ao WhatsApp do cliente.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(isAdmin || canExport) && (
            <ExportDataButton
              headerAction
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

          {(isAdmin || canAdd) && (
            <ImportDataModal
              title="IMPORTAÇÃO DE ORDENS DE SERVIÇO"
              headerAction
              templateFilename="MODELO_IMPORTACAO_ORDENS_SERVICO"
              columns={orderImportColumns}
              onImport={handleBatchImportOrders}
              onSuccess={loadData}
              buttonTooltip="IMPORTAR ORDENS DE SERVIÇO (CSV / EXCEL)"
            />
          )}

          {canAdd && (
            <Button
              onClick={() => navigate('/ordens-servico/novo')}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              <Plus className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
              <span style={{ color: '#FFFFFF' }}>NOVA ORDEM DE SERVIÇO</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros e Busca — Estilizada no Azul Oficial #2070A0 padrão Relatório Financeiro (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 overflow-hidden flex flex-col gap-2.5">
        {/* Cabeçalho do Painel de Filtros (Sempre Visível com Botão Minimizar / Maximizar) */}
        <div className="flex items-center justify-between gap-3 pb-1 border-b border-white/20">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-white" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              FILTROS E PESQUISA
            </span>
            {(statusFilter !== 'all' ||
              viewedFilter !== 'all' ||
              sellerFilter !== 'all' ||
              startDateFilter ||
              endDateFilter ||
              search) && (
              <span className="text-[10px] font-mono font-bold bg-white/20 text-white px-2 py-0.5 rounded-full uppercase border border-white/30">
                FILTRO ATIVO
              </span>
            )}

            {/* [0.0.840] Exportar PDF / Imprimir a lista FILTRADA atual */}
            {canExport && (
              <button
                type="button"
                onClick={handleExportFilteredListPdf}
                className="h-7 w-7 rounded-lg bg-white/15 hover:bg-white/30 border border-white/25 flex items-center justify-center transition-colors shrink-0"
                title="EXPORTAR PDF DA LISTA FILTRADA"
                aria-label="Exportar PDF da lista filtrada"
              >
                <FileDown className="h-3.5 w-3.5 text-white" />
              </button>
            )}
            {canExport && (
              <button
                type="button"
                onClick={handlePrintFilteredList}
                className="h-7 w-7 rounded-lg bg-white/15 hover:bg-white/30 border border-white/25 flex items-center justify-center transition-colors shrink-0"
                title="IMPRIMIR LISTA FILTRADA"
                aria-label="Imprimir lista filtrada"
              >
                <Printer className="h-3.5 w-3.5 text-white" />
              </button>
            )}
          </div>
        </div>

        {/* [0.0.1304] Conteúdo dos filtros SEMPRE VISÍVEL (fora do controle de minimizar) */}
        <div className="flex flex-col gap-3 pt-1">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            {/* 1. BUSCA COMPLETA E MULTI-TERMO (Lado esquerdo - primeiro elemento) */}
            <div className="flex-1 min-w-[240px] flex items-center gap-2 bg-white/10 dark:bg-black/20 px-3 py-2 rounded-xl border border-white/20 backdrop-blur-xs">
              <Search className="h-4 w-4 text-white/80 shrink-0" />
              <Input
                type="text"
                placeholder="BUSCA COMPLETA: CLIENTE, PRODUTO, TEL, VALOR, SOLICITANTE, OC, NF..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm bg-transparent min-w-0 text-white placeholder:text-white/60 uppercase"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-xs font-bold text-amber-200 hover:text-white uppercase"
                >
                  LIMPAR
                </button>
              )}
            </div>

            {/* 2. STATUS DA OS */}
            <div className="w-full lg:w-56 shrink-0">
              <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
                <SelectTrigger
                  data-header-filter="true"
                  className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs font-semibold uppercase"
                >
                  <SelectValue placeholder="TODOS OS STATUS DA OS" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#D6E3EE] dark:border-[#203144]">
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
                  <SelectItem value="retrabalho" className="text-xs font-semibold uppercase">
                    RETRABALHO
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

            {/* 2.1. VISUALIZADA PELO CLIENTE (rastreamento do link público — 0.0.804) */}
            <div className="w-full lg:w-48 shrink-0">
              <Select
                value={viewedFilter}
                onValueChange={(v: any) => setViewedFilter(v as 'all' | 'viewed' | 'not_viewed')}
              >
                <SelectTrigger
                  data-header-filter="true"
                  className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs font-semibold uppercase"
                >
                  <SelectValue placeholder="VISUALIZAÇÃO" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#D6E3EE] dark:border-[#203144]">
                  <SelectItem value="all" className="text-xs font-semibold uppercase">
                    VISUALIZAÇÃO: TODAS
                  </SelectItem>
                  <SelectItem value="viewed" className="text-xs font-semibold uppercase">
                    VISUALIZADA PELO CLIENTE
                  </SelectItem>
                  <SelectItem value="not_viewed" className="text-xs font-semibold uppercase">
                    NÃO VISUALIZADA
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 3. VENDEDOR / RESPONSÁVEL DO COMERCIAL */}
            <div className="w-full lg:w-56 shrink-0">
              <Select value={sellerFilter} onValueChange={setSellerFilter}>
                <SelectTrigger
                  data-header-filter="true"
                  className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs font-semibold uppercase truncate"
                >
                  <SelectValue placeholder="TODOS OS VENDEDORES" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#D6E3EE] dark:border-[#203144] max-h-60">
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

            {/* 4. FILTRO POR DATA E PERÍODO */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white/10 dark:bg-black/20 p-1.5 rounded-xl border border-white/20 shrink-0">
              <div className="flex items-center gap-1 px-1.5 text-white shrink-0">
                <Calendar className="h-4 w-4" />
                <span className="text-[11px] font-bold uppercase tracking-wider hidden xl:inline">
                  PERÍODO:
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                <span className="text-[10px] font-bold text-white/80 uppercase shrink-0">DE</span>
                <Input
                  type="date"
                  value={startDateFilter}
                  onChange={(e) => setStartDateFilter(e.target.value)}
                  title="DATA INICIAL DO PERÍODO"
                  className="h-8 px-2 rounded-lg border-0 bg-transparent text-xs text-white uppercase font-mono focus-visible:ring-0"
                />
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                <span className="text-[10px] font-bold text-white/80 uppercase shrink-0">ATÉ</span>
                <Input
                  type="date"
                  value={endDateFilter}
                  onChange={(e) => setEndDateFilter(e.target.value)}
                  title="DATA FINAL DO PERÍODO"
                  className="h-8 px-2 rounded-lg border-0 bg-transparent text-xs text-white uppercase font-mono focus-visible:ring-0"
                />
              </div>

              {(startDateFilter || endDateFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDateFilter('')
                    setEndDateFilter('')
                  }}
                  className="h-8 px-2.5 rounded-lg text-[10px] font-bold text-amber-200 hover:text-white transition-colors uppercase flex items-center gap-1 shrink-0"
                  title="LIMPAR PERÍODO DE DATAS"
                >
                  <X className="h-3 w-3" />
                  LIMPAR
                </button>
              )}
            </div>
          </div>

          {/* Indicador de Filtro de Período Ativo */}
          {(startDateFilter || endDateFilter) && (
            <div className="flex items-center justify-between px-3 py-1.5 bg-white/10 rounded-xl border border-white/20 text-[11px] text-white">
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
                className="text-[10px] font-bold text-amber-200 hover:text-white hover:underline uppercase"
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
                {/* [0.0.1304] Cabeçalho do Bloco agora é BOTÃO de alternar (abre/fecha o quadro inteiro).
                      Período e navegação: os controles ficam DENTRO do conteúdo (só aparecem abertos);
                      fechado, o quadro mostra só o cabeçalho — padrão dos cards colapsáveis de /envios. */}
                <button
                  type="button"
                  onClick={() => setSalesTotalsOpen((v) => !v)}
                  aria-expanded={salesTotalsOpen}
                  title={
                    salesTotalsOpen ? 'MINIMIZAR TOTAL DE VENDAS' : 'MAXIMIZAR TOTAL DE VENDAS'
                  }
                  className="w-full text-left flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-[#2070A0]/15 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2070A0]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#2070A0] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        {/* Style inline: as regras !important de main.css p/ cabeçalhos azuis forçam h3/p/span a branco */}
                        <h3
                          className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#2070A0]"
                          style={{ color: '#2070A0' }}
                        >
                          TOTAL DE VENDAS
                        </h3>
                        <span
                          className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#2070A0]/10 text-[#2070A0] font-bold uppercase"
                          style={{ color: '#2070A0' }}
                        >
                          {periodLabel}
                        </span>
                      </div>
                      <p
                        className="text-[10px] text-[#5A6D80] uppercase mt-0.5"
                        style={{ color: '#5A6D80' }}
                      >
                        TOTAIS CALCULADOS CONFORME A BUSCA E FILTROS ATIVOS NA LISTA
                      </p>
                    </div>
                  </div>
                  {/* [0.0.1304] Indicador de aberto/fechado no cabeçalho (padrão /envios) */}
                  <span
                    aria-hidden="true"
                    className="hidden lg:flex p-1.5 rounded-lg text-[#5A6D80] shrink-0"
                    style={{ color: '#5A6D80' }}
                  >
                    {salesTotalsOpen ? (
                      <ChevronUp className="h-5 w-5" />
                    ) : (
                      <ChevronDown className="h-5 w-5" />
                    )}
                  </span>

                  {/* Controles de Período e Navegação — não propagam o clique p/ o toggle */}
                  <div
                    className="flex flex-wrap items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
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
                </button>

                {/* [0.0.1304] Conteúdo do quadro — só quando ABERTO (nasce minimizado) */}
                {salesTotalsOpen && (
                  <>
                    {/* Conteúdo: Total de Todos (Destaque) e Totais por Vendedor */}
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
                      {/* Card Destaque: VENDA DE TODOS (Total Geral do Período) */}
                      <div className="md:col-span-1 bg-white rounded-xl border-2 border-[#2070A0] p-3 shadow-xs flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-[#2070A0]">
                            <span
                              className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5"
                              style={{ color: '#2070A0' }}
                            >
                              <Users className="h-3.5 w-3.5" />
                              TOTAL DE TODOS
                            </span>
                            <span
                              className="text-[10px] font-mono font-bold bg-[#2070A0]/10 px-1.5 py-0.5 rounded text-[#2070A0]"
                              style={{ color: '#2070A0' }}
                            >
                              {periodRangeOrders.length} OS
                            </span>
                          </div>
                          <div
                            className="mt-2 text-xl sm:text-2xl font-black font-mono text-[#2070A0] tracking-tight"
                            style={{ color: '#2070A0' }}
                          >
                            {formatBRL(salesGrandTotal)}
                          </div>
                        </div>
                        <div
                          className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] uppercase"
                          style={{ color: '#6E7A68' }}
                        >
                          <span>VENDAS CONSOLIDADAS</span>
                          <span className="font-bold" style={{ color: '#22301E' }}>
                            {salesTotalsBySeller.length} VENDEDOR(ES)
                          </span>
                        </div>
                      </div>

                      {/* Lista / Cards de Totais Por Vendedor */}
                      <div className="md:col-span-3 bg-white rounded-xl border border-[#2070A0]/20 p-3 shadow-xs">
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5"
                            style={{ color: '#22301E' }}
                          >
                            <UserCheck className="h-3.5 w-3.5" style={{ color: '#2070A0' }} />
                            TOTAL POR VENDEDOR NO PERÍODO
                          </span>
                          <span
                            className="text-[10px] font-bold uppercase"
                            style={{ color: '#9AA8B5' }}
                          >
                            ORDENADO POR VALOR
                          </span>
                        </div>

                        {salesTotalsBySeller.length === 0 ? (
                          <div
                            className="py-4 text-center text-xs uppercase font-semibold"
                            style={{ color: '#9AA8B5' }}
                          >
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
                  </>
                )}
              </div>
            )}
        </div>
      </div>

      {/* Lista / Tabela */}
      <div className="bg-white dark:bg-[#141E2B] rounded-3xl border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0]">
              Carregando ordens de serviço...
            </p>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileCheck2 className="h-10 w-10 text-[#2070A0] opacity-60 mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-white">
              Nenhuma ordem de serviço encontrada
            </h3>
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] max-w-sm mx-auto mt-1 mb-4">
              Crie ordens de serviço para iniciar a produção de corte a laser, plasma e dobra de
              chapas industriais.
            </p>
            {canAdd && (
              <Button
                onClick={() => navigate('/ordens-servico/novo')}
                className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white text-xs font-semibold"
              >
                + Gerar Primeira Ordem de Serviço
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs table-auto">
              <thead>
                <tr className="bg-[#2070A0] text-white font-bold tracking-wider text-[11px] uppercase">
                  <th className="py-3 px-3 font-semibold uppercase whitespace-nowrap w-[110px]">
                    N.º DA OS
                  </th>
                  <th className="py-3 px-2 font-semibold uppercase whitespace-nowrap w-[110px]">
                    N.º DA PROPOSTA
                  </th>
                  <th className="py-3 px-3 font-semibold uppercase min-w-[160px]">CLIENTE</th>
                  <th className="py-3 px-2 font-semibold uppercase whitespace-nowrap w-[90px]">
                    DATA
                  </th>
                  <th
                    className="py-3 px-2 font-semibold uppercase whitespace-nowrap w-[140px]"
                    title="STATUS OPERACIONAL E CONDIÇÃO DE FATURAMENTO"
                  >
                    STATUS / FATURAMENTO
                  </th>
                  <th className="py-3 px-2 font-semibold uppercase whitespace-nowrap w-[160px]">
                    UNIDADE DE EXECUÇÃO
                  </th>
                  {canViewValues && (
                    <th className="py-3 px-2 font-semibold text-right uppercase whitespace-nowrap w-[95px]">
                      VALOR
                    </th>
                  )}
                  <th className="py-3 px-3 font-semibold text-right uppercase whitespace-nowrap w-[115px]">
                    AÇÕES
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {paginatedOrders.map((ord) => {
                  const offOrdFormatted = formatOrderOfficialNumber(
                    ord.number,
                    ord.order_seq,
                    ord.order_year,
                  )

                  return (
                    <tr
                      key={ord.id}
                      onClick={() => navigate(`/ordens-servico/${ord.id}`)}
                      className="hover:bg-[#F9FCF8] transition-colors cursor-pointer"
                    >
                      {/* 1. Nº da OS (padronizado no formato do PS nº: rótulo + número) */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className="os-num-badge font-mono font-bold text-xs text-[#2070A0] bg-[#2070A0]/10 px-2 py-0.5 rounded-md border border-[#2070A0]/30 inline-block uppercase"
                          title={`ORDEM DE SERVIÇO: ${offOrdFormatted}`}
                        >
                          {offOrdFormatted}
                        </span>
                      </td>

                      {/* 1.1 Coluna N.º DA PROPOSTA de origem (referência cruzada) */}
                      <td
                        className="py-2.5 px-2 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(() => {
                          const offOrdNum = offOrdFormatted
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
                            const offPNum = formatProposalOfficialNumber(
                              matchedProp.number,
                              matchedProp.proposal_seq,
                              matchedProp.proposal_year,
                            )
                            return (
                              <Link
                                to={`/propostas/${matchedProp.id}`}
                                className="font-mono font-bold text-xs text-[#245D9E] bg-[#EFF5FC] hover:bg-[#DCE9F8] px-2 py-0.5 rounded-md border border-[#BFD9F5] transition-colors inline-flex items-center gap-1 uppercase"
                                title={`Abrir Proposta Comercial ${offPNum}`}
                              >
                                <span>{offPNum.toUpperCase()}</span>
                              </Link>
                            )
                          }

                          // Se a OS apenas guarda a string ref_proposal_number
                          if (refProp) {
                            const formattedRefProp = formatProposalOfficialNumber(refProp)
                            return (
                              <span
                                className="font-mono font-bold text-xs text-[#245D9E] bg-[#EFF5FC] px-2 py-0.5 rounded-md border border-[#BFD9F5] uppercase"
                                title="Número da Proposta vinculada"
                              >
                                {formattedRefProp.toUpperCase()}
                              </span>
                            )
                          }

                          return <span className="text-[#6E7A68] font-mono text-xs">—</span>
                        })()}

                        {/* NF nº X (azul) quando a OS tem NF no contas a receber — embaixo do PS nº */}
                        {(() => {
                          const offOrdNumLower = offOrdFormatted.toLowerCase()
                          const rawOrdNumLower = (ord.number || '').trim().toLowerCase()
                          const nfs =
                            invoiceNumbersByOrder[ord.id] ||
                            invoiceNumbersByOrder[offOrdNumLower] ||
                            invoiceNumbersByOrder[rawOrdNumLower] ||
                            []
                          if (nfs.length === 0) return null
                          const nfConfirm =
                            nfConfirmedByOrder[ord.id] ||
                            nfConfirmedByOrder[offOrdNumLower] ||
                            nfConfirmedByOrder[rawOrdNumLower] ||
                            null
                          return (
                            <div className="mt-1 flex flex-col gap-0.5">
                              {nfs.map((nf) => (
                                <span
                                  key={nf}
                                  className="font-mono font-bold text-[10px] text-[#2070A0] dark:text-[#7FC0E0] uppercase whitespace-nowrap"
                                  title={`NOTA FISCAL Nº ${nf} (CONTAS A RECEBER DESTA OS)`}
                                >
                                  NF Nº {nf}
                                  {nfConfirm && (
                                    <span
                                      className="ml-1 text-emerald-600 dark:text-emerald-400"
                                      title={`NF RECEBIDA — CONFIRMADA EM ${formatDateTime2Digits(nfConfirm.at)}${nfConfirm.by ? ` POR ${nfConfirm.by.toUpperCase()}` : ''}`}
                                    >
                                      ✔
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )
                        })()}
                      </td>

                      {/* 2. Cliente com truncate e tooltip */}
                      <td className="py-2.5 px-3 max-w-[220px]">
                        {(() => {
                          // [0.0.1116] Fallback: o expand projetado pode não vir (falha
                          // pontual) — usa o cadastro já em memória e o client_name da
                          // própria OS antes de marcar "CLIENTE NÃO INFORMADO".
                          const ordClient =
                            ord.expand?.client || clients.find((c) => c.id === ord.client) || null
                          if (!ordClient) {
                            return (
                              <span
                                className="font-medium text-xs text-[#6E7A68] dark:text-[#CBD5E1] uppercase truncate block"
                                title={ord.client_name || 'CLIENTE NÃO INFORMADO'}
                              >
                                {(ord.client_name || 'CLIENTE NÃO INFORMADO').toUpperCase()}
                              </span>
                            )
                          }
                          return (
                            <>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Link
                                  to={`/clientes/${ordClient.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1 rounded-md text-[#2070A0] hover:text-[#185B84] hover:bg-[#2070A0]/10 transition-colors shrink-0"
                                  title={`ABRIR FICHA DO CLIENTE ${ordClient.name.toUpperCase()}`}
                                  aria-label={`Abrir ficha do cliente ${ordClient.name}`}
                                >
                                  <Building className="h-3.5 w-3.5" />
                                </Link>
                                <span
                                  className="font-bold text-xs text-[#22301E] dark:text-[#E1EAF2] truncate uppercase block"
                                  title={ordClient.name.toUpperCase()}
                                >
                                  {ordClient.name.toUpperCase()}
                                </span>
                              </div>
                              {/* [0.0.1082] NOME FANTASIA abaixo da razão social (azul do sistema) */}
                              {ordClient.trade_name && (
                                <p className="text-[10px] font-semibold text-[#2070A0] dark:text-[#7FC0E0] truncate uppercase pl-5 mt-0.5">
                                  {ordClient.trade_name}
                                </p>
                              )}
                            </>
                          )
                        })()}
                      </td>

                      {/* 3. Data (issue_date ou created, pt-BR) */}
                      <td className="py-2.5 px-2 text-[#22301E] whitespace-nowrap font-mono text-[11px]">
                        <div className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-[#8FB887] shrink-0" />
                          <span>{formatDate(ord.issue_date || (ord as any).created)}</span>
                        </div>
                      </td>

                      {/* 4. Status Operacional / Faturamento */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5 items-start">
                          <OrderStatusQuickChange
                            orderId={ord.id}
                            currentStatus={ord.status}
                            canEdit={canUpdate}
                            onChanged={(updated) =>
                              setOrders((prev) =>
                                prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)),
                              )
                            }
                          >
                            {getStatusBadge(ord.status)}
                          </OrderStatusQuickChange>
                          {isOrderViewed(ord) && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-[#F0F7FB] text-[#2070A0] border border-[#2070A0]/40 whitespace-nowrap"
                              title={
                                ord.viewed_at
                                  ? `VISUALIZADA PELO CLIENTE EM ${formatDate(ord.viewed_at)}`
                                  : 'VISUALIZADA PELO CLIENTE'
                              }
                            >
                              <Eye className="h-3 w-3 shrink-0" />
                              VISUALIZADA
                            </span>
                          )}
                          {ord.authorization_status && (
                            <span
                              className="text-[9px] text-[#6E7A68] font-medium uppercase truncate max-w-[130px]"
                              title={`CONDIÇÃO DE FATURAMENTO: ${ord.authorization_status.toUpperCase()}`}
                            >
                              {ord.authorization_status.toUpperCase()}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 4.1. Unidade de Execução (Produção) */}
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {(() => {
                          const orderAllocs = allocations.filter((a) => a.service_order === ord.id)
                          if (orderAllocs.length === 0) {
                            return <span className="text-[#A7B6A4] font-mono text-xs">—</span>
                          }
                          // [0.0.1022] alocações de itens antigos (órfãs) saem do cálculo
                          const allocSummary = summarizeOrderAllocationRows(
                            orderAllocs,
                            parseOrderItems(ord.items),
                          )
                          return isExecutionUnitReady(allocSummary) ? (
                            <span
                              className={`${CHIP_READY_CLASS} whitespace-nowrap`}
                              title="TODAS AS UNIDADES DE EXECUÇÃO FINALIZADAS"
                            >
                              <CheckCircle2 className="h-3 w-3 shrink-0" />
                              <span>{EXECUTION_READY_LABEL}</span>
                            </span>
                          ) : (
                            <ExecutionUnitStatusBadges summary={allocSummary} />
                          )
                        })()}
                      </td>

                      {/* 4.2. Valor Total da OS (R$ alinhado à direita) */}
                      {canViewValues && (
                        <td className="py-2.5 px-2 text-right whitespace-nowrap font-mono text-xs font-bold text-[#22301E]">
                          {formatBRL(ord.total ?? 0)}
                        </td>
                      )}

                      {/* 5. Ações (apenas ícones com tooltip nativo em CAIXA ALTA) */}
                      <td
                        className="py-2.5 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botão ENVIAR NF / XML / BOLETO (mesmo padrão de Financeiro/Clientes) */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenFiscalDocsFromList(ord)}
                            className="h-8 w-8 p-0 rounded-lg text-[#2D5A27] hover:text-[#3F6B37] hover:bg-[#EDF4E9] transition-colors flex items-center justify-center"
                            title="ENVIAR NF / XML / BOLETO"
                            aria-label="ENVIAR NF / XML / BOLETO"
                          >
                            <FileText className="h-4 w-4" />
                          </Button>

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

                          {/* [0.0.842] Ícone de excluir removido das ações da lista —
                              a exclusão continua disponível no cabeçalho/rodapé da OS */}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <TablePagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={orders.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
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
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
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
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 bg-white shadow-2xl max-h-[90vh] overflow-y-auto">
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
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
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
            void dispatchEmailWithClient(
              clientOption,
              pendingEmailOrder,
              pendingEmailAttachments,
              pendingEmailRecipient || undefined,
              pendingEmailCcList.length ? pendingEmailCcList : undefined,
              (window as any).__mrt_pending_extra_message_line,
            )
          }
          setPendingEmailOrder(null)
          setPendingEmailAttachments([])
          setPendingEmailRecipient('')
          setPendingEmailCcList([])
        }}
      />

      {/* [0.0.1252] Modal de destinatários do REENVIO da OS pela LISTAGEM — mesma
          montagem do cadastro: usuário escolhe a pessoa (contato principal + cards
          3/4/5) antes do disparo; com 1 contato só a listagem envia direto. */}
      <SendRecipientModal
        open={resendDocModalOpen}
        onOpenChange={setResendDocModalOpen}
        title={`Reenviar ordem de serviço ${resendDocTarget ? formatOrderOfficialNumber(resendDocTarget.order.number, resendDocTarget.order.order_seq, resendDocTarget.order.order_year) : ''}`}
        clientRecipients={resendDocOptions}
        copyRecipients={resendDocOptions}
        docFormat="link"
        enableExtras={false}
        // [0.0.1267] HISTÓRICO DE RETIRADA no REENVIO da listagem: bloco exibido
        // fora do gate enableExtras, gateado por enableWithdrawalHistory.
        enableWithdrawalHistory
        withdrawalHistoryCount={
          resendDocTarget ? collectOrderWithdrawalRows(resendDocTarget.order).length : 0
        }
        defaultPhone={resendDocDefaultPhone}
        defaultEmail={resendDocDefaultEmail}
        banks={[]}
        units={[]}
        onSend={handleResendDocSend}
      />

      {/* Modal Excluir Ordem de Serviço */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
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
            {/* [0.0.976] aviso: apagar a OS apaga também a distribuição de produção */}
            {orderToDelete &&
              allocations.some((a) => String(a.service_order) === orderToDelete.id) && (
                <div className="p-2.5 rounded-xl bg-[#FFF8F7] border border-[#F6C6C0] text-[11px] text-[#C76A5A] font-semibold flex items-center gap-1.5 uppercase">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#C76A5A]" />
                  <span>ESTA ORDEM POSSUI DISTRIBUIÇÃO DE PRODUÇÃO — ELA SERÁ APAGADA JUNTO.</span>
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

      {/* Modal ENVIAR NF / XML / BOLETO da OS (mesmo componente de Financeiro/Clientes) */}
      <FiscalDocsSendModal
        open={fiscalDocsModalOpen}
        onOpenChange={setFiscalDocsModalOpen}
        entries={fiscalDocsEntries}
        clients={clients}
        fixedClient={
          fiscalDocsOrder
            ? clients.find((c) => c.id === fiscalDocsOrder.client) ||
              fiscalDocsOrder.expand?.client ||
              null
            : null
        }
        loading={fiscalDocsLoading}
        title={`Enviar NF / XML / Boleto — ${
          fiscalDocsOrder
            ? formatOrderOfficialNumber(
                fiscalDocsOrder.number,
                fiscalDocsOrder.order_seq,
                fiscalDocsOrder.order_year,
              )
            : 'OS'
        }`}
      />
    </div>
  )
}
