import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FileText,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  Eye,
  Copy,
  Calendar,
  Building,
  Loader2,
  MessageCircle,
  Send,
  XCircle,
  Printer,
  FileDown,
  Mail,
  Tag,
  Star,
  AlertTriangle,
  RotateCw,
  ClipboardList,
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
  getServiceProposals,
  createServiceProposal,
  updateServiceProposal,
  deleteServiceProposal,
  duplicateServiceProposal,
  cancelServiceProposal,
  checkProposalLinkedServiceOrder,
  buildProposalWhatsAppUrl,
  buildProposalMailtoUrl,
  buildProposalMessageBody,
  parseProposalItems,
  formatProposalOfficialNumber,
  uploadProposalAttachment,
  generateUniqueShareToken,
  type ServiceProposalModel,
  type ServiceProposalStatus,
  type ProposalAttachmentItem,
} from '@/services/serviceProposals'
import {
  getServiceOrders,
  formatOrderOfficialNumber,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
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
import { Ban, X, Paperclip, Upload, RotateCcw } from 'lucide-react'
import { formatCurrencyBRL, formatDate2Digits, parseCurrencyInput } from '@/lib/formatters'
import { ensureClientWithContacts, getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'
import { getCommercialSellers, type SellerModel } from '@/services/sellers'
import {
  getCommercialStatuses,
  resolveCommercialStatus,
  getCommercialStatusStyle,
  type CommercialStatusModel,
} from '@/services/commercialStatuses'
import { recordProposalSentOrPrinted, isCashOrDividedCash } from '@/services/serviceProposals'
import {
  SendRecipientModal,
  type SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import { collectClientRecipients, type ClientRecipientOption } from '@/lib/clientRecipients'
import { normalizeWaNumber } from '@/lib/recipientUtils'
import { resolveProposalPrintContact, type ProposalPrintContact } from '@/lib/proposalPrintContact'
import { parseFlexibleDateToISO } from '@/lib/formatters'
// [0.0.979] Reenvio do link de aprovação: saudação canônica + sanitização do corpo
import { applyCanonicalGreeting } from '@/lib/sendPayloads'
import { signEmailText, signWhatsAppText, signWhatsAppUrl } from '@/lib/emailSignature'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
import {
  getDocumentTextByKey,
  getProposalPredeterminedNotes,
  getLoggedCollaboratorSignature,
} from '@/services/documentTexts'
import { ProposalPrintView } from '@/components/ProposalPrintView'
import { exportProposalToPdf } from '@/lib/pdfExport'

import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'
import { ExportDataButton } from '@/components/ExportDataButton'
import { ImportDataModal } from '@/components/ImportDataModal'
import type { ExportColumn, ImportColumnDefinition } from '@/lib/exportUtils'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import { exportFilteredListToPdf, printFilteredList, psListColumns } from '@/lib/listPdfExport'
import pb from '@/lib/pocketbase/client'

export default function PropostasServico() {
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
    canExport,
    isAdmin,
  } = useModulePermission('propostas')

  const [proposals, setProposals] = useState<ServiceProposalModel[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 20
  const [clients, setClients] = useState<ClientModel[]>([])
  const [catalogItems, setCatalogItems] = useState<ItemModel[]>([])
  const [commercialStatuses, setCommercialStatuses] = useState<CommercialStatusModel[]>([])
  const [sellers, setSellers] = useState<SellerModel[]>([])
  const [serviceOrdersList, setServiceOrdersList] = useState<ServiceOrderModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [statusFilter, setStatusFilter] = useState<ServiceProposalStatus | 'all'>('all')
  const [commercialFilter, setCommercialFilter] = useState<string>('all')
  const [sellerFilter, setSellerFilter] = useState<string>('all')
  const [startDateFilter, setStartDateFilter] = useState<string>('')
  const [endDateFilter, setEndDateFilter] = useState<string>('')
  const [search, setSearch] = useState('')

  // Impressão rápida pela listagem
  const [printingProposal, setPrintingProposal] = useState<ServiceProposalModel | null>(null)
  const [printHidePrices, setPrintHidePrices] = useState(false)
  const [postPrintDialogOpen, setPostPrintDialogOpen] = useState(false)
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null)
  // [0.0.1055] Contato da linha CONTATO do impresso/PDF gerado pela listagem
  const [printContact, setPrintContact] = useState<ProposalPrintContact | null>(null)

  // [0.0.1055] Deriva o contato do destinatário para impressão/PDF pela listagem:
  // registro do último envio (sessionStorage) casado com o cadastro, tolerante a
  // DDI 55; sem registro, contato do cadastro formatado (nunca "(55) 211 - EMAIL").
  const getPrintContactFor = (prop: ServiceProposalModel): ProposalPrintContact | null => {
    const client = clients.find((c) => c.id === prop.client) || (prop.expand?.client as any) || null
    return resolveProposalPrintContact(prop, client)
  }

  const handleExportProposalPdfFromList = async (
    prop: ServiceProposalModel,
    hidePrices: boolean = false,
  ) => {
    setExportingPdfId(prop.id)
    try {
      await exportProposalToPdf(prop, { hidePrices, contact: getPrintContactFor(prop) })
      const officialNum = formatProposalOfficialNumber(
        prop.number,
        prop.proposal_seq,
        prop.proposal_year,
      )
      toast({
        title: 'PDF EXPORTADO COM SUCESSO',
        description: `O ARQUIVO PROPOSTA-${officialNum.replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase()}${hidePrices ? '-SEM_VALORES' : ''}.PDF FOI BAIXADO.`,
      })
    } catch (err: any) {
      console.error('Erro ao exportar proposta da lista para PDF:', err)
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
  const [proposalToDelete, setProposalToDelete] = useState<ServiceProposalModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Modal Cancelamento com senha de gerente/administrador
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [proposalToCancel, setProposalToCancel] = useState<ServiceProposalModel | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelResponsibleName, setCancelResponsibleName] = useState('')
  const [managersAndAdminsList, setManagersAndAdminsList] = useState<ManagerOrAdminOption[]>([])
  const [selectedManagerOrAdminEmail, setSelectedManagerOrAdminEmail] = useState('')
  const [managerPassword, setManagerPassword] = useState('')
  const [cancelling, setCancelling] = useState(false)

  // Modal Confirmação de Reenvio de Proposta Cancelada
  const [resendCancelledModalOpen, setResendCancelledModalOpen] = useState(false)
  const [pendingResendAction, setPendingResendAction] = useState<{
    proposal: ServiceProposalModel
    channel: 'whatsapp' | 'email'
  } | null>(null)

  // Diálogo para perguntar e anexar arquivos antes do reenvio
  const [resendAttachDialogOpen, setResendAttachDialogOpen] = useState(false)
  const [pendingResendTarget, setPendingResendTarget] = useState<{
    proposal: ServiceProposalModel
    channel: 'whatsapp' | 'email'
    hidePrices?: boolean
  } | null>(null)
  const [resendSelectedFiles, setResendSelectedFiles] = useState<File[]>([])
  const [uploadingResendFiles, setUploadingResendFiles] = useState(false)
  const resendFilesInputRef = useRef<HTMLInputElement>(null)

  // Modal e estado para cliente de e-mail na listagem
  const [emailChoiceModalOpen, setEmailChoiceModalOpen] = useState(false)
  const [pendingEmailProposal, setPendingEmailProposal] = useState<ServiceProposalModel | null>(
    null,
  )
  const [pendingEmailAttachments, setPendingEmailAttachments] = useState<ProposalAttachmentItem[]>(
    [],
  )

  // Estado de duplicação pela listagem
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null)

  // Modal de importação em lote de propostas
  const proposalImportColumns: ImportColumnDefinition[] = [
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
    { key: 'payment_term', label: 'CONDIÇÃO DE PAGAMENTO', example: 'A VISTA' },
    { key: 'responsible', label: 'VENDEDOR / RESPONSÁVEL', example: 'JOAO DA SILVA' },
  ]

  const handleBatchImportProposals = async (rows: Record<string, string>[]) => {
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
        const paymentTerm = (r.payment_term || '').trim().toUpperCase() || 'A VISTA'

        const item = {
          name: (r.item_name || 'ITEM IMPORTADO').trim().toUpperCase(),
          quantity,
          unitPrice,
          subtotal: quantity * unitPrice,
          serviceTypes: r.service_type ? [r.service_type.trim().toUpperCase()] : [],
        }
        const total = item.subtotal

        await createServiceProposal({
          client: client.id,
          issue_date: issueDateISO,
          service_type: (r.service_type || '').trim().toUpperCase(),
          payment_term: paymentTerm,
          payment_modality: isCashOrDividedCash(paymentTerm) ? 'A VISTA' : undefined,
          responsible: (r.responsible || '').trim().toUpperCase(),
          status: 'rascunho',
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

  const handleDuplicateFromList = async (prop: ServiceProposalModel) => {
    if (!canAdd) {
      toast({
        title: 'Sem permissão',
        description: 'Você não tem permissão para duplicar propostas.',
        variant: 'destructive',
      })
      return
    }

    setDuplicatingId(prop.id)
    try {
      const duplicated = await duplicateServiceProposal(
        prop,
        user?.name || user?.email || 'Comercial',
      )
      toast({
        title: 'Proposta duplicada!',
        description: `Nova proposta ${formatProposalOfficialNumber(
          duplicated.number,
          duplicated.proposal_seq,
          duplicated.proposal_year,
        )} gerada com sucesso. Redirecionando...`,
      })
      navigate(`/propostas/${duplicated.id}?duplicate=1`)
    } catch (err: any) {
      console.error('Erro ao duplicar proposta:', err)
      toast({
        title: 'Erro ao duplicar',
        description: err?.message || 'Falha ao duplicar a proposta de serviço.',
        variant: 'destructive',
      })
    } finally {
      setDuplicatingId(null)
    }
  }

  // [0.0.884] PERFORMANCE: dados de suporte (clientes/itens/status/vendedores/OS) carregam
  // UMA vez; a cada filtro/tecla/realtime só a lista de propostas recarrega (antes: 6
  // coleções inteiras rebaixadas a cada busca — causa da lentidão ao abrir/filtrar).
  const supportLoadedRef = useRef(false)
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

  // [0.0.1183] PERFORMANCE: dados de apoio (clientes, itens, status, vendedores, OS) NÃO
  // bloqueiam a tabela — carregam em segundo plano depois da 1ª lista desenhada.
  const supportInFlightRef = useRef(false)
  const loadSupportData = async () => {
    supportInFlightRef.current = true
    try {
      const [clientsData, itemsData, csData, sellersData, ordersData] = await Promise.all([
        getClients(),
        getItems(),
        getCommercialStatuses(),
        getCommercialSellers(),
        getServiceOrders().catch(() => [] as ServiceOrderModel[]),
      ])
      if (!mountedRef.current) return
      supportLoadedRef.current = true
      setClients(clientsData)
      setCatalogItems(itemsData)
      setCommercialStatuses(csData)
      setSellers(sellersData)
      setServiceOrdersList(ordersData)
    } catch (err) {
      console.error('Erro ao carregar dados de apoio das propostas:', err)
    } finally {
      supportInFlightRef.current = false
    }
  }

  const loadData = async (attempt = 0) => {
    const requestId = ++fetchRequestRef.current
    const isStale = () => !mountedRef.current || requestId !== fetchRequestRef.current
    try {
      const proposalsPromise = getServiceProposals({
        status: statusFilter,
        commercialStatus: commercialFilter !== 'all' ? commercialFilter : undefined,
        sellerName: sellerFilter !== 'all' ? sellerFilter : undefined,
        startDate: startDateFilter || undefined,
        endDate: endDateFilter || undefined,
        search,
        // [0.0.1180] Carregamento progressivo: lotes seguintes entram na tela sem
        // recarregar tudo (o gate por requestId evita atualização de carga velha).
        onBatch: (batch) => {
          if (isStale() || batch.length === 0) return
          setProposals((prev) => {
            const seen = new Set(prev.map((p) => p.id))
            const fresh = batch.filter((p) => !seen.has(p.id))
            return fresh.length > 0 ? [...prev, ...fresh] : prev
          })
        },
      })
      // [0.0.1183] A tabela desenha assim que a lista chega; o apoio vem depois, em segundo plano
      const proposalsData = await proposalsPromise
      if (isStale()) return
      setProposals(proposalsData)
      if (!supportLoadedRef.current && !supportInFlightRef.current) void loadSupportData()
    } catch (err) {
      if (isStale()) return
      console.error('Erro ao carregar propostas:', err)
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
          description: 'Não foi possível carregar as propostas de serviço.',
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
  }, [search, statusFilter, commercialFilter, sellerFilter, startDateFilter, endDateFilter])

  useEffect(() => {
    loadData()
    getManagersAndAdminsList().then((list) => {
      setManagersAndAdminsList(list)
      if (list.length > 0 && !selectedManagerOrAdminEmail) {
        setSelectedManagerOrAdminEmail(list[0].email)
      }
    })
  }, [statusFilter, commercialFilter, sellerFilter, startDateFilter, endDateFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('service_proposals', () => loadData())
  useRealtime('service_orders', () => loadData())

  const totalPages = Math.max(1, Math.ceil(proposals.length / pageSize))
  const paginatedProposals = proposals.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  // [0.0.840] Mapa de NFs de contas a receber por OS (mesma busca única da lista de OS)
  const [invoiceNumbersByOrder, setInvoiceNumbersByOrder] = useState<Record<string, string[]>>({})
  useEffect(() => {
    let cancelled = false
    const loadInvoiceNumbers = async () => {
      try {
        const list = await pb.collection('finance_entries').getFullList({
          filter: `type = 'receivable' && invoice_number != ''`,
          fields: 'id,service_order,order_number,invoice_number',
        })
        if (cancelled) return
        const map: Record<string, string[]> = {}
        for (const r of list as any[]) {
          const keys = [String(r.service_order || '').trim(), String(r.order_number || '').trim()]
            .filter(Boolean)
            .map((k) => k.toLowerCase())
          if (keys.length === 0) continue
          const invoice = String(r.invoice_number || '').trim()
          if (!invoice) continue
          for (const key of keys) {
            map[key] = map[key] || []
            if (!map[key].includes(invoice)) map[key].push(invoice)
          }
        }
        setInvoiceNumbersByOrder(map)
      } catch (err) {
        console.warn('Erro ao carregar NFs das OSs (propostas):', err)
      }
    }
    loadInvoiceNumbers()
    return () => {
      cancelled = true
    }
  }, [])

  // [0.0.840] Exportar PDF / Imprimir a LISTA FILTRADA atual (não a página) — ícones na barra de filtros
  const handleExportFilteredListPdf = () => {
    if (proposals.length === 0) {
      toast({
        title: 'NADA PARA EXPORTAR',
        description: 'NENHUMA PROPOSTA ENCONTRADA PELOS FILTROS ATIVOS.',
        variant: 'destructive',
      })
      return
    }
    try {
      exportFilteredListToPdf({
        title: 'Lista de Propostas de Serviço',
        filename: `LISTA_PS_${new Date().toISOString().slice(0, 10)}.pdf`,
        rows: proposals,
        columns: psListColumns(canViewValues),
        rowKey: (p) => p.id,
        subValue: (p) => {
          const ord = serviceOrdersList.find(
            (o) =>
              (o.ref_proposal_number || '').trim() ===
                formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year) ||
              (o.ref_proposal_number || '').trim() === (p.number || '').trim(),
          )
          const nfs = ord
            ? invoiceNumbersByOrder[ord.id] ||
              invoiceNumbersByOrder[(ord.number || '').trim().toLowerCase()] ||
              []
            : []
          return nfs.map((nf) => `NF Nº ${nf}`).join(' / ')
        },
      })
      toast({
        title: 'PDF EXPORTADO COM SUCESSO',
        description: `${proposals.length} PROPOSTA(S) DA LISTA FILTRADA FORAM EXPORTADAS.`,
      })
    } catch (err: any) {
      console.error('Erro ao exportar lista filtrada de PS para PDF:', err)
      toast({
        title: 'ERRO AO EXPORTAR PDF',
        description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
        variant: 'destructive',
      })
    }
  }

  const handlePrintFilteredList = () => {
    if (proposals.length === 0) {
      toast({
        title: 'NADA PARA IMPRIMIR',
        description: 'NENHUMA PROPOSTA ENCONTRADA PELOS FILTROS ATIVOS.',
        variant: 'destructive',
      })
      return
    }
    printFilteredList({
      title: 'Lista de Propostas de Serviço',
      rows: proposals,
      columns: psListColumns(canViewValues),
      rowKey: (p) => p.id,
      subValue: (p) => {
        const ord = serviceOrdersList.find(
          (o) =>
            (o.ref_proposal_number || '').trim() ===
              formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year) ||
            (o.ref_proposal_number || '').trim() === (p.number || '').trim(),
        )
        const nfs = ord
          ? invoiceNumbersByOrder[ord.id] ||
            invoiceNumbersByOrder[(ord.number || '').trim().toLowerCase()] ||
            []
          : []
        return nfs.map((nf) => `NF Nº ${nf}`).join(' / ')
      },
    })
  }

  const executeSendWhatsApp = async (
    proposal: ServiceProposalModel,
    attachedFiles?: ProposalAttachmentItem[],
    hidePrices: boolean = false,
    // [0.0.1252] Destinatário confirmado no SendRecipientModal do reenvio (opcional)
    recipientOverride?: string,
    copyRecipients?: SendExtrasPayload['copyRecipients'],
  ) => {
    // [0.0.1250] GARANTIA: cliente da listagem sem campos de contato (fallback
    // expand?.client de projeção antiga) é recarregado completo antes da mensagem
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === proposal.client) || proposal.expand?.client,
      proposal.client,
    )
    const collaboratorSignature = await getLoggedCollaboratorSignature(user)
    const predeterminedNotes = await getProposalPredeterminedNotes()

    let customTemplate: string | undefined
    try {
      const docText = await getDocumentTextByKey('envio_proposta')
      if (docText?.content) customTemplate = docText.content
    } catch {
      /* intentionally ignored */
    }

    // ASSINATURA + MENSAGEM CONFIGURÁVEL DO WHATSAPP (0.0.1403)
    const buildWa = async (phone?: string) =>
      signWhatsAppUrl(
        buildProposalWhatsAppUrl(proposal, client, {
          customCollaborator: collaboratorSignature,
          customTemplate,
          attachedFiles,
          hidePrices,
          predeterminedNotes,
          overridePhone: phone,
        }),
        user,
        {
          cliente: client?.name || '',
          numero: formatProposalOfficialNumber(
            proposal.number,
            proposal.proposal_seq,
            proposal.proposal_year,
          ),
        },
      )

    const waUrl = await buildWa(recipientOverride)

    if (waUrl) {
      window.open(waUrl, '_blank', 'noopener,noreferrer')
      toast({
        title: 'WHATSAPP ABERTO',
        description: 'MENSAGEM DA PROPOSTA CARREGADA NO WHATSAPP.',
      })
      // [0.0.1252] Cópias: um wa.me por pessoa marcada, com a MESMA mensagem
      for (const c of copyRecipients || []) {
        const copyNumber = normalizeWaNumber(c.whatsapp || '')
        if (!copyNumber || copyNumber === normalizeWaNumber(recipientOverride || '')) continue
        const copyUrl = await buildWa(copyNumber)
        if (copyUrl) window.open(copyUrl, '_blank', 'noopener,noreferrer')
      }
    }
  }

  const promptResendWithAttachments = (
    proposal: ServiceProposalModel,
    channel: 'whatsapp' | 'email',
    hidePrices: boolean = false,
  ) => {
    setPendingResendTarget({ proposal, channel, hidePrices })
    setResendSelectedFiles([])
    setResendAttachDialogOpen(true)
  }

  const handleProceedResend = async (withFiles: boolean) => {
    if (!pendingResendTarget) return

    const { proposal, channel, hidePrices = false } = pendingResendTarget
    let finalAttachments: ProposalAttachmentItem[] = []

    if (withFiles && resendSelectedFiles.length > 0 && proposal.id) {
      setUploadingResendFiles(true)
      try {
        const uploaded = await uploadProposalAttachment(
          proposal.id,
          resendSelectedFiles,
          'client_docs',
        )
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
            'Houve falha ao fazer upload dos arquivos, reenviando proposta sem os novos anexos.',
          variant: 'destructive',
        })
      } finally {
        setUploadingResendFiles(false)
      }
    }

    setResendAttachDialogOpen(false)
    setPendingResendTarget(null)
    setResendSelectedFiles([])

    // Registra envio ou impressão da proposta para atualizar timestamp e status
    if (proposal.id) {
      recordProposalSentOrPrinted(proposal.id, channel, {
        currentStatus: proposal.status,
        currentCommercialStatus: proposal.commercial_status,
        currentNotes: proposal.notes,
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
      clients.find((c) => c.id === proposal.client) || proposal.expand?.client,
      proposal.client,
    )
    const options = collectClientRecipients(client)
    const channelOptions =
      channel === 'whatsapp'
        ? options.filter((o) => o.whatsapp || o.phone)
        : options.filter((o) => o.email)

    if (channelOptions.length > 1) {
      setResendDocTarget({ proposal, channel, hidePrices, attachments: finalAttachments })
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
      await executeSendWhatsApp(proposal, finalAttachments, hidePrices)
    } else {
      await executeSendEmail(proposal, finalAttachments, hidePrices)
    }
  }

  const handleSendWhatsApp = async (
    proposal: ServiceProposalModel,
    hidePrices: boolean = false,
  ) => {
    if (proposal.status === 'cancelada') {
      setPendingResendAction({ proposal, channel: 'whatsapp' })
      setResendCancelledModalOpen(true)
      return
    }
    promptResendWithAttachments(proposal, 'whatsapp', hidePrices)
  }

  const confirmCancel = (proposal: ServiceProposalModel) => {
    setProposalToCancel(proposal)
    setCancelReason('')
    setManagerPassword('')
    setCancelResponsibleName(user?.name || user?.email || '')
    if (managersAndAdminsList.length > 0 && !selectedManagerOrAdminEmail) {
      setSelectedManagerOrAdminEmail(managersAndAdminsList[0].email)
    }
    setCancelModalOpen(true)
  }

  const handleCancelProposal = async () => {
    if (!proposalToCancel) return
    const trimmed = cancelReason.trim()
    if (!trimmed) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Informe o motivo do cancelamento da proposta.',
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

      await cancelServiceProposal(proposalToCancel.id, trimmed, {
        cancelledByName: respName,
        authorizedBy: authorizedByName,
      })

      toast({
        title: 'Proposta cancelada',
        description: `A proposta ${formatProposalOfficialNumber(
          proposalToCancel.number,
          proposalToCancel.proposal_seq,
          proposalToCancel.proposal_year,
        )} foi cancelada com autorização de ${authorizedByName}.`,
      })
      setCancelModalOpen(false)
      setProposalToCancel(null)
      setCancelReason('')
      setManagerPassword('')
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar',
        description: err?.message || 'Falha ao cancelar a proposta de serviço.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
  }

  const confirmDelete = (proposal: ServiceProposalModel) => {
    setProposalToDelete(proposal)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!proposalToDelete) return
    setDeleting(true)
    try {
      // 0.0.756: bloqueio APENAS por OS realmente existentes (query fresca na collection
      // service_orders, via checkProposalLinkedServiceOrder). O campo denormalizado
      // ref_order_number NÃO bloqueia mais — pode ficar órfão quando a OS foi excluída;
      // entra apenas no texto do aviso.
      const matchedOrder = await checkProposalLinkedServiceOrder(proposalToDelete.id)
      if (matchedOrder) {
        const refOrd = (proposalToDelete.ref_order_number || '').trim()
        const orderIdentifier = matchedOrder.number || refOrd
        toast({
          title: 'EXCLUSÃO BLOQUEADA',
          description: `NÃO É POSSÍVEL EXCLUIR ESTA PROPOSTA POIS ELA POSSUI A ORDEM DE SERVIÇO ${String(orderIdentifier).toUpperCase()} VINCULADA. EXCLUA PRIMEIRO A ORDEM DE SERVIÇO.`,
          variant: 'destructive',
        })
        setDeleting(false)
        return
      }

      await deleteServiceProposal(proposalToDelete.id)
      toast({
        title: 'PROPOSTA EXCLUÍDA',
        description: 'A PROPOSTA COMERCIAL FOI REMOVIDA COM SUCESSO.',
      })
      setDeleteModalOpen(false)
      setProposalToDelete(null)
      loadData()
    } catch (err: any) {
      const errMsg = (err?.message || 'FALHA AO EXCLUIR A PROPOSTA DE SERVIÇO.').toUpperCase()
      toast({
        title: 'EXCLUSÃO BLOQUEADA',
        description: errMsg,
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const getStatusBadge = (status: ServiceProposalStatus) => {
    switch (status) {
      case 'rascunho':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
            Em Digitação
          </span>
        )
      case 'enviada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
            <Send className="h-3 w-3" /> Enviada
          </span>
        )
      case 'aceita':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="h-3 w-3" /> Aprovada
          </span>
        )
      case 'recusada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-red-100 text-red-800 border border-red-300">
            <XCircle className="h-3 w-3" /> Não Aprovada
          </span>
        )
      case 'vencida':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <Clock className="h-3 w-3" /> Vencida
          </span>
        )
      case 'cancelada':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-zinc-200 text-zinc-900 border border-zinc-400">
            <X className="h-3 w-3 stroke-[2.5]" /> Cancelada
          </span>
        )
      default:
        return null
    }
  }

  const handlePrintProposalFromList = (proposal: ServiceProposalModel, hidePrices: boolean) => {
    setPrintingProposal(proposal)
    setPrintHidePrices(hidePrices)
    // [0.0.1055] Contato do destinatário confirmado no envio (ou cadastro formatado)
    setPrintContact(getPrintContactFor(proposal))
    // Fecha qualquer modal aberto antes de imprimir para evitar conflito de renderização
    setPostPrintDialogOpen(false)

    const originalTitle = document.title
    const officialNum = formatProposalOfficialNumber(
      proposal.number,
      proposal.proposal_seq,
      proposal.proposal_year,
    )
    document.title = `Prop. Comercial ${officialNum}`

    document.body.classList.add('printing-proposal')

    let cleanedUp = false
    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      document.body.classList.remove('printing-proposal')
      document.title = originalTitle
      window.removeEventListener('afterprint', cleanup)
    }

    window.addEventListener('afterprint', cleanup)

    // Adiciona listener para garantir limpeza se o usuário cancelar ou confirmar o diálogo nativo
    window.addEventListener('focus', () => setTimeout(cleanup, 1500), { once: true })

    setTimeout(() => {
      try {
        window.print()
      } finally {
        // Aguarda tempo suficiente para o spooler/preview do navegador processar antes de remover a classe
        setTimeout(cleanup, 3000)
      }
      // Se acabou de imprimir com valor, abre diálogo perguntando se deseja imprimir sem valor
      if (!hidePrices) {
        setTimeout(() => {
          setPostPrintDialogOpen(true)
        }, 500)
      }
    }, 250)
  }

  const [pendingEmailHidePrices, setPendingEmailHidePrices] = useState(false)
  // [0.0.1252] Destinatário/cópias confirmados no SendRecipientModal do reenvio,
  // aguardando a escolha do cliente de e-mail (quando não há preferência salva)
  const [pendingEmailRecipient, setPendingEmailRecipient] = useState('')
  const [pendingEmailCcList, setPendingEmailCcList] = useState<string[]>([])

  const dispatchEmailWithClient = async (
    clientOption: EmailClientOption,
    proposal: ServiceProposalModel,
    attachedFiles?: ProposalAttachmentItem[],
    hidePrices: boolean = false,
    // [0.0.1252] Destinatário confirmado no SendRecipientModal do reenvio (opcional)
    recipientOverride?: string,
    ccList?: string[],
  ) => {
    // [0.0.1250] GARANTIA de contatos completos (ver executeSendWhatsApp)
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === proposal.client) || proposal.expand?.client,
      proposal.client,
    )
    const collaboratorSignature = await getLoggedCollaboratorSignature(user)
    const predeterminedNotes = await getProposalPredeterminedNotes()

    let customTemplate: string | undefined
    try {
      const docText = (window as any).__mrt_list_doc_template
      if (docText) customTemplate = docText
    } catch {
      /* intentionally ignored */
    }

    const { subject, body } = buildProposalMessageBody(proposal, client, {
      customCollaborator: collaboratorSignature,
      customTemplate,
      channel: 'email',
      attachedFiles,
      hidePrices,
      predeterminedNotes,
    })

    const targetEmail =
      recipientOverride ||
      client?.purchase_email ||
      client?.finance_email ||
      client?.invoice_email ||
      client?.email ||
      ''

    // ASSINATURA COMPLETA NO E-MAIL (0.0.1403)
    const emailBody = await signEmailText(body.replace(/\*/g, ''), user)
    openEmailComposer(
      clientOption,
      ccList && ccList.length ? `${targetEmail},${ccList.join(',')}` : targetEmail,
      subject,
      emailBody,
    )
  }

  const executeSendEmail = async (
    proposal: ServiceProposalModel,
    attachedFiles?: ProposalAttachmentItem[],
    hidePrices: boolean = false,
    // [0.0.1252] Destinatário confirmado no SendRecipientModal do reenvio (opcional)
    recipientOverride?: string,
    ccList?: string[],
  ) => {
    // [0.0.1250] GARANTIA de contatos completos (ver executeSendWhatsApp)
    const client = await ensureClientWithContacts(
      clients.find((c) => c.id === proposal.client) || proposal.expand?.client,
      proposal.client,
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
      const docText = await getDocumentTextByKey('envio_proposta')
      if (docText?.content) {
        ;(window as any).__mrt_list_doc_template = docText.content
      }
    } catch {
      /* intentionally ignored */
    }

    const preferred = getPreferredEmailClient()
    if (preferred) {
      await dispatchEmailWithClient(
        preferred,
        proposal,
        attachedFiles,
        hidePrices,
        recipientOverride,
        ccList,
      )
    } else {
      setPendingEmailProposal(proposal)
      setPendingEmailHidePrices(hidePrices)
      setPendingEmailAttachments(attachedFiles || [])
      setPendingEmailRecipient(recipientOverride || '')
      setPendingEmailCcList(ccList || [])
      setEmailChoiceModalOpen(true)
    }
  }

  const handleSendEmail = async (proposal: ServiceProposalModel, hidePrices: boolean = false) => {
    if (proposal.status === 'cancelada') {
      setPendingResendAction({ proposal, channel: 'email' })
      setResendCancelledModalOpen(true)
      return
    }
    promptResendWithAttachments(proposal, 'email', hidePrices)
  }

  // [0.0.979] REENVIAR LINK DE APROVAÇÃO — disponível APENAS para proposta enviada
  // que ainda NÃO foi aprovada e NÃO foi visualizada pelo cliente (sem read_at e
  // sem commercial_status "Visualizada"/"Aprovada"). Quando não se aplica, o botão
  // nem aparece na listagem.
  const canResendApprovalLink = (prop: ServiceProposalModel): boolean => {
    if ((prop.status || '').trim().toLowerCase() !== 'enviada') return false
    const comm = (prop.commercial_status || '').trim().toLowerCase()
    if (comm.startsWith('aprovad')) return false
    if (comm.startsWith('visualizad')) return false
    if (prop.read_at) return false
    if (prop.client_response) return false
    return true
  }

  const [approvalResendLoadingId, setApprovalResendLoadingId] = useState<string | null>(null)

  // [0.0.1060] REENVIO COM DESTINATÁRIO ESCOLHIDO: mesma regra do envio da PS
  // (SendRecipientModal). Havendo MAIS DE 1 contato elegível no canal, abre o
  // modal para escolher a quem vai (e marcar cópias); com 1 ou nenhum, envia
  // direto como antes — para o WhatsApp, pelo contato padrão do cadastro.
  const resendModalChannelRef = useRef<'whatsapp' | 'email'>('whatsapp')
  const [resendRecipientModalOpen, setResendRecipientModalOpen] = useState(false)
  const [resendRecipientClient, setResendRecipientClient] = useState<ClientModel | null>(null)
  const [resendRecipientOptions, setResendRecipientOptions] = useState<ClientRecipientOption[]>([])
  const [resendDefaultPhone, setResendDefaultPhone] = useState('')
  const [resendDefaultEmail, setResendDefaultEmail] = useState('')
  const [resendWorkingProp, setResendWorkingProp] = useState<ServiceProposalModel | null>(null)

  // [0.0.1252] REENVIO da proposta pela LISTAGEM: quando há mais de um contato
  // elegível no canal, o SendRecipientModal escolhe a pessoa antes do disparo
  // (mesmo comportamento do ícone superior/balão inferior do cadastro)
  const [resendDocModalOpen, setResendDocModalOpen] = useState(false)
  const [resendDocTarget, setResendDocTarget] = useState<{
    proposal: ServiceProposalModel
    channel: SendChannel
    hidePrices: boolean
    attachments: ProposalAttachmentItem[]
  } | null>(null)
  const [resendDocOptions, setResendDocOptions] = useState<ClientRecipientOption[]>([])
  const [resendDocDefaultPhone, setResendDocDefaultPhone] = useState('')
  const [resendDocDefaultEmail, setResendDocDefaultEmail] = useState('')

  // [0.0.1250] GARANTIA: cliente sem campos de contato é recarregado por id antes
  // do reenvio do link de aprovação (SendRecipientModal / collectClientRecipients)
  const getClientForProposal = async (prop: ServiceProposalModel): Promise<ClientModel | null> =>
    ensureClientWithContacts(
      clients.find((c) => c.id === prop.client) || (prop.expand?.client as any) || null,
      prop.client,
    )

  const handleResendApprovalLink = async (
    proposal: ServiceProposalModel,
    channel: 'whatsapp' | 'email',
  ) => {
    if (!canResendApprovalLink(proposal)) {
      toast({
        title: 'REENVIO INDISPONÍVEL',
        description:
          'APENAS PROPOSTAS ENVIADAS E AINDA NÃO APROVADAS/NÃO VISUALIZADAS PELO CLIENTE PODEM TER O LINK DE APROVAÇÃO REENVIADO.',
        variant: 'destructive',
      })
      return
    }

    setApprovalResendLoadingId(proposal.id)
    try {
      // Garante share_token ANTES de montar o link (mesmo padrão do token público da NF)
      let workingProp = proposal
      if (!(proposal.share_token || '').trim()) {
        const newToken = await generateUniqueShareToken()
        const updated = await updateServiceProposal(proposal.id, { share_token: newToken })
        workingProp = { ...proposal, share_token: newToken, ...(updated || {}) }
      }
      setResendWorkingProp(workingProp)

      const client = await getClientForProposal(workingProp)
      const officialNum = formatProposalOfficialNumber(
        workingProp.number,
        workingProp.proposal_seq,
        workingProp.proposal_year,
      )

      // Mesma regra do envio da PS: >1 contato elegível no canal abre o
      // SendRecipientModal; 1 ou nenhum envia direto
      const options = collectClientRecipients(client)
      const channelOptions =
        channel === 'whatsapp'
          ? options.filter((o) => o.whatsapp || o.phone)
          : options.filter((o) => o.email)
      const defaultPhone =
        client?.purchase_whatsapp ||
        client?.finance_whatsapp ||
        client?.whatsapp ||
        client?.purchase_phone ||
        client?.phone ||
        ''
      const defaultEmail =
        client?.purchase_email ||
        client?.finance_email ||
        client?.invoice_email ||
        client?.email ||
        ''

      if (channelOptions.length > 1) {
        resendModalChannelRef.current = channel
        setResendRecipientClient(client)
        setResendRecipientOptions(options)
        setResendDefaultPhone(channel === 'whatsapp' ? defaultPhone : '')
        setResendDefaultEmail(channel === 'email' ? defaultEmail : '')
        setResendRecipientModalOpen(true)
        return
      }

      await executeResendApprovalLink(workingProp, client, channel, officialNum)
    } catch (err: any) {
      console.error('Erro ao reenviar link de aprovação:', err)
      toast({
        title: 'Erro ao reenviar link',
        description: err?.message || 'Falha ao reenviar o link de aprovação da proposta.',
        variant: 'destructive',
      })
    } finally {
      setApprovalResendLoadingId(null)
    }
  }

  // Disparo do reenvio: monta a mensagem (saudação canônica + sanitização),
  // registra o envio e abre o canal com o destinatário confirmado
  const executeResendApprovalLink = async (
    workingProp: ServiceProposalModel,
    client: ClientModel | null,
    channel: 'whatsapp' | 'email',
    officialNum: string,
    recipient?: string,
    contactName?: string | null,
    copyRecipients?: SendExtrasPayload['copyRecipients'],
    // [0.0.1066] SEM VALORES é o padrão do reenvio (undefined = SEM VALORES)
    hidePrices?: boolean,
  ) => {
    setApprovalResendLoadingId(workingProp.id)
    try {
      const collaboratorSignature = await getLoggedCollaboratorSignature(user)
      const predeterminedNotes = await getProposalPredeterminedNotes()

      let customTemplate: string | undefined
      try {
        const docText = await getDocumentTextByKey('envio_proposta')
        if (docText?.content) customTemplate = docText.content
      } catch {
        /* intentionally ignored */
      }

      if (channel === 'whatsapp') {
        const finalRecipient =
          recipient ||
          normalizeWaNumber(
            client?.purchase_whatsapp ||
              client?.finance_whatsapp ||
              client?.whatsapp ||
              client?.purchase_phone ||
              client?.phone ||
              '',
          )
        if (!finalRecipient) {
          toast({
            title: 'WHATSAPP NÃO ENCONTRADO',
            description: 'O CLIENTE NÃO POSSUI WHATSAPP/TELEFONE INFORMADO NO CADASTRO.',
            variant: 'destructive',
          })
          return
        }
        const { body } = buildProposalMessageBody(workingProp, client, {
          customCollaborator: collaboratorSignature,
          customTemplate,
          channel: 'whatsapp',
          // [0.0.1066] SEM VALORES por padrão (extras.hidePrices do modal)
          hidePrices: hidePrices !== false,
          predeterminedNotes,
        })
        // Padrão do projeto: saudação canônica única no topo + corpo sem URLs de imagem/logo
        // ASSINATURA + MENSAGEM CONFIGURÁVEL DO WHATSAPP (0.0.1403)
        const signedWaBody = await signWhatsAppText(body, user, {
          cliente: client?.name || '',
          numero: officialNum,
        })
        const withGreeting = applyCanonicalGreeting(signedWaBody, client, contactName || null)
        const cleanBody = sanitizeWhatsAppBody(withGreeting)
        const waUrl = `https://wa.me/${finalRecipient}?text=${encodeURIComponent(cleanBody)}`

        window.open(waUrl, '_blank', 'noopener,noreferrer')
        // [0.0.1044] Cópias: um wa.me por pessoa com a MESMA mensagem
        const copies = (copyRecipients || []).filter(
          (c) =>
            normalizeWaNumber(c.whatsapp || '') &&
            normalizeWaNumber(c.whatsapp || '') !== finalRecipient,
        )
        for (const c of copies) {
          window.open(
            `https://wa.me/${normalizeWaNumber(c.whatsapp || '')}?text=${encodeURIComponent(cleanBody)}`,
            '_blank',
            'noopener,noreferrer',
          )
        }
        toast({
          title: 'WHATSAPP ABERTO',
          description: `LINK DE APROVAÇÃO DA PROPOSTA ${officialNum} CARREGADO NO WHATSAPP.`,
        })
      } else {
        const finalRecipient = recipient || ''
        if (!finalRecipient) {
          toast({
            title: 'E-MAIL NÃO INFORMADO',
            description: 'NENHUM DESTINATÁRIO DE E-MAIL DISPONÍVEL PARA ESTE CLIENTE.',
            variant: 'destructive',
          })
          return
        }
        const { subject, body } = buildProposalMessageBody(workingProp, client, {
          customCollaborator: collaboratorSignature,
          customTemplate,
          channel: 'email',
          // [0.0.1066] SEM VALORES por padrão (extras.hidePrices do modal)
          hidePrices: hidePrices !== false,
          predeterminedNotes,
        })
        const withGreeting = applyCanonicalGreeting(
          await signEmailText(body.replace(/\*/g, ''), user),
          client,
          contactName || null,
        )
        const cleanBody = sanitizeWhatsAppBody(withGreeting)
        const ccList = (copyRecipients || [])
          .map((c) => (c.email || '').trim())
          .filter(Boolean)
          .filter((e) => e.toLowerCase() !== finalRecipient.toLowerCase())
          .join(',')
        const preferred = getPreferredEmailClient()
        openEmailComposer(
          preferred || 'desktop',
          ccList ? `${finalRecipient},${ccList}` : finalRecipient,
          subject,
          cleanBody,
        )
        toast({
          title: 'E-MAIL PREPARADO',
          description: `LINK DE APROVAÇÃO DA PROPOSTA ${officialNum} CARREGADO NO E-MAIL.`,
        })
      }

      // Registro leve no histórico/observação existente da proposta (tag [Último Envio: ...])
      if (workingProp.id) {
        recordProposalSentOrPrinted(workingProp.id, channel, {
          currentStatus: workingProp.status,
          currentCommercialStatus: workingProp.commercial_status,
          currentNotes: workingProp.notes,
        })
          .then(() => loadData())
          .catch(() => null)
      }
    } catch (err: any) {
      console.error('Erro ao reenviar link de aprovação:', err)
      toast({
        title: 'Erro ao reenviar link',
        description: err?.message || 'Falha ao reenviar o link de aprovação da proposta.',
        variant: 'destructive',
      })
    } finally {
      setApprovalResendLoadingId(null)
    }
  }

  // onSend do SendRecipientModal do reenvio: aplica o destinatário confirmado
  const handleResendRecipientSend = async (
    channel: SendChannel,
    recipient: string,
    extras?: SendExtrasPayload,
  ) => {
    const workingProp = resendWorkingProp
    const client = resendRecipientClient
    if (!workingProp) return
    const officialNum = formatProposalOfficialNumber(
      workingProp.number,
      workingProp.proposal_seq,
      workingProp.proposal_year,
    )
    await executeResendApprovalLink(
      workingProp,
      client,
      resendModalChannelRef.current,
      officialNum,
      recipient,
      extras?.contact?.name || null,
      extras?.copyRecipients,
      // [0.0.1066] SEM VALORES vem marcado por padrão no reenvio (extras.hidePrices)
      extras?.hidePrices,
    )
  }

  // [0.0.1252] onSend do SendRecipientModal do REENVIO pela LISTAGEM: dispara com
  // o destinatário confirmado (e cópias marcadas). hidePrices vem da escolha
  // COM/SEM VALORES feita na listagem — este modal não tem o toggle.
  const handleResendDocSend = async (
    channel: SendChannel,
    recipient: string,
    extras?: SendExtrasPayload,
  ) => {
    const target = resendDocTarget
    if (!target) return
    const { proposal, hidePrices = false, attachments } = target

    if (channel === 'whatsapp') {
      await executeSendWhatsApp(
        proposal,
        attachments,
        hidePrices,
        recipient,
        extras?.copyRecipients,
      )
    } else {
      const ccList = (extras?.copyRecipients || [])
        .map((c) => (c.email || '').trim())
        .filter(Boolean)
        .filter((e) => e.toLowerCase() !== recipient.toLowerCase())
      try {
        const docText = await getDocumentTextByKey('envio_proposta')
        if (docText?.content) {
          ;(window as any).__mrt_list_doc_template = docText.content
        }
      } catch {
        /* intentionally ignored */
      }
      const preferred = getPreferredEmailClient()
      if (preferred) {
        await dispatchEmailWithClient(
          preferred,
          proposal,
          attachments,
          hidePrices,
          recipient,
          ccList,
        )
      } else {
        setPendingEmailProposal(proposal)
        setPendingEmailHidePrices(hidePrices)
        setPendingEmailAttachments(attachments)
        setPendingEmailRecipient(recipient)
        setPendingEmailCcList(ccList)
        setEmailChoiceModalOpen(true)
      }
    }
    setResendDocTarget(null)
  }

  const getProposalTotal = (prop: ServiceProposalModel): number => {
    if (typeof prop.total === 'number' && !isNaN(prop.total) && prop.total > 0) {
      return prop.total
    }
    const anyProp = prop as any
    if (
      typeof anyProp.total_amount === 'number' &&
      !isNaN(anyProp.total_amount) &&
      anyProp.total_amount > 0
    ) {
      return anyProp.total_amount
    }
    const items = parseProposalItems(prop.items)
    if (items.length > 0) {
      const sum = items.reduce((acc, it) => {
        const sub =
          typeof it.subtotal === 'number' && !isNaN(it.subtotal)
            ? it.subtotal
            : (it.quantity || 0) * (it.unitPrice || 0)
        return acc + sub
      }, 0)
      if (sum > 0) return sum
    }
    return prop.total ?? anyProp.total_amount ?? 0
  }

  const formatBRL = (val?: number) => formatCurrencyBRL(val)
  const formatDate = (dateStr?: string) => formatDate2Digits(dateStr)

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Cabeçalho da página — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              Comercial & Vendas
            </span>
            <span className="text-[11px] text-white/80 font-semibold uppercase">
              Orçamentos e Cotações com Envio WhatsApp
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase">
            Proposta de serviço
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl">
            Elabore cotações personalizadas com peças e serviços do catálogo, calcule totais e envie
            diretamente ao WhatsApp do cliente (compras ou financeiro).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(isAdmin || canExport) && (
            <ExportDataButton
              headerAction
              filename="PROPOSTAS_COMERCIAIS_MRT_BUSMAR"
              columns={[
                {
                  header: 'Nº PROPOSTA',
                  formatter: (p: ServiceProposalModel) =>
                    formatProposalOfficialNumber(p.number, p.proposal_seq, p.proposal_year),
                },
                {
                  header: 'Nº OS VINCULADA',
                  formatter: (p: ServiceProposalModel) => p.ref_order_number || '',
                },
                {
                  header: 'CLIENTE',
                  formatter: (p: ServiceProposalModel) => p.expand?.client?.name || 'NÃO INFORMADO',
                },
                {
                  header: 'DATA EMISSÃO',
                  formatter: (p: ServiceProposalModel) => formatDate(p.issue_date || p.created),
                },
                {
                  header: 'STATUS COMERCIAL',
                  formatter: (p: ServiceProposalModel) => resolveCommercialStatus(p).toUpperCase(),
                },
                {
                  header: 'VENDEDOR',
                  formatter: (p: ServiceProposalModel) =>
                    p.expand?.seller?.name || p.responsible_name || 'NÃO ATRIBUÍDO',
                },
                ...(canViewValues
                  ? [
                      {
                        header: 'VALOR TOTAL (R$)',
                        formatter: (p: ServiceProposalModel) =>
                          p.total_amount ? formatCurrencyBRL(p.total_amount) : 'R$ 0,00',
                      },
                    ]
                  : []),
              ]}
              data={proposals}
              tooltipText="EXPORTAR PROPOSTAS (CSV / EXCEL)"
            />
          )}

          {(isAdmin || canAdd) && (
            <ImportDataModal
              title="IMPORTAÇÃO DE PROPOSTAS DE SERVIÇO"
              headerAction
              templateFilename="MODELO_IMPORTACAO_PROPOSTAS"
              columns={proposalImportColumns}
              onImport={handleBatchImportProposals}
              onSuccess={loadData}
              buttonTooltip="IMPORTAR PROPOSTAS (CSV / EXCEL)"
            />
          )}

          {canAdd && (
            <Button
              onClick={() => navigate('/propostas/nova')}
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              <Plus className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
              <span style={{ color: '#FFFFFF' }}>NOVA PROPOSTA DE SERVIÇO</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros e Busca — Estilizada no Azul Oficial #2070A0 padrão Relatório Financeiro (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 flex flex-col gap-2.5">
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

          {/* 2. STATUS COMERCIAIS */}
          <div className="w-full lg:w-56 shrink-0">
            <Select value={commercialFilter} onValueChange={(v: any) => setCommercialFilter(v)}>
              <SelectTrigger
                data-header-filter="true"
                className="h-10 rounded-xl bg-white/10 border-white/20 text-white text-xs font-semibold uppercase"
              >
                <SelectValue placeholder="TODOS OS STATUS COMERCIAIS" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#D6E3EE] dark:border-[#203144]">
                <SelectItem value="all" className="text-xs font-semibold uppercase">
                  TODOS OS STATUS COMERCIAIS
                </SelectItem>
                <SelectItem value="Em Digitação" className="text-xs font-semibold uppercase">
                  EM DIGITAÇÃO
                </SelectItem>
                <SelectItem value="Enviada" className="text-xs font-semibold uppercase">
                  ENVIADA
                </SelectItem>
                <SelectItem value="Visualizada" className="text-xs font-semibold uppercase">
                  VISUALIZADA
                </SelectItem>
                <SelectItem value="Aprovada" className="text-xs font-semibold uppercase">
                  APROVADA
                </SelectItem>
                <SelectItem value="Não Aprovada" className="text-xs font-semibold uppercase">
                  NÃO APROVADA
                </SelectItem>
                <SelectItem value="Vencida" className="text-xs font-semibold uppercase">
                  VENCIDA
                </SelectItem>
                <SelectItem value="Cancelada" className="text-xs font-semibold uppercase">
                  CANCELADA
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* 3. VENDEDOR */}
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
                  <SelectItem key={s.id} value={s.name} className="text-xs font-semibold uppercase">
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

          {/* [0.0.840] Exportar PDF / Imprimir a lista FILTRADA atual (mesma posição da lista de OS) */}
          <div className="flex items-center gap-1.5 shrink-0">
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
                {proposals.length > 0 && ` (${proposals.length} PROPOSTA(S) ENCONTRADA(S))`}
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
      </div>

      {/* Lista / Tabela */}
      <div className="bg-white dark:bg-[#141E2B] rounded-3xl border border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#2070A0] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0]">
              Carregando propostas comerciais...
            </p>
          </div>
        ) : proposals.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileText className="h-10 w-10 text-[#2070A0] opacity-60 mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-white">
              Nenhuma proposta encontrada
            </h3>
            <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] max-w-sm mx-auto mt-1 mb-4">
              Crie orçamentos para cotações de corte a laser, plasma e dobra de chapas industriais.
            </p>
            {canAdd && (
              <Button
                onClick={() => navigate('/propostas/nova')}
                className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white text-xs font-semibold"
              >
                + Criar Primeira Proposta
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#2070A0] text-white font-bold tracking-wider text-[11px] uppercase">
                  <th className="py-4 px-6 font-semibold uppercase">N.º DA PROPOSTA</th>
                  <th className="py-4 px-4 font-semibold uppercase">N.º OS</th>
                  <th className="py-4 px-4 font-semibold uppercase">CLIENTE</th>
                  <th className="py-4 px-4 font-semibold uppercase">DATA</th>
                  <th
                    className="py-4 px-4 font-semibold uppercase"
                    title="STATUS COMERCIAL E CONDIÇÃO DE FATURAMENTO"
                  >
                    STATUS / FATURAMENTO
                  </th>
                  {canViewValues && (
                    <th className="py-4 px-4 font-semibold text-right uppercase">VALOR</th>
                  )}
                  <th className="py-4 px-6 font-semibold text-right uppercase">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {paginatedProposals.map((prop) => {
                  const resolvedStatus = resolveCommercialStatus(prop)
                  const offPropNum = formatProposalOfficialNumber(
                    prop.number,
                    prop.proposal_seq,
                    prop.proposal_year,
                  )
                  const rawPropNum = (prop.number || '').trim()
                  const refOrd = (prop.ref_order_number || '').trim()

                  // Localiza a OS correspondente
                  const matchedOrder = serviceOrdersList.find((ord) => {
                    const refProp = (ord.ref_proposal_number || '').trim()
                    if (refProp && (refProp === offPropNum || refProp === rawPropNum)) {
                      return true
                    }
                    if (refOrd && (ord.number === refOrd || ord.id === refOrd)) {
                      return true
                    }
                    return false
                  })
                  const hasLinkedOrder = Boolean(matchedOrder || refOrd)

                  const isApprovedStatus =
                    resolvedStatus.trim().toLowerCase() === 'aprovada' ||
                    resolvedStatus.trim().toLowerCase().startsWith('aprovad')

                  // O realce verde e badge reforçado só aparecem quando NÃO tem ordem de serviço gerada
                  const isApprovedRow = isApprovedStatus && !hasLinkedOrder

                  return (
                    <tr
                      key={prop.id}
                      onClick={() => navigate(`/propostas/${prop.id}`)}
                      className={`transition-colors cursor-pointer ${
                        isApprovedRow ? 'bg-[#F2FAF4] hover:bg-[#E8F5EB]' : 'hover:bg-[#F9FCF8]'
                      }`}
                    >
                      {/* 1. Nº da Proposta (padronizado com rótulo + número) */}
                      <td
                        className="py-3 px-4 whitespace-nowrap"
                        style={isApprovedRow ? { boxShadow: 'inset 2mm 0 0 0 #16A34A' } : undefined}
                      >
                        <div className="flex flex-col gap-0.5">
                          <div>
                            <span
                              className="font-mono font-bold text-xs text-[#3F6B37] bg-[#EDF4E9] px-2 py-0.5 rounded-md border border-[#DCE8D6] inline-block uppercase"
                              title={`PROPOSTA COMERCIAL: ${offPropNum}`}
                            >
                              {offPropNum}
                            </span>
                          </div>
                          {prop.local_execucao && (
                            <span className="text-[10px] text-[#6E7A68] uppercase truncate max-w-[140px]">
                              • {prop.local_execucao.toUpperCase()}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 1.1 Coluna N.º OS (imediatamente ao lado de Proposta, no mesmo padrão de badge do PS nº) */}
                      <td
                        className="py-3 px-3 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {(() => {
                          if (matchedOrder) {
                            const formattedMatchedOrder = formatOrderOfficialNumber(
                              matchedOrder.number,
                              matchedOrder.order_seq,
                              matchedOrder.order_year,
                            )
                            return (
                              <Link
                                to={`/ordens-servico/${matchedOrder.id}`}
                                className="font-mono font-bold text-xs text-[#245D9E] bg-[#EFF5FC] hover:bg-[#DCE9F8] px-2 py-0.5 rounded-md border border-[#BFD9F5] transition-colors inline-flex items-center gap-1 uppercase"
                                title={`Abrir Ordem de Serviço ${formattedMatchedOrder}`}
                              >
                                <span>{formattedMatchedOrder.toUpperCase()}</span>
                              </Link>
                            )
                          }

                          // Se a proposta apenas guarda a string do ref_order_number
                          if (refOrd) {
                            const formattedRefOrd = formatOrderOfficialNumber(refOrd)
                            return (
                              <span
                                className="font-mono font-bold text-xs text-[#245D9E] bg-[#EFF5FC] px-2 py-0.5 rounded-md border border-[#BFD9F5] uppercase"
                                title="Número da OS vinculada"
                              >
                                {formattedRefOrd.toUpperCase()}
                              </span>
                            )
                          }

                          return <span className="text-[#6E7A68] font-mono text-xs">—</span>
                        })()}

                        {/* [0.0.840] NF nº X (azul) quando a OS vinculada tem NF no contas a receber — mesmo padrão da lista de OS */}
                        {(() => {
                          const nfs = matchedOrder
                            ? invoiceNumbersByOrder[matchedOrder.id] ||
                              invoiceNumbersByOrder[
                                (matchedOrder.number || '').trim().toLowerCase()
                              ] ||
                              []
                            : []
                          if (nfs.length === 0) return null
                          return (
                            <div className="mt-1 flex flex-col gap-0.5">
                              {nfs.map((nf) => (
                                <span
                                  key={nf}
                                  className="font-mono font-bold text-[10px] text-[#2070A0] dark:text-[#7FC0E0] uppercase whitespace-nowrap"
                                  title={`NOTA FISCAL Nº ${nf} (CONTAS A RECEBER DA OS DESTA PROPOSTA)`}
                                >
                                  NF Nº {nf}
                                </span>
                              ))}
                            </div>
                          )
                        })()}
                      </td>

                      {/* 2. Cliente */}
                      <td className="py-4 px-4">
                        {(() => {
                          // [0.0.1116] Fallback: o expand projetado pode não vir (falha
                          // pontual) — usa o cadastro já em memória antes de marcar
                          // "CLIENTE NÃO INFORMADO".
                          const propClient =
                            prop.expand?.client || clients.find((c) => c.id === prop.client) || null
                          if (!propClient) {
                            return (
                              <span className="font-medium text-xs text-[#6E7A68] uppercase">
                                CLIENTE NÃO INFORMADO
                              </span>
                            )
                          }
                          return (
                            <>
                              <div className="flex items-center gap-1.5">
                                <Link
                                  to={`/clientes/${propClient.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1 rounded-md text-[#5B8C51] hover:text-[#3F6B37] hover:bg-[#EDF4E9] transition-colors shrink-0"
                                  title={`ABRIR FICHA DO CLIENTE ${propClient.name.toUpperCase()}`}
                                  aria-label={`Abrir ficha do cliente ${propClient.name}`}
                                >
                                  <Building className="h-3.5 w-3.5" />
                                </Link>
                                <span className="font-bold text-sm text-[#22301E] truncate max-w-[240px] uppercase">
                                  {propClient.name.toUpperCase()}
                                </span>
                              </div>
                              {/* [0.0.1082] NOME FANTASIA abaixo da razão social (azul do sistema) */}
                              {propClient.trade_name && (
                                <p className="text-[11px] font-semibold text-[#2070A0] dark:text-[#7FC0E0] truncate max-w-[240px] uppercase pl-5 mt-0.5">
                                  {propClient.trade_name}
                                </p>
                              )}
                            </>
                          )
                        })()}
                      </td>

                      {/* 3. Data (issue_date, pt-BR) */}
                      <td className="py-4 px-4 text-[#22301E] whitespace-nowrap font-mono text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
                          <span>{formatDate(prop.issue_date || prop.created)}</span>
                        </div>
                      </td>

                      {/* 4. Status Comercial Resolvido & Condição de Faturamento */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 items-start">
                          {(() => {
                            const resolvedComm = resolveCommercialStatus(prop)
                            const style = getCommercialStatusStyle(resolvedComm)
                            // Badge reforçado somente quando APROVADA e SEM ordem de serviço vinculada
                            const isApprovedBadge = isApprovedStatus && !hasLinkedOrder

                            if (isApprovedBadge) {
                              return (
                                <span
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-[#15803D] text-white border border-[#166534] shadow-2xs uppercase tracking-wide"
                                  title="PROPOSTA APROVADA PELO CLIENTE (AGUARDANDO OS)"
                                >
                                  <CheckCircle2 className="h-3 w-3 text-white stroke-[2.5]" />
                                  APROVADA
                                </span>
                              )
                            }

                            // VERDE FORTE: badge de status usa SEMPRE fundo sólido + texto branco
                            // (regra: nunca texto claro sobre fundo claro). Os inline styles
                            // claros (style.bg/style.text) NÃO são mais aplicados — eles
                            // sobrescreviam o badgeClass verde forte de volta para verde pálido.
                            return (
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border uppercase text-white shadow-2xs ${style.badgeClass}`}
                                style={{
                                  backgroundColor: style.solidBg,
                                  borderColor: style.border,
                                  color: style.solidText,
                                }}
                              >
                                {resolvedComm.toUpperCase()}
                              </span>
                            )
                          })()}
                          {prop.authorization_status && (
                            <span
                              className="text-[10px] text-[#6E7A68] font-medium uppercase"
                              title={`CONDIÇÃO DE FATURAMENTO: ${prop.authorization_status.toUpperCase()}`}
                            >
                              {prop.authorization_status.toUpperCase()}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 4.1. Valor Total da Proposta (R$ alinhado à direita) */}
                      {canViewValues && (
                        <td className="py-4 px-4 text-right whitespace-nowrap font-mono text-xs font-bold text-[#22301E]">
                          {formatBRL(getProposalTotal(prop))}
                        </td>
                      )}

                      {/* 5. Ações (apenas ícones com tooltip nativo em CAIXA ALTA) */}
                      <td
                        className="py-4 px-6 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botão EXPORTAR PDF (Dropdown COM VALORES / SEM VALORES) */}
                          {(isAdmin || canPrint || canPrintWithValue) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={exportingPdfId === prop.id}
                                  className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                                  title="EXPORTAR PDF"
                                  aria-label="EXPORTAR PDF"
                                >
                                  {exportingPdfId === prop.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                                  ) : (
                                    <FileDown className="h-4 w-4" />
                                  )}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="rounded-xl border-[#A5CBE3] min-w-[170px]"
                              >
                                {canViewValues && (
                                  <DropdownMenuItem
                                    onClick={() => handleExportProposalPdfFromList(prop, false)}
                                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                                  >
                                    COM VALORES
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  onClick={() => handleExportProposalPdfFromList(prop, true)}
                                  className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                                >
                                  SEM VALORES
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}

                          {/* Botão IMPRIMIR (Dropdown COM VALORES / SEM VALORES) */}
                          {canPrint && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                                  title="IMPRIMIR PROPOSTA"
                                  aria-label="IMPRIMIR PROPOSTA"
                                >
                                  <Printer className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="rounded-xl border-[#A5CBE3] min-w-[170px]"
                              >
                                {canPrintWithValue && canViewValues && (
                                  <DropdownMenuItem
                                    onClick={() => handlePrintProposalFromList(prop, false)}
                                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                                  >
                                    COM VALORES
                                  </DropdownMenuItem>
                                )}
                                {canPrintWithoutValue && (
                                  <DropdownMenuItem
                                    onClick={() => handlePrintProposalFromList(prop, true)}
                                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                                  >
                                    SEM VALORES
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}

                          {/* Botão GERAR OS — apenas proposta APROVADA sem OS vinculada */}
                          {isApprovedStatus && !hasLinkedOrder && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/propostas/${prop.id}`)}
                              className="h-8 w-8 p-0 rounded-lg text-[#3F6B37] hover:text-[#2C5028] hover:bg-[#EDF4E9] transition-colors flex items-center justify-center"
                              title="GERAR OS"
                              aria-label="GERAR OS"
                            >
                              <ClipboardList className="h-4 w-4" />
                            </Button>
                          )}

                          {/* Botão VER PROPOSTA */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/propostas/${prop.id}?view=1`)}
                            className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                            title="VER PROPOSTA"
                            aria-label="VER PROPOSTA"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>

                          {/* Botão REENVIAR (Dropdown com WhatsApp e E-mail, cada um com submenu ou opções direta COM/SEM VALORES) */}
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:text-[#1B5E86] hover:bg-[#F2F7FA] transition-colors flex items-center justify-center"
                                title="REENVIAR PROPOSTA"
                                aria-label="REENVIAR PROPOSTA"
                              >
                                <RotateCw className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="rounded-xl border-[#DCE8D6] min-w-[190px]"
                            >
                              {canViewValues && (
                                <DropdownMenuItem
                                  onClick={() => handleSendWhatsApp(prop, false)}
                                  className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase text-[#2070A0]"
                                >
                                  <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                                  WHATSAPP (COM VALORES)
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => handleSendWhatsApp(prop, true)}
                                className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase text-[#22301E]"
                              >
                                <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                                WHATSAPP (SEM VALORES)
                              </DropdownMenuItem>
                              {canViewValues && (
                                <DropdownMenuItem
                                  onClick={() => handleSendEmail(prop, false)}
                                  className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase text-[#2070A0]"
                                >
                                  <Mail className="h-3.5 w-3.5 text-[#2070A0]" />
                                  E-MAIL (COM VALORES)
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => handleSendEmail(prop, true)}
                                className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase text-[#22301E]"
                              >
                                <Mail className="h-3.5 w-3.5 text-[#2070A0]" />
                                E-MAIL (SEM VALORES)
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          {/* [0.0.979] REENVIAR LINK DE APROVAÇÃO — apenas proposta ENVIADA,
                              ainda não aprovada e ainda não visualizada pelo cliente */}
                          {canResendApprovalLink(prop) && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={approvalResendLoadingId === prop.id}
                                  className="h-8 w-8 p-0 rounded-lg text-[#3F6B37] hover:text-[#2C5028] hover:bg-[#EDF4E9] transition-colors flex items-center justify-center"
                                  title="REENVIAR LINK DE APROVAÇÃO"
                                  aria-label="REENVIAR LINK DE APROVAÇÃO"
                                >
                                  {approvalResendLoadingId === prop.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin text-[#3F6B37]" />
                                  ) : (
                                    <Send className="h-4 w-4" />
                                  )}
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className="rounded-xl border-[#DCE8D6] min-w-[220px]"
                              >
                                <DropdownMenuItem
                                  onClick={() => handleResendApprovalLink(prop, 'whatsapp')}
                                  className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase text-[#3F6B37]"
                                >
                                  <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                                  WHATSAPP — LINK DE APROVAÇÃO
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleResendApprovalLink(prop, 'email')}
                                  className="text-xs font-semibold cursor-pointer flex items-center gap-2 py-2 uppercase text-[#22301E]"
                                >
                                  <Mail className="h-3.5 w-3.5 text-[#2070A0]" />
                                  E-MAIL — LINK DE APROVAÇÃO
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}

                          {/* [0.0.842] Ícone de excluir removido das ações da lista —
                              a exclusão continua disponível no cabeçalho/rodapé da PS */}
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
              totalItems={proposals.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          </div>
        )}
      </div>

      {/* Visualização de Impressão (oculta em tela, ativada no window.print) */}
      <div className="hidden print:block">
        {printingProposal && (
          <ProposalPrintView
            proposal={printingProposal}
            hidePrices={printHidePrices || !canViewValues}
            hidePaymentTerms={!canViewPaymentTerms}
            contact={printContact}
          />
        )}
      </div>

      {/* DIÁLOGO PÓS-IMPRESSÃO: "Deseja imprimir sem valor em seguida?" */}
      <Dialog open={postPrintDialogOpen} onOpenChange={setPostPrintDialogOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#1B2A38] dark:text-white flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#2070A0]" />
              Impressão da Proposta
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0]">
              Você acabou de imprimir a proposta com valor. Deseja realizar a impressão da versão
              técnica <strong>sem valor</strong> em seguida para a equipe de fábrica?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPostPrintDialogOpen(false)}
              className="rounded-xl border-[#D6E3EE]"
            >
              Não, apenas com valor
            </Button>
            {canPrintWithoutValue && (
              <Button
                type="button"
                onClick={() => {
                  const targetProposal = printingProposal
                  setPostPrintDialogOpen(false)
                  if (targetProposal) {
                    setTimeout(() => {
                      handlePrintProposalFromList(targetProposal, true)
                    }, 150)
                  }
                }}
                className="rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white font-semibold"
              >
                Sim, Imprimir Sem Valor
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Cancelamento da Proposta com Senha de Gerente/Admin */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-lg rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Ban className="h-5 w-5 text-[#C76A5A]" />
              Cancelar Proposta de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja cancelar a proposta{' '}
              <strong className="text-[#22301E]">
                {proposalToCancel
                  ? formatProposalOfficialNumber(
                      proposalToCancel.number,
                      proposalToCancel.proposal_seq,
                      proposalToCancel.proposal_year,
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
                placeholder="Descreva o motivo pelo qual a proposta está sendo cancelada..."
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
                setProposalToCancel(null)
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
              onClick={handleCancelProposal}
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
                  {pendingResendTarget?.proposal
                    ? ` · ${formatProposalOfficialNumber(
                        pendingResendTarget.proposal.number,
                        pendingResendTarget.proposal.proposal_seq,
                        pendingResendTarget.proposal.proposal_year,
                      )}`
                    : ''}
                </p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#556350] leading-relaxed pt-1">
              Deseja anexar arquivos (PDF, desenhos DWG/DXF, fotos ou comprovantes) para serem
              enviados junto abaixo da proposta?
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
              className="rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white text-xs font-semibold h-10 px-4"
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

      {/* Modal Confirmação de Reenvio para Proposta Cancelada */}
      <Dialog open={resendCancelledModalOpen} onOpenChange={setResendCancelledModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#C76A5A]" />
              Proposta Cancelada
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Esta proposta está marcada como <strong>Cancelada</strong>. Deseja realmente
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
                  promptResendWithAttachments(action.proposal, action.channel)
                }
              }}
              className="h-9 px-4 rounded-xl font-semibold bg-[#2070A0] hover:bg-[#185B84] text-white"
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
          if (pendingEmailProposal) {
            void dispatchEmailWithClient(
              clientOption,
              pendingEmailProposal,
              pendingEmailAttachments,
              pendingEmailHidePrices,
              pendingEmailRecipient || undefined,
              pendingEmailCcList,
            )
            setPendingEmailProposal(null)
            setPendingEmailAttachments([])
            setPendingEmailHidePrices(false)
            setPendingEmailRecipient('')
            setPendingEmailCcList([])
          }
        }}
      />

      {/* [0.0.1060] Modal de destinatários do REENVIO do link de aprovação —
          mesma montagem do ENVIAR da PS (docFormat="link", sem extras, cópias
          habilitadas). onSend aplica o destinatário/copias confirmados. */}
      <SendRecipientModal
        open={resendRecipientModalOpen}
        onOpenChange={setResendRecipientModalOpen}
        title={`Reenviar link de aprovação ${resendWorkingProp ? formatProposalOfficialNumber(resendWorkingProp.number, resendWorkingProp.proposal_seq, resendWorkingProp.proposal_year) : ''}`}
        clientRecipients={resendRecipientOptions}
        copyRecipients={resendRecipientOptions}
        docFormat="link"
        enableExtras={false}
        defaultPhone={resendDefaultPhone}
        defaultEmail={resendDefaultEmail}
        banks={[]}
        units={[]}
        onSend={handleResendRecipientSend}
      />

      {/* [0.0.1252] Modal de destinatários do REENVIO da proposta pela LISTAGEM —
          mesma montagem do cadastro: usuário escolhe a pessoa (contato principal
          + cards 3/4/5) antes do disparo; com 1 contato só a listagem envia direto. */}
      <SendRecipientModal
        open={resendDocModalOpen}
        onOpenChange={setResendDocModalOpen}
        title={`Reenviar proposta ${resendDocTarget ? formatProposalOfficialNumber(resendDocTarget.proposal.number, resendDocTarget.proposal.proposal_seq, resendDocTarget.proposal.proposal_year) : ''}`}
        clientRecipients={resendDocOptions}
        copyRecipients={resendDocOptions}
        docFormat="link"
        enableExtras={false}
        defaultPhone={resendDocDefaultPhone}
        defaultEmail={resendDocDefaultEmail}
        banks={[]}
        units={[]}
        onSend={handleResendDocSend}
      />

      {/* Modal Excluir Proposta */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[85vh] overflow-y-auto">
          <DialogHeader className="space-y-2">
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2 uppercase">
              <Trash2 className="h-5 w-5" />
              EXCLUIR PROPOSTA COMERCIAL
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              TEM CERTEZA QUE DESEJA EXCLUIR ESTA PROPOSTA DE SERVIÇO? ESTA AÇÃO NÃO PODERÁ SER
              DESFEITA.
            </DialogDescription>
            {proposalToDelete && (
              <div className="p-2.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs font-mono font-bold text-[#22301E] uppercase">
                {formatProposalOfficialNumber(
                  proposalToDelete.number,
                  proposalToDelete.proposal_seq,
                  proposalToDelete.proposal_year,
                )}
              </div>
            )}
            {(() => {
              if (!proposalToDelete) return null
              const offNum = formatProposalOfficialNumber(
                proposalToDelete.number,
                proposalToDelete.proposal_seq,
                proposalToDelete.proposal_year,
              )
              const rawNum = (proposalToDelete.number || '').trim()
              const refOrd = (proposalToDelete.ref_order_number || '').trim()
              const matched = serviceOrdersList.find((ord) => {
                const refP = (ord.ref_proposal_number || '').trim()
                if (refP && (refP === offNum || refP === rawNum)) return true
                if (refOrd && (ord.number === refOrd || ord.id === refOrd)) return true
                return false
              })
              const ordDisplay = matched?.number || refOrd
              if (!ordDisplay) return null
              return (
                <div className="p-2.5 rounded-xl bg-[#FFF8F7] border border-[#F6C6C0] text-[11px] text-[#C76A5A] font-semibold flex items-center gap-1.5 uppercase">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#C76A5A]" />
                  <span>
                    PROPOSTA VINCULADA À ORDEM DE SERVIÇO{' '}
                    <strong>{ordDisplay.toUpperCase()}</strong>. EXCLUA PRIMEIRO A ORDEM DE SERVIÇO.
                  </span>
                </div>
              )
            })()}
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
