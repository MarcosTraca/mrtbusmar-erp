import React, { useState, useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import {
  FileText,
  Plus,
  ArrowRightLeft,
  Calendar,
  Check,
  Building,
  UserPlus,
  Trash2,
  Printer,
  FileDown,
  Copy,
  ClipboardList,
  MessageCircle,
  Mail,
  Star,
  ExternalLink,
  Loader2,
  Save,
  ArrowLeft,
  X,
  Tag,
  Wrench,
  Clock,
  Send,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Lock,
  UserCheck,
  Download,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  AlertTriangle,
  ArrowUp,
  Edit,
  Paperclip,
  Search,
  Upload,
  KeyRound,
  AlertCircle,
  Link2,
  Info,
  Pencil,
} from 'lucide-react'
import { CardNotesIndicator } from '@/components/CardNotesIndicator'
import { InternalUseBadge } from '@/components/InternalUseBadge'
import {
  formatCurrencyBRL,
  formatCurrencyValue,
  parseCurrencyInput,
  formatDate2Digits,
  formatDateTime2Digits,
  formatZeroPad,
  formatInstallmentLabel,
  normalizeSearch,
} from '@/lib/formatters'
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
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  getServiceProposalById,
  createServiceProposal,
  updateServiceProposal,
  deleteServiceProposal,
  cancelServiceProposal,
  formatProposalOfficialNumber,
  parseProposalNumberParts,
  getNextProposalNumber,
  buildProposalWhatsAppUrl,
  buildProposalMailtoUrl,
  buildProposalMessageBody,
  getProposalReviewUrl,
  getProposalShareUrl,
  addProposalInternalComment,
  updateProposalInternalComment,
  deleteProposalInternalComment,
  parseProposalInternalComments,
  checkProposalLinkedServiceOrder,
  resolveProposalLinkedOrderForSave,
  INVOICE_TYPES,
  type ServiceProposalModel,
  type ServiceProposalStatus,
  type ProposalItem,
  type ProposalInstallment,
  type ProposalAttachmentItem,
  type ProposalInternalComment,
  type CommentAttachmentItem,
  downloadProposalAttachment,
  syncProposalToLinkedOrder,
  uploadProposalAttachment,
  parseProposalAttachments,
  parseProposalInstallments,
  parseValueComposition,
  createMirrorServiceOrder,
  sanitizeProposalItemsServiceTypes,
} from '@/services/serviceProposals'
import {
  hasPendingAttachmentData,
  uploadAttachmentDataUrls,
  sanitizeSavedAttachments,
} from '@/lib/attachmentUpload'
// [0.0.1213] anexos de NF (XML/PDF) e pedido de compra (OC) vindos do FINANCEIRO
import {
  loadFinanceLinkedAttachments,
  type FinanceLinkedAttachment,
} from '@/lib/financeLinkedAttachments'
import {
  uploadCommentPendingAttachments,
  sanitizeCommentAttachmentsForPayload,
} from '@/lib/commentAttachmentUpload'
import {
  getDocumentTextByKey,
  getProposalPredeterminedNotes,
  getLoggedCollaboratorSignature,
} from '@/services/documentTexts'
import { createNotification } from '@/services/notifications'
import {
  getClients,
  updateClient,
  parseClientContactList,
  type ClientModel,
  type ClientContactPerson,
} from '@/services/clients'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import { composeInvoiceNotesWithPurchaseOrder } from '@/lib/invoiceNotesPrefix'
import { getSellers } from '@/services/sellers'
import { ClienteAutocomplete } from '@/components/ClienteAutocomplete'
import { QuickClientModal } from '@/components/QuickClientModal'
import { NewClientChoiceDialog } from '@/components/NewClientChoiceDialog'
import { QuickTransportadoraModal } from '@/components/QuickTransportadoraModal'
import { getTransportadoras, type TransportadoraModel } from '@/services/transportadoras'
import {
  TransporteVolumeSection,
  type VolumeItemRow,
  parseVolumeItemsList,
  createEmptyVolumeItemRow,
} from '@/components/TransporteVolumeSection'
import { getItems, type ItemModel } from '@/services/items'
import {
  getPaymentMethods,
  type PaymentMethodModel,
  calculateInstallmentDayOffsets,
  calculateDueDatePreviews,
  calculateDividedCashAmounts,
  calculateSingleDueDate,
} from '@/services/paymentMethods'
import {
  getProductionTypes,
  DEFAULT_PRODUCTION_TYPES,
  type ProductionTypeModel,
} from '@/services/productionTypes'
import {
  getCommercialStatuses,
  type CommercialStatusModel,
  type CanonicalCommercialStatus,
  getCommercialStatusStyle,
  resolveCommercialStatus,
  isApprovedCommercialStatus,
  isFinalCommercialStatus,
  normalizeCommercialStatusName,
} from '@/services/commercialStatuses'
import { recordProposalSentOrPrinted } from '@/services/serviceProposals'
import { getServiceOrders, type ServiceOrderModel } from '@/services/serviceOrders'
import { logProposalBillingValidation } from '@/services/creditAnalysis'
import { checkBillingPermission, type BillingPermissionResult } from '@/services/billingPermissions'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  type ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { getClientDebtSummary, type ClientDebtSummary } from '@/services/finance'
import {
  getCreditAnalysisHistory,
  requestBillingReleaseFromProposal,
  requestCreditLimitIncrease,
} from '@/services/creditAnalysis'
import { ProposalPrintView } from '@/components/ProposalPrintView'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
// [0.0.1229] Guard anti-toast durante a impressão (mesmo padrão da OS 0.0.879):
// os toasts "WHATSAPP ABERTO" disparados logo antes do window.print() vazavam
// para o papel e empurravam a folha para baixo (espaço gigante).
import { setPrintSuppressingToasts } from '@/components/ui/guardedSonner'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import { useSendItemPermission } from '@/hooks/useSendItemPermission'
import {
  SendRecipientModal,
  SendChannel,
  type SendExtrasPayload,
} from '@/components/SendRecipientModal'
import {
  applyCanonicalGreeting,
  composeFinalMessage,
  normalizeSendDocFormat,
  type SendExtras,
} from '@/lib/sendPayloads'
import { collectClientRecipients } from '@/lib/clientRecipients'
import { getActiveBanks, type BankModel } from '@/services/banks'
import { extractCompanyOperatingHours } from '@/lib/sendingSchedule'
// [0.0.1356] horário de entrega/retirada vem de Minha Empresa (company_profile.pickup_hours)
import { getCompanyPickupHoursTextAsync, resolvePickupHoursText } from '@/lib/companyPickupHours'
import { getProductionUnits, type ProductionUnitModel } from '@/services/production'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE, HEADER_ICON_BTN_CLASS } from '@/lib/headerActionStyles'
import {
  normalizeWaNumber,
  isValidWaNumber,
  isValidRecipientEmail,
  formatWaDisplay,
} from '@/lib/recipientUtils'
import { Ban, RotateCcw } from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import {
  EmailClientChoiceModal,
  getPreferredEmailClient,
  setPreferredEmailClient,
  openEmailComposer,
  type EmailClientOption,
} from '@/components/EmailClientChoiceModal'
import {
  getProposalHistory,
  recordProposalHistory,
  type ProposalHistoryModel,
} from '@/services/proposalHistory'
import { exportProposalToPdf } from '@/lib/pdfExport'
import { formatRecipientContactDisplay } from '@/lib/recipientUtils'

import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { History as HistoryIcon, Layers } from 'lucide-react'

// Desacoplamento estrito: serviceTypes não é extraído de description
function parseLegacyServices(_desc?: string): string[] {
  return []
}

// [0.0.1172] Anexos de comentário (PS): mesmo tratamento dos anexos do card —
// o JSON internal_comments NUNCA recebe base64/blob:, só a referência (URL pública).
// Anexos grandes (>1MB) sobem antes por upload real no campo 'files'.
async function prepareCommentAttachmentsForSave(
  proposalId: string,
  comments: ProposalInternalComment[],
): Promise<ProposalInternalComment[]> {
  const withUrls = await uploadCommentPendingAttachments(
    'service_proposals',
    proposalId || '',
    comments as any,
  )
  return sanitizeCommentAttachmentsForPayload(withUrls as any) as ProposalInternalComment[]
}

/**
 * [0.0.1172] Upload real dos anexos pendentes da PS: sobe o conteúdo (data-URL) como
 * arquivo no campo 'files' do registro já salvo e grava as URLs públicas no
 * attachments_data — um PATCH extra, leve, sem risco de estourar o limite do PocketBase.
 * Usado no save (create/update) do PropostaForm.
 */
async function uploadProposalAttachmentsToFiles(
  proposalId: string,
  inMemoryAttachments: ProposalAttachmentItem[],
  saved: ServiceProposalModel,
): Promise<ServiceProposalModel> {
  if (!proposalId || !hasPendingAttachmentData(inMemoryAttachments as any)) return saved

  // [0.0.1172] A lista EM MEMÓRIA ainda tem os data-URLs — o payload salvo já veio
  // sanitizado e não serve de gatilho. Sobem como arquivos reais no campo 'files'
  // e a lista devolvida carrega as URLs públicas no lugar dos data-URLs.
  const updatedAttachments = await uploadAttachmentDataUrls(
    'service_proposals',
    proposalId,
    (inMemoryAttachments || []) as any,
  )
  const safeAttachments = sanitizeSavedAttachments(updatedAttachments as any)

  const updated = await pb.collection('service_proposals').update<any>(proposalId, {
    attachments_data: safeAttachments,
  })
  const merged: ServiceProposalModel = {
    ...saved,
    attachments_data: Array.isArray(updated.attachments_data)
      ? updated.attachments_data
      : (parseProposalAttachments(updated.attachments_data) as any),
  }
  return merged
}

/**
 * [0.0.1175] DUPLICAÇÃO da PS: o registro da cópia não existe ainda, então não há id
 * para receber o campo 'files'. A lista EM MEMÓRIA é sanitizada (JSON leve, sem
 * base64) antes do create; logo depois o CALLER sobe os data-URLs pelo
 * uploadAttachmentDataUrls usando o id do registro recém-criado. Função pura.
 */
function sanitizeDuplicateProposalAttachments(
  inMemoryAttachments: ProposalAttachmentItem[],
): ProposalAttachmentItem[] {
  return sanitizeSavedAttachments(inMemoryAttachments)
}

// Casamento tolerante entre o texto gravado da condição de pagamento e as formas
// cadastradas: remove sufixo entre parênteses (ex.: " (2X)"), trim e comparação
// case-insensitive/sem acentos. Usado na carga de proposta existente e na duplicação.
const stripPaymentTermParenSuffix = (s: string) => (s || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim()
const normalizePaymentTermText = (s: string) =>
  normalizeSearch(stripPaymentTermParenSuffix(s || ''))
    .replace(/\s+/g, ' ')
    .trim()
const matchPaymentMethodByText = (
  raw: string | null | undefined,
  list: PaymentMethodModel[],
): PaymentMethodModel | undefined => {
  const target = normalizePaymentTermText(raw || '')
  if (!target) return undefined
  let match = list.find((pm) => normalizePaymentTermText(pm.name || '') === target)
  if (!match) {
    match = list.find((pm) => {
      const nm = normalizePaymentTermText(pm.name || '')
      return nm !== '' && (nm.includes(target) || target.includes(nm))
    })
  }
  return match
}

// [0.0.986] Referência por ID: resolve a forma de pagamento cadastrada pelo ID salvo na
// proposta quando existir; propostas antigas (salvas só com texto) caem no casamento
// tolerante por texto como fallback.
const findPaymentMethodRef = (
  term: string | null | undefined,
  list: PaymentMethodModel[],
  byId?: string,
): PaymentMethodModel | undefined => {
  if (byId) {
    const byIdMatch = list.find((pm) => pm.id === byId)
    if (byIdMatch) return byIdMatch
  }
  return matchPaymentMethodByText(term, list)
}

export default function PropostaForm() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const isReadOnly = searchParams.get('view') === '1' || searchParams.get('readonly') === '1'
  const isDuplicate =
    searchParams.get('duplicate') === '1' || searchParams.get('duplicated') === '1'
  const isEditing = Boolean(id && id !== 'nova' && id !== 'novo')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const {
    canAdd,
    canUpdate: rawCanUpdate,
    canDelete: rawCanDelete,
    canEdit,
    canSave,
    canCancel,
    canPrint,
    canViewValues,
    canPrintWithValue,
    canPrintWithoutValue,
    canViewPaymentTerms,
    canViewFiles,
    canDeleteFiles,
    isAdmin,
  } = useModulePermission('propostas')

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [generatingOrder, setGeneratingOrder] = useState(false)
  const [proposalRecord, setProposalRecord] = useState<ServiceProposalModel | null>(null)

  // Permissão para liberação de faturamento (Administrador ou Financeiro)
  const [billingPermission, setBillingPermission] = useState<BillingPermissionResult>({
    canRelease: false,
    isAdmin: false,
    isFinanceRole: false,
    isSellerRole: false,
    canViewBillingConditions: false,
    canManageBillingConditions: false,
    roleTitle: '',
  })

  useEffect(() => {
    checkBillingPermission(user).then((res) => {
      setBillingPermission(res)
    })
  }, [user])

  // Resumo de débitos em atraso do cliente selecionado (identificação automática pelo Financeiro)
  const [clientDebtSummary, setClientDebtSummary] = useState<ClientDebtSummary>({
    hasDebts: false,
    overdueCount: 0,
    overdueTotal: 0,
    entries: [],
  })
  const [loadingDebtSummary, setLoadingDebtSummary] = useState(false)
  const [sendingCreditAnalysis, setSendingCreditAnalysis] = useState(false)
  const [limitIncreaseRequestedAmount, setLimitIncreaseRequestedAmount] = useState<number>(0)
  const [limitIncreaseRawInput, setLimitIncreaseRawInput] = useState<string>('')
  const [limitIncreaseJustification, setLimitIncreaseJustification] = useState<string>('')
  const [sendingLimitIncrease, setSendingLimitIncrease] = useState<boolean>(false)
  const [limitIncreaseSuccessStatus, setLimitIncreaseSuccessStatus] = useState<
    'idle' | 'pending' | 'approved' | 'rejected'
  >('idle')
  const [limitIncreaseModalOpen, setLimitIncreaseModalOpen] = useState<boolean>(false)

  // Modal de Aviso e Validação de Faturamento para clientes sem compras há > 6 meses
  const [billingValidationModalOpen, setBillingValidationModalOpen] = useState(false)
  const [validatingBilling, setValidatingBilling] = useState(false)
  const [monthsWithoutPurchaseState, setMonthsWithoutPurchaseState] = useState(6)

  // Listas de apoio
  const [clients, setClients] = useState<ClientModel[]>([])
  const [catalogItems, setCatalogItems] = useState<ItemModel[]>([])
  const [paymentMethodsList, setPaymentMethodsList] = useState<PaymentMethodModel[]>([])
  // [0.0.986] ID da forma de pagamento cadastrada selecionada (referência, não texto congelado)
  const [paymentMethodId, setPaymentMethodId] = useState<string>('')
  const [productionTypesList, setProductionTypesList] = useState<ProductionTypeModel[]>([])
  const [commercialStatusesList, setCommercialStatusesList] = useState<CommercialStatusModel[]>([])
  const [availableOrders, setAvailableOrders] = useState<ServiceOrderModel[]>([])

  // Modal de Escolha de Cadastro (Rápido ou Completo) e Modal Rápido
  const [clientChoiceDialogOpen, setClientChoiceDialogOpen] = useState(false)
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false)
  const [quickTransportadoraModalOpen, setQuickTransportadoraModalOpen] = useState(false)
  const [transportadorasList, setTransportadorasList] = useState<TransportadoraModel[]>([])

  // Modal Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Modal Cancelamento da Proposta
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelResponsibleName, setCancelResponsibleName] = useState('')
  const [managersAndAdminsList, setManagersAndAdminsList] = useState<ManagerOrAdminOption[]>([])
  const [selectedManagerOrAdminEmail, setSelectedManagerOrAdminEmail] = useState('')
  const [managerPassword, setManagerPassword] = useState('')
  const [cancelling, setCancelling] = useState(false)

  // Modal Confirmação de Reenvio para Proposta Cancelada
  const [resendConfirmDialogOpen, setResendConfirmDialogOpen] = useState(false)
  const [pendingResendAction, setPendingResendAction] = useState<'whatsapp' | 'email' | null>(null)

  // Modal Reverter Status Comercial (Aprovada → Enviada/Em Digitação; Não Aprovada → Enviada)
  const [revertStatusDialogOpen, setRevertStatusDialogOpen] = useState(false)
  const [revertTarget, setRevertTarget] = useState<'Enviada' | 'Em Digitação'>('Enviada')
  const [revertingStatus, setRevertingStatus] = useState(false)

  // Impressão e Diálogo Pós-Impressão
  const [printHidePrices, setPrintHidePrices] = useState(false)
  const [postPrintDialogOpen, setPostPrintDialogOpen] = useState(false)
  const printAreaRef = useRef<HTMLDivElement>(null)
  const [headerPortalEl, setHeaderPortalEl] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setHeaderPortalEl(document.getElementById('mrt-header-extra'))
  }, [])

  // Controle de recolhimento/expansão das 7 seções do formulário
  // Estado inicial: seções 2, 4, 6 e 7 iniciam RECOLHIDAS (1, 3 e 5 abertas)
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({
    1: false,
    2: true,
    3: false,
    // [0.0.1283] Card 3.5 OBSERVAÇÕES CLIENTE nasce ABERTO (entre 3 e 4)
    35: false,
    4: true,
    5: false,
    6: true,
    7: true,
  })

  const toggleSection = (sectionNum: number) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionNum]: !prev[sectionNum],
    }))
  }

  // 1. Dados do Cabeçalho & Documento
  const [officialNumber, setOfficialNumber] = useState('PS nº 1/26')
  const [proposalSeq, setProposalSeq] = useState<number>(1)
  const [proposalYear, setProposalYear] = useState<number>(new Date().getFullYear())
  const [clientId, setClientId] = useState('')
  const [issueDate, setIssueDate] = useState('')
  const [refOrderNumber, setRefOrderNumber] = useState('')
  const [executionDeadline, setExecutionDeadline] = useState('02 a 04 dias úteis')
  const [validUntil, setValidUntil] = useState('')
  const [serviceType, setServiceType] = useState('Corte a Laser')
  const [status, setStatus] = useState<ServiceProposalStatus>('rascunho')
  const [commercialStatus, setCommercialStatus] = useState('Em Digitação')
  const [authorizationStatus, setAuthorizationStatus] = useState('Autorizado à Vista')

  // [0.0.1231] Gravação automática da condição de faturamento: refs de guarda.
  // autoBillingPersistedRef: propostas cuja condição já foi gravada automaticamente
  // nesta sessão (uma gravação por abertura — nunca em loop).
  // manualAuthEditedRef: o usuário ALTEROU o campo na tela nesta sessão — a edição
  // manual prevalece e o save normal do formulário cuida de gravá-la.
  const autoBillingPersistedRef = useRef<Set<string>>(new Set())
  const manualAuthEditedRef = useRef<boolean>(false)

  // Se a proposta estiver cancelada, ela é estritamente somente-leitura
  // Se estiver em modo somente-leitura (botão "Ver" da lista ou proposta cancelada), ou sem permissão de escrita/salvamento
  // Administrador NUNCA é bloqueado por permissões de cargo
  const isCancelled = status === 'cancelada' || proposalRecord?.status === 'cancelada'
  const isAllowedToSave = isAdmin
    ? true
    : isEditing
      ? rawCanUpdate && canEdit && canSave
      : canAdd && canEdit && canSave
  const effectiveReadOnly = isReadOnly || isCancelled || !isAllowedToSave
  const canUpdate = effectiveReadOnly ? false : isAdmin || (rawCanUpdate && canEdit && canSave)
  const canDelete = effectiveReadOnly ? false : isAdmin || rawCanDelete

  // 2. Novos campos solicitados pelo Marcos
  // VENDEDOR inicia EM BRANCO em nova proposta; auto-preenchido com o vendedor
  // logado em seguida (apenas modo criação — [0.0.974])
  const [orderResponsible, setOrderResponsible] = useState('')
  const [purchaseOrderNumber, setPurchaseOrderNumber] = useState('')
  const [requesterName, setRequesterName] = useState('')
  const [requesterContact, setRequesterContact] = useState('')
  const [requesterPhone, setRequesterPhone] = useState('')
  const [requesterWhatsapp, setRequesterWhatsapp] = useState('')
  const [requesterEmail, setRequesterEmail] = useState('')
  const [requesterLookupOpen, setRequesterLookupOpen] = useState(false)
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceType, setInvoiceType] = useState('')
  const [invoiceNotes, setInvoiceNotes] = useState('')
  const [frete, setFrete] = useState<'FOB' | 'CIF' | 'TERCEIRIZADO' | 'SEM FRETE' | string>('FOB')
  const [freteTipoTerceirizado, setFreteTipoTerceirizado] = useState<
    'Lalamove' | 'Uber carro' | 'Uber moto' | 'Outros' | string
  >('Lalamove')
  const [freteTerceirizadoNome, setFreteTerceirizadoNome] = useState('')
  const [freteTerceirizadoPlaca, setFreteTerceirizadoPlaca] = useState('')
  const [freteTerceirizadoCpf, setFreteTerceirizadoCpf] = useState('')
  const [freteTerceirizadoTelefone, setFreteTerceirizadoTelefone] = useState('')

  // Campos de Transporte / Coleta / Volumes
  const [transporteId, setTransporteId] = useState('')
  const [transporteNome, setTransporteNome] = useState('')
  const [numeroColeta, setNumeroColeta] = useState('')
  const [dataPedidoColeta, setDataPedidoColeta] = useState('')
  const [nomeAtendente, setNomeAtendente] = useState('')
  const [valorTransporte, setValorTransporte] = useState<number>(0)
  const [freteInclusoMercadoria, setFreteInclusoMercadoria] = useState<boolean>(false)
  // [0.0.1278] linha de volume NASCE VAZIA (sem default '1' x 'VOLUME')
  const [volumeItems, setVolumeItems] = useState<VolumeItemRow[]>([createEmptyVolumeItemRow()])

  // Formatador de placa veicular brasileira (Padrão Antigo ABC-1234 e Mercosul ABC1D23)
  const formatLicensePlate = (val: string) => {
    const clean = val
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 7)
    if (clean.length > 3) {
      return `${clean.slice(0, 3)}-${clean.slice(3)}`
    }
    return clean
  }

  // 3. Itens discriminados
  const [items, setItems] = useState<ProposalItem[]>([])
  // Estado para digitação suave no campo de valor unitário antes do onBlur
  const [focusedUnitPriceIndex, setFocusedUnitPriceIndex] = useState<number | null>(null)
  const [rawUnitPriceInputs, setRawUnitPriceInputs] = useState<Record<number, string>>({})

  // Tipos de serviço disponíveis consolidados: os cadastrados no banco (productionTypesList),
  // com fallback para DEFAULT_PRODUCTION_TYPES apenas se o cadastro estiver vazio.
  // Deduplicação canônica em caixa alta sem misturar lista fixa duplicada.
  const availableServiceTypeNames = useMemo(() => {
    const custom = productionTypesList
      .map((pt) => (pt.name || '').trim().toUpperCase())
      .filter(Boolean)
    const baseList = custom.length > 0 ? custom : DEFAULT_PRODUCTION_TYPES
    const canonMap = new Map<string, string>()
    for (const name of baseList) {
      const upper = (name || '').trim().toUpperCase()
      if (upper && !canonMap.has(upper)) {
        canonMap.set(upper, upper)
      }
    }
    return Array.from(canonMap.values()).sort((a, b) =>
      a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }),
    )
  }, [productionTypesList])

  // Estado da busca dentro do card/popover de seleção de Tipos de Serviço (por índice do item)
  const [serviceTypeSearchTerms, setServiceTypeSearchTerms] = useState<Record<number, string>>({})
  // [0.0.1065] Digitação do serviço FORA DOS PARÂMETROS (por índice do item):
  // nome livre que vira tag do item e fica gravado SOMENTE nesta PS.
  const [serviceTypeFreeInputs, setServiceTypeFreeInputs] = useState<Record<number, string>>({})
  // [0.0.1088] Edição inline do NOME da tag fora dos parâmetros (por item):
  // qual tag está em edição e o valor digitado.
  const [editingFreeTag, setEditingFreeTag] = useState<{
    itemIndex: number
    tagName: string
  } | null>(null)
  const [editingFreeTagValue, setEditingFreeTagValue] = useState<string>('')

  // Helper para alternar tipo de serviço em um item específico (mantém cur.serviceTypes sem tocar na cur.description)
  const handleToggleItemServiceType = (itemIndex: number, serviceName: string) => {
    // Auto-expansão: ao MARCAR uma tag de serviço, abre o bloco de composição do item
    // na hora (mesmo comportamento de handleUpdateItemMaterial/handleUpdateItemService)
    const curItem = items[itemIndex]
    const currentTypes = Array.isArray(curItem?.serviceTypes) ? [...curItem.serviceTypes] : []
    const alreadyHas = currentTypes.some(
      (t) => t.toLowerCase() === serviceName.trim().toLowerCase(),
    )
    if (!alreadyHas) {
      setExpandedItems((prev) => ({ ...prev, [itemIndex]: true }))
      setHideServicesList(false)
    }
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[itemIndex] }
      const currentTypes = Array.isArray(cur.serviceTypes) ? [...cur.serviceTypes] : []

      const exists = currentTypes.some((t) => t.toLowerCase() === serviceName.trim().toLowerCase())

      let updatedTypes: string[]
      if (exists) {
        updatedTypes = currentTypes.filter(
          (t) => t.toLowerCase() !== serviceName.trim().toLowerCase(),
        )
      } else {
        updatedTypes = [...currentTypes, serviceName.trim()]
      }

      cur.serviceTypes = updatedTypes
      copy[itemIndex] = cur
      return copy
    })
  }

  // [0.0.1065] INCLUSÃO FORA DOS PARÂMETROS: serviço digitado livremente entra como
  // tag do item como qualquer outra (listagem, folha de impressão/PDF, composição),
  // mas NÃO é gravado no cadastro de Tipos de Serviço — fica SOMENTE nesta PS.
  const handleAddFreeServiceType = (itemIndex: number) => {
    const raw = (serviceTypeFreeInputs[itemIndex] || '').trim()
    if (!raw) return
    const name = raw.toUpperCase()
    const curItem = items[itemIndex] as { serviceTypes?: string[] } | undefined
    const currentTypes = Array.isArray(curItem?.serviceTypes)
      ? (curItem?.serviceTypes as string[])
      : []
    const alreadyHas = currentTypes.some((t) => t.trim().toLowerCase() === name.toLowerCase())
    if (!alreadyHas) {
      handleToggleItemServiceType(itemIndex, name)
    }
    setServiceTypeFreeInputs((prev) => ({ ...prev, [itemIndex]: '' }))
  }

  // [0.0.1088] Nome do serviço "fora dos parâmetros" editável/excluível ao lado da
  // tag: são as tags do item que NÃO existem no cadastro de Tipos de Serviço
  // (gravadas somente nesta PS pela 0.0.1065). Tags cadastradas continuam sem
  // ícones — saem desmarcando no popover de Tipos de Serviço.
  const isFreeServiceTagName = (tagName: string): boolean => {
    const up = (tagName || '').trim().toUpperCase()
    if (!up) return false
    return !availableServiceTypeNames.some((s) => s.trim().toUpperCase() === up)
  }

  // [0.0.1088] Edição inline do nome da tag livre: remapeia valores/quantidades da
  // composição e NÃO grava nada no cadastro de Tipos de Serviço.
  const handleRenameFreeServiceType = (itemIndex: number, oldName: string, newName: string) => {
    const nextName = (newName || '').trim().toUpperCase()
    if (!nextName) {
      toast({
        title: 'Nome obrigatório',
        description: 'Digite um nome para o serviço fora dos parâmetros.',
        variant: 'destructive',
      })
      return
    }
    if (nextName === oldName.trim().toUpperCase()) return
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[itemIndex] }
      const currentTypes = Array.isArray(cur.serviceTypes) ? [...cur.serviceTypes] : []
      const alreadyHas = currentTypes.some((t) => t.trim().toLowerCase() === nextName.toLowerCase())
      cur.serviceTypes = currentTypes.map((t) =>
        t.trim().toLowerCase() === oldName.trim().toLowerCase() ? nextName : t,
      )
      if (alreadyHas) {
        cur.serviceTypes = cur.serviceTypes.filter(
          (t, i) => !(t === nextName && i !== cur.serviceTypes.lastIndexOf(nextName)),
        )
      }
      copy[itemIndex] = cur
      return copy
    })
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      const cur = copy[itemIndex] || {
        materialValue: 0,
        serviceValues: {},
        serviceQuantities: {},
      }
      const ren = <T extends Record<string, unknown>>(
        obj: T | undefined,
      ): Record<string, unknown> => {
        const out: Record<string, unknown> = {}
        Object.entries(obj || {}).forEach(([k, v]) => {
          out[k.trim().toLowerCase() === oldName.trim().toLowerCase() ? nextName : k] = v
        })
        return out
      }
      copy[itemIndex] = {
        ...cur,
        serviceValues: ren(cur.serviceValues) as { [serviceName: string]: number },
        serviceQuantities: ren(cur.serviceQuantities) as { [serviceName: string]: number },
      }
      return copy
    })
  }

  // [0.0.1088] Exclusão da tag livre: remove do item e da composição — só nesta PS.
  const handleRemoveFreeServiceType = (itemIndex: number, tagName: string) => {
    handleToggleItemServiceType(itemIndex, tagName)
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      const cur = copy[itemIndex]
      if (!cur) return prev
      copy[itemIndex] = {
        ...cur,
        serviceValues: Object.fromEntries(
          Object.entries(cur.serviceValues || {}).filter(
            ([k]) => k.trim().toLowerCase() !== tagName.trim().toLowerCase(),
          ),
        ),
        serviceQuantities: Object.fromEntries(
          Object.entries(cur.serviceQuantities || {}).filter(
            ([k]) => k.trim().toLowerCase() !== tagName.trim().toLowerCase(),
          ),
        ),
      }
      return copy
    })
  }

  // Lista agregada de todos os serviços presentes nos itens (considera estritamente it.serviceTypes)
  const selectedDistinctServices = useMemo(() => {
    const list: string[] = []
    items.forEach((it) => {
      const types = Array.isArray(it.serviceTypes) ? it.serviceTypes : []
      types.forEach((p) => {
        if (!list.some((existing) => existing.toLowerCase() === p.toLowerCase())) {
          list.push(p)
        }
      })
    })
    return list
  }, [items])

  // 3.1 Composição de Valores (Material e Serviços)
  // Estado para armazenar composição por item:
  // cada item possui { materialValue?: number, serviceValues: { [serviceName: string]: number }, serviceQuantities?: { [serviceName: string]: number } }
  // Quando materialValue é undefined, o cálculo automático prevalece (item.unitPrice - soma serviços)
  const [itemsCostComposition, setItemsCostComposition] = useState<
    Array<{
      materialValue?: number
      serviceValues?: { [serviceName: string]: number }
      serviceQuantities?: { [serviceName: string]: number }
    }>
  >([])

  // Estado para controlar digitação no input do MATERIAL por item
  const [rawMaterialInputs, setRawMaterialInputs] = useState<Record<number, string>>({})
  const [focusedMaterialIndex, setFocusedMaterialIndex] = useState<number | null>(null)

  // Estado geral / fallback de material e serviços (compatibilidade e totais manuais)
  const [materialCost, setMaterialCost] = useState<number>(0)
  const [serviceCosts, setServiceCosts] = useState<{ [serviceName: string]: number }>({})

  // Controle de ocultar/expandir lista de serviços da composição (Item 3.1)
  // Estado inicial hideServicesList = true em propostas (inicia recolhido, sem ler sessionStorage)
  const [hideServicesList, setHideServicesList] = useState<boolean>(true)
  // Controle de impressão dos valores dos serviços na impressão da proposta
  const [printServiceValues, setPrintServiceValues] = useState<boolean>(false)
  // Controle individual de expansão por item (cada bloco inicia recolhido)
  const [expandedItems, setExpandedItems] = useState<Record<number, boolean>>({})

  const toggleItemExpansion = (idx: number) => {
    setExpandedItems((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }))
  }

  const toggleHideServicesList = () => {
    setHideServicesList((prev) => {
      const next = !prev
      // Ao clicar em Exibir ou Ocultar no cabeçalho geral, sincroniza todos os itens
      setExpandedItems((curr) => {
        const updated: Record<number, boolean> = {}
        items.forEach((_, idx) => {
          updated[idx] = !next
        })
        return updated
      })
      return next
    })
  }

  // Sincroniza itemsCostComposition com a quantidade de items
  useEffect(() => {
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      if (copy.length < items.length) {
        for (let i = copy.length; i < items.length; i++) {
          copy.push({ materialValue: undefined, serviceValues: {}, serviceQuantities: {} })
        }
      } else if (copy.length > items.length) {
        copy.splice(items.length)
      }
      return copy
    })
  }, [items.length])

  // Helper para atualizar custo de material de um item específico
  // Se val for number, prevalece sobre o cálculo automático. Se for undefined, volta ao cálculo automático.
  const handleUpdateItemMaterial = (itemIdx: number, val: number | undefined) => {
    if (val !== undefined && val > 0) {
      setExpandedItems((prev) => ({ ...prev, [itemIdx]: true }))
      setHideServicesList(false)
    }
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: undefined, serviceValues: {}, serviceQuantities: {} })
      }
      copy[itemIdx] = {
        ...copy[itemIdx],
        materialValue: val,
      }
      return copy
    })

    // Unifica o cálculo do VALOR UNITÁRIO e SUBTOTAL com a composição
    setItems((prev) => {
      if (!prev[itemIdx]) return prev
      const copy = [...prev]
      const cur = { ...copy[itemIdx] }
      const comp = itemsCostComposition[itemIdx] || {}
      const descTypes = Array.isArray(cur.serviceTypes) ? cur.serviceTypes : []
      const svcVals = comp.serviceValues || {}
      const svcQtys = comp.serviceQuantities || {}
      const itSvcTotal = descTypes.reduce((acc, sName) => {
        const uVal = Number(svcVals[sName]) || 0
        const q = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
        return acc + uVal * q
      }, 0)

      const isRateioActive =
        (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
        freteInclusoMercadoria &&
        valorTransporte > 0
      const rateio = isRateioActive ? Number(cur.freteRateadoUnitario) || 0 : 0

      if (val !== undefined && val !== null && !isNaN(val)) {
        // Valor digitado manualmente: prevalece na composição e define novo valor unitário
        const newBase = Math.round((val + itSvcTotal) * 100) / 100
        cur.unitPriceBase = newBase
        cur.originalUnitPrice = newBase
        cur.unitPrice = Math.round((newBase + rateio) * 100) / 100
        cur.subtotal = Math.round((Number(cur.quantity) || 0) * cur.unitPrice * 100) / 100
      } else {
        // Campo vazio: cálculo automático volta a valer mantendo a coerência
        const currentBase =
          cur.unitPriceBase !== undefined && cur.unitPriceBase !== null
            ? Number(cur.unitPriceBase)
            : Number(cur.unitPrice) || 0
        cur.unitPriceBase = currentBase
        cur.originalUnitPrice = currentBase
        cur.unitPrice = Math.round((currentBase + rateio) * 100) / 100
        cur.subtotal = Math.round((Number(cur.quantity) || 0) * cur.unitPrice * 100) / 100
      }

      copy[itemIdx] = cur
      return copy
    })
  }

  // Helper para atualizar custo de serviço de um item específico
  const handleUpdateItemService = (itemIdx: number, serviceName: string, val: number) => {
    if (val > 0) {
      setExpandedItems((prev) => ({ ...prev, [itemIdx]: true }))
      setHideServicesList(false)
    }
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: undefined, serviceValues: {}, serviceQuantities: {} })
      }
      const curItem = copy[itemIdx] || {
        materialValue: undefined,
        serviceValues: {},
        serviceQuantities: {},
      }
      copy[itemIdx] = {
        ...curItem,
        serviceValues: {
          ...(curItem.serviceValues || {}),
          [serviceName]: val,
        },
      }
      return copy
    })

    // Sincroniza VALOR UNITÁRIO e VALOR TOTAL com a mesma composição
    setItems((prev) => {
      if (!prev[itemIdx]) return prev
      const copy = [...prev]
      const cur = { ...copy[itemIdx] }
      const comp = itemsCostComposition[itemIdx]
      const descTypes = Array.isArray(cur.serviceTypes) ? cur.serviceTypes : []
      const svcVals = { ...(comp?.serviceValues || {}), [serviceName]: val }
      const svcQtys = comp?.serviceQuantities || {}
      const itSvcTotal = descTypes.reduce((acc, sName) => {
        const uVal = Number(svcVals[sName]) || 0
        const q = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
        return acc + uVal * q
      }, 0)

      const isRateioActive =
        (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
        freteInclusoMercadoria &&
        valorTransporte > 0
      const rateio = isRateioActive ? Number(cur.freteRateadoUnitario) || 0 : 0

      // Se matéria-prima manual foi digitada, soma com serviços
      if (
        comp?.materialValue !== undefined &&
        comp.materialValue !== null &&
        !isNaN(Number(comp.materialValue))
      ) {
        const newBase = Math.round((Number(comp.materialValue) + itSvcTotal) * 100) / 100
        cur.unitPriceBase = newBase
        cur.originalUnitPrice = newBase
        cur.unitPrice = Math.round((newBase + rateio) * 100) / 100
        cur.subtotal = Math.round((Number(cur.quantity) || 0) * cur.unitPrice * 100) / 100
      }
      copy[itemIdx] = cur
      return copy
    })
  }

  // Helper para atualizar quantidade do serviço de um item específico
  const handleUpdateItemServiceQuantity = (itemIdx: number, serviceName: string, qty: number) => {
    const validQty = Math.max(1, qty || 1)
    setItemsCostComposition((prev) => {
      const copy = [...prev]
      while (copy.length <= itemIdx) {
        copy.push({ materialValue: undefined, serviceValues: {}, serviceQuantities: {} })
      }
      const curItem = copy[itemIdx] || {
        materialValue: undefined,
        serviceValues: {},
        serviceQuantities: {},
      }
      copy[itemIdx] = {
        ...curItem,
        serviceQuantities: {
          ...(curItem.serviceQuantities || {}),
          [serviceName]: validQty,
        },
      }
      return copy
    })

    // Sincroniza VALOR UNITÁRIO e VALOR TOTAL com a mesma composição
    setItems((prev) => {
      if (!prev[itemIdx]) return prev
      const copy = [...prev]
      const cur = { ...copy[itemIdx] }
      const comp = itemsCostComposition[itemIdx]
      const descTypes = Array.isArray(cur.serviceTypes) ? cur.serviceTypes : []
      const svcVals = comp?.serviceValues || {}
      const svcQtys = { ...(comp?.serviceQuantities || {}), [serviceName]: validQty }
      const itSvcTotal = descTypes.reduce((acc, sName) => {
        const uVal = Number(svcVals[sName]) || 0
        const q = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
        return acc + uVal * q
      }, 0)

      const isRateioActive =
        (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
        freteInclusoMercadoria &&
        valorTransporte > 0
      const rateio = isRateioActive ? Number(cur.freteRateadoUnitario) || 0 : 0

      if (
        comp?.materialValue !== undefined &&
        comp.materialValue !== null &&
        !isNaN(Number(comp.materialValue))
      ) {
        const newBase = Math.round((Number(comp.materialValue) + itSvcTotal) * 100) / 100
        cur.unitPriceBase = newBase
        cur.originalUnitPrice = newBase
        cur.unitPrice = Math.round((newBase + rateio) * 100) / 100
        cur.subtotal = Math.round((Number(cur.quantity) || 0) * cur.unitPrice * 100) / 100
      }
      copy[itemIdx] = cur
      return copy
    })
  }

  // Subtotais por item e totais gerais consolidados (mesma composição unitária e total)
  const itemCompositionTotals = useMemo(() => {
    return items.map((it, idx) => {
      const comp = itemsCostComposition[idx] || {}
      const descTypes = Array.isArray(it.serviceTypes) ? it.serviceTypes : []

      const svcVals = comp.serviceValues || {}
      const svcQtys = comp.serviceQuantities || {}
      const itSvcTotal = descTypes.reduce((acc, sName) => {
        const unitVal = Number(svcVals[sName]) || 0
        const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
        return acc + unitVal * qty
      }, 0)

      const isManual =
        comp.materialValue !== undefined &&
        comp.materialValue !== null &&
        !isNaN(Number(comp.materialValue))
      const itemUnitPrice = Number(it.unitPrice) || 0
      const autoMaterial = Math.max(0, Math.round((itemUnitPrice - itSvcTotal) * 100) / 100)
      const derivedMaterial = isManual ? Number(comp.materialValue) : autoMaterial
      const itTotal = Math.round((derivedMaterial + itSvcTotal) * 100) / 100

      return {
        itemIndex: idx,
        itemName: it.name || `Item ${formatZeroPad(idx + 1, 2)}`,
        services: descTypes,
        materialValue: derivedMaterial,
        isManualMaterial: isManual,
        serviceValues: svcVals,
        serviceQuantities: svcQtys,
        servicesTotal: itSvcTotal,
        total: itTotal,
      }
    })
  }, [items, itemsCostComposition])

  // Somatório geral de materiais e de serviços somando todos os itens
  const totalMaterialSum = useMemo(() => {
    const fromItems = itemCompositionTotals.reduce((acc, curr) => acc + curr.materialValue, 0)
    return fromItems > 0 || itemCompositionTotals.length > 0 ? fromItems : materialCost
  }, [itemCompositionTotals, materialCost])

  const totalServicesSum = useMemo(() => {
    const fromItems = itemCompositionTotals.reduce((acc, curr) => acc + curr.servicesTotal, 0)
    if (fromItems > 0 || itemCompositionTotals.length > 0) return fromItems
    return selectedDistinctServices.reduce((acc, sName) => {
      return acc + (Number(serviceCosts[sName]) || 0)
    }, 0)
  }, [itemCompositionTotals, selectedDistinctServices, serviceCosts])

  // Total geral da composição (Serviços + Material)
  const totalCompositionSum = useMemo(() => {
    return Math.round((totalMaterialSum + totalServicesSum) * 100) / 100
  }, [totalMaterialSum, totalServicesSum])
  void totalCompositionSum

  // Subtotal dos serviços da composição de valores (legado/fallback)
  const totalServicesCost = totalServicesSum
  void totalServicesCost

  // 4. Condição de Pagamento (alimentada pelo módulo Formas de Pagamento)
  // 0.0.759: rótulo — 'À VISTA'/'A VISTA' legados são exibidos como 'À VISTA INTEGRAL'
  // (somente exibição: o valor gravado em propostas antigas permanece e continua válido)
  const displayTerm = (raw?: string | null) => {
    const up = (raw || '').trim().toUpperCase()
    if (up === 'À VISTA' || up === 'A VISTA') return 'À VISTA INTEGRAL'
    return (raw || '').trim()
  }
  const [paymentTerm, setPaymentTerm] = useState('À VISTA INTEGRAL')
  const [paymentModality, setPaymentModality] = useState('')
  const [cardBrand, setCardBrand] = useState('')
  const [paymentTermDropdownOpen, setPaymentTermDropdownOpen] = useState(false)
  const [paymentTermHighlightedIndex, setPaymentTermHighlightedIndex] = useState(0)
  const paymentTermContainerRef = useRef<HTMLDivElement>(null)
  const paymentTermInputRef = useRef<HTMLInputElement>(null)
  const paymentTermListRef = useRef<HTMLDivElement>(null)
  const [installments, setInstallments] = useState<ProposalInstallment[]>([])
  const [rawInstallmentInputs, setRawInstallmentInputs] = useState<Record<number, string>>({})
  const [focusedInstallmentIndex, setFocusedInstallmentIndex] = useState<number | null>(null)

  // 5. Quatro grupos de anexos solicitados
  const [drawingsAttachments, setDrawingsAttachments] = useState<ProposalAttachmentItem[]>([])
  const [fiscalAttachments, setFiscalAttachments] = useState<ProposalAttachmentItem[]>([])
  const [receiptAttachments, setReceiptAttachments] = useState<ProposalAttachmentItem[]>([])
  const [clientDocsAttachments, setClientDocsAttachments] = useState<ProposalAttachmentItem[]>([])
  // [0.0.1213] Anexos de NF (XML/PDF) e pedido de compra (OC) vindos do Financeiro —
  // somente-leitura, bloco 2 ("Nota do cliente"), download pelo resolvedor 0.0.1199
  const [financeLinkedAttachments, setFinanceLinkedAttachments] = useState<
    FinanceLinkedAttachment[]
  >([])

  // 6. Observações
  const [notes, setNotes] = useState('')
  // [0.0.789] Toggles de impressão: Observações Técnicas sai por padrão; Comentários Internos não
  const [printObservacoes, setPrintObservacoes] = useState<boolean>(true)
  const [printComentarios, setPrintComentarios] = useState<boolean>(false)
  // [0.0.1282] Observações Cliente (PS): texto livre (máx 20000) + toggle de impressão
  // (default: SAI na impressão). Card posicionado entre Itens (card 3) e Transporte (card 4).
  const [clientObservations, setClientObservations] = useState('')
  const [printClientObservations, setPrintClientObservations] = useState<boolean>(true)
  const [internalComments, setInternalComments] = useState<ProposalInternalComment[]>([])
  const [newCommentText, setNewCommentText] = useState('')
  const [newCommentAttachments, setNewCommentAttachments] = useState<CommentAttachmentItem[]>([])
  const [savingComment, setSavingComment] = useState(false)
  const [rating, setRating] = useState<number | undefined>(undefined)
  const [ratingComment, setRatingComment] = useState('')
  const [ratingDate, setRatingDate] = useState('')

  // Edição inline de comentários
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null)
  const [editingCommentText, setEditingCommentText] = useState('')
  const [editingCommentAttachments, setEditingCommentAttachments] = useState<
    CommentAttachmentItem[]
  >([])
  const [updatingComment, setUpdatingComment] = useState(false)

  // Modais de comentários: exclusão e remoção de anexo
  const [deleteCommentModalOpen, setDeleteCommentModalOpen] = useState(false)
  const [commentToDeleteId, setCommentToDeleteId] = useState<string | null>(null)
  const [deletingComment, setDeletingComment] = useState(false)

  const [deleteCommentAttModalOpen, setDeleteCommentAttModalOpen] = useState(false)
  const [commentAttToDelete, setCommentAttToDelete] = useState<{
    target: 'new' | 'editing'
    attId: string
  } | null>(null)

  // [0.0.1261] Indicador visual "i" nos cabeçalhos dos cards MINIMIZADOS com conteúdo:
  // apenas visual (não altera dados nem salvamento). Conteúdo por card da PS:
  // 2 = solicitante/pedido/faturamento, 3 = itens, 4 = transporte/frete, 5 = condição
  // de pagamento, 6 = anexos, 7 = observações técnicas, 8 = comentários internos.
  // [0.0.1278] Regra do usuário: o ícone "i" SÓ aparece quando existe informação
  // REAL preenchida. Falso positivo do card 2 (vendedor é auto-preenchido, não é
  // conteúdo do card) e do card 4 (linha de volume DEFAULT '1' x 'VOLUME' nasce
  // vazia — parseVolumeItemsList devolve linha default quando não há dados).
  const isDefaultVolumeRow = (r: any) =>
    (Number(r?.quantidade) || 0) <= 1 &&
    (Number(r?.peso) || 0) <= 0 &&
    !String(r?.dimensao || '').trim() &&
    ['VOLUME', ''].includes(
      String(r?.tipo || '')
        .trim()
        .toUpperCase(),
    )
  const proposalCardHasContent: Record<number, boolean> = {
    2:
      requesterName.trim() !== '' ||
      requesterContact.trim() !== '' ||
      requesterPhone.trim() !== '' ||
      requesterWhatsapp.trim() !== '' ||
      requesterEmail.trim() !== '' ||
      purchaseOrderNumber.trim() !== '' ||
      invoiceNumber.trim() !== '' ||
      invoiceType.trim() !== '' ||
      invoiceNotes.trim() !== '',
    3: items.length > 0,
    4:
      (frete.trim() !== '' && frete.trim().toUpperCase() !== 'FOB') ||
      transporteNome.trim() !== '' ||
      numeroColeta.trim() !== '' ||
      dataPedidoColeta.trim() !== '' ||
      nomeAtendente.trim() !== '' ||
      valorTransporte > 0 ||
      freteInclusoMercadoria ||
      volumeItems.some((r) => !isDefaultVolumeRow(r)),
    5:
      paymentTerm.trim() !== '' ||
      paymentModality.trim() !== '' ||
      cardBrand.trim() !== '' ||
      installments.length > 0,
    6:
      drawingsAttachments.length > 0 ||
      fiscalAttachments.length > 0 ||
      receiptAttachments.length > 0 ||
      clientDocsAttachments.length > 0 ||
      financeLinkedAttachments.length > 0,
    7: notes.trim() !== '',
    8: internalComments.length > 0 || newCommentText.trim() !== '',
    // [0.0.1283] card 3.5 = Observações Cliente; conteúdo real = texto sem espaços
    35: clientObservations.trim() !== '',
  }

  // Abas do formulário: 'dados' (padrão) e 'historico'
  const [activeFormTab, setActiveFormTab] = useState<'dados' | 'historico'>('dados')
  const [proposalHistoryList, setProposalHistoryList] = useState<ProposalHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Função para carregar histórico da proposta
  const loadHistory = async (targetId?: string) => {
    const currentId = targetId || id
    if (!currentId || currentId === 'nova' || currentId === 'novo') {
      setProposalHistoryList([])
      return
    }
    setLoadingHistory(true)
    try {
      const records = await getProposalHistory(currentId)
      setProposalHistoryList(records)
    } catch (err) {
      console.warn('Erro ao carregar histórico da proposta:', err)
      setProposalHistoryList([])
    } finally {
      setLoadingHistory(false)
    }
  }

  // Carrega histórico quando mudar para a aba 'historico'
  useEffect(() => {
    if (activeFormTab === 'historico' && id && id !== 'nova' && id !== 'novo') {
      loadHistory(id)
    }
  }, [activeFormTab, id])

  // Modal pós-salvamento: "Enviar a proposta?"
  const [postSaveModalOpen, setPostSaveModalOpen] = useState(false)
  const [sendingPostSave, setSendingPostSave] = useState(false)

  // Perfil da empresa para exibição com cores originais na caixa de envio WhatsApp
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [companyLogoFailed, setCompanyLogoFailed] = useState(false)

  useEffect(() => {
    getCompanyProfile()
      .then((p) => {
        if (p) setCompanyProfile(p)
      })
      .catch(() => null)
  }, [])

  // Diálogo para perguntar e anexar arquivos antes do envio (WhatsApp / E-mail)
  const [attachPromptDialogOpen, setAttachPromptDialogOpen] = useState(false)
  const [pendingSendTarget, setPendingSendTarget] = useState<'whatsapp' | 'email' | 'both' | null>(
    null,
  )
  const [pendingSendHidePrices, setPendingSendHidePrices] = useState(false)
  const [selectedLocalFilesForSend, setSelectedLocalFilesForSend] = useState<File[]>([])
  const [pendingSendAttachedFiles, setPendingSendAttachedFiles] = useState<
    ProposalAttachmentItem[]
  >([])
  const [uploadingSendFiles, setUploadingSendFiles] = useState(false)
  const sendFilesInputRef = useRef<HTMLInputElement>(null)

  // Modal e preferência de cliente de e-mail
  const [emailChoiceModalOpen, setEmailChoiceModalOpen] = useState(false)
  const [pendingEmailHidePrices, setPendingEmailHidePrices] = useState(false)
  const [pendingEmailAttachments, setPendingEmailAttachments] = useState<ProposalAttachmentItem[]>(
    [],
  )

  // Permissão de envio de mensagens (Comercial, Financeiro, Gerência e Administrador)
  const canSendMessages = useMessagingPermission()
  // Administrador SEMPRE vê o ENVIAR (bypass duplo: hook de mensagens + permissão do módulo)
  const canSendItem = useSendItemPermission('proposta')
  const canSend = (canSendMessages || isAdmin) && (isAdmin || canSendItem)

  // Modal de envio rápido com destinatário livre (botão ENVIAR ao lado de HISTÓRICO)
  const [quickSendModalOpen, setQuickSendModalOpen] = useState(false)
  // [0.0.1045] Envio clássico (botões WhatsApp/E-mail do topo, COM/SEM VALORES):
  // guarda o que foi escolhido antes do modal (anexos + valores) para aplicar no
  // disparo que acontece após a confirmação do modal de destinatários.
  const [pendingClassicSend, setPendingClassicSend] = useState<{
    target: 'whatsapp' | 'email'
    hidePrices: boolean
    attachments: ProposalAttachmentItem[]
  } | null>(null)
  const [quickSendPhoneDefault, setQuickSendPhoneDefault] = useState('')
  const [quickSendEmailDefault, setQuickSendEmailDefault] = useState('')
  // [0.0.1049] Contato confirmado na última confirmação do modal de envio (nome +
  // canal escolhido), casado pelo VALOR digitado/espelhado no campo editável.
  // Fonte da linha CONTATO da impressão/PDF desta rodada; null = comportamento atual.
  const [lastSentContact, setLastSentContact] = useState<{
    name: string
    whatsapp?: string
    email?: string
  } | null>(() => {
    // [0.0.1052] Persiste o contato confirmado no modal por proposta (sessionStorage):
    // sem isso, imprimir/gerar PDF DEPOIS de recarregar a página perde o nome da
    // pessoa selecionada e a linha CONTATO volta ao padrão embaralhado.
    try {
      if (!id || id === 'nova' || id === 'novo') return null
      const raw = sessionStorage.getItem(`lastSentContact:${id}`)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed.name === 'string' && parsed.name.trim()
        ? (parsed as { name: string; whatsapp?: string; email?: string })
        : null
    } catch {
      return null
    }
  })
  // Extras do ENVIAR (dados bancários/PIX e localização MATRIZ/FILIAL)
  const [quickSendBanks, setQuickSendBanks] = useState<BankModel[]>([])
  const [quickSendUnits, setQuickSendUnits] = useState<ProductionUnitModel[]>([])
  const quickSendDefaultBankId = useMemo(
    () => quickSendBanks.find((b) => b.is_default)?.id || quickSendBanks[0]?.id || '',
    [quickSendBanks],
  )
  const quickSendDefaultUnitId = useMemo(
    () => quickSendUnits.find((u) => u.tipo === 'MATRIZ')?.id || quickSendUnits[0]?.id || '',
    [quickSendUnits],
  )
  // Horário de funcionamento (cadastro /minha-empresa) para os blocos do ENVIAR
  const quickSendOperatingHoursText = useMemo(
    () => extractCompanyOperatingHours(companyProfile)?.text || '',
    [companyProfile],
  )
  // [0.0.1356] Janelas do turno do colaborador REMOVIDAS: o bloco de entrega/
  // retirada agora usa o texto de Minha Empresa (company_profile.pickup_hours),
  // resolvido no ato do envio via getCompanyPickupHoursTextAsync().
  useEffect(() => {
    if (!quickSendModalOpen) return
    getActiveBanks()
      .then((rows) => setQuickSendBanks(rows))
      .catch(() => null)
    getProductionUnits()
      .then((rows) => setQuickSendUnits(rows))
      .catch(() => null)
  }, [quickSendModalOpen])

  // Alerta de OS vinculada no modal de exclusão da proposta
  const [linkedOsInfo, setLinkedOsInfo] = useState<{ id: string; number: string } | null>(null)
  const [checkingLinkedOs, setCheckingLinkedOs] = useState(false)

  const drawingsInputRef = useRef<HTMLInputElement>(null)
  const fiscalInputRef = useRef<HTMLInputElement>(null)
  const receiptsInputRef = useRef<HTMLInputElement>(null)
  const clientDocsInputRef = useRef<HTMLInputElement>(null)
  const newCommentFileInputRef = useRef<HTMLInputElement>(null)
  const editCommentFileInputRef = useRef<HTMLInputElement>(null)

  // Carregar dados de apoio
  const loadDependencies = async () => {
    try {
      const [cls, its, pms, pts, css, sos, transps] = await Promise.all([
        getClients(),
        getItems(),
        getPaymentMethods(),
        getProductionTypes(),
        getCommercialStatuses(),
        getServiceOrders(),
        getTransportadoras('', false),
      ])
      setClients(cls)
      setCatalogItems(its)
      setPaymentMethodsList(pms)
      setProductionTypesList(pts)
      setCommercialStatusesList(css)
      setAvailableOrders(sos)
      setTransportadorasList(transps)
      return { cls, pms, pts, css }
    } catch (err) {
      console.error('Erro ao carregar dados auxiliares:', err)
      return null
    }
  }

  useEffect(() => {
    loadDependencies().then((deps) => {
      const todayStr = new Date().toISOString().slice(0, 10)
      // Fix: validade de proposta nova = emissão + 5 dias
      const in5Days = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)

      if (isEditing && id) {
        setLoading(true)
        getServiceProposalById(id)
          .then((prop) => {
            setProposalRecord(prop)
            setOfficialNumber(
              formatProposalOfficialNumber(prop.number, prop.proposal_seq, prop.proposal_year),
            )
            setProposalSeq(prop.proposal_seq || 1)
            setProposalYear(prop.proposal_year || new Date().getFullYear())
            setClientId(prop.client || '')
            setIssueDate(
              prop.issue_date
                ? prop.issue_date.slice(0, 10)
                : prop.created
                  ? prop.created.slice(0, 10)
                  : todayStr,
            )
            setRefOrderNumber(prop.ref_order_number || '')
            setExecutionDeadline(prop.execution_deadline || '02 a 04 dias úteis')
            setValidUntil(prop.valid_until ? prop.valid_until.slice(0, 10) : in5Days)
            setServiceType(prop.service_type || 'Corte a Laser')
            setStatus(prop.status || 'rascunho')
            const loadedCommercial =
              normalizeCommercialStatusName(prop.commercial_status) || 'Em Digitação'
            const loadedPayment = displayTerm(
              prop.payment_term || (deps?.pms[0]?.name ?? 'À VISTA INTEGRAL'),
            )
            // Fix: casa a proposta com a forma cadastrada — ID salvo primeiro (referência),
            // texto tolerante como fallback (propostas antigas salvas só com texto)
            const matchedLoadedPm = findPaymentMethodRef(
              prop.payment_term,
              deps?.pms || [],
              prop.payment_method_id,
            )
            const resolvedPaymentTerm = matchedLoadedPm?.name?.trim() || loadedPayment
            setCommercialStatus(loadedCommercial)
            setPaymentTerm(resolvedPaymentTerm)
            // [0.0.986] guarda a referência (ID) da forma casada para o dropdown e o recálculo
            setPaymentMethodId(matchedLoadedPm?.id || '')
            setPaymentModality(prop.payment_modality || '')
            setCardBrand(prop.card_brand || '')

            // Se ao carregar já for Aprovada + À Vista, garante autoReleasedRef marcado se já vier liberado
            const rawAuth = prop.authorization_status || 'Autorizado à Vista Integral'
            // Normaliza legado 'CONTA DÉBITO' / 'Bloqueado por Débito' para 'CONSTA DÉBITO'
            const initialAuth =
              rawAuth === 'CONTA DÉBITO' || rawAuth === 'Bloqueado por Débito'
                ? 'CONSTA DÉBITO'
                : rawAuth
            const isApprovedLoaded = loadedCommercial.trim().toUpperCase() === 'APROVADA'
            const isCashLoaded = loadedPayment.trim().toUpperCase().includes('VISTA')
            if (isApprovedLoaded && isCashLoaded && initialAuth === 'Faturamento Liberado') {
              autoReleasedRef.current = true
            }
            setAuthorizationStatus(initialAuth)

            // Novos campos (edição preserva o valor salvo; sem fallback para usuário logado)
            setOrderResponsible(prop.order_responsible || '')
            setPurchaseOrderNumber(prop.purchase_order_number || '')
            setRequesterName(prop.requester_name || '')
            setRequesterContact(prop.requester_contact || '')
            setRequesterPhone(prop.requester_phone || '')
            setRequesterWhatsapp(prop.requester_contact || '')
            setRequesterEmail(prop.requester_email || '')
            setInvoiceNumber(prop.invoice_number || '')
            setInvoiceType(prop.invoice_type || '')
            // [0.0.975] Se a observação gravada veio sem o prefixo da OC (registros
            // antigos), garante o prefixo já ao abrir a proposta para edição
            setInvoiceNotes(
              composeInvoiceNotesWithPurchaseOrder(prop.invoice_notes, prop.purchase_order_number),
            )
            setFrete(prop.frete || 'FOB')
            setFreteTipoTerceirizado(prop.frete_tipo_terceirizado || 'Lalamove')
            setFreteTerceirizadoNome(prop.frete_terceirizado_nome || '')
            setFreteTerceirizadoPlaca(prop.frete_terceirizado_placa || '')
            setFreteTerceirizadoCpf(prop.frete_terceirizado_cpf || '')
            setFreteTerceirizadoTelefone(prop.frete_terceirizado_telefone || '')
            setTransporteId(prop.transporte_id || '')
            setTransporteNome(prop.transporte_nome || '')
            setNumeroColeta(prop.numero_coleta || '')
            setDataPedidoColeta(prop.data_pedido_coleta ? prop.data_pedido_coleta.slice(0, 10) : '')
            setNomeAtendente(prop.nome_atendente || '')
            setValorTransporte(Number(prop.valor_transporte) || 0)
            setFreteInclusoMercadoria(Boolean(prop.frete_incluso_mercadoria))
            setVolumeItems(parseVolumeItemsList(prop.volume_items))
            setNotes(prop.notes || '')
            setInternalComments(parseProposalInternalComments(prop.internal_comments))
            setPrintObservacoes(prop.print_observacoes !== false)
            setPrintComentarios(prop.print_comentarios === true)
            // [0.0.1283] Observações Cliente da PS (default de impressão: sai)
            // [0.0.1286] false SEM texto = registro criado antes do card (o PocketBase
            // autopreencheu o bool novo com false) — NÃO foi escolha do usuário:
            // volta a MARCADO, para o próximo save persistir true. Uncheck de
            // verdade só é respeitado quando há texto no card.
            const loadedClientObs = prop.client_observations || ''
            setClientObservations(loadedClientObs)
            setPrintClientObservations(
              loadedClientObs.trim() !== '' ? prop.print_client_observations !== false : true,
            )

            // 3.1 Composição de Valores (padronizado com parseValueComposition)
            try {
              const compData = parseValueComposition(prop.value_composition)
              if (compData) {
                const legacyMat = Number(compData.materialValue) || 0
                const legacyServices =
                  compData.serviceValues && typeof compData.serviceValues === 'object'
                    ? compData.serviceValues
                    : {}
                setMaterialCost(legacyMat)
                setServiceCosts(legacyServices)

                if (
                  Array.isArray(compData.itemsComposition) &&
                  compData.itemsComposition.length > 0
                ) {
                  setItemsCostComposition(
                    compData.itemsComposition.map((ic: any) => ({
                      materialValue: Number(ic.materialValue) || 0,
                      serviceValues:
                        ic.serviceValues && typeof ic.serviceValues === 'object'
                          ? ic.serviceValues
                          : {},
                      serviceQuantities:
                        ic.serviceQuantities && typeof ic.serviceQuantities === 'object'
                          ? ic.serviceQuantities
                          : {},
                    })),
                  )
                } else {
                  // Se só havia os dados planos globais legados, aloca no primeiro item para preenchimento consistente
                  setItemsCostComposition([
                    {
                      materialValue: legacyMat,
                      serviceValues: legacyServices,
                    },
                  ])
                }

                if (typeof compData.hiddenServices === 'boolean') {
                  setHideServicesList(compData.hiddenServices)
                }
                if (typeof compData.printServiceValues === 'boolean') {
                  setPrintServiceValues(compData.printServiceValues)
                }
              } else {
                setMaterialCost(0)
                setServiceCosts({})
                setItemsCostComposition([])
              }
            } catch {
              setMaterialCost(0)
              setServiceCosts({})
              setItemsCostComposition([])
            }

            // Avaliação
            setRating(prop.rating)
            setRatingComment(prop.rating_comment || '')
            setRatingDate(prop.rating_date || '')

            // Itens
            const rawLoadedItems: ProposalItem[] =
              Array.isArray(prop.items) && prop.items.length > 0
                ? prop.items
                : [
                    {
                      name: 'Corte e dobra sob medida de chapas metálicas',
                      quantity: 1,
                      unitPrice: prop.total || 0,
                      subtotal: prop.total || 0,
                    },
                  ]
            const propFreteIncluso = Boolean(prop.frete_incluso_mercadoria)
            const loadedItems = rawLoadedItems.map((it) => {
              const currentUnitPrice = Number(it.unitPrice) || 0
              const basePrice =
                it.unitPriceBase !== undefined && it.unitPriceBase !== null
                  ? Number(it.unitPriceBase)
                  : it.originalUnitPrice !== undefined && it.originalUnitPrice !== null
                    ? Number(it.originalUnitPrice)
                    : currentUnitPrice
              const rawSvcs = (it as any).serviceTypes || (it as any).service_types
              const svcs = Array.isArray(rawSvcs) ? rawSvcs : []
              return {
                ...it,
                unitPriceBase: basePrice,
                originalUnitPrice: basePrice,
                freteRateadoUnitario: propFreteIncluso ? it.freteRateadoUnitario : 0,
                serviceTypes: svcs,
              }
            })
            setItems(loadedItems)
            if (isDuplicate) {
              setExpandedItems(Object.fromEntries(loadedItems.map((_, idx) => [idx, idx === 0])))
            }

            // Anexos em 4 grupos: drawings, fiscal_orders, payment_receipts, client_docs
            const rawAtts = Array.isArray(prop.attachments_data) ? prop.attachments_data : []
            setDrawingsAttachments(rawAtts.filter((a) => a.category === 'drawings'))
            setFiscalAttachments(rawAtts.filter((a) => a.category === 'fiscal_orders'))
            // [0.0.1213] Anexos de NOTA FISCAL (XML/PDF) e PEDIDO DE COMPRA (OC) anexados
            // pelo FINANCEIRO (finance_entries vinculados a esta PS): bloco 2, somente-
            // leitura, badge "Financeiro". Número oficial capturado no escopo (não existe
            // officialNumberRef neste arquivo). Fire-and-forget: nunca atrasa a abertura.
            const finLinkedProposalNumber = formatProposalOfficialNumber(
              prop.number,
              prop.proposal_seq,
              prop.proposal_year,
            )
            loadFinanceLinkedAttachments({
              proposalNumber: finLinkedProposalNumber,
              orderNumber: prop.ref_order_number || undefined,
            })
              .then((finAtts) => setFinanceLinkedAttachments(finAtts))
              .catch((finAttErr) =>
                console.warn('Erro ao carregar anexos do Financeiro para a PS:', finAttErr),
              )
            setReceiptAttachments(
              rawAtts.filter(
                (a) =>
                  a.category === 'payment_receipts' ||
                  (a.category as any) === 'payment_proof' ||
                  (a.category as any) === 'payment',
              ),
            )
            setClientDocsAttachments(
              rawAtts.filter(
                (a) =>
                  a.category === 'client_docs' ||
                  (a.category as any) === 'others' ||
                  (a.category as any) === 'client',
              ),
            )

            // Parcelas salvas no registro
            const parsedInsts = parseProposalInstallments(prop.installments_data)
            if (isDuplicate) {
              // DUPLICAÇÃO: NÃO trata como editado manualmente — recalcula as parcelas
              // pela regra da forma casada sobre o total ATUAL dos itens (quantidades
              // que a usuária alterou). Regra 50/50 => 2 parcelas (novo total / 2 cada)
              isInstallmentsManuallyEditedRef.current = false
              lastPaymentTermRef.current = ''
              lastTotalAmountRef.current = 0
              const dupTotal =
                Math.round(
                  loadedItems.reduce(
                    (acc, it) =>
                      acc +
                      (Number(it.subtotal) ||
                        (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0)),
                    0,
                  ) * 100,
                ) / 100
              if (matchedLoadedPm) {
                const dupBaseDate = prop.issue_date
                  ? new Date(`${prop.issue_date.slice(0, 10)}T12:00:00`)
                  : new Date()
                applyPaymentMethodInstallments(matchedLoadedPm, dupTotal, dupBaseDate)
              } else if (parsedInsts && parsedInsts.length > 1) {
                const part = Math.floor((dupTotal / parsedInsts.length) * 100) / 100
                const recalc = parsedInsts.map((inst, i) => {
                  const val =
                    i === parsedInsts.length - 1
                      ? Math.round((dupTotal - part * (parsedInsts.length - 1)) * 100) / 100
                      : part
                  return { ...inst, amount: val, receipt_amount: val }
                })
                setInstallments(recalc)
              } else if (parsedInsts && parsedInsts.length === 1) {
                setInstallments([{ ...parsedInsts[0], amount: dupTotal, receipt_amount: dupTotal }])
              } else {
                setInstallments([])
              }
            } else if (parsedInsts && parsedInsts.length > 0) {
              setInstallments(parsedInsts)
              // [0.0.986] com forma casada, NÃO marca como edição manual: o useEffect de
              // recálculo regenera as parcelas pela ESTRUTURA atual da forma cadastrada
              isInstallmentsManuallyEditedRef.current = !matchedLoadedPm
            }
          })
          .catch((err) => {
            console.error('Erro ao buscar proposta:', err)
            toast({
              title: 'Erro ao carregar',
              description: 'Proposta não encontrada.',
              variant: 'destructive',
            })
            navigate('/propostas')
          })
          .finally(() => setLoading(false))
      } else {
        // Nova Proposta: gera numeração sequencial por ano (ex: 2/26)
        const currentYear = new Date().getFullYear()
        getNextProposalNumber(currentYear).then((info) => {
          setOfficialNumber(info.number)
          setProposalSeq(info.seq)
          setProposalYear(info.year)
        })

        setIssueDate(todayStr)
        setValidUntil(in5Days)
        setExecutionDeadline('02 a 04 dias úteis')
        setServiceType('Corte a Laser')
        setStatus('rascunho')
        setCommercialStatus('Em Digitação')
        setAuthorizationStatus('Autorizado à Vista')
        setInvoiceType('')
        setInvoiceNotes('')
        setFrete('FOB')
        setFreteTipoTerceirizado('Lalamove')
        setFreteTerceirizadoNome('')
        setFreteTerceirizadoPlaca('')
        setFreteTerceirizadoCpf('')
        setFreteTerceirizadoTelefone('')
        setTransporteId('')
        setTransporteNome('')
        setNumeroColeta('')
        setDataPedidoColeta('')
        setNomeAtendente('')
        setValorTransporte(0)
        setFreteInclusoMercadoria(false)
        // [0.0.1278] linha de volume NASCE VAZIA (sem default '1' x 'VOLUME')
        setVolumeItems([createEmptyVolumeItemRow()])
        // VENDEDOR (card 2) pré-preenchido com o vendedor logado (parte 3 do pacote):
        // busca o colaborador em `sellers` pelo e-mail ou vínculo user_account do
        // usuário autenticado; se não houver correspondência (ex.: admin/gerência),
        // o campo permanece em branco e editável. Só no modo CRIAÇÃO — nunca
        // sobrescreve propostas existentes (edição preserva o valor gravado).
        setOrderResponsible('')
        const userEmailClean = (user?.email || '').trim().toLowerCase()
        if (userEmailClean || user?.id) {
          getSellers()
            .then((sellers) => {
              const match = sellers.find(
                (s) =>
                  (s.user_account && user?.id && s.user_account === user.id) ||
                  (s.email && userEmailClean && s.email.trim().toLowerCase() === userEmailClean),
              )
              setOrderResponsible((prev) => prev || (match?.name?.trim() ? match.name.trim() : ''))
            })
            .catch((e) => {
              console.warn('Erro ao buscar vendedor logado para auto-preenchimento:', e)
            })
        }
        setRequesterName('')
        setRequesterContact('')
        setRequesterPhone('')
        setRequesterWhatsapp('')
        setRequesterEmail('')
        setInternalComments([])
        setMaterialCost(0)
        setServiceCosts({})

        // Nova proposta sempre começa com a condição canônica "À VISTA"
        const foundCashPm = deps?.pms?.find((pm) => {
          const nm = (pm.name || '').trim().toUpperCase()
          return nm === 'À VISTA' || nm === 'A VISTA'
        })
        setPaymentTerm(foundCashPm?.name || 'À VISTA')

        // Se a rota trouxe ?client=ID via URL (ex.: gerado a partir de Lead do CRM), pré-seleciona
        const queryClientId = searchParams.get('client') || searchParams.get('clientId')
        if (queryClientId && deps?.cls && deps.cls.some((c) => c.id === queryClientId)) {
          setClientId(queryClientId)
        } else {
          setClientId('')
        }

        setItems([
          {
            name: '',
            description: '',
            quantity: 1,
            unitPrice: 0,
            subtotal: 0,
            unitPriceBase: 0,
            originalUnitPrice: 0,
            freteRateadoUnitario: 0,
            serviceTypes: [],
          },
        ])
        setExpandedItems({ 0: true })

        setDrawingsAttachments([])
        setFiscalAttachments([])
        setReceiptAttachments([])
        setClientDocsAttachments([])
      }
    })
  }, [id, isEditing])

  // Ao mudar a data de emissão em nova proposta, recalcular numeração se o ano mudar
  const handleIssueDateChange = async (newDateStr: string) => {
    setIssueDate(newDateStr)
    if (!isEditing && newDateStr) {
      const year = new Date(newDateStr).getFullYear()
      if (!isNaN(year) && year !== proposalYear) {
        const info = await getNextProposalNumber(year)
        setOfficialNumber(info.number)
        setProposalSeq(info.seq)
        setProposalYear(info.year)
      }
    }
  }

  // Carrega e atualiza o resumo financeiro de débitos do cliente selecionado
  useEffect(() => {
    if (!clientId) {
      setClientDebtSummary({
        hasDebts: false,
        overdueCount: 0,
        overdueTotal: 0,
        entries: [],
      })
      return
    }

    let active = true
    setLoadingDebtSummary(true)

    getClientDebtSummary(clientId)
      .then((debt) => {
        if (!active) return
        setClientDebtSummary(debt)

        // Se tiver recebimentos vencidos em aberto no módulo Financeiro, define "CONSTA DÉBITO" apenas se não houver condição selecionada
        if (debt.hasDebts) {
          setAuthorizationStatus((prev) => {
            if (
              !prev ||
              prev === 'Bloqueado por Débito' ||
              prev === 'CONTA DÉBITO' ||
              prev === 'CONSTA DÉBITO'
            ) {
              return 'CONSTA DÉBITO'
            }
            return prev
          })
        } else {
          // Se não há débito, define com base no cadastro do cliente se faturamento está liberado ou à vista
          const sel = clients.find((c) => c.id === clientId)
          if (sel) {
            setAuthorizationStatus((prev) => {
              // Se o cliente tem faturamento liberado no cadastro (ou aprovado pelo financeiro), adota Faturamento Liberado
              if (sel.billing_released) {
                return 'Faturamento Liberado'
              }
              if (
                prev === 'Bloqueado por Débito' ||
                prev === 'CONTA DÉBITO' ||
                prev === 'CONSTA DÉBITO' ||
                !prev
              ) {
                return 'Autorizado à Vista'
              }
              return prev
            })
          }
        }
      })
      .catch((err) => {
        console.warn('Erro ao consultar débitos em atraso do cliente:', err)
      })
      .finally(() => {
        if (active) setLoadingDebtSummary(false)
      })

    // Consulta histórico de solicitações de aumento de limite para o cliente
    getCreditAnalysisHistory(clientId)
      .then((history) => {
        if (!active) return
        const latestIncrease = history.find(
          (h) =>
            h.action_type === 'solicitacao_aumento_limite' || (h as any).type === 'limit_increase',
        )
        if (latestIncrease) {
          const rawStatus = (latestIncrease.status as string) || ''
          if (
            rawStatus === 'enviado_analise' ||
            rawStatus === 'em_analise' ||
            rawStatus === 'pending'
          ) {
            setLimitIncreaseSuccessStatus('pending')
          } else if (rawStatus === 'liberado_limite' || rawStatus === 'approved') {
            setLimitIncreaseSuccessStatus('approved')
          } else if (
            rawStatus === 'bloqueado' ||
            rawStatus === 'somente_a_vista' ||
            rawStatus === 'rejected'
          ) {
            setLimitIncreaseSuccessStatus('rejected')
          }
        }
      })
      .catch(() => null)

    return () => {
      active = false
    }
  }, [clientId, clients])

  // [0.0.1231] GRAVAÇÃO AUTOMÁTICA da condição de faturamento ("OPÇÃO 1"):
  // quando o cliente da PS tem faturamento liberado no cadastro (billing_released) e o
  // valor gravado na PS é diferente (ex.: 'Autorizado à Vista'), grava automaticamente
  // 'Faturamento Liberado' no registro — sem o usuário precisar clicar em SALVAR — para
  // que a listagem de PS mostre a condição real sem clique. Regras:
  // - UMA gravação por abertura (guard por proposta: já persistido → nunca de novo);
  // - NÃO roda em tela somente-leitura, proposta cancelada ou sem permissão de salvar;
  // - NÃO sobrescreve edição manual em andamento do campo na mesma sessão;
  // - Cliente SEM liberação no cadastro: nenhuma gravação automática;
  // - gravação fire-and-forget: não bloqueia o formulário; o toast é discreto.
  // O caminho de update NÃO toca attachments_data (preservação 'files+' intacta) —
  // o payload carrega só authorization_status.
  useEffect(() => {
    if (!isEditing || !id || id === 'nova' || id === 'novo') return
    if (effectiveReadOnly || isCancelled) return
    if (manualAuthEditedRef.current) return
    if (autoBillingPersistedRef.current.has(id)) return

    const clientRec = clients.find((c) => c.id === clientId)
    if (!clientRec?.billing_released) return

    // COMPARA SEMPRE com o valor GRAVADO no banco (proposalRecord) — nunca com o
    // estado vivo: o efeito de débitos acima já muda authorizationStatus em memória
    // para 'Faturamento Liberado' neste mesmo ciclo, e usar o estado aqui faria a
    // gravação automática nunca acontecer (é exatamente o bug da 0.0.1230).
    if (!proposalRecord) return
    const persistedAuth = (proposalRecord.authorization_status || '').trim()
    if (persistedAuth === 'Faturamento Liberado') return

    autoBillingPersistedRef.current.add(id)

    let cancelled = false
    updateServiceProposal(id, {
      authorization_status: 'Faturamento Liberado',
    })
      .then((updated) => {
        if (cancelled) return
        setProposalRecord((prev) =>
          prev ? { ...prev, authorization_status: 'Faturamento Liberado' } : prev,
        )
        toast({
          title: 'Condição atualizada automaticamente',
          description: `O cliente ${clientRec.name || 'selecionado'} está com o faturamento liberado no cadastro — a condição desta PS foi gravada como "Faturamento Liberado".`,
        })
      })
      .catch((err) => {
        console.warn('Falha na gravação automática da condição de faturamento:', err)
      })

    return () => {
      cancelled = true
    }
  }, [
    isEditing,
    id,
    clientId,
    clients,
    authorizationStatus,
    proposalRecord,
    effectiveReadOnly,
    isCancelled,
  ])

  // Ação para vendedor solicitar Análise de Crédito ao Financeiro
  const handleRequestCreditAnalysis = async () => {
    if (!clientId) {
      toast({
        title: 'Selecione um cliente',
        description: 'É necessário selecionar um cliente antes de enviar para análise de crédito.',
        variant: 'destructive',
      })
      return
    }

    const sel = clients.find((c) => c.id === clientId)
    const clientName = sel?.name || 'Cliente'
    const clientPhone = sel?.phone || sel?.whatsapp || ''

    setSendingCreditAnalysis(true)
    try {
      await requestBillingReleaseFromProposal({
        clientId,
        clientName,
        clientPhone,
        proposalId: id && id !== 'nova' && id !== 'novo' ? id : undefined,
        proposalNumber: officialNumber,
        requestedByName: user?.name || user?.email || 'Vendedor',
        requestedByUserId: user?.id,
        notes: `Solicitação de análise de crédito para a proposta ${officialNumber} (Valor Total: ${formatCurrencyBRL(totalAmount)}).`,
      })

      setAuthorizationStatus('Enviado para Análise de Crédito')

      // Se já estiver editando uma proposta existente salva no banco, atualiza nela também
      if (isEditing && id) {
        await updateServiceProposal(id, {
          authorization_status: 'Enviado para Análise de Crédito',
        }).catch(() => null)
      }

      toast({
        title: 'Enviado para Análise de Crédito',
        description: `A solicitação referente à proposta ${officialNumber} foi transmitida para a equipe financeira.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao solicitar análise',
        description: err?.message || 'Falha ao enviar para análise de crédito.',
        variant: 'destructive',
      })
    } finally {
      setSendingCreditAnalysis(false)
    }
  }

  // Ação para confirmar solicitação de aumento de limite de crédito
  const handleConfirmRequestLimitIncrease = async () => {
    if (!clientId) {
      toast({
        title: 'Selecione um cliente',
        description: 'É necessário selecionar um cliente para solicitar aumento de limite.',
        variant: 'destructive',
      })
      return
    }

    if (!limitIncreaseRequestedAmount || limitIncreaseRequestedAmount <= 0) {
      toast({
        title: 'Valor inválido',
        description: 'Informe um valor válido maior que zero para o aumento de limite.',
        variant: 'destructive',
      })
      return
    }

    if (!limitIncreaseJustification.trim()) {
      toast({
        title: 'Justificativa obrigatória',
        description: 'Descreva a justificativa para a solicitação de aumento de limite de crédito.',
        variant: 'destructive',
      })
      return
    }

    const sel = clients.find((c) => c.id === clientId)
    const clientName = sel?.trade_name || sel?.name || 'Cliente'
    const clientPhone = sel?.phone || sel?.whatsapp || ''

    setSendingLimitIncrease(true)
    try {
      await requestCreditLimitIncrease({
        clientId,
        clientName,
        clientPhone,
        requestedAmount: limitIncreaseRequestedAmount,
        justification: limitIncreaseJustification.trim(),
        proposalNumber: officialNumber,
        requestedByName: user?.name || user?.email || 'Vendedor',
        requestedByUserId: user?.id,
      })

      setLimitIncreaseSuccessStatus('pending')
      setLimitIncreaseModalOpen(false)
      setLimitIncreaseJustification('')
      setLimitIncreaseRequestedAmount(0)
      setLimitIncreaseRawInput('')

      toast({
        title: 'Solicitação enviada ao Financeiro',
        description: `O pedido de aumento de limite para ${formatCurrencyBRL(limitIncreaseRequestedAmount)} foi transmitido com sucesso.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao enviar solicitação',
        description: err?.message || 'Falha ao solicitar aumento de limite de crédito.',
        variant: 'destructive',
      })
    } finally {
      setSendingLimitIncrease(false)
    }
  }

  // Ação para financeiro/administrador alterar a condição de faturamento (com notificação ao vendedor)
  const handleChangeAuthorizationStatus = async (newStatus: string) => {
    // Interceptar "Aumento de limite de crédito" para abrir o modal de solicitação
    if (newStatus === 'Aumento de limite de crédito') {
      if (!clientId) {
        toast({
          title: 'Selecione um cliente',
          description:
            'É necessário selecionar um cliente antes de solicitar aumento de limite de crédito.',
          variant: 'destructive',
        })
        return
      }
      setLimitIncreaseModalOpen(true)
      return
    }

    const oldStatus = authorizationStatus
    setAuthorizationStatus(newStatus)
    // [0.0.1231] Edição manual em andamento: prevalece sobre a gravação automática
    // (o handler de mudança é a edição do usuário — o caminho automático não passa por aqui)
    manualAuthEditedRef.current = true

    // Se liberou faturamento para o cliente ("Faturamento Liberado")
    if (newStatus === 'Faturamento Liberado' && clientId) {
      const clientObj = clients.find((c) => c.id === clientId)
      if (clientObj && !clientObj.billing_released) {
        try {
          await updateClient(clientObj.id, {
            billing_released: true,
            release_responsible: user?.name || user?.email || 'Financeiro / Administrador',
            release_date: new Date().toISOString(),
          })
          setClients((prev) =>
            prev.map((c) =>
              c.id === clientObj.id
                ? {
                    ...c,
                    billing_released: true,
                    release_responsible: user?.name || user?.email || 'Financeiro / Administrador',
                    release_date: new Date().toISOString(),
                  }
                : c,
            ),
          )
        } catch (upErr) {
          console.warn('Erro ao atualizar billing_released no cliente:', upErr)
        }
      }

      // Notificar no sino o vendedor / responsável que solicitou ou elaborou a proposta
      // [0.0.1150] Regra do criador: só o criador da PS (responsible_user) recebe;
      // o ator (quem liberou o faturamento) não recebe notificação da própria ação.
      try {
        const targetUserId = proposalRecord?.responsible_user || undefined
        const respName = orderResponsible || proposalRecord?.order_responsible || 'Vendedor'

        if (targetUserId && targetUserId !== user?.id) {
          await createNotification({
            title: `Faturamento Liberado — Proposta ${officialNumber}`,
            message: `A condição de faturamento da proposta ${officialNumber} (${selectedClient?.name || 'Cliente'}) foi liberada por ${user?.name || user?.email || 'Financeiro'}. A proposta já está apta para geração de Ordem de Serviço.`,
            target_user: targetUserId,
            type: 'credit_analysis_completed',
            link: id && id !== 'nova' && id !== 'novo' ? `/propostas/${id}` : '/propostas',
            metadata: {
              proposalNumber: officialNumber,
              authorizedBy: user?.name || user?.email,
              clientId,
              clientName: selectedClient?.name,
              recipientRole: 'vendedor',
              recipientName: respName,
            },
          })
        }
      } catch (notifErr) {
        console.warn('Erro ao enviar notificação de liberação ao vendedor:', notifErr)
      }

      toast({
        title: 'Condição atualizada',
        description: `Condição alterada para "${newStatus}". O vendedor foi notificado no sino.`,
      })
    } else {
      toast({
        title: 'Condição atualizada',
        description: `Condição de faturamento alterada de "${oldStatus}" para "${newStatus}".`,
      })
    }

    // Se estiver editando proposta salva, atualiza de imediato
    if (isEditing && id) {
      updateServiceProposal(id, {
        authorization_status: newStatus,
      }).catch(() => null)
    }
  }

  // Vincula número de OS se houver alguma ordem de serviço com o mesmo cliente ou selecionada
  const selectedClient = clients.find((c) => c.id === clientId)

  // Contatos do cadastro do cliente para o combobox do modal de envio (nome + cargo)
  const quickSendClientRecipients = useMemo(
    () => collectClientRecipients(selectedClient || proposalRecord?.expand?.client),
    [selectedClient, proposalRecord?.expand?.client],
  )

  // AUTO-PREENCHIMENTO da Condição de Pagamento com o payment_term aprovado na
  // análise de crédito (gravado no cliente pelo Financeiro). Roda quando:
  // - o cliente não tinha condição aprovada e passa a ter (ex.: Financeiro aprova em outra aba), ou
  // - numa proposta NOVA, o usuário seleciona/troca o cliente (preenche só se o cliente tem condição)
  const lastAutofillKeyRef = useRef<string>('')
  useEffect(() => {
    const approvedTerm = (selectedClient?.payment_term || '').trim()
    const key = `${clientId || ''}::${approvedTerm}`

    if (key === lastAutofillKeyRef.current) return
    const prevKey = lastAutofillKeyRef.current
    lastAutofillKeyRef.current = key

    const prevClientId = prevKey.split('::')[0] || ''

    // Cliente sem condição aprovada: não mexe no valor digitado/escolhido
    if (!approvedTerm) return

    // Proposta em edição: preserva a condição já gravada na proposta
    if (isEditing) return

    // Troca de cliente após já haver um selecionado: só aplica se a condição mudou
    if (prevClientId && prevClientId !== clientId) {
      if (paymentTerm.trim().toUpperCase() === approvedTerm.toUpperCase()) return
      handlePaymentTermChange(approvedTerm)
      return
    }

    // Primeira seleção de cliente em proposta nova: aplica a condição aprovada
    if (!prevClientId && clientId) {
      handlePaymentTermChange(approvedTerm)
    }
  }, [clientId, selectedClient?.payment_term, isEditing, paymentTerm])

  // Cálculo do total somando os subtotais dos itens
  const totalAmount = useMemo(() => {
    return items.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0)
  }, [items])

  // Parse das parcelas pela condição de pagamento (sem desmembramento automático do texto; parcelas 100% manuais)
  const paymentDaysInfo = useMemo(() => {
    const raw = (paymentTerm || '').trim()
    if (!raw) return { isCash: true, days: [0], text: 'À Vista', count: 1 }

    const lower = raw.toLowerCase()
    if (lower.includes('vista') || lower === '0') {
      return { isCash: true, days: [0], text: 'À Vista', count: 1 }
    }

    return { isCash: false, days: [], text: '', count: 0 }
  }, [paymentTerm])

  // Determina se a condição atual de pagamento é faturada (a prazo / desdobrada)
  const isPaymentFaturado = useMemo(() => {
    if (!paymentDaysInfo.isCash) return true
    const term = (paymentTerm || '').trim().toLowerCase()
    if (!term) return false
    if (term.includes('vista') || term === '0') return false
    return true
  }, [paymentDaysInfo.isCash, paymentTerm])

  // Validação da soma das parcelas vs valor total da proposta
  const installmentsSum = useMemo(() => {
    if (!installments || installments.length === 0) return 0
    const sum = installments.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0)
    return Math.round(sum * 100) / 100
  }, [installments])

  const installmentsDifference = useMemo(() => {
    const diff = Math.round((installmentsSum - totalAmount) * 100) / 100
    return diff
  }, [installmentsSum, totalAmount])

  const isInstallmentsSumValid = useMemo(() => {
    if (!paymentTerm || !paymentTerm.trim()) return true
    if (installments.length === 0) return totalAmount <= 0
    return Math.abs(installmentsSum - totalAmount) < 0.01
  }, [paymentTerm, installments.length, installmentsSum, totalAmount])

  // Helper para verificar se cliente está sem compra há mais de 6 meses
  const checkClientWithoutPurchase = (
    lastPurchaseDate?: string,
  ): {
    isWithoutPurchaseOver6Months: boolean
    months: number
  } => {
    if (!lastPurchaseDate) {
      return { isWithoutPurchaseOver6Months: true, months: 6 }
    }
    const date = new Date(lastPurchaseDate)
    if (isNaN(date.getTime())) {
      return { isWithoutPurchaseOver6Months: true, months: 6 }
    }
    const now = new Date()
    const diffTime = now.getTime() - date.getTime()
    if (diffTime <= 0) {
      return { isWithoutPurchaseOver6Months: false, months: 0 }
    }
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
    const monthsApprox = Math.floor(diffDays / 30)
    const calendarMonths =
      (now.getFullYear() - date.getFullYear()) * 12 + (now.getMonth() - date.getMonth())
    const months = Math.max(monthsApprox, calendarMonths)

    return {
      isWithoutPurchaseOver6Months: months >= 6 || diffDays >= 180,
      months: months > 0 ? months : 6,
    }
  }

  // Ref para indicar se as parcelas foram editadas manualmente pelo usuário
  const isInstallmentsManuallyEditedRef = useRef<boolean>(false)
  const lastPaymentTermRef = useRef<string>('')
  const lastTotalAmountRef = useRef<number>(totalAmount)
  // [0.0.988] Assinatura da última regeneração aplicada (forma + total). Garante que o
  // efeito de recálculo rode UMA vez por mudança real de condição/total — nunca em loop
  // (React #185: máximo de profundidade de atualização excedido ao trocar a condição
  // de pagamento numa proposta já cadastrada).
  const lastAppliedStructureRef = useRef<string>('')
  // Espelho das parcelas em ref: permite ao efeito comparar a estrutura atual sem
  // depender do estado `installments` no array de dependências (evita re-disparo).
  const installmentsRef = useRef<ProposalInstallment[]>(installments)
  installmentsRef.current = installments
  // Nenhuma inicialização adicional necessária: lastAppliedStructureRef começa vazio,
  // então a primeira execução do efeito em modo edição/duplicação/criação regenera uma vez.

  // Recalcular as parcelas automaticamente quando há condição de pagamento preenchida
  // Regra MUDANÇA 3: apenas quando À VISTA regera parcela única; qualquer outra condição não sobrescreve parcelas manuais
  useEffect(() => {
    if (!paymentTerm || !paymentTerm.trim()) {
      setInstallments([])
      isInstallmentsManuallyEditedRef.current = false
      lastPaymentTermRef.current = ''
      lastTotalAmountRef.current = totalAmount
      return
    }

    const { isCash, days, count } = paymentDaysInfo

    // Se a forma selecionada tiver parcelas pré-configuradas (múltiplas parcelas ou divisão sinal+retirada),
    // NÃO sobrescrever com parcela única
    // [0.0.986] casamento por referência: ID salvo na proposta primeiro, texto tolerante como fallback
    const matchingPm = findPaymentMethodRef(paymentTerm, paymentMethodsList, paymentMethodId)
    if (
      matchingPm &&
      (matchingPm.permite_dividir || (matchingPm.installments && matchingPm.installments > 1))
    ) {
      lastPaymentTermRef.current = paymentTerm
      lastTotalAmountRef.current = totalAmount
      // [0.0.988] Chave da condição atual (forma + total). O efeito só regenera quando esta
      // chave MUDA — nunca a cada render. Sem isso, editar a condição numa proposta
      // cadastrada entrava em loop infinito de setState (React #185).
      const appliedKey = `${paymentMethodId || ''}|${paymentTerm.trim().toUpperCase()}|${Math.round(totalAmount * 100)}`
      if (appliedKey === lastAppliedStructureRef.current) {
        return
      }
      lastAppliedStructureRef.current = appliedKey
      // [0.0.986] Regenera pela ESTRUTURA da forma (nº de parcelas / percentual do sinal)
      // sempre que divergir — INDEPENDENTE de a soma bater com o total (bug central: uma
      // parcela única com valor == total nunca era regenerada para 50% SINAL + 50% RETIRADA)
      let structureDiverges = false
      if (totalAmount > 0 && !isInstallmentsManuallyEditedRef.current) {
        const expectedCount = matchingPm.permite_dividir
          ? 2
          : Math.max(1, matchingPm.installments || 1)
        const currentInsts = installmentsRef.current
        if (currentInsts.length !== expectedCount) {
          structureDiverges = true
        } else if (matchingPm.permite_dividir && currentInsts.length === 2) {
          const divided = calculateDividedCashAmounts(totalAmount, matchingPm)
          if (Math.abs((Number(currentInsts[0]?.amount) || 0) - divided.sinalAmount) >= 0.01) {
            structureDiverges = true
          }
        }
      }
      if (!isInstallmentsManuallyEditedRef.current && totalAmount > 0 && structureDiverges) {
        // Regeneração automática NÃO marca edição manual (applyPaymentMethodInstallments zera o ref)
        applyPaymentMethodInstallments(matchingPm, totalAmount)
      }
      return
    }

    // Se a lista de parcelas já tem mais de uma parcela válida e bate o total, não sobrescreve
    if (installments.length > 1 && Math.abs(installmentsSum - totalAmount) < 0.05) {
      lastPaymentTermRef.current = paymentTerm
      lastTotalAmountRef.current = totalAmount
      return
    }

    // Quando o termo NÃO for à vista (!isCash || count === 0), retorna sem mexer nas parcelas manuais
    if (!isCash || count === 0) {
      lastPaymentTermRef.current = paymentTerm
      lastTotalAmountRef.current = totalAmount
      return
    }

    const termChanged =
      lastPaymentTermRef.current !== '' && lastPaymentTermRef.current !== paymentTerm
    if (termChanged) {
      isInstallmentsManuallyEditedRef.current = false
    }
    lastPaymentTermRef.current = paymentTerm

    // Se o usuário editou manualmente os valores e apenas a data mudou ou o total não mudou (ou ele está ajustando),
    // respeita a edição manual a menos que o total da proposta tenha mudado
    const totalChanged = Math.abs(lastTotalAmountRef.current - totalAmount) >= 0.01
    lastTotalAmountRef.current = totalAmount

    if (isInstallmentsManuallyEditedRef.current && !termChanged && !totalChanged) {
      return
    }

    // Se o total mudou e havia edição manual, resetamos para redistribuir default conforme solicitado
    if (totalChanged && isInstallmentsManuallyEditedRef.current) {
      isInstallmentsManuallyEditedRef.current = false
    }

    const baseDate = issueDate ? new Date(issueDate) : new Date()

    if (isCash || count <= 1) {
      const d = new Date(baseDate)
      const dayOffset = days[0] || 0
      d.setDate(d.getDate() + dayOffset)
      const dueStr = d.toISOString().slice(0, 10)
      setInstallments([
        {
          number: 1,
          label: 'Parcela única',
          discount: 0,
          amount: totalAmount,
          dueDate: dueStr,
          vencimento: dueStr,
          status: 'Pendente',
          receipt_type: 'total',
          receipt_amount: totalAmount,
        },
      ])
      return
    }
  }, [issueDate, totalAmount, paymentDaysInfo, paymentTerm, paymentMethodId])

  // Recálculo idempotente do rateio de frete nas peças e do item "TRANSPORTE" automático
  // Regra 1 (Rateio ativo): Quando frete for CIF ou TERCEIRIZADO e freteInclusoMercadoria === true e valorTransporte > 0:
  // - O transporte é rateado no unitário das peças (adicional = valorTransporte / totalPecas).
  // - O item "TRANSPORTE" NÃO DEVE EXISTIR na lista (é removido automaticamente se presente).
  // Regra 2 (Item TRANSPORTE automático): Quando frete NÃO for rateado nas peças (freteInclusoMercadoria === false OU frete === 'SEM FRETE' / 'FOB')
  // - Se frete for CIF ou TERCEIRIZADO (ou modalidade com transporte a cobrar) E freteInclusoMercadoria === false E valorTransporte > 0:
  //   Cria ou atualiza idempotentemente o item "TRANSPORTE" com quantidade 1 e valor = valorTransporte.
  // - Se frete === 'SEM FRETE' OU frete === 'FOB' OU valorTransporte <= 0 OU freteInclusoMercadoria === true:
  //   O item "TRANSPORTE" é removido automaticamente da lista.
  useEffect(() => {
    const isModalidadeFreteCobrado = frete === 'CIF' || frete === 'TERCEIRIZADO'
    const isRateioActive = isModalidadeFreteCobrado && freteInclusoMercadoria && valorTransporte > 0
    const shouldHaveTransporteItem =
      isModalidadeFreteCobrado && !freteInclusoMercadoria && valorTransporte > 0

    const isTransporteRow = (it: ProposalItem) => {
      const n = (it.name || '').trim().toUpperCase()
      const d = (it.description || '').trim().toUpperCase()
      return n === 'TRANSPORTE' || (n === '' && d === 'TRANSPORTE')
    }

    // Peças reais (excluindo item TRANSPORTE do cálculo de peças)
    const pecasItems = items.filter((it) => !isTransporteRow(it))
    const totalPecas = pecasItems.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)
    const adicionalUnitario =
      isRateioActive && totalPecas > 0 ? Math.round((valorTransporte / totalPecas) * 100) / 100 : 0

    setItems((prev) => {
      let changed = false

      // 1. Atualiza peças com/sem rateio
      const updatedPecas = prev.map((it) => {
        if (isTransporteRow(it)) return it

        const base =
          it.unitPriceBase !== undefined && it.unitPriceBase !== null
            ? Number(it.unitPriceBase)
            : it.originalUnitPrice !== undefined && it.originalUnitPrice !== null
              ? Number(it.originalUnitPrice)
              : Number(it.unitPrice) || 0

        const targetRateado = isRateioActive && totalPecas > 0 ? adicionalUnitario : 0
        const targetUnitPrice =
          isRateioActive && totalPecas > 0
            ? Math.round((base + adicionalUnitario) * 100) / 100
            : base
        const targetSubtotal = Math.round((Number(it.quantity) || 0) * targetUnitPrice * 100) / 100

        if (
          it.unitPriceBase !== base ||
          it.originalUnitPrice !== base ||
          Math.abs((it.freteRateadoUnitario || 0) - targetRateado) >= 0.001 ||
          Math.abs(Number(it.unitPrice) - targetUnitPrice) >= 0.001 ||
          Math.abs(Number(it.subtotal) - targetSubtotal) >= 0.001
        ) {
          changed = true
          return {
            ...it,
            unitPriceBase: base,
            originalUnitPrice: base,
            freteRateadoUnitario: targetRateado,
            unitPrice: targetUnitPrice,
            subtotal: targetSubtotal,
          }
        }
        return it
      })

      // 2. Gerencia o item TRANSPORTE (adicionar, atualizar valor ou remover)
      const transporteIndex = updatedPecas.findIndex(isTransporteRow)

      if (shouldHaveTransporteItem) {
        const targetVal = Math.round(valorTransporte * 100) / 100
        if (transporteIndex >= 0) {
          // Atualiza item TRANSPORTE existente se mudou valor/quantidade
          const currentTransp = updatedPecas[transporteIndex]
          if (
            Math.abs(Number(currentTransp.unitPrice) - targetVal) >= 0.001 ||
            Math.abs(Number(currentTransp.subtotal) - targetVal) >= 0.001 ||
            Number(currentTransp.quantity) !== 1 ||
            currentTransp.name !== 'TRANSPORTE'
          ) {
            changed = true
            const nextList = [...updatedPecas]
            nextList[transporteIndex] = {
              ...currentTransp,
              name: 'TRANSPORTE',
              code: currentTransp.code || 'TRANSPORTE',
              description: currentTransp.description || 'TRANSPORTE / FRETE',
              unit: currentTransp.unit || 'UN',
              quantity: 1,
              unitPrice: targetVal,
              subtotal: targetVal,
              unitPriceBase: targetVal,
              originalUnitPrice: targetVal,
              freteRateadoUnitario: 0,
            }
            return nextList
          }
        } else {
          // Cria novo item TRANSPORTE
          changed = true
          return [
            ...updatedPecas,
            {
              name: 'TRANSPORTE',
              code: 'TRANSPORTE',
              description: 'TRANSPORTE / FRETE',
              unit: 'UN',
              quantity: 1,
              unitPrice: targetVal,
              subtotal: targetVal,
              unitPriceBase: targetVal,
              originalUnitPrice: targetVal,
              freteRateadoUnitario: 0,
            },
          ]
        }
      } else {
        // Remove item TRANSPORTE se não deve existir
        if (transporteIndex >= 0) {
          changed = true
          return updatedPecas.filter((_, i) => i !== transporteIndex)
        }
      }

      return changed ? updatedPecas : prev
    })
  }, [frete, freteInclusoMercadoria, valorTransporte, items])

  // Ref para indicar se a liberação atual ("Faturamento Liberado") foi concedida pela regra automática
  const autoReleasedRef = useRef<boolean>(false)

  // Função utilitária para detectar condição à vista (inclui divisão SINAL + RETIRADA:
  // forma cadastrada com permite_dividir — ex. "50% SINAL + 50% NA RETIRADA")
  const isPaymentTermCash = (term: string | undefined | null): boolean => {
    if (!term) return false
    const normalized = term.trim().toUpperCase()
    if (normalized === 'À VISTA' || normalized === 'A VISTA' || normalized.includes('VISTA')) {
      return true
    }
    const matchingPm = paymentMethodsList.find(
      (p) => (p.name || '').trim().toUpperCase() === normalized,
    )
    return Boolean(matchingPm?.permite_dividir)
  }

  // Resolução da regra de liberação automática: Aprovada + À Vista (ou 50% SINAL + 50% NA
  // RETIRADA — mesma família à vista) = OS liberada e Condição permanece Autorizado à Vista
  const resolveAutomaticAuthorization = (
    cStatus: string | undefined | null,
    pTerm: string | undefined | null,
    currentAuth: string,
  ): { targetAuth: string; isAuto: boolean; reverted: boolean } => {
    const isApproved = (cStatus || '').trim().toUpperCase() === 'APROVADA'
    const isCash = isPaymentTermCash(pTerm)

    if (isApproved && isCash) {
      // Se já estava com liberação manual do financeiro/admin, não sobrescreve
      const target =
        currentAuth === 'Faturamento Liberado' ? 'Faturamento Liberado' : 'Autorizado à Vista'
      return { targetAuth: target, isAuto: true, reverted: false }
    }

    // Se não preenche os dois requisitos e estava liberado pela regra automática, reverte
    if (autoReleasedRef.current && currentAuth === 'Faturamento Liberado') {
      const defaultState = isCash ? 'Autorizado à Vista' : 'Aguardando Financeiro'
      return { targetAuth: defaultState, isAuto: false, reverted: true }
    }

    // Não mexe na liberação manual do financeiro/admin
    return { targetAuth: currentAuth, isAuto: false, reverted: false }
  }

  // REVERTER STATUS COMERCIAL: volta a proposta para trás (Aprovada → Enviada/Em Digitação;
  // Não Aprovada → Enviada) em PAR consistente status + commercial_status, gravando direto
  // no banco (independe do botão SALVAR, que gravaria o resto do formulário junto).
  const canRevertCommercialStatus = (() => {
    const norm = normalizeCommercialStatusName(commercialStatus) || ''
    return norm === 'Aprovada' || norm === 'Não Aprovada'
  })()

  const handleConfirmRevertStatus = async () => {
    const target = revertTarget
    const from = normalizeCommercialStatusName(commercialStatus) || commercialStatus
    setRevertingStatus(true)
    try {
      const nextStatus: ServiceProposalStatus = target === 'Em Digitação' ? 'rascunho' : 'enviada'
      const saved = await updateServiceProposal(id, {
        commercial_status: target,
        status: nextStatus,
      })
      setCommercialStatus(target)
      if (proposalRecord) {
        setProposalRecord({
          ...proposalRecord,
          commercial_status: target,
          status: nextStatus,
          client_response: saved?.client_response ?? '',
        })
      }
      setStatus(nextStatus)
      const res = resolveAutomaticAuthorization(target, paymentTerm, authorizationStatus)
      if (res.targetAuth !== authorizationStatus) {
        setAuthorizationStatus(res.targetAuth)
      }
      if (res.isAuto) {
        autoReleasedRef.current = true
      } else if (res.reverted) {
        autoReleasedRef.current = false
      }
      toast({
        title: 'STATUS REVERTIDO',
        description: `A PROPOSTA ${officialNumber} SAIU DE "${from.toUpperCase()}" E VOLTOU PARA "${target.toUpperCase()}".`,
      })
      setRevertStatusDialogOpen(false)
    } catch (err) {
      console.error('Erro ao reverter status da proposta:', err)
      toast({
        title: 'ERRO AO REVERTER STATUS',
        description: 'NÃO FOI POSSÍVEL GRAVAR A REVERSÃO. TENTE NOVAMENTE.',
        variant: 'destructive',
      })
    } finally {
      setRevertingStatus(false)
    }
  }

  // Manipulador de mudança no Status Comercial
  const handleCommercialStatusChange = (newStatus: string) => {
    setCommercialStatus(newStatus)
    const res = resolveAutomaticAuthorization(newStatus, paymentTerm, authorizationStatus)
    if (res.targetAuth !== authorizationStatus) {
      setAuthorizationStatus(res.targetAuth)
    }
    if (res.isAuto) {
      autoReleasedRef.current = true
      toast({
        title: 'GERAÇÃO DE OS LIBERADA — APROVADA + À VISTA',
        description:
          'A ORDEM DE SERVIÇO PODE SER GERADA SEM LIBERAÇÃO DO FINANCEIRO. A CONDIÇÃO DA PROPOSTA PERMANECE AUTORIZADO À VISTA.',
      })
    } else if (res.reverted) {
      autoReleasedRef.current = false
    }
  }

  // Lista de formas de pagamento cadastradas no módulo SISTEMA (filtradas pela busca da condição em tempo real, tolerante a acentos e maiúsculas/minúsculas)
  const filteredPaymentMethods = useMemo(() => {
    const list = paymentMethodsList || []
    const rawTerm = (paymentTerm || '').trim()
    if (!rawTerm) return list

    // Normaliza o termo digitado removendo acentos/diacríticos e convertendo para minúsculas
    const normalizedTerm = normalizeSearch(rawTerm)
    if (!normalizedTerm) return list

    const tokens = normalizedTerm.split(/\s+/).filter(Boolean)

    return list.filter((pm) => {
      const nameNorm = normalizeSearch(pm.name || '')
      const formasStr = Array.isArray(pm.formas_selecionadas)
        ? pm.formas_selecionadas.join(' ')
        : String(pm.formas_selecionadas || '')
      const formasNorm = normalizeSearch(formasStr)
      const modalidadeNorm = normalizeSearch(pm.modalidade || '')
      const instRaw = pm.installments ? `${pm.installments}x ${pm.installments}` : ''
      const instNorm = normalizeSearch(instRaw)
      const combined = `${nameNorm} ${formasNorm} ${modalidadeNorm} ${instNorm}`

      // Todos os tokens digitados devem bater com a forma (ex: "pix", "entrada", "3x", "a vista")
      return tokens.every((token) => combined.includes(token))
    })
  }, [paymentMethodsList, paymentTerm])

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        paymentTermContainerRef.current &&
        !paymentTermContainerRef.current.contains(e.target as Node)
      ) {
        setPaymentTermDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Ajusta o índice destacado quando a lista de formas muda
  useEffect(() => {
    setPaymentTermHighlightedIndex(0)
  }, [filteredPaymentMethods.length, paymentTerm])

  // Rola o item destacado na lista se necessário
  useEffect(() => {
    if (paymentTermDropdownOpen && paymentTermListRef.current) {
      const activeItem = paymentTermListRef.current.querySelector<HTMLElement>(
        `[data-index="${paymentTermHighlightedIndex}"]`,
      )
      if (activeItem) {
        activeItem.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [paymentTermHighlightedIndex, paymentTermDropdownOpen])

  // Gera a lista de parcelas/vencimentos a partir de uma forma de pagamento cadastrada
  const applyPaymentMethodInstallments = (
    pm: PaymentMethodModel,
    targetTotal: number = totalAmount,
    baseDateOverride?: Date,
  ) => {
    const baseDate =
      baseDateOverride || (issueDate ? new Date(`${issueDate}T12:00:00`) : new Date())
    const instCount = Math.max(1, pm.installments || 1)

    // Caso 1: À VISTA COM DIVISÃO (SINAL + RETIRADA)
    if (pm.permite_dividir) {
      const divided = calculateDividedCashAmounts(targetTotal, pm)
      const sinalAmt = divided.sinalAmount
      const restanteAmt = divided.restanteAmount

      const offsets = calculateInstallmentDayOffsets({
        installments: 2,
        intervalo_dias: pm.intervalo_dias,
        tipo_intervalo: pm.tipo_intervalo,
        intervalos_custom: pm.intervalos_custom,
      })
      const dueDates = calculateDueDatePreviews(baseDate, offsets)
      const due1 = dueDates[0]
        ? dueDates[0].toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10)
      const due2 = dueDates[1] ? dueDates[1].toISOString().slice(0, 10) : due1

      const newInsts: ProposalInstallment[] = [
        {
          number: 1,
          parcela: 1,
          label: `Sinal (${divided.percent}%)`,
          discount: 0,
          amount: sinalAmt,
          valor: sinalAmt,
          dueDate: due1,
          vencimento: due1,
          status: 'Pendente',
          receipt_type: 'parcelado',
          receipt_amount: sinalAmt,
          observacao: 'SINAL',
        },
        {
          number: 2,
          parcela: 2,
          label: 'Restante (Na Retirada)',
          discount: 0,
          amount: restanteAmt,
          valor: restanteAmt,
          dueDate: due2,
          vencimento: due2,
          status: 'Pendente',
          receipt_type: 'parcelado',
          receipt_amount: restanteAmt,
          observacao: 'RETIRADA',
        },
      ]

      isInstallmentsManuallyEditedRef.current = false
      setInstallments(newInsts)
      return
    }

    // Caso 2: FORMA COM MÚLTIPLAS PARCELAS (N parcelas com intervalo fixo ou alternado)
    if (instCount > 1) {
      const offsets = calculateInstallmentDayOffsets({
        installments: instCount,
        intervalo_dias: pm.intervalo_dias,
        tipo_intervalo: pm.tipo_intervalo,
        intervalos_custom: pm.intervalos_custom,
      })
      const dueDates = calculateDueDatePreviews(baseDate, offsets)

      const baseVal = Math.floor((targetTotal / instCount) * 100) / 100
      const remainder = Math.round((targetTotal - baseVal * instCount) * 100) / 100

      const newInsts: ProposalInstallment[] = dueDates.map((due, idx) => {
        const val = idx === instCount - 1 ? Math.round((baseVal + remainder) * 100) / 100 : baseVal
        const dueStr = due.toISOString().slice(0, 10)
        return {
          number: idx + 1,
          parcela: idx + 1,
          label: `Parcela ${idx + 1}/${instCount}`,
          discount: 0,
          amount: val,
          valor: val,
          dueDate: dueStr,
          vencimento: dueStr,
          status: 'Pendente',
          receipt_type: 'parcelado',
          receipt_amount: val,
        }
      })

      isInstallmentsManuallyEditedRef.current = false
      setInstallments(newInsts)
      return
    }

    // Caso 3: PARCELA ÚNICA / À VISTA PADRÃO
    // 0.0.758: parcela única com vencimento (ex.: FATURADO 28 DD) — vence em dias corridos
    // (vencimento_dias) ou no dia fixo do mês (dia_fixo_mes), a partir da data de emissão
    const singleDueDate = calculateSingleDueDate(pm, baseDate)
    const offsets = calculateInstallmentDayOffsets({
      installments: 1,
      intervalo_dias: pm.intervalo_dias,
      tipo_intervalo: pm.tipo_intervalo,
      intervalos_custom: pm.intervalos_custom,
      vencimento_dias: pm.vencimento_dias,
      dia_fixo_mes: pm.dia_fixo_mes,
    })
    const dueDates = calculateDueDatePreviews(baseDate, offsets)
    const dueStr = singleDueDate
      ? singleDueDate.toISOString().slice(0, 10)
      : dueDates[0]
        ? dueDates[0].toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10)

    isInstallmentsManuallyEditedRef.current = false
    setInstallments([
      {
        number: 1,
        parcela: 1,
        label: 'Parcela única',
        discount: 0,
        amount: targetTotal,
        valor: targetTotal,
        dueDate: dueStr,
        vencimento: dueStr,
        status: 'Pendente',
        receipt_type: 'total',
        receipt_amount: targetTotal,
      },
    ])
  }

  // Seleciona uma forma de pagamento vinda do cadastro de SISTEMA
  const handleSelectPaymentMethod = (pm: PaymentMethodModel) => {
    const chosenName = (pm.name || '').trim().toUpperCase()
    // [0.0.986] vincula a referência (ID) da forma escolhida no cadastro
    setPaymentMethodId(pm.id || '')
    handlePaymentTermChange(chosenName)
    applyPaymentMethodInstallments(pm, totalAmount)
    setPaymentTermDropdownOpen(false)
    paymentTermInputRef.current?.blur()
  }

  // Manipulador de navegação por teclado no campo de condição de pagamento
  const handlePaymentTermKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (effectiveReadOnly) return

    if (!paymentTermDropdownOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault()
        setPaymentTermDropdownOpen(true)
        return
      }
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setPaymentTermHighlightedIndex((prev) =>
        prev < filteredPaymentMethods.length - 1 ? prev + 1 : 0,
      )
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setPaymentTermHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : filteredPaymentMethods.length - 1,
      )
    } else if (e.key === 'Enter') {
      if (
        filteredPaymentMethods.length > 0 &&
        filteredPaymentMethods[paymentTermHighlightedIndex]
      ) {
        e.preventDefault()
        handleSelectPaymentMethod(filteredPaymentMethods[paymentTermHighlightedIndex])
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setPaymentTermDropdownOpen(false)
      paymentTermInputRef.current?.blur()
    } else if (e.key === 'Tab') {
      setPaymentTermDropdownOpen(false)
    }
  }

  // Manipulador de mudança na Condição de Pagamento
  const handlePaymentTermChange = (newTerm: string) => {
    setPaymentTerm(newTerm)
    // [0.0.986] mantém a referência por ID coerente com o texto digitado/escolhido:
    // só permanece vinculada quando o texto casa EXATAMENTE com uma forma cadastrada
    const upperForRef = (newTerm || '').trim().toUpperCase()
    const exactPmForRef = paymentMethodsList.find(
      (p) => (p.name || '').trim().toUpperCase() === upperForRef,
    )
    setPaymentMethodId(exactPmForRef ? exactPmForRef.id : '')
    // Se a forma mudou para uma categoria incompatível, limpa os campos extras
    const upper = (newTerm || '').trim().toUpperCase()
    const isCard = upper.includes('CARTÃO') || upper.includes('CARTAO') || upper.includes('LINK')
    const isCash = upper.includes('VISTA')
    if (!isCard && !isCash) {
      setPaymentModality('')
      setCardBrand('')
    } else if (isCard) {
      if (paymentModality !== 'CREDITO' && paymentModality !== 'DEBITO') {
        setPaymentModality('')
      }
    } else if (isCash) {
      if (
        paymentModality !== 'DINHEIRO' &&
        paymentModality !== 'PIX' &&
        paymentModality !== 'TRANSFERENCIA'
      ) {
        setPaymentModality('')
      }
      setCardBrand('')
    }
    const res = resolveAutomaticAuthorization(commercialStatus, newTerm, authorizationStatus)
    if (res.targetAuth !== authorizationStatus) {
      setAuthorizationStatus(res.targetAuth)
    }
    if (res.isAuto) {
      autoReleasedRef.current = true
      toast({
        title: 'GERAÇÃO DE OS LIBERADA — APROVADA + À VISTA',
        description:
          'A ORDEM DE SERVIÇO PODE SER GERADA SEM LIBERAÇÃO DO FINANCEIRO. A CONDIÇÃO DA PROPOSTA PERMANECE AUTORIZADO À VISTA.',
      })
    } else if (res.reverted) {
      autoReleasedRef.current = false
    }
  }

  // Manipuladores de itens
  const handleAddItem = () => {
    const newIndex = items.length
    setItems((prev) => [
      ...prev,
      {
        name: '',
        code: '',
        description: '',
        quantity: 1,
        unitPrice: 0,
        subtotal: 0,
        unitPriceBase: 0,
        originalUnitPrice: 0,
        freteRateadoUnitario: 0,
        serviceTypes: [],
      },
    ])
    setExpandedItems((prev) => ({
      ...prev,
      [newIndex]: false,
    }))
  }

  // Duplicar item individual (código, descrição, valores e fatia de composição) logo abaixo
  const handleDuplicateItem = (itemIndex: number) => {
    const sourceItem = items[itemIndex]
    if (!sourceItem) return

    const duplicatedItem: ProposalItem = {
      ...sourceItem,
      name: sourceItem.name ? `${sourceItem.name}` : '',
      code: sourceItem.code || '',
      description: sourceItem.description || '',
      quantity: sourceItem.quantity || 1,
      unitPrice: sourceItem.unitPrice || 0,
      subtotal: sourceItem.subtotal || 0,
      unitPriceBase:
        sourceItem.unitPriceBase !== undefined
          ? sourceItem.unitPriceBase
          : sourceItem.unitPrice || 0,
      originalUnitPrice:
        sourceItem.originalUnitPrice !== undefined
          ? sourceItem.originalUnitPrice
          : sourceItem.unitPrice || 0,
      freteRateadoUnitario: sourceItem.freteRateadoUnitario || 0,
      unit: sourceItem.unit,
      itemId: sourceItem.itemId,
      serviceTypes: Array.isArray(sourceItem.serviceTypes) ? [...sourceItem.serviceTypes] : [],
    }

    const targetIdx = itemIndex + 1

    setItems((prev) => {
      const copy = [...prev]
      copy.splice(targetIdx, 0, duplicatedItem)
      return copy
    })

    setItemsCostComposition((prev) => {
      const copy = [...prev]
      const sourceComp = copy[itemIndex] || { materialValue: 0, serviceValues: {} }
      const duplicatedComp = {
        materialValue: Number(sourceComp.materialValue) || 0,
        serviceValues: { ...(sourceComp.serviceValues || {}) },
        serviceQuantities: { ...(sourceComp.serviceQuantities || {}) },
      }
      copy.splice(targetIdx, 0, duplicatedComp)
      return copy
    })

    // Ajusta expandedItems para os índices deslocados e marca o item duplicado como minimizado (false)
    setExpandedItems((prev) => {
      const updated: Record<number, boolean> = {}
      Object.entries(prev).forEach(([key, val]) => {
        const idx = Number(key)
        if (idx < targetIdx) {
          updated[idx] = val
        } else {
          updated[idx + 1] = val
        }
      })
      updated[targetIdx] = false
      return updated
    })
  }

  const handleUpdateItem = (index: number, field: keyof ProposalItem, value: string | number) => {
    setItems((prev) => {
      const copy = [...prev]
      const cur = { ...copy[index] }

      if (field === 'name') {
        cur.name = String(value)
      } else if (field === 'code') {
        cur.code = String(value)
      } else if (field === 'description') {
        cur.description = String(value)
      } else if (field === 'quantity') {
        const q = typeof value === 'string' ? parseFloat(value) || 0 : Number(value)
        cur.quantity = q
        cur.subtotal = Math.round(q * (cur.unitPrice || 0) * 100) / 100
      } else if (field === 'unitPrice') {
        const p =
          typeof value === 'string' ? parseFloat(value.replace(',', '.')) || 0 : Number(value)
        const isRateioActive =
          (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
          freteInclusoMercadoria &&
          valorTransporte > 0
        const rateio = isRateioActive ? Number(cur.freteRateadoUnitario) || 0 : 0
        cur.unitPriceBase = p
        cur.originalUnitPrice = p
        cur.unitPrice = Math.round((p + rateio) * 100) / 100
        cur.subtotal = Math.round((cur.quantity || 0) * cur.unitPrice * 100) / 100

        // Se o usuário editou o valor unitário diretamente na tabela principal,
        // limpa eventual valor de material manual fixado para que a matéria-prima volte a ser calculada automaticamente
        setItemsCostComposition((compPrev) => {
          if (!compPrev[index] || compPrev[index].materialValue === undefined) return compPrev
          const compCopy = [...compPrev]
          compCopy[index] = {
            ...compCopy[index],
            materialValue: undefined,
          }
          return compCopy
        })
      } else if (field === 'itemId') {
        cur.itemId = String(value)
        const cat = catalogItems.find((ci) => ci.id === value)
        if (cat) {
          cur.name = cat.name
          cur.unit = cat.unit
          if (cat.price) {
            const isRateioActive =
              (frete === 'CIF' || frete === 'TERCEIRIZADO') &&
              freteInclusoMercadoria &&
              valorTransporte > 0
            const rateio = isRateioActive ? Number(cur.freteRateadoUnitario) || 0 : 0
            cur.unitPriceBase = cat.price
            cur.originalUnitPrice = cat.price
            cur.unitPrice = Math.round((cat.price + rateio) * 100) / 100
            cur.subtotal = Math.round((cur.quantity || 1) * cur.unitPrice * 100) / 100
          }
        }
      }

      copy[index] = cur
      return copy
    })
  }

  const handleRemoveItem = (index: number) => {
    const targetItem = items[index]
    const isTransp =
      targetItem &&
      ((targetItem.name || '').trim().toUpperCase() === 'TRANSPORTE' ||
        (targetItem.description || '').trim().toUpperCase() === 'TRANSPORTE')

    if (isTransp) {
      setValorTransporte(0)
    }

    setItems((prev) => prev.filter((_, i) => i !== index))
    setItemsCostComposition((prev) => prev.filter((_, i) => i !== index))
  }

  const handleToggleInstallmentStatus = (index: number) => {
    setInstallments((prev) => {
      const copy = [...prev]
      const cur = copy[index]
      const nextStatus = cur.status === 'Pendente' ? 'Baixado' : 'Pendente'
      copy[index] = { ...cur, status: nextStatus }
      return copy
    })
  }

  // Manipulador de edição manual do valor de uma parcela individual
  const handleUpdateInstallmentAmount = (index: number, newAmount: number) => {
    isInstallmentsManuallyEditedRef.current = true
    const rounded = Math.round(Math.max(0, newAmount) * 100) / 100
    setInstallments((prev) => {
      const copy = [...prev]
      if (!copy[index]) return prev
      copy[index] = {
        ...copy[index],
        amount: rounded,
        receipt_amount: rounded,
      }
      return copy
    })
  }

  // Manipulador de edição manual da data de vencimento de uma parcela individual
  const handleUpdateInstallmentDueDate = (index: number, newDueDate: string) => {
    isInstallmentsManuallyEditedRef.current = true
    setInstallments((prev) => {
      const copy = [...prev]
      if (!copy[index]) return prev
      copy[index] = {
        ...copy[index],
        dueDate: newDueDate,
        vencimento: newDueDate,
      }
      return copy
    })
  }

  // Inserção manual de nova parcela na Seção 4 (Condição de Pagamento)
  const handleInsertInstallment = () => {
    isInstallmentsManuallyEditedRef.current = true
    setInstallments((prev) => {
      let nextDueDateStr = ''
      if (prev.length > 0) {
        const lastDueDate = prev[prev.length - 1].dueDate || prev[prev.length - 1].vencimento
        if (lastDueDate) {
          const d = new Date(lastDueDate)
          if (!isNaN(d.getTime())) {
            d.setDate(d.getDate() + 30)
            nextDueDateStr = d.toISOString().split('T')[0]
          }
        }
      }
      if (!nextDueDateStr) {
        const base = issueDate ? new Date(issueDate) : new Date()
        base.setDate(base.getDate() + 30)
        nextDueDateStr = base.toISOString().split('T')[0]
      }

      const currentSum = prev.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0)
      const remainingAmount = Math.max(0, Math.round((totalAmount - currentSum) * 100) / 100)
      const nextNum = prev.length + 1

      return [
        ...prev,
        {
          number: nextNum,
          label: formatInstallmentLabel(prev.length, nextNum),
          discount: 0,
          amount: remainingAmount,
          dueDate: nextDueDateStr,
          vencimento: nextDueDateStr,
          status: 'Pendente',
          receipt_type: 'parcelado',
          receipt_amount: remainingAmount,
        },
      ]
    })
  }

  // Remoção de parcela manual com reordenação sequencial
  const handleRemoveInstallment = (index: number) => {
    isInstallmentsManuallyEditedRef.current = true
    setInstallments((prev) => {
      const filtered = prev.filter((_, i) => i !== index)
      const count = filtered.length
      return filtered.map((inst, idx) => ({
        ...inst,
        number: idx + 1,
        label: count === 1 ? 'Parcela única' : formatInstallmentLabel(idx, count),
      }))
    })
    setRawInstallmentInputs((prev) => {
      const copy = { ...prev }
      delete copy[index]
      return copy
    })
  }

  // Restaura as parcelas com a distribuição proporcional entre as parcelas existentes mantendo os vencimentos
  const handleResetInstallmentsToDefault = () => {
    isInstallmentsManuallyEditedRef.current = false
    setRawInstallmentInputs({})
    setFocusedInstallmentIndex(null)

    if (installments.length === 0) {
      const baseDate = issueDate ? new Date(issueDate) : new Date()
      const dueStr = baseDate.toISOString().slice(0, 10)
      setInstallments([
        {
          number: 1,
          label: 'Parcela única',
          discount: 0,
          amount: totalAmount,
          dueDate: dueStr,
          vencimento: dueStr,
          status: 'Pendente',
          receipt_type: 'total',
          receipt_amount: totalAmount,
        },
      ])
      return
    }

    const count = installments.length
    if (count === 1) {
      setInstallments((prev) => [
        {
          ...prev[0],
          amount: totalAmount,
          receipt_amount: totalAmount,
          label: prev[0].label || 'Parcela única',
        },
      ])
      return
    }

    const partAmount = Math.round((totalAmount / count) * 100) / 100
    setInstallments((prev) =>
      prev.map((inst, idx) => {
        const currentAmount =
          idx === count - 1
            ? Math.max(0, Math.round((totalAmount - partAmount * (count - 1)) * 100) / 100)
            : partAmount
        return {
          ...inst,
          number: idx + 1,
          label: inst.label || formatInstallmentLabel(idx, count),
          amount: currentAmount,
          receipt_amount: currentAmount,
        }
      }),
    )
  }

  // Manipulação de Anexos nos 4 grupos (drawings, fiscal_orders, payment_receipts, client_docs)
  const handleUploadGroup = (
    category: 'drawings' | 'fiscal_orders' | 'payment_receipts' | 'client_docs',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const fileList = Array.from(files)
    fileList.forEach((f) => {
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result as string
        const newItem: ProposalAttachmentItem = {
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          size: f.size,
          category,
          uploadedAt: new Date().toISOString().slice(0, 10),
          file_data: dataUrl,
        }
        if (category === 'drawings') {
          setDrawingsAttachments((prev) => [...prev, newItem])
        } else if (category === 'fiscal_orders') {
          setFiscalAttachments((prev) => [...prev, newItem])
        } else if (category === 'payment_receipts') {
          setReceiptAttachments((prev) => [...prev, newItem])
        } else {
          setClientDocsAttachments((prev) => [...prev, newItem])
        }
      }
      reader.readAsDataURL(f)
    })

    if (category === 'drawings' && drawingsInputRef.current) drawingsInputRef.current.value = ''
    if (category === 'fiscal_orders' && fiscalInputRef.current) fiscalInputRef.current.value = ''
    if (category === 'payment_receipts' && receiptsInputRef.current)
      receiptsInputRef.current.value = ''
    if (category === 'client_docs' && clientDocsInputRef.current)
      clientDocsInputRef.current.value = ''
  }

  const handleRemoveAttachment = (
    category: 'drawings' | 'fiscal_orders' | 'payment_receipts' | 'client_docs',
    id: string,
  ) => {
    if (category === 'drawings') {
      setDrawingsAttachments((prev) => prev.filter((a) => a.id !== id))
    } else if (category === 'fiscal_orders') {
      setFiscalAttachments((prev) => prev.filter((a) => a.id !== id))
    } else if (category === 'payment_receipts') {
      setReceiptAttachments((prev) => prev.filter((a) => a.id !== id))
    } else {
      setClientDocsAttachments((prev) => prev.filter((a) => a.id !== id))
    }
  }

  // Duplicar Proposta
  const [duplicating, setDuplicating] = useState(false)
  const handleDuplicateProposal = async () => {
    if (!canAdd) {
      toast({
        title: 'Sem permissão',
        description: 'Você não tem permissão para criar/duplicar propostas.',
        variant: 'destructive',
      })
      return
    }

    if (!clientId) {
      toast({
        title: 'Cliente obrigatório',
        description: 'Selecione um cliente antes de duplicar.',
        variant: 'destructive',
      })
      return
    }

    setDuplicating(true)
    try {
      const currentYear = new Date().getFullYear()
      const nextNum = await getNextProposalNumber(currentYear)
      const allAttachments = [
        ...drawingsAttachments,
        ...fiscalAttachments,
        ...receiptAttachments,
        ...clientDocsAttachments,
      ]
      // [0.0.1175] lista mutável para o fluxo upload → save: os data-URLs pendentes
      // são substituídos por URLs públicas antes do registro ser gravado
      let uploadableAttachments: ProposalAttachmentItem[] = [...allAttachments]

      const newPayload: Partial<ServiceProposalModel> = {
        number: nextNum.number,
        proposal_seq: nextNum.seq,
        proposal_year: nextNum.year,
        client: clientId,
        status: 'rascunho',
        commercial_status: 'Em Digitação',
        service_type: serviceType,
        ref_order_number: '',
        execution_deadline: executionDeadline,
        issue_date: new Date().toISOString(),
        valid_until: new Date(Date.now() + 5 * 86400000).toISOString(),
        payment_term: paymentTerm,
        // [0.0.986] duplicação preserva a referência (ID) à forma cadastrada
        payment_method_id: paymentMethodId || undefined,
        payment_modality: paymentModality,
        card_brand: cardBrand,
        authorization_status: authorizationStatus,
        order_responsible: (orderResponsible || '').trim(),
        purchase_order_number: purchaseOrderNumber,
        requester_name: requesterName,
        requester_contact: requesterWhatsapp || requesterContact,
        requester_phone: requesterPhone,
        requester_email: requesterEmail,
        invoice_number: invoiceNumber,
        invoice_type: invoiceType,
        // [0.0.975] OC prefixada na observação do corpo da NF (idempotente, nunca duplica)
        invoice_notes: composeInvoiceNotesWithPurchaseOrder(invoiceNotes, purchaseOrderNumber),
        frete,
        frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
        frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
        frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
        frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
        frete_terceirizado_telefone:
          frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
        frete_incluso_mercadoria: freteInclusoMercadoria,
        transporte_id: transporteId || undefined,
        transporte_nome: transporteNome.trim().toUpperCase() || undefined,
        numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
        data_pedido_coleta: dataPedidoColeta || undefined,
        nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
        valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
        volume_items: volumeItems,
        items: sanitizeProposalItemsServiceTypes(
          items.map((it) => ({
            itemId: it.itemId || undefined,
            code: it.code || undefined,
            name: it.name || '',
            description: it.description !== undefined ? it.description : it.name || '',
            quantity: Number(it.quantity) || 1,
            unit: it.unit || 'UN',
            unitPrice: Number(it.unitPrice) || 0,
            unit_price: Number(it.unitPrice) || 0,
            unitPriceBase:
              it.unitPriceBase !== undefined ? Number(it.unitPriceBase) : Number(it.unitPrice) || 0,
            originalUnitPrice:
              it.originalUnitPrice !== undefined
                ? Number(it.originalUnitPrice)
                : Number(it.unitPrice) || 0,
            freteRateadoUnitario: Number(it.freteRateadoUnitario) || 0,
            subtotal: Number(it.subtotal) || 0,
            total_price: Number(it.subtotal) || 0,
            serviceTypes: Array.isArray(it.serviceTypes) ? [...it.serviceTypes] : [],
          })),
          availableServiceTypeNames,
        ),
        total: totalAmount,
        installments_data: installments.map((inst) => ({ ...inst, status: 'Pendente' })),
        attachments_data: sanitizeDuplicateProposalAttachments(allAttachments),
        internal_comments: internalComments,
        print_observacoes: printObservacoes,
        print_comentarios: printComentarios,
        // [0.0.1283] Observações Cliente também vão na duplicação da PS
        // [0.0.1286] origem sem o bool (legado) → cópia nasce MARCADA
        client_observations: clientObservations,
        print_client_observations: printClientObservations !== false,
        value_composition: {
          materialValue: totalMaterialSum,
          serviceValues: serviceCosts,
          itemsComposition: items.map((it, idx) => ({
            itemId: it.itemId || `item-${idx}`,
            itemIndex: idx,
            itemName: it.name || `Item ${formatZeroPad(idx + 1, 2)}`,
            materialValue:
              itemCompositionTotals[idx]?.materialValue ??
              (Number(itemsCostComposition[idx]?.materialValue) || 0),
            serviceValues: itemsCostComposition[idx]?.serviceValues || {},
            serviceQuantities: itemsCostComposition[idx]?.serviceQuantities || {},
          })),
          hiddenServices: hideServicesList,
          printServiceValues,
        },
        notes,
        responsible: user?.name || user?.email || 'Comercial',
      }

      const created = await createServiceProposal(newPayload)

      // [0.0.1175] O anexo pendente (data-URL) NÃO entra no create: a cópia é criada
      // com o attachments_data sanitizado (JSON leve) e o conteúdo real sobe AGORA,
      // via FormData no campo 'files' do registro recém-criado (upload → save).
      try {
        await uploadAttachmentDataUrls('service_proposals', created.id, allAttachments as any)
      } catch (upErr) {
        console.error('Falha no upload real dos anexos da PS duplicada:', upErr)
        toast({
          title: 'Falha no upload dos anexos',
          description: 'A PS foi duplicada, mas os anexos novos não foram gravados no arquivo.',
          variant: 'destructive',
        })
      }

      toast({
        title: 'Proposta duplicada!',
        description: `Nova proposta ${formatProposalOfficialNumber(created.number, created.proposal_seq, created.proposal_year)} criada com sucesso.`,
      })
      navigate(`/propostas/${created.id}?duplicate=1`)
    } catch (err: any) {
      toast({
        title: 'Erro ao duplicar',
        description: err?.message || 'Falha ao duplicar a proposta de serviço.',
        variant: 'destructive',
      })
    } finally {
      setDuplicating(false)
    }
  }

  // Confirmação manual de validação de faturamento pelo Financeiro/Administrador
  const handleConfirmBillingValidation = async () => {
    if (!billingPermission.canRelease) return
    setValidatingBilling(true)
    try {
      const clientObj = clients.find((c) => c.id === clientId)
      if (clientObj) {
        await logProposalBillingValidation({
          clientId: clientObj.id,
          proposalNumber: officialNumber,
          monthsWithoutPurchase: monthsWithoutPurchaseState,
          validatedByName: user?.name || user?.email || 'Administrador / Financeiro',
          validatedByUserId: user?.id,
        })

        // Garante liberação de faturamento no cadastro do cliente se ainda não estava liberado
        if (!clientObj.billing_released) {
          try {
            await updateClient(clientObj.id, {
              billing_released: true,
              release_responsible: user?.name || user?.email || 'Administrador',
              release_date: new Date().toISOString(),
            })
            setClients((prev) =>
              prev.map((c) =>
                c.id === clientObj.id
                  ? {
                      ...c,
                      billing_released: true,
                      release_responsible: user?.name || user?.email || 'Administrador',
                      release_date: new Date().toISOString(),
                    }
                  : c,
              ),
            )
            setAuthorizationStatus('Faturamento Liberado')
          } catch (upErr) {
            console.warn('Falha ao sincronizar liberação do cliente:', upErr)
          }
        }
      }

      setBillingValidationModalOpen(false)
      toast({
        title: 'Faturamento validado',
        description:
          'Validação registrada no histórico de crédito do cliente. Prosseguindo com a aprovação.',
      })

      // Prossegue normalmente com o faturamento / geração de OS
      await handleSaveProposal(undefined, true)
    } catch (err: any) {
      toast({
        title: 'Erro ao validar faturamento',
        description: err?.message || 'Falha ao registrar validação de faturamento.',
        variant: 'destructive',
      })
    } finally {
      setValidatingBilling(false)
    }
  }

  // Abre o modal de cancelamento carregando a lista de gerentes/administradores e pré-preenchendo responsável
  const handleOpenCancelModal = async () => {
    const currentUserName = user?.name || user?.email || 'Usuário Atual'
    setCancelResponsibleName(currentUserName)
    setCancelReason('')
    setManagerPassword('')
    setCancelModalOpen(true)

    try {
      const list = await getManagersAndAdminsList()
      setManagersAndAdminsList(list)
      if (list.length > 0) {
        // Se o próprio usuário for gerente/admin, seleciona por padrão; senão, o primeiro da lista
        const matchingUser = list.find(
          (m) => m.email.toLowerCase() === (user?.email || '').toLowerCase(),
        )
        setSelectedManagerOrAdminEmail(matchingUser ? matchingUser.email : list[0].email)
      }
    } catch (err) {
      console.warn('Erro ao carregar gerentes e administradores:', err)
    }
  }

  // Cancela a proposta atual registrando motivo obrigatório, responsável e autorização de gerente/admin via validação de senha
  const handleConfirmCancelProposal = async () => {
    if (!id || id === 'nova' || id === 'novo') return
    const trimmedReason = cancelReason.trim()
    if (!trimmedReason) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Informe o motivo do cancelamento da proposta comercial.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedManagerOrAdminEmail) {
      toast({
        title: 'Gerente/Administrador obrigatório',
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
      // 1. Validação da senha do gerente/administrador selecionado via serviço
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

      // 2. Chama cancelServiceProposal com status Cancelada, motivo, responsável e autorizador atomicamente
      const updated = await cancelServiceProposal(id, trimmedReason, {
        cancelledByName: respName,
        authorizedBy: authorizedByName,
      })

      // 3. Atualiza estado da tela para Cancelada (somente-leitura)
      setProposalRecord(updated)
      setStatus('cancelada')
      setCommercialStatus('Cancelada')

      toast({
        title: 'Proposta cancelada',
        description: `A proposta ${officialNumber} foi cancelada com autorização de ${authorizedByName}.`,
      })

      setCancelModalOpen(false)
      setCancelReason('')
      setManagerPassword('')
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar',
        description: err?.message || 'Falha ao cancelar a proposta.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
  }

  // Salvar Proposta (Criar ou Atualizar) e tratar aprovação -> gerar OS espelho
  const handleSaveProposal = async (e?: React.FormEvent, bypassValidation = false) => {
    if (e) e.preventDefault()

    if (isCancelled) {
      toast({
        title: 'Proposta cancelada',
        description: 'Proposta cancelada — não é possível alterar ou gerar Ordem de Serviço.',
        variant: 'destructive',
      })
      return
    }

    if (effectiveReadOnly || !isAllowedToSave) {
      toast({
        title: 'MODO SOMENTE LEITURA',
        description: 'SEU CARGO NÃO POSSUI PERMISSÃO PARA SALVAR OU EDITAR ESTA PROPOSTA.',
        variant: 'destructive',
      })
      return
    }

    if (!clientId) {
      toast({
        title: 'CLIENTE OBRIGATÓRIO',
        description: 'SELECIONE OU ADICIONE UM CLIENTE PARA A PROPOSTA DE SERVIÇO.',
        variant: 'destructive',
      })
      return
    }

    // Validação estrita: A soma das parcelas deve coincidir exatamente com o valor total da proposta
    if (paymentTerm && paymentTerm.trim() && installments.length > 0) {
      if (!isInstallmentsSumValid) {
        const diffAbs = Math.abs(installmentsDifference)
        toast({
          title: 'SOMA DAS PARCELAS NÃO CONFERE',
          description: `SOMA DAS PARCELAS (${formatCurrencyBRL(installmentsSum)}) NÃO CORRESPONDE AO TOTAL DA PROPOSTA (${formatCurrencyBRL(totalAmount)}) — DIFERENÇA DE ${formatCurrencyBRL(diffAbs)}. AJUSTE OS VALORES DAS PARCELAS ANTES DE SALVAR.`,
          variant: 'destructive',
        })
        return
      }
    }

    const isApprovedStatus = isApprovedCommercialStatus(commercialStatus)

    // Aplica regra automática: Aprovada + À Vista mantém condição "Autorizado à Vista" (ou Faturamento Liberado se manual)
    let effectiveAuthStatus = authorizationStatus
    const autoRes = resolveAutomaticAuthorization(
      commercialStatus,
      paymentTerm,
      authorizationStatus,
    )
    if (autoRes.isAuto) {
      effectiveAuthStatus = autoRes.targetAuth
      if (authorizationStatus !== autoRes.targetAuth) {
        setAuthorizationStatus(autoRes.targetAuth)
      }
      autoReleasedRef.current = true
    }

    let currentRefOrder = refOrderNumber.trim()

    // 1 & 2. Intercepta fluxo de faturamento se for pagamento FATURADO e cliente sem compras há > 6 meses
    if (!bypassValidation && isApprovedStatus && !currentRefOrder && isPaymentFaturado) {
      const clientObj = clients.find((c) => c.id === clientId)
      const { isWithoutPurchaseOver6Months, months } = checkClientWithoutPurchase(
        clientObj?.last_purchase_date,
      )
      if (isWithoutPurchaseOver6Months) {
        setMonthsWithoutPurchaseState(months)
        setBillingValidationModalOpen(true)
        return
      }
    }

    setSaving(true)
    try {
      const allAttachments = [
        ...drawingsAttachments,
        ...fiscalAttachments,
        ...receiptAttachments,
        ...clientDocsAttachments,
      ]
      // [0.0.1175] lista mutável para o fluxo upload → save: os data-URLs pendentes
      // são substituídos por URLs públicas ANTES do registro ser gravado
      let uploadableAttachments: ProposalAttachmentItem[] = [...allAttachments]

      // Bloqueio rigoroso: se proposta for cancelada, jamais gera OS
      if (isApprovedStatus && isCancelled) {
        toast({
          title: 'Bloqueio de Ordem de Serviço',
          description: 'Proposta cancelada — não é possível gerar Ordem de Serviço.',
          variant: 'destructive',
        })
        setSaving(false)
        return
      }

      // [0.0.973] Aprovação NÃO gera mais Ordem de Serviço automaticamente (nem contas
      // a receber): aprovou, a proposta fica apenas APROVADA. A OS nasce só pelo botão
      // "GERAR OS" (handleGenerateOrder -> createMirrorServiceOrder), que valida a
      // liberação de faturamento no clique e gera a distribuição/produção como antes.

      const payload: Partial<ServiceProposalModel> = {
        number: officialNumber,
        internal_comments: internalComments,
        proposal_seq: proposalSeq,
        proposal_year: proposalYear,
        // [0.0.1204] manda o share_token do registro carregado — evita o getOne
        // interno de share_token em updateServiceProposal a cada edição
        ...(proposalRecord?.share_token ? { share_token: proposalRecord.share_token } : {}),
        client: clientId,
        status: isApprovedStatus ? 'aceita' : status,
        commercial_status: commercialStatus,
        service_type: serviceType,
        ref_order_number: currentRefOrder,
        execution_deadline: executionDeadline.trim(),
        issue_date: issueDate ? new Date(issueDate).toISOString() : undefined,
        valid_until: validUntil ? new Date(validUntil).toISOString() : undefined,
        payment_term: paymentTerm.trim(),
        // [0.0.986] persiste a referência à forma cadastrada (condição por ID, não texto congelado)
        payment_method_id: paymentMethodId || undefined,
        payment_modality: paymentModality,
        card_brand: cardBrand,
        authorization_status: effectiveAuthStatus,
        show_installments_on_print: true,
        showInstallmentsOnPrint: true,
        order_responsible: (orderResponsible || '').trim(),
        purchase_order_number: purchaseOrderNumber.trim(),
        requester_name: requesterName.trim(),
        requester_contact: (requesterWhatsapp || requesterContact).trim(),
        requester_phone: requesterPhone.trim(),
        requester_email: requesterEmail.trim(),
        invoice_number: invoiceNumber.trim(),
        invoice_type: invoiceType,
        // [0.0.975] OC prefixada na observação do corpo da NF (idempotente, nunca duplica)
        invoice_notes: composeInvoiceNotesWithPurchaseOrder(
          invoiceNotes.trim(),
          purchaseOrderNumber.trim(),
        ),
        frete,
        frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
        frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome.trim() : '',
        frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca.trim() : '',
        frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf.trim() : '',
        frete_terceirizado_telefone:
          frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone.trim() : '',
        frete_incluso_mercadoria: freteInclusoMercadoria,
        transporte_id: transporteId || undefined,
        transporte_nome: transporteNome.trim().toUpperCase() || undefined,
        numero_coleta: numeroColeta.trim().toUpperCase() || undefined,
        data_pedido_coleta: dataPedidoColeta || undefined,
        nome_atendente: nomeAtendente.trim().toUpperCase() || undefined,
        valor_transporte: valorTransporte > 0 ? valorTransporte : 0,
        quant_volumes: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_volume: volumeItems.reduce((acc, row) => acc + (Number(row.quantidade) || 0), 0),
        total_peso: volumeItems.reduce((acc, row) => {
          const q = Number(row.quantidade) || 0
          const p = Number(row.peso) || 0
          return acc + (p > 0 ? (q > 0 ? q * p : p) : 0)
        }, 0),
        volume_items: volumeItems,
        items: sanitizeProposalItemsServiceTypes(
          items.map((it) => ({
            itemId: it.itemId || undefined,
            code: it.code || undefined,
            name: it.name || '',
            description: it.description !== undefined ? it.description : it.name || '',
            quantity: Number(it.quantity) || 1,
            unit: it.unit || 'UN',
            unitPrice: Number(it.unitPrice) || 0,
            unit_price: Number(it.unitPrice) || 0,
            unitPriceBase:
              it.unitPriceBase !== undefined ? Number(it.unitPriceBase) : Number(it.unitPrice) || 0,
            originalUnitPrice:
              it.originalUnitPrice !== undefined
                ? Number(it.originalUnitPrice)
                : Number(it.unitPrice) || 0,
            freteRateadoUnitario: Number(it.freteRateadoUnitario) || 0,
            subtotal: Number(it.subtotal) || 0,
            total_price: Number(it.subtotal) || 0,
            serviceTypes: Array.isArray(it.serviceTypes) ? [...it.serviceTypes] : [],
          })),
          availableServiceTypeNames,
        ),
        total: totalAmount,
        installments_data: installments,
        // [0.0.1175] anexos pendentes sobem como arquivos reais (campo 'files') ANTES do
        // save — o JSON NUNCA recebe base64/blob:, só a URL pública do arquivo
        attachments_data: sanitizeSavedAttachments(uploadableAttachments),
        value_composition: {
          materialValue: totalMaterialSum,
          serviceValues: serviceCosts,
          itemsComposition: items.map((it, idx) => ({
            itemId: it.itemId || `item-${idx}`,
            itemIndex: idx,
            itemName: it.name || `Item ${formatZeroPad(idx + 1, 2)}`,
            materialValue:
              itemCompositionTotals[idx]?.materialValue ??
              (Number(itemsCostComposition[idx]?.materialValue) || 0),
            serviceValues: itemsCostComposition[idx]?.serviceValues || {},
            serviceQuantities: itemsCostComposition[idx]?.serviceQuantities || {},
          })),
          hiddenServices: hideServicesList,
          printServiceValues,
        },
        notes: notes.trim(),
        // [0.0.790] toggles de impressão das seções 7 e 8 (persistem na proposta)
        print_observacoes: printObservacoes,
        print_comentarios: printComentarios,
        // [0.0.1283] Observações Cliente da PS (texto máx 20000 + flag de impressão)
        // [0.0.1286] false só sai do payload se o usuário desmarcou de propósito
        client_observations: clientObservations.trim(),
        print_client_observations: printClientObservations !== false,
        responsible: user?.name || user?.email || 'Comercial',
      }

      let saved: ServiceProposalModel
      const currentUserName = (user?.name || user?.email || 'SISTEMA').toUpperCase().trim()

      // [0.0.1205] Vínculo PS→OS resolvido em PARALELO com o upload/save — o resolver
      // usa apenas dados que a tela já tem (refOrderNumber/availableOrders) e no
      // máximo 1 getOne. O sync pós-save recebe o resultado pronto, sem buscas.
      const linkedOrderPromise: Promise<{
        linked: { id: string; number: string } | null
        orderRec: ServiceOrderModel | null
      }> =
        isEditing && id
          ? resolveProposalLinkedOrderForSave(id, {
              refOrderNumber: refOrderNumber.trim(),
              availableOrders: availableOrders.map((o) => ({
                id: o.id,
                number: o.number,
                ref_proposal_number: o.ref_proposal_number,
              })),
            }).catch(() => ({ linked: null, orderRec: null }))
          : Promise.resolve({ linked: null, orderRec: null })

      if (isEditing && id) {
        // Monta o diff com a versão anterior (proposalRecord)
        const diffChanges: string[] = []
        const prev = proposalRecord

        if (prev) {
          // 1. Status comercial
          const prevComm = (prev.commercial_status || '').trim().toUpperCase()
          const nextComm = (commercialStatus || '').trim().toUpperCase()
          if (prevComm && nextComm && prevComm !== nextComm) {
            diffChanges.push(`STATUS COMERCIAL: ${prevComm} → ${nextComm}`)
          }

          // 2. Cliente
          const prevClient = prev.client || ''
          if (prevClient && clientId && prevClient !== clientId) {
            const oldClientObj = clients.find((c) => c.id === prevClient)
            const newClientObj = clients.find((c) => c.id === clientId)
            const oldClientName = (oldClientObj?.name || prevClient).toUpperCase()
            const newClientName = (newClientObj?.name || clientId).toUpperCase()
            diffChanges.push(`CLIENTE: ${oldClientName} → ${newClientName}`)
          }

          // 3. Valor Total
          const prevTotal = Number(prev.total) || 0
          if (Math.abs(prevTotal - totalAmount) >= 0.01) {
            diffChanges.push(
              `VALOR TOTAL: ${formatCurrencyBRL(prevTotal)} → ${formatCurrencyBRL(totalAmount)}`,
            )
          }

          // 4. Quantidade de Itens ou alteração nos itens
          const prevItems = Array.isArray(prev.items) ? prev.items : []
          if (prevItems.length !== items.length) {
            diffChanges.push(`ITENS: ${prevItems.length} ITEM(NS) → ${items.length} ITEM(NS)`)
          } else {
            // Verifica se algum nome ou valor de item mudou
            const itemsChanged = items.some((it, idx) => {
              const pit = prevItems[idx]
              if (!pit) return true
              return (
                (it.name || '').trim().toUpperCase() !== (pit.name || '').trim().toUpperCase() ||
                Number(it.unitPrice || 0) !== Number(pit.unitPrice || 0) ||
                Number(it.quantity || 0) !== Number(pit.quantity || 0)
              )
            })
            if (itemsChanged) {
              diffChanges.push(`ITENS: DETALHAMENTO DE ITENS ATUALIZADO`)
            }
          }

          // 5. Frete / Transporte
          const prevFrete = (prev.frete || '').trim().toUpperCase()
          const nextFrete = (frete || '').trim().toUpperCase()
          if (prevFrete && nextFrete && prevFrete !== nextFrete) {
            diffChanges.push(`FRETE: ${prevFrete} → ${nextFrete}`)
          }
          const prevFreteIncluso = Boolean(prev.frete_incluso_mercadoria)
          if (prevFreteIncluso !== freteInclusoMercadoria) {
            diffChanges.push(
              `TRANSPORTE INCLUSO NA MERCADORIA: ${prevFreteIncluso ? 'SIM' : 'NÃO'} → ${freteInclusoMercadoria ? 'SIM' : 'NÃO'}`,
            )
          }
          const prevTranspNome = (prev.transporte_nome || '').trim().toUpperCase()
          const nextTranspNome = (transporteNome || '').trim().toUpperCase()
          if (prevTranspNome !== nextTranspNome && (prevTranspNome || nextTranspNome)) {
            diffChanges.push(
              `TRANSPORTADORA: ${prevTranspNome || 'NÃO DEFINIDA'} → ${nextTranspNome || 'NÃO DEFINIDA'}`,
            )
          }
          const prevValorTransp = Number(prev.valor_transporte) || 0
          if (Math.abs(prevValorTransp - valorTransporte) >= 0.01) {
            diffChanges.push(
              `VALOR TRANSPORTE: ${formatCurrencyBRL(prevValorTransp)} → ${formatCurrencyBRL(valorTransporte)}`,
            )
          }

          // 6. Prazo de Execução
          const prevDeadline = (prev.execution_deadline || '').trim().toUpperCase()
          const nextDeadline = (executionDeadline || '').trim().toUpperCase()
          if (prevDeadline && nextDeadline && prevDeadline !== nextDeadline) {
            diffChanges.push(`PRAZO: ${prevDeadline} → ${nextDeadline}`)
          }

          // 7. Condição de Pagamento
          const prevPay = (prev.payment_term || '').trim().toUpperCase()
          const nextPay = (paymentTerm || '').trim().toUpperCase()
          if (prevPay && nextPay && prevPay !== nextPay) {
            diffChanges.push(`PAGAMENTO: ${prevPay} → ${nextPay}`)
          }
        }

        // [0.0.1175] ORDEM CORRETA (upload → save): os anexos pendentes (data-URL) sobem
        // como arquivos reais no campo 'files' ANTES do save — o JSON nunca recebe
        // base64/blob:, só a URL pública. Nada estoura o limite do PocketBase.
        try {
          uploadableAttachments = (await uploadAttachmentDataUrls(
            'service_proposals',
            id,
            uploadableAttachments as any,
          )) as unknown as ProposalAttachmentItem[]
        } catch (upErr) {
          console.error('Falha no upload real dos anexos da PS:', upErr)
          toast({
            title: 'Falha no upload dos anexos',
            description: 'A PS foi salva, mas os anexos novos não foram gravados no arquivo.',
            variant: 'destructive',
          })
        }

        // [0.0.1172] Anexos de comentário grandes (>1MB) sobem ANTES do save — o
        // JSON internal_comments nunca recebe o conteúdo, só a URL pública.
        const preparedComments = await prepareCommentAttachmentsForSave(id || '', internalComments)

        saved = await updateServiceProposal(id, {
          ...payload,
          internal_comments: preparedComments,
        })

        setInternalComments(preparedComments)

        // Log automático de alteração no histórico (try/catch silencioso, não bloqueia o fluxo)
        // [0.0.1204] histórico, notificações e sincronismo com a OS rodam em PARALELO
        // (antes eram sequenciais: até 4 chamadas de rede encadeadas depois do save).
        // Todos dependem apenas do save que JÁ aconteceu — o resultado exibido no
        // toast espera o sync, que é o único com mensagem na tela.
        const detailStr =
          diffChanges.length > 0
            ? diffChanges.join('; ').toUpperCase()
            : 'DADOS DA PROPOSTA ATUALIZADOS'
        const syncPromise = syncProposalToLinkedOrder(
          id,
          {
            ...payload,
            client: clientId,
            items,
            total: totalAmount,
            execution_deadline: executionDeadline.trim(),
            frete,
            frete_incluso_mercadoria: freteInclusoMercadoria,
            payment_term: paymentTerm.trim(),
            payment_modality: paymentModality,
            card_brand: cardBrand,
            authorization_status: effectiveAuthStatus,
            installments_data: installments,
          },
          // [0.0.1205] vínculo e OS pré-resolvidos em paralelo com o save
          linkedOrderPromise,
        ).catch((syncErr) => {
          console.warn('Falha na sincronização Proposta -> OS vinculada:', syncErr)
          return { syncError: syncErr as unknown }
        })

        const historyPromise = recordProposalHistory({
          proposal_id: id,
          usuario: currentUserName,
          acao: 'ALTERAÇÃO',
          detalhe: detailStr,
        }).catch((histErr) => {
          console.warn('Erro ao registrar histórico de alteração:', histErr)
        })

        historyPromise.then(() => {
          // Atualiza lista em memória se a aba estiver aberta ou para o próximo acesso
          loadHistory(id)
        })

        // [0.0.1209] pós-save em BACKGROUND (fire-and-forget, mesmo padrão da OS em
        // 0.0.1208): o toast de sucesso sai AGORA, assim que o registro e o upload dos
        // anexos gravaram — o sync PS↔OS não pode atrasá-lo nem falhá-lo.
        void syncPromise
          .then((syncResult) => {
            // [0.0.1206] syncProposalToLinkedOrder devolve NULL quando a PS não tem OS
            // vinculada — null-check antes do 'in' e falha de sync nunca falha o save.
            const syncResultObj =
              syncResult && typeof syncResult === 'object'
                ? (syncResult as Record<string, unknown>)
                : null
            const hadSyncError = syncResultObj !== null && 'syncError' in syncResultObj
            const syncedOsInfo = hadSyncError
              ? null
              : (syncResult as { orderId: string; orderNumber: string } | null)
            if (hadSyncError) {
              toast({
                title: 'Aviso de sincronização',
                description: 'Proposta salva, mas houve falha ao atualizar a OS vinculada.',
                variant: 'destructive',
              })
            }
          })
          .catch((postErr) => {
            console.warn('Falha no pós-save da PS (sync):', postErr)
          })

        toast({
          title: 'Proposta atualizada',
          description: `${formatProposalOfficialNumber(saved.number, saved.proposal_seq, saved.proposal_year)} salva com sucesso.`,
        })
      } else {
        saved = await createServiceProposal(payload)

        // [0.0.1186] CREATE: o anexo pendente (data-URL) NÃO entra no create (payload
        // sanitizado) — o conteúdo real sobe AGORA, pelo módulo de upload real
        // (uploadAttachmentDataUrls), como arquivo no campo 'files' do registro
        // recém-criado, e o registro é atualizado com as URLs públicas no
        // attachments_data. Sem isto, o anexo grande nasce só com metadados e perde
        // o conteúdo silenciosamente (mesmo padrão upload → save da duplicação).
        try {
          saved = await uploadProposalAttachmentsToFiles(saved.id, uploadableAttachments, saved)
        } catch (upErr) {
          console.error('Falha no upload real dos anexos da PS criada:', upErr)
          toast({
            title: 'Falha no upload dos anexos',
            description: 'A PS foi criada, mas os anexos novos não foram gravados no arquivo.',
            variant: 'destructive',
          })
        }

        // Se criada já como Aprovada, gera notificação inicial de aprovação
        const initialComm = (commercialStatus || '').trim().toUpperCase()
        if (initialComm.startsWith('APROVAD')) {
          try {
            const { createProposalApprovalNotification } = await import('@/services/notifications')
            const clientObj = clients.find((c) => c.id === clientId)
            const clientName = clientObj?.name || selectedClient?.name || 'Cliente'
            await createProposalApprovalNotification({
              proposalId: saved.id,
              proposalNumber: officialNumber,
              clientName,
              total: totalAmount,
              approvedAt: new Date().toISOString(),
              status: 'Aprovada',
              responsibleName: user?.name || user?.email || orderResponsible || 'Comercial',
              localExecucao:
                (saved?.local_execucao as string) ||
                (user?.unidade === 'FILIAL' ? 'Filial' : 'Matriz'),
              orderNumber: currentRefOrder,
            })
          } catch (notifErr) {
            console.warn('Erro ao disparar notificação de aprovação na criação:', notifErr)
          }
        }

        // Log automático de criação no histórico (try/catch silencioso)
        try {
          await recordProposalHistory({
            proposal_id: saved.id,
            usuario: currentUserName,
            acao: 'CRIAÇÃO',
            detalhe: 'PROPOSTA CRIADA',
          })
        } catch (histErr) {
          console.warn('Erro ao registrar histórico de criação:', histErr)
        }

        toast({
          title: 'Proposta de Serviço gerada',
          description: `${formatProposalOfficialNumber(saved.number, saved.proposal_seq, saved.proposal_year)} cadastrada com sucesso.`,
        })
        navigate(`/propostas/${saved.id}`, { replace: true })
      }

      setProposalRecord(saved)
      // Item 2: Abrir modal pós-salvamento "Enviar a proposta?" com 4 opções
      setPostSaveModalOpen(true)
      return saved
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar a proposta de serviço.',
        variant: 'destructive',
      })
      return null
    } finally {
      setSaving(false)
    }
  }

  // Gera Ordem de Serviço espelho (cópia fiel da proposta)
  const handleGenerateOrder = async () => {
    if (generatingOrder || saving) return

    if (isCancelled) {
      toast({
        title: 'PROPOSTA CANCELADA',
        description: 'PROPOSTA CANCELADA — NÃO É POSSÍVEL GERAR ORDEM DE SERVIÇO.',
        variant: 'destructive',
      })
      return
    }

    if (!clientId) {
      toast({
        title: 'CLIENTE OBRIGATÓRIO',
        description: 'SELECIONE OU ADICIONE UM CLIENTE ANTES DE GERAR A ORDEM DE SERVIÇO.',
        variant: 'destructive',
      })
      return
    }

    // [0.0.973] Nunca gerar OS duplicada: proposta já vinculada a uma OS existente
    if (refOrderNumber.trim()) {
      toast({
        title: 'PROPOSTA JÁ POSSUI OS VINCULADA',
        description: `JÁ EXISTE A ORDEM DE SERVIÇO ${refOrderNumber.trim()} VINCULADA A ESTA PROPOSTA — NÃO É POSSÍVEL GERAR OUTRA.`,
        variant: 'destructive',
      })
      return
    }
    if (isEditing && id && id !== 'nova' && id !== 'novo') {
      try {
        const linked = await checkProposalLinkedServiceOrder(id)
        if (linked) {
          setRefOrderNumber(linked.number)
          toast({
            title: 'PROPOSTA JÁ POSSUI OS VINCULADA',
            description: `JÁ EXISTE A ORDEM DE SERVIÇO ${linked.number} VINCULADA A ESTA PROPOSTA — NÃO É POSSÍVEL GERAR OUTRA.`,
            variant: 'destructive',
          })
          return
        }
      } catch (linkErr) {
        console.warn('Erro ao verificar OS vinculada antes de gerar:', linkErr)
      }
    }

    // Regra TAREFA A: validação da condição de faturamento do cliente
    const rawClientCond = (selectedClient?.billing_condition || '').trim().toUpperCase()
    if (rawClientCond === 'BLOQUEADO' || rawClientCond.includes('BLOQUEADO')) {
      toast({
        title: 'FATURAMENTO BLOQUEADO',
        description:
          'CLIENTE COM FATURAMENTO BLOQUEADO — NÃO É POSSÍVEL GERAR A ORDEM DE SERVIÇO. FALE COM O FINANCEIRO.',
        variant: 'destructive',
      })
      return
    }

    if (
      rawClientCond === 'EM ANÁLISE' ||
      rawClientCond === 'ENVIADO PARA ANÁLISE' ||
      rawClientCond.includes('ANÁLISE') ||
      rawClientCond.includes('ANALISE')
    ) {
      toast({
        title: 'CRÉDITO EM ANÁLISE',
        description: 'CLIENTE EM ANÁLISE DE CRÉDITO — AGUARDE A LIBERAÇÃO DO FINANCEIRO.',
        variant: 'destructive',
      })
      return
    }

    // [0.0.973] Liberação de faturamento/crédito exigida NO CLIQUE do botão GERAR OS
    // (antes essa validação rodava na aprovação automática durante o salvamento, que
    // deixou de existir — a aprovação agora para na proposta APROVADA).
    const clientData = selectedClient || clients.find((c) => c.id === clientId)
    // [0.0.1126] mesmo fallback do gate: o estado pode chegar vazio com o registro
    // gravado como 'Aprovada' — sem isso o clique era bloqueado por "liberação de
    // faturamento" mesmo com o comercial Aprovada. Não consulta client_response:
    // a aprovação do cliente no link público é irrelevante para GERAR OS.
    const isApprovedNow = isApprovedCommercialStatus(
      commercialStatus || proposalRecord?.commercial_status || '',
    )
    const autoResNow = resolveAutomaticAuthorization(
      commercialStatus,
      paymentTerm,
      authorizationStatus,
    )
    const effectiveAuthNow = autoResNow.isAuto ? autoResNow.targetAuth : authorizationStatus
    const isCreditLimitAuthorizedNow =
      authorizationStatus === 'Liberado por Limite de Crédito' ||
      authorizationStatus === 'Crédito Aprovado' ||
      effectiveAuthNow === 'Liberado por Limite de Crédito' ||
      effectiveAuthNow === 'Faturamento Liberado' ||
      (((clientData?.credit_status as string) === 'approved' ||
        clientData?.credit_status === 'liberado_limite') &&
        !clientData?.has_overdue_debts)
    const isBillingAuthorizedNow =
      isCreditLimitAuthorizedNow || (isApprovedNow && isPaymentTermCash(paymentTerm))

    if (!isBillingAuthorizedNow) {
      toast({
        title: 'Liberação de faturamento necessária',
        description:
          authorizationStatus === 'Bloqueado por Débito' ||
          authorizationStatus === 'CONTA DÉBITO' ||
          authorizationStatus === 'CONSTA DÉBITO'
            ? 'Cliente possui débitos em atraso no Financeiro. A Ordem de Serviço não pode ser gerada até a regularização e liberação pelo Financeiro ou Administrador.'
            : 'A geração de Ordem de Serviço requer liberação de faturamento pelo Financeiro ou Administrador. Solicite a liberação ou envie para Análise de Crédito.',
        variant: 'destructive',
      })
      return
    }

    // Blindagem de estado local: preserva items e composição antes da geração da OS.
    // NÃO sanitiza os serviceTypes contra a lista canônica aqui: manter exatamente o
    // que está marcado na tela (a sanitização canônica fica no salvamento/persistência).
    const preservedItems = items.map((it) => ({
      ...it,
      serviceTypes: Array.isArray(it.serviceTypes) ? [...it.serviceTypes] : [],
    }))
    const preservedComposition = itemsCostComposition.map((c) => ({
      ...c,
      serviceValues: { ...(c.serviceValues || {}) },
      serviceQuantities: { ...(c.serviceQuantities || {}) },
    }))

    setGeneratingOrder(true)
    try {
      let targetProposal: ServiceProposalModel | null = null

      if (effectiveReadOnly) {
        // [0.0.973] Somente leitura: não salva (o salvamento é bloqueado para o cargo),
        // carrega o registro direto para poder gerar a OS a partir da proposta aprovada.
        try {
          targetProposal = await getServiceProposalById(id as string)
        } catch {
          targetProposal = proposalRecord
        }
      } else if (!isEditing || !id || id === 'nova' || id === 'novo') {
        // Proposta nova: salva primeiro
        const saved = await handleSaveProposal()
        if (!saved || !saved.id) {
          return
        }
        // Recarrega o registro completo salvo
        try {
          targetProposal = await getServiceProposalById(saved.id)
        } catch {
          targetProposal = saved
        }
        toast({
          title: 'PROPOSTA SALVA E OS GERADA',
          description: 'A PROPOSTA FOI SALVA COM SUCESSO E A ORDEM DE SERVIÇO ESTÁ SENDO CRIADA.',
        })
      } else {
        // Salva as alterações correntes da proposta antes de gerar a OS para garantir sincronia fiel
        const saved = await handleSaveProposal(undefined, true)
        if (saved && saved.id) {
          targetProposal = saved
        } else if (proposalRecord && proposalRecord.id) {
          targetProposal = proposalRecord
        } else {
          try {
            targetProposal = await getServiceProposalById(id)
          } catch {
            // fallback
          }
        }
      }

      if (!targetProposal) {
        throw new Error('NÃO FOI POSSÍVEL CARREGAR OS DADOS DA PROPOSTA.')
      }

      // Garante que o payload espelho leve os itens locais correntes com todos os atributos
      // Regra: gerar OS pelo sistema (botão GERAR OS) aprova a proposta — status comercial APROVADA
      const proposalWithCurrentPayment: ServiceProposalModel = {
        ...targetProposal,
        items: preservedItems.length > 0 ? preservedItems : targetProposal.items,
        total: totalAmount || targetProposal.total,
        payment_term: paymentTerm || targetProposal.payment_term,
        payment_modality: paymentModality || targetProposal.payment_modality,
        card_brand: cardBrand || targetProposal.card_brand,
        status: 'aceita',
        commercial_status: 'Aprovada',
      }

      const responsibleName = (user?.name || user?.email || orderResponsible || 'COMERCIAL')
        .toUpperCase()
        .trim()
      const { orderId, orderNumber } = await createMirrorServiceOrder(
        proposalWithCurrentPayment,
        responsibleName,
      )

      setRefOrderNumber(orderNumber)

      // Regra: gerar a OS pelo botão GERAR OS aprova a proposta no sistema.
      // Persiste status 'aceita' + comercial 'Aprovada' diretamente (sem passar pelo
      // handleSaveProposal para não gerar OS dupla) e reflete no formulário.
      try {
        if (targetProposal.id) {
          await updateServiceProposal(targetProposal.id, {
            status: 'aceita',
            commercial_status: 'Aprovada',
            ref_order_number: orderNumber,
          })
        }
        setCommercialStatus('Aprovada')
        setStatus('aceita')
      } catch (updErr) {
        console.warn('Erro ao atualizar status da proposta para Aprovada:', updErr)
      }

      // [0.0.1150] Regra do criador: gerar a OS notifica SÓ o criador da proposta
      // (responsible_user); quem gerou (ator) não recebe notificação da própria ação.
      try {
        const proposalCreatorUserId =
          targetProposal.responsible_user || proposalRecord?.responsible_user || undefined
        if (proposalCreatorUserId && proposalCreatorUserId !== user?.id) {
          await createNotification({
            title: `OS ${orderNumber} gerada — Proposta ${officialNumber}`,
            message: `A OS ${orderNumber} foi gerada a partir da proposta ${officialNumber} (${selectedClient?.name || 'Cliente'}) por ${user?.name || user?.email || 'Comercial'}.`,
            type: 'system',
            target_user: proposalCreatorUserId,
            service_proposal: targetProposal.id,
            link: `/propostas/${targetProposal.id}`,
            metadata: {
              proposalNumber: officialNumber,
              orderNumber,
              clientName: selectedClient?.name,
              generatedBy: user?.name || user?.email,
            },
          })
        }
      } catch (notifErr) {
        console.warn('Erro ao notificar criador da proposta sobre a OS gerada:', notifErr)
      }

      // Garante que o estado local continue íntegro após createMirrorServiceOrder
      if (preservedItems.length > 0) {
        setItems(preservedItems)
      }
      if (preservedComposition.length > 0) {
        setItemsCostComposition(preservedComposition)
      }

      toast({
        title: 'OS GERADA — CÓPIA FIEL DA PROPOSTA',
        description: `ORDEM DE SERVIÇO ${orderNumber} GERADA COM SUCESSO.`,
      })

      navigate(`/ordens-servico/${orderId}`)
    } catch (err: any) {
      console.error('Erro ao gerar Ordem de Serviço espelho:', err)
      // Restaura o estado local preservado em caso de erro
      if (preservedItems.length > 0) {
        setItems(preservedItems)
      }
      if (preservedComposition.length > 0) {
        setItemsCostComposition(preservedComposition)
      }
      toast({
        title: 'ERRO AO GERAR OS',
        description: err?.message || 'FALHA AO GERAR A ORDEM DE SERVIÇO ESPELHO.',
        variant: 'destructive',
      })
    } finally {
      setGeneratingOrder(false)
    }
  }

  // [0.0.973] O botão GERAR OS só existe para proposta APROVADA (manual ou pelo link do
  // cliente) que ainda NÃO possui OS vinculada — nunca gera duplicada.
  // [0.0.1124] REGRESSÃO da 0.0.1122/1123: o estado `commercialStatus` podia chegar vazio
  // ('Em Digitação' default) mesmo com o registro gravado como 'Aprovada', escondendo o
  // botão. O gate agora consulta também o commercial_status REAL do registro carregado
  // do banco (proposalRecord), além do ref_order_number do registro como fallback.
  // [0.0.1126] O critério é SÓ commercial_status "Aprovada" + sem OS vinculada: a
  // interação do vendedor com o botão NÃO depende da resposta do cliente no link
  // público (/p/:token) — client_response/aprovação do cliente é irrelevante aqui.
  const effectiveCommercialStatus = normalizeCommercialStatusName(
    commercialStatus || proposalRecord?.commercial_status || '',
  )
  const effectiveRefOrder = (refOrderNumber || proposalRecord?.ref_order_number || '').trim()
  const canGenerateOrderNow =
    isApprovedCommercialStatus(effectiveCommercialStatus) &&
    !effectiveRefOrder &&
    !isCancelled &&
    Boolean(clientId || proposalRecord?.client)

  // Atualiza título da aba do navegador para o formato padrão da empresa
  useEffect(() => {
    if (officialNumber) {
      document.title = `MRT BUSMAR - Prop. Serv nº ${officialNumber}`
    }
    return () => {
      document.title = 'MRT Busmar'
    }
  }, [officialNumber])

  // Abre o modal de exclusão da proposta e faz a checagem de vínculo com OS
  const handleOpenDeleteProposalModal = async () => {
    if (!id || id === 'nova' || id === 'novo') return
    setDeleteModalOpen(true)
    setCheckingLinkedOs(true)
    try {
      // Prioridade 1: se já tem refOrderNumber carregado
      if (refOrderNumber && refOrderNumber.trim()) {
        setLinkedOsInfo({ id: refOrderNumber, number: refOrderNumber })
      } else {
        const linked = await checkProposalLinkedServiceOrder(id)
        setLinkedOsInfo(linked)
      }
    } catch {
      setLinkedOsInfo(null)
    } finally {
      setCheckingLinkedOs(false)
    }
  }

  // Excluir proposta com verificação de vínculo a OS
  const handleDeleteProposal = async () => {
    if (!id || id === 'nova' || id === 'novo') return

    // Bloqueio rigoroso se houver OS vinculada
    if (linkedOsInfo || (refOrderNumber && refOrderNumber.trim())) {
      const osNum = linkedOsInfo?.number || refOrderNumber
      toast({
        title: 'Exclusão bloqueada',
        description: `Proposta vinculada à Ordem de Serviço ${osNum}. Exclua primeiro a Ordem de Serviço.`,
        variant: 'destructive',
      })
      return
    }

    setDeleting(true)
    try {
      await deleteServiceProposal(id)
      toast({
        title: 'Proposta excluída',
        description: 'A proposta comercial foi removida com sucesso.',
      })
      setDeleteModalOpen(false)
      navigate('/propostas')
    } catch (err: any) {
      toast({
        title: 'Exclusão bloqueada',
        description: err?.message || 'Falha ao remover a proposta.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  // Upload de arquivos para comentários (limite 5 arquivos por comentário)
  const handleCommentFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'new' | 'editing',
  ) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const currentList = target === 'new' ? newCommentAttachments : editingCommentAttachments
    const fileArray = Array.from(files)

    if (currentList.length + fileArray.length > 5) {
      toast({
        title: 'Limite de arquivos atingido',
        description: 'Máximo de 5 arquivos por comentário.',
        variant: 'destructive',
      })
    }

    const availableSlots = Math.max(0, 5 - currentList.length)
    const filesToProcess = fileArray.slice(0, availableSlots)

    filesToProcess.forEach((f) => {
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result as string
        const item: CommentAttachmentItem = {
          id: `catt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          size: f.size,
          file_data: dataUrl,
          uploadedAt: new Date().toISOString(),
        }
        if (target === 'new') {
          setNewCommentAttachments((prev) => (prev.length < 5 ? [...prev, item] : prev))
        } else {
          setEditingCommentAttachments((prev) => (prev.length < 5 ? [...prev, item] : prev))
        }
      }
      reader.readAsDataURL(f)
    })

    if (target === 'new' && newCommentFileInputRef.current)
      newCommentFileInputRef.current.value = ''
    if (target === 'editing' && editCommentFileInputRef.current)
      editCommentFileInputRef.current.value = ''
  }

  // Confirmação para remover anexo de comentário
  const handleRequestRemoveCommentAttachment = (target: 'new' | 'editing', attId: string) => {
    setCommentAttToDelete({ target, attId })
    setDeleteCommentAttModalOpen(true)
  }

  const handleConfirmRemoveCommentAttachment = () => {
    if (!commentAttToDelete) return
    const { target, attId } = commentAttToDelete
    if (target === 'new') {
      setNewCommentAttachments((prev) => prev.filter((a) => a.id !== attId))
    } else {
      setEditingCommentAttachments((prev) => prev.filter((a) => a.id !== attId))
    }
    setDeleteCommentAttModalOpen(false)
    setCommentAttToDelete(null)
  }

  // Adicionar comentário interno da equipe (não impresso)
  const handleAddInternalComment = async () => {
    if (!newCommentText.trim()) return

    const authorName = user?.name || user?.email?.split('@')[0] || 'Colaborador'
    const authorEmail = user?.email
    const authorUser = user?.id

    // Se a proposta já foi salva no banco, persiste diretamente
    if (isEditing && id) {
      setSavingComment(true)
      try {
        const updated = await addProposalInternalComment(id, {
          content: newCommentText,
          author_name: authorName,
          author_email: authorEmail,
          author_user: authorUser,
          // [0.0.1117] arquivo vai para o campo 'files' da proposta; no JSON do comentário
          // vai só a referência — payload grande no internal_comments dava 400 no PATCH
          attachments: newCommentAttachments.map((a) => ({
            ...a,
            file_data: a.file_data?.startsWith('data:') ? '' : a.file_data,
          })),
        })
        setInternalComments(updated)
        setNewCommentText('')
        setNewCommentAttachments([])
        toast({
          title: 'Comentário adicionado',
          description: 'Comentário interno registrado na proposta com sucesso.',
        })
      } catch (err: any) {
        toast({
          title: 'Erro ao adicionar comentário',
          description: err?.message || 'Falha ao registrar comentário interno.',
          variant: 'destructive',
        })
      } finally {
        setSavingComment(false)
      }
    } else {
      // Proposta nova ainda não gravada: mantém em memória e grava ao salvar
      const localComment: ProposalInternalComment = {
        id: `local_${Date.now()}`,
        content: newCommentText.trim(),
        author_name: authorName,
        author_email: authorEmail,
        author_user: authorUser,
        created_at: new Date().toISOString(),
        attachments: [...newCommentAttachments],
      }
      setInternalComments((prev) => [...prev, localComment])
      setNewCommentText('')
      setNewCommentAttachments([])
      toast({
        title: 'Comentário adicionado',
        description: 'Comentário interno incluído. Ele será persistido ao salvar a proposta.',
      })
    }
  }

  // Iniciar edição inline de um comentário
  const handleStartEditComment = (comm: ProposalInternalComment) => {
    setEditingCommentId(comm.id)
    setEditingCommentText(comm.content)
    setEditingCommentAttachments(comm.attachments ? [...comm.attachments] : [])
  }

  const handleCancelEditComment = () => {
    setEditingCommentId(null)
    setEditingCommentText('')
    setEditingCommentAttachments([])
  }

  // Salvar edição inline de um comentário
  const handleSaveEditComment = async (commId: string) => {
    if (!editingCommentText.trim()) {
      toast({
        title: 'Comentário vazio',
        description: 'O texto do comentário não pode ficar vazio.',
        variant: 'destructive',
      })
      return
    }

    if (isEditing && id) {
      setUpdatingComment(true)
      try {
        const updated = await updateProposalInternalComment(id, commId, {
          content: editingCommentText,
          // [0.0.1117] data-URL vai para o campo 'files'; no JSON vai só a referência
          attachments: editingCommentAttachments.map((a) => ({
            ...a,
            file_data: a.file_data?.startsWith('data:') ? '' : a.file_data,
          })),
        })
        setInternalComments(updated)
        handleCancelEditComment()
        toast({
          title: 'Comentário atualizado',
          description: 'Comentário interno alterado com sucesso.',
        })
      } catch (err: any) {
        toast({
          title: 'Erro ao atualizar',
          description: err?.message || 'Falha ao atualizar comentário interno.',
          variant: 'destructive',
        })
      } finally {
        setUpdatingComment(false)
      }
    } else {
      // Proposta em memória
      setInternalComments((prev) =>
        prev.map((c) =>
          c.id === commId
            ? {
                ...c,
                content: editingCommentText.trim(),
                attachments: [...editingCommentAttachments],
                updated_at: new Date().toISOString(),
              }
            : c,
        ),
      )
      handleCancelEditComment()
      toast({
        title: 'Comentário atualizado',
        description: 'Alteração salva em memória.',
      })
    }
  }

  // Pedido de exclusão de comentário com confirmação
  const handleRequestDeleteComment = (commId: string) => {
    setCommentToDeleteId(commId)
    setDeleteCommentModalOpen(true)
  }

  // Confirmação de exclusão do comentário
  const handleConfirmDeleteComment = async () => {
    if (!commentToDeleteId) return

    if (isEditing && id) {
      setDeletingComment(true)
      try {
        const updated = await deleteProposalInternalComment(id, commentToDeleteId)
        setInternalComments(updated)
        toast({
          title: 'Comentário excluído',
          description: 'Comentário interno removido com sucesso.',
        })
      } catch (err: any) {
        toast({
          title: 'Erro ao excluir',
          description: err?.message || 'Falha ao remover comentário.',
          variant: 'destructive',
        })
      } finally {
        setDeletingComment(false)
        setDeleteCommentModalOpen(false)
        setCommentToDeleteId(null)
      }
    } else {
      setInternalComments((prev) => prev.filter((c) => c.id !== commentToDeleteId))
      setDeleteCommentModalOpen(false)
      setCommentToDeleteId(null)
      toast({
        title: 'Comentário excluído',
        description: 'Comentário interno removido.',
      })
    }
  }

  const [exportingPdf, setExportingPdf] = useState(false)

  const handleExportPdf = async (hidePrices: boolean = false) => {
    const currentProp: ServiceProposalModel = {
      ...(proposalRecord || ({} as any)),
      // [0.0.1230] condição de faturamento REAL do formulário (estado vivo)
      authorization_status: authorizationStatus,
      number: officialNumber,
      proposal_seq: proposalSeq,
      proposal_year: proposalYear,
      client: clientId,
      total: totalAmount,
      valid_until: validUntil,
      issue_date: issueDate,
      execution_deadline: executionDeadline,
      payment_term: paymentTerm,
      payment_modality: paymentModality,
      card_brand: cardBrand,
      service_type: serviceType,
      order_responsible: (orderResponsible || '').trim(),
      purchase_order_number: purchaseOrderNumber,
      // [0.0.975] PDF sai com a mesma observação gravada (com prefixo da OC)
      invoice_notes: composeInvoiceNotesWithPurchaseOrder(invoiceNotes, purchaseOrderNumber),
      frete,
      notes,
      items,
      installments_data: installments,
      // [0.0.790] anexos, comentários internos e toggles de impressão no PDF exportado
      attachments_data: [
        ...drawingsAttachments,
        ...fiscalAttachments,
        ...receiptAttachments,
        ...clientDocsAttachments,
      ],
      internal_comments: internalComments,
      print_observacoes: printObservacoes,
      print_comentarios: printComentarios,
      client_observations: clientObservations,
      print_client_observations: printClientObservations !== false,
      id: id || 'nova',
      created: proposalRecord?.created || new Date().toISOString(),
      updated: new Date().toISOString(),
      status,
      expand: {
        client: selectedClient || proposalRecord?.expand?.client,
      },
    }
    setExportingPdf(true)
    try {
      await exportProposalToPdf(currentProp, { hidePrices, contact: lastSentContact })
      toast({
        title: 'PDF EXPORTADO COM SUCESSO',
        description: `O ARQUIVO PROPOSTA-${officialNumber.replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase()}${hidePrices ? '-SEM_VALORES' : ''}.PDF FOI BAIXADO.`,
      })
    } catch (err: any) {
      console.error('Erro ao exportar proposta para PDF:', err)
      toast({
        title: 'ERRO AO EXPORTAR PDF',
        description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
        variant: 'destructive',
      })
    } finally {
      setExportingPdf(false)
    }
  }

  // Disparo de Impressão: aceita hidePrices
  const handlePrint = (hidePrices: boolean = false) => {
    setPrintHidePrices(hidePrices)
    setPostPrintDialogOpen(false)

    // Registra envio ou impressão na proposta
    if (id && id !== 'nova' && id !== 'novo') {
      recordProposalSentOrPrinted(id, 'print', {
        currentStatus: status,
        currentCommercialStatus: commercialStatus,
        currentNotes: notes,
      })
        .then((updated) => {
          if (updated) {
            setProposalRecord(updated)
            if (updated.commercial_status) {
              setCommercialStatus(updated.commercial_status)
            }
            if (updated.notes) {
              setNotes(updated.notes)
            }
          }
        })
        .catch(() => null)
    }

    // Ajusta o document.title temporariamente antes do print e restaura depois
    const originalTitle = document.title
    const printDocTitle = `Prop. Comercial PS nº ${proposalSeq}/${String(proposalYear).slice(-2)}`
    document.title = printDocTitle

    document.body.classList.add('printing-proposal')

    // [0.0.1229] GUARD ANTI-TOAST (mesmo padrão da OS 0.0.879): durante a sessão
    // de impressão nenhum toast renderiza — nem o shadcn, nem o sonner — e os
    // disparos que caem nessa janela são enfileirados e mostrados depois.
    setPrintSuppressingToasts(true)

    let cleanedUp = false
    const cleanup = () => {
      if (cleanedUp) return
      cleanedUp = true
      document.body.classList.remove('printing-proposal')
      document.title = originalTitle
      window.removeEventListener('afterprint', cleanup)
      // Reexibe (depois de um respiro) a tela: o guard desliga e o afterprint
      // do próprio guard (guardedSonner) solta a fila de toasts pendentes.
      setTimeout(() => {
        setPrintSuppressingToasts(false)
      }, 500)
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
    }, 250)
  }

  // Executa envio via WhatsApp abrindo direto no número cadastrado ou em branco se sem telefone
  const executeSendWhatsApp = async (
    attachedFiles?: ProposalAttachmentItem[],
    hidePrices: boolean = false,
  ) => {
    const currentProp: ServiceProposalModel = {
      ...(proposalRecord || ({} as any)),
      // [0.0.1230] condição de faturamento REAL do formulário (estado vivo)
      authorization_status: authorizationStatus,
      number: officialNumber,
      proposal_seq: proposalSeq,
      proposal_year: proposalYear,
      client: clientId,
      total: totalAmount,
      valid_until: validUntil,
      execution_deadline: executionDeadline,
      payment_term: paymentTerm,
      payment_modality: paymentModality,
      card_brand: cardBrand,
      service_type: serviceType,
      order_responsible: orderResponsible,
      purchase_order_number: purchaseOrderNumber,
      // [0.0.975] corpo do WhatsApp sai com a mesma observação gravada (com prefixo da OC)
      invoice_notes: composeInvoiceNotesWithPurchaseOrder(invoiceNotes, purchaseOrderNumber),
      frete,
      notes,
      items,
      installments_data: installments,
      share_token: proposalRecord?.share_token || id,
      id: id,
    }
    const collaboratorSignature = await getLoggedCollaboratorSignature(user)
    const predeterminedNotes = await getProposalPredeterminedNotes()

    let customTemplate: string | undefined
    try {
      const docText = await getDocumentTextByKey('envio_proposta')
      if (docText?.content) customTemplate = docText.content
    } catch {
      /* intentionally ignored */
    }

    const waUrl = buildProposalWhatsAppUrl(currentProp, selectedClient, {
      customCollaborator: collaboratorSignature,
      customTemplate,
      attachedFiles,
      hidePrices,
      predeterminedNotes,
    })
    // ASSINATURA NO WHATSAPP (0.0.1404): fechamento só com a assinatura textual —
    // a mensagem configurável saiu de Minha Empresa; o texto vem dos templates de
    // Notas (document_texts), que já funcionam.
    let waUrlFinal = waUrl
    if (waUrl) {
      try {
        const { loadEmailSignatureData, replaceBodyClosing } = await import('@/lib/emailSignature')
        const sig = await loadEmailSignatureData(user)
        const current = decodeURIComponent(waUrl.split('?text=')[1] || '')
        const next = replaceBodyClosing(current, sig.text)
        waUrlFinal = `${waUrl.split('?text=')[0]}?text=${encodeURIComponent(next)}`
      } catch {
        /* sem assinatura carregada, a mensagem segue com o encerramento padrão */
      }
    }

    // Registra envio/impressão com atualização para "Enviada aguardando aprovação" (se não for final)
    if (id && id !== 'nova' && id !== 'novo') {
      recordProposalSentOrPrinted(id, 'whatsapp', {
        currentStatus: status,
        currentCommercialStatus: commercialStatus,
        currentNotes: notes,
      })
        .then((updated) => {
          if (updated) {
            setProposalRecord(updated)
            if (updated.commercial_status) {
              setCommercialStatus(updated.commercial_status)
            }
            if (updated.notes) {
              setNotes(updated.notes)
            }
          }
        })
        .catch(() => null)
    }

    // Registra notificação sobre o envio via WhatsApp
    // [0.0.1150] Regra do criador: só o criador da PS (responsible_user) recebe;
    // o ator do envio não recebe notificação da própria ação.
    const clientName = selectedClient?.name || 'Cliente'
    const creatorUserId = proposalRecord?.responsible_user || undefined
    if (creatorUserId && creatorUserId !== user?.id) {
      createNotification({
        title: `Proposta ${officialNumber} enviada por WhatsApp`,
        message: `Proposta ${officialNumber} enviada por WhatsApp para ${clientName}.`,
        type: 'proposal_sent_whatsapp',
        service_proposal: id,
        link: `/propostas/${id}`,
        target_user: creatorUserId,
        metadata: { proposalNumber: officialNumber, clientName },
      }).catch(() => null)
    }

    if (waUrlFinal) {
      window.open(waUrlFinal, '_blank', 'noopener,noreferrer')
      toast({
        title: 'WHATSAPP ABERTO',
        description: 'MENSAGEM DA PROPOSTA CARREGADA NO WHATSAPP.',
      })
    }
  }

  // ENVIO RÁPIDO (botão ENVIAR ao lado de HISTÓRICO): abre o modal com destinatário livre
  // No cadastro novo (/propostas/nova) o ENVIAR também aparece, mas o link público da
  // proposta só existe após o primeiro salvamento — orienta o usuário a salvar antes.
  const openQuickSend = () => {
    setPendingClassicSend(null)
    if (!isEditing) {
      toast({
        title: 'Salve a proposta antes de enviar',
        description: 'O ENVIAR com destinatário livre fica disponível após o primeiro salvamento.',
        variant: 'destructive',
      })
      return
    }
    // [0.0.1048] O modal agora decide sozinho o autopreenchimento: só com UM
    // contato no canal o campo nasce preenchido; com vários, vem em branco.
    setQuickSendPhoneDefault(
      selectedClient?.purchase_whatsapp ||
        selectedClient?.finance_whatsapp ||
        selectedClient?.whatsapp ||
        selectedClient?.phone ||
        '',
    )
    setQuickSendEmailDefault(
      selectedClient?.purchase_email ||
        selectedClient?.finance_email ||
        selectedClient?.invoice_email ||
        selectedClient?.email ||
        '',
    )
    setQuickSendModalOpen(true)
  }

  // Confirma o envio rápido da proposta com o destinatário digitado no modal
  // Extras opcionais: dados bancários/PIX (cadastro /bancos) e localização MATRIZ/FILIAL
  const handleQuickSend = async (
    channel: SendChannel,
    recipient: string,
    extras?: SendExtrasPayload,
  ) => {
    // [0.0.1045] Quando o modal foi aberto pelo envio clássico (botões WhatsApp/
    // E-mail do topo), aplica as escolhas feitas antes do modal (valores/anexos).
    const classic = pendingClassicSend
    setPendingClassicSend(null)
    // [0.0.1068] COM/SEM VALORES é escolha FINAL do SendRecipientModal (toggle
    // COM/SEM VALORES): extras.hidePrices governa o link (?valores=0), o PDF e o
    // corpo da mensagem — o padrão do modal é SEM VALORES.
    const extrasHidePrices = Boolean(extras?.hidePrices)
    // [0.0.1044] Pessoas marcadas nos cards 3/4/5 do cadastro do cliente recebem
    // CÓPIA do mesmo envio: WhatsApp = um wa.me por pessoa; E-mail = campo CC.
    const copyTargets = (extras?.copyRecipients || [])
      .map((c) => ({
        name: String(c.name || '').trim(),
        role: String(c.role || '').trim(),
        whatsapp: normalizeWaNumber(c.whatsapp || ''),
        email: String(c.email || '').trim(),
      }))
      .filter((c) => (channel === 'whatsapp' ? c.whatsapp : isValidRecipientEmail(c.email)))

    // [0.0.1049] Destinatário efetivamente confirmado: casa o valor do campo editável
    // (digitado, escolhido no combobox ou espelhado de uma pessoa marcada) com os
    // contatos do cadastro. Achou = nome da pessoa vai para a linha CONTATO do
    // impresso/PDF; não achou (destinatário livre fora do cadastro) = cai no padrão.
    const digitsOnly = (v: string) => String(v || '').replace(/\D/g, '')
    // [0.0.1052] Casamento tolerante a DDI: o cadastro pode gravar o número COM DDI 55
    // (ex.: 5521979930116) enquanto o campo editável mostra só (21) 97993-0116 — a
    // comparação exata de dígitos falhava e a linha CONTATO do impresso/PDF voltava
    // ao padrão. Compara sem DDI e aceita sufixo de 10+ dígitos.
    const stripDdi = (d: string) => (d.length > 11 && d.startsWith('55') ? d.slice(2) : d)
    const samePhone = (a: string, b: string) => {
      const da = stripDdi(digitsOnly(a))
      const db = stripDdi(digitsOnly(b))
      if (!da || !db) return false
      if (da === db) return true
      const min = Math.min(da.length, db.length)
      return min >= 10 && da.slice(-min) === db.slice(-min)
    }
    const sentRecipient = quickSendClientRecipients.find((o) =>
      channel === 'whatsapp'
        ? samePhone(o.whatsapp || o.phone, recipient)
        : (o.email || '').toLowerCase() ===
          String(recipient || '')
            .trim()
            .toLowerCase(),
    )
    const sentContact = sentRecipient
      ? {
          name: sentRecipient.name,
          whatsapp:
            channel === 'whatsapp'
              ? formatRecipientContactDisplay(sentRecipient.whatsapp || sentRecipient.phone)
              : '',
          email: channel === 'email' ? sentRecipient.email : '',
        }
      : null
    setLastSentContact(sentContact)
    try {
      if (id && id !== 'nova' && id !== 'novo') {
        if (sentContact)
          sessionStorage.setItem(`lastSentContact:${id}`, JSON.stringify(sentContact))
        else sessionStorage.removeItem(`lastSentContact:${id}`)
      }
    } catch {
      /* sessionStorage indisponível — segue sem persistir */
    }

    const currentProp: ServiceProposalModel = {
      ...(proposalRecord || ({} as any)),
      // [0.0.1230] condição de faturamento REAL do formulário (estado vivo)
      authorization_status: authorizationStatus,
      number: officialNumber,
      proposal_seq: proposalSeq,
      proposal_year: proposalYear,
      client: clientId,
      total: totalAmount,
      valid_until: validUntil,
      execution_deadline: executionDeadline,
      payment_term: paymentTerm,
      payment_modality: paymentModality,
      card_brand: cardBrand,
      service_type: serviceType,
      order_responsible: orderResponsible,
      purchase_order_number: purchaseOrderNumber,
      frete,
      notes,
      items,
      installments_data: installments,
      share_token: proposalRecord?.share_token || id,
      id: id,
    }
    const collaboratorSignature = await getLoggedCollaboratorSignature(user)
    const predeterminedNotes = await getProposalPredeterminedNotes()

    let customTemplate: string | undefined
    try {
      const docText = await getDocumentTextByKey('envio_proposta')
      if (docText?.content) customTemplate = docText.content
    } catch {
      /* intentionally ignored */
    }

    const sendChannel = channel === 'whatsapp' ? 'whatsapp' : 'email'
    // Formato escolhido no seletor PDF/LINK do modal (padrão LINK)
    const docFormat = normalizeSendDocFormat(extras?.docFormat)

    // Formato PDF: baixa o arquivo da proposta antes de abrir o canal escolhido
    if (docFormat === 'pdf') {
      try {
        await exportProposalToPdf(currentProp, {
          hidePrices: extrasHidePrices,
          contact: sentContact,
        })
      } catch (err: any) {
        console.error('Erro ao gerar PDF da proposta para envio:', err)
        toast({
          title: 'ERRO AO GERAR PDF',
          description: err?.message || 'NÃO FOI POSSÍVEL GERAR O ARQUIVO PDF.',
          variant: 'destructive',
        })
        return
      }
    }

    // Registra envio (mesma regra dos envios padrão da proposta)
    if (id && id !== 'nova' && id !== 'novo') {
      recordProposalSentOrPrinted(id, sendChannel, {
        currentStatus: status,
        currentCommercialStatus: commercialStatus,
        currentNotes: notes,
      })
        .then((updated) => {
          if (updated) {
            setProposalRecord(updated)
            if (updated.commercial_status) {
              setCommercialStatus(updated.commercial_status)
            }
            if (updated.notes) {
              setNotes(updated.notes)
            }
          }
        })
        .catch(() => null)
    }

    const clientName = selectedClient?.name || 'Cliente'

    const extraBank = (extras?.bank as BankModel | undefined) || null
    const extraUnit = (extras?.unit as ProductionUnitModel | undefined) || null
    const includeProposal = extras?.includeProposal !== false
    // [0.0.862] Contato selecionado no modal (extras.contact) vai para a saudação
    // canônica (buildGreeting) — mesma fonte usada pelos blocos extras.
    const selectedContactName = extras?.contact?.name?.trim() || ''
    const greeting = Boolean(selectedContactName)
    const withGreeting = (msg: string) =>
      applyCanonicalGreeting(msg, selectedClient, selectedContactName)
    const sendExtras: SendExtras = {
      bank: extraBank,
      unit: extraUnit,
      operatingHoursText: extras?.includeOperatingHours ? quickSendOperatingHoursText : null,
      pickupHoursText: extras?.includePickupHoursText
        ? await getCompanyPickupHoursTextAsync()
        : null,
      includeProposal,
    }
    const hasExtras = Boolean(
      extraBank || extraUnit || sendExtras.operatingHoursText || sendExtras.pickupHoursText,
    )

    if (channel === 'whatsapp') {
      const baseWaUrl = buildProposalWhatsAppUrl(currentProp, selectedClient, {
        customCollaborator: collaboratorSignature,
        customTemplate,
        overridePhone: recipient,
        attachedFiles: classic?.attachments,
        hidePrices: extrasHidePrices,
        predeterminedNotes,
      })
      let waUrl = baseWaUrl
      if (baseWaUrl && (!includeProposal || hasExtras || greeting)) {
        // Recompõe a mensagem do WhatsApp com os blocos escolhidos no modal
        // (padrão idêntico ao envio rápido da OS em OrdemServicoForm)
        const baseMessage = decodeURIComponent(baseWaUrl.split('text=')[1] || '')
        const { message } = composeFinalMessage(
          withGreeting(baseMessage),
          sendExtras,
          selectedClient,
          'whatsapp',
          collaboratorSignature,
          selectedContactName,
        )
        waUrl = `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`
      }
      // ASSINATURA NO WHATSAPP (0.0.1404): fechamento só com a assinatura textual —
      // a mensagem configurável saiu de Minha Empresa; o texto vem dos templates de
      // Notas (document_texts), que já funcionam.
      if (waUrl) {
        try {
          const { loadEmailSignatureData, replaceBodyClosing } =
            await import('@/lib/emailSignature')
          const sig = await loadEmailSignatureData(user)
          const current = decodeURIComponent(waUrl.split('?text=')[1] || '')
          const next = replaceBodyClosing(current, sig.text)
          waUrl = `${waUrl.split('?text=')[0]}?text=${encodeURIComponent(next)}`
        } catch {
          /* sem assinatura carregada, a mensagem segue com o encerramento padrão */
        }
      }
      if (waUrl) {
        window.open(waUrl, '_blank', 'noopener,noreferrer')
        toast({
          title: 'WHATSAPP ABERTO',
          description: hasExtras
            ? `ENVIO DA PROPOSTA COM EXTRAS PARA ${recipient}.`
            : `MENSAGEM DA PROPOSTA CARREGADA PARA ${recipient}.`,
        })
      }
      // [0.0.1044] Cópias marcadas (cards 3/4/5): um wa.me por pessoa com a MESMA mensagem
      const copyWaBody = waUrl ? decodeURIComponent(waUrl.split('text=')[1] || '') : ''
      for (const c of copyTargets) {
        if (c.whatsapp === recipient) continue
        window.open(
          `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(copyWaBody)}`,
          '_blank',
          'noopener,noreferrer',
        )
      }
      // [0.0.1150] Regra do criador: só o criador da PS (responsible_user) recebe;
      // o ator do envio não recebe notificação da própria ação.
      if (proposalRecord?.responsible_user && proposalRecord.responsible_user !== user?.id) {
        createNotification({
          title: `Proposta ${officialNumber} enviada por WhatsApp`,
          message:
            copyTargets.length > 0
              ? `Proposta ${officialNumber} enviada por WhatsApp para ${clientName} + ${copyTargets.length} contato(s) em cópia.`
              : `Proposta ${officialNumber} enviada por WhatsApp para ${clientName}.`,
          type: 'proposal_sent_whatsapp',
          service_proposal: id,
          link: `/propostas/${id}`,
          target_user: proposalRecord.responsible_user,
          metadata: { proposalNumber: officialNumber, clientName },
        }).catch(() => null)
      }
      return
    }

    // Canal E-MAIL: mailto com o destinatário digitado (corpo sem asteriscos)
    const { subject, body } = buildProposalMessageBody(currentProp, selectedClient, {
      customCollaborator: collaboratorSignature,
      customTemplate,
      channel: 'email',
      attachedFiles: classic?.attachments,
      hidePrices: extrasHidePrices,
      predeterminedNotes,
    })
    // Recompõe o corpo com os blocos escolhidos no modal
    // (padrão idêntico ao envio rápido da OS em OrdemServicoForm)
    let emailBody = body.replace(/\*/g, '')
    if (!includeProposal || hasExtras || greeting) {
      const { message } = composeFinalMessage(
        withGreeting(emailBody),
        sendExtras,
        selectedClient,
        'email',
        collaboratorSignature,
        selectedContactName,
      )
      emailBody = message
    }
    // [0.0.1150] Regra do criador: só o criador da PS (responsible_user) recebe;
    // o ator do envio não recebe notificação da própria ação.
    if (proposalRecord?.responsible_user && proposalRecord.responsible_user !== user?.id) {
      createNotification({
        title: `Proposta ${officialNumber} enviada por E-mail`,
        message:
          copyTargets.length > 0
            ? `Proposta ${officialNumber} enviada por e-mail para ${clientName} + ${copyTargets.length} contato(s) em cópia.`
            : `Proposta ${officialNumber} enviada por e-mail para ${clientName}.`,
        type: 'proposal_sent_email',
        service_proposal: id,
        link: `/propostas/${id}`,
        target_user: proposalRecord.responsible_user,
        metadata: { proposalNumber: officialNumber, clientName },
      }).catch(() => null)
    }
    // ASSINATURA COMPLETA (0.0.1403): nome, ramal e celular do colaborador logado +
    // dados da empresa e rodapés de Minha Empresa, no FIM do corpo (mesmo padrão da OS).
    // Substitui o encerramento fixo "Atenciosamente, …" que veio do builder.
    const { signEmailText, copySignatureEmailHtml } = await import('@/lib/emailSignature')
    emailBody = await signEmailText(emailBody, user)
    const ccList = copyTargets.map((c) => c.email).join(',')
    // [0.0.1406] Corpo em HTML rico (logo + QR Code da assinatura) copiado para a
    // área de transferência. Com o HTML na área, o mailto abre com o CORPO VAZIO
    // (só assunto): o usuário cola UMA única vez com Ctrl+V e a mensagem não
    // duplica no Outlook. Sem HTML copiado, mantém o comportamento antigo.
    const htmlCopied = await copySignatureEmailHtml(emailBody, user)
    toast({
      title: htmlCopied
        ? 'Corpo do e-mail com logo e QR Code copiado'
        : 'Corpo do e-mail copiado (sem imagens)',
      description: htmlCopied
        ? 'Abra o e-mail que abriu e dê Ctrl+V no corpo para colar a mensagem com a logo, o QR Code e a assinatura — uma única vez, sem duplicar.'
        : 'Não foi possível copiar a versão com imagens — o cliente de e-mail abre com o corpo em texto.',
      variant: htmlCopied ? 'default' : 'destructive',
    })
    openEmailComposer(
      getPreferredEmailClient() || 'desktop',
      ccList ? `${recipient},${ccList}` : recipient,
      subject,
      htmlCopied ? '' : emailBody,
    )
  }

  // Executa abertura do compositor de e-mail de acordo com o cliente escolhido
  const dispatchEmailWithClient = async (
    clientOption: EmailClientOption,
    attachedFiles?: ProposalAttachmentItem[],
    hidePrices: boolean = false,
  ) => {
    const currentProp: ServiceProposalModel = {
      ...(proposalRecord || ({} as any)),
      // [0.0.1230] condição de faturamento REAL do formulário (estado vivo)
      authorization_status: authorizationStatus,
      number: officialNumber,
      proposal_seq: proposalSeq,
      proposal_year: proposalYear,
      client: clientId,
      total: totalAmount,
      valid_until: validUntil,
      execution_deadline: executionDeadline,
      payment_term: paymentTerm,
      payment_modality: paymentModality,
      card_brand: cardBrand,
      service_type: serviceType,
      order_responsible: orderResponsible,
      purchase_order_number: purchaseOrderNumber,
      // [0.0.975] corpo do E-mail sai com a mesma observação gravada (com prefixo da OC)
      invoice_notes: composeInvoiceNotesWithPurchaseOrder(invoiceNotes, purchaseOrderNumber),
      frete,
      notes,
      items,
      installments_data: installments,
      share_token: proposalRecord?.share_token || id,
      id: id,
    }
    const collaboratorSignature = await getLoggedCollaboratorSignature(user)
    const predeterminedNotes = await getProposalPredeterminedNotes()

    let customTemplate: string | undefined
    try {
      const docText = (window as any).__mrt_doc_template
      if (docText) customTemplate = docText
    } catch {
      /* intentionally ignored */
    }

    const { subject, body } = buildProposalMessageBody(currentProp, selectedClient, {
      customCollaborator: collaboratorSignature,
      customTemplate,
      channel: 'email',
      attachedFiles,
      hidePrices,
      predeterminedNotes,
    })

    const targetEmail =
      selectedClient?.purchase_email ||
      selectedClient?.finance_email ||
      selectedClient?.invoice_email ||
      selectedClient?.email ||
      ''

    // Remove asteriscos para formato texto limpo de e-mail; o envio clássico
    // (sem modal de destinatário) mantém o corpo como já vem do builder.
    const emailBody = body.replace(/\*/g, '')

    // Registra envio/impressão com atualização para "Enviada aguardando aprovação" (se não for final)
    if (id && id !== 'nova' && id !== 'novo') {
      recordProposalSentOrPrinted(id, 'email', {
        currentStatus: status,
        currentCommercialStatus: commercialStatus,
        currentNotes: notes,
      })
        .then((updated) => {
          if (updated) {
            setProposalRecord(updated)
            if (updated.commercial_status) {
              setCommercialStatus(updated.commercial_status)
            }
            if (updated.notes) {
              setNotes(updated.notes)
            }
          }
        })
        .catch(() => null)
    }

    // Registra notificação sobre o envio via E-mail
    // [0.0.1150] Regra do criador: só o criador da PS (responsible_user) recebe;
    // o ator do envio não recebe notificação da própria ação.
    const clientName = selectedClient?.name || 'Cliente'
    const creatorUserId = proposalRecord?.responsible_user || undefined
    if (creatorUserId && creatorUserId !== user?.id) {
      createNotification({
        title: `Proposta ${officialNumber} enviada por E-mail`,
        message: `Proposta ${officialNumber} enviada por e-mail para ${clientName}.`,
        type: 'proposal_sent_email',
        service_proposal: id,
        link: `/propostas/${id}`,
        target_user: creatorUserId,
        metadata: { proposalNumber: officialNumber, clientName },
      }).catch(() => null)
    }

    // [0.0.1406] Corpo em HTML rico (logo + QR Code da assinatura) copiado para a
    // área de transferência. Com o HTML na área, o mailto abre com o CORPO VAZIO
    // (só assunto): o usuário cola UMA única vez com Ctrl+V e a mensagem não
    // duplica no Outlook. Sem HTML copiado, mantém o comportamento antigo.
    const { copySignatureEmailHtml } = await import('@/lib/emailSignature')
    const htmlCopied = await copySignatureEmailHtml(emailBody, user)
    toast({
      title: htmlCopied
        ? 'Corpo do e-mail com logo e QR Code copiado'
        : 'Corpo do e-mail copiado (sem imagens)',
      description: htmlCopied
        ? 'Abra o e-mail que abriu e dê Ctrl+V no corpo para colar a mensagem com a logo, o QR Code e a assinatura — uma única vez, sem duplicar.'
        : 'Não foi possível copiar a versão com imagens — o cliente de e-mail abre com o corpo em texto.',
      variant: htmlCopied ? 'default' : 'destructive',
    })
    openEmailComposer(clientOption, targetEmail, subject, htmlCopied ? '' : emailBody)
  }

  // Execução do envio E-mail com suporte a anexos selecionados e preferência de cliente
  const executeSendEmail = async (
    attachedFiles?: ProposalAttachmentItem[],
    hidePrices: boolean = false,
  ) => {
    const targetEmail =
      selectedClient?.purchase_email ||
      selectedClient?.finance_email ||
      selectedClient?.invoice_email ||
      selectedClient?.email ||
      ''

    if (!targetEmail) {
      toast({
        title: 'E-mail não encontrado',
        description: 'O cliente não possui e-mail cadastrado na ficha.',
        variant: 'destructive',
      })
      return
    }

    // Pré-carrega o template para uso no disparo
    try {
      const docText = await getDocumentTextByKey('envio_proposta')
      if (docText?.content) {
        ;(window as any).__mrt_doc_template = docText.content
      }
    } catch {
      /* ignore */
    }

    const preferred = getPreferredEmailClient()
    if (preferred) {
      await dispatchEmailWithClient(preferred, attachedFiles, hidePrices)
    } else {
      setPendingEmailHidePrices(hidePrices)
      setPendingEmailAttachments(attachedFiles || [])
      setEmailChoiceModalOpen(true)
    }
  }

  // Abre o prompt perguntando se deseja anexar arquivos antes do envio
  const promptAttachAndSend = (
    target: 'whatsapp' | 'email' | 'both',
    hidePrices: boolean = false,
  ) => {
    setPendingSendTarget(target)
    setPendingSendHidePrices(hidePrices)
    setSelectedLocalFilesForSend([])
    setPendingSendAttachedFiles([])
    setAttachPromptDialogOpen(true)
  }

  // Confirmação de envio com ou sem upload de anexos
  const handleProceedSend = async (withFiles: boolean) => {
    let finalAttachments: ProposalAttachmentItem[] = []

    if (withFiles && selectedLocalFilesForSend.length > 0 && id && id !== 'nova' && id !== 'novo') {
      setUploadingSendFiles(true)
      try {
        const uploaded = await uploadProposalAttachment(
          id,
          selectedLocalFilesForSend,
          'client_docs',
        )
        finalAttachments = uploaded
        setClientDocsAttachments((prev) => [...prev, ...uploaded])
        toast({
          title: 'Arquivos anexados',
          description: `${uploaded.length} arquivo(s) vinculado(s) à proposta e incluído(s) no envio.`,
        })
      } catch (err: any) {
        console.warn('Erro ao anexar arquivos no envio:', err)
        toast({
          title: 'Aviso de anexo',
          description:
            'Houve falha ao fazer upload dos arquivos, enviando proposta sem os novos anexos.',
          variant: 'destructive',
        })
      } finally {
        setUploadingSendFiles(false)
      }
    }

    const target = pendingSendTarget
    const hidePrices = pendingSendHidePrices
    setAttachPromptDialogOpen(false)
    setPendingSendTarget(null)
    setPendingSendHidePrices(false)
    setSelectedLocalFilesForSend([])

    if (!target) return
    if (target === 'both') {
      // Fluxo legado dos dois canais de uma vez: mantém o disparo direto
      await executeSendWhatsApp(finalAttachments, hidePrices)
      await executeSendEmail(finalAttachments, hidePrices)
      return
    }
    // [0.0.1045] WhatsApp/E-mail agora abrem o MODAL DE DESTINATÁRIOS (seção
    // ENVIAR TAMBÉM PARA — cards 3/4/5 do cliente): ninguém vem pré-marcado e o
    // envio só sai após a confirmação. [0.0.1048] o campo editável nasce em
    // branco com mais de um contato no canal (só preenche com UM contato).
    setPendingClassicSend({ target, hidePrices, attachments: finalAttachments })
    setQuickSendPhoneDefault(
      selectedClient?.purchase_whatsapp ||
        selectedClient?.finance_whatsapp ||
        selectedClient?.whatsapp ||
        selectedClient?.phone ||
        '',
    )
    setQuickSendEmailDefault(
      selectedClient?.purchase_email ||
        selectedClient?.finance_email ||
        selectedClient?.invoice_email ||
        selectedClient?.email ||
        '',
    )
    setQuickSendModalOpen(true)
  }

  // Intercepta envio pelo botão WhatsApp
  const handleSendWhatsApp = async (hidePrices: boolean = false) => {
    if (!id || id === 'nova' || id === 'novo') {
      toast({
        title: 'Salve a proposta antes de enviar',
        description: 'É necessário salvar a proposta para gerar o link e efetuar o envio.',
        variant: 'destructive',
      })
      return
    }
    if (isCancelled) {
      setPendingResendAction('whatsapp')
      setResendConfirmDialogOpen(true)
      return
    }
    promptAttachAndSend('whatsapp', hidePrices)
  }

  const handleSendEmail = async (hidePrices: boolean = false) => {
    if (!id || id === 'nova' || id === 'novo') {
      toast({
        title: 'Salve a proposta antes de enviar',
        description: 'É necessário salvar a proposta para gerar o link e efetuar o envio.',
        variant: 'destructive',
      })
      return
    }
    if (isCancelled) {
      setPendingResendAction('email')
      setResendConfirmDialogOpen(true)
      return
    }
    promptAttachAndSend('email', hidePrices)
  }

  const reviewUrl = id && id !== 'nova' ? getProposalReviewUrl(id) : ''

  if (loading) {
    return (
      <div className="py-24 text-center">
        <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#5B8C51] mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando proposta de serviço...</p>
      </div>
    )
  }

  return (
    <div className="proposal-blue-theme space-y-4 sm:space-y-5 max-w-7xl mx-auto animate-fade-in pb-10">
      {/* Visualização de Impressão (oculta na tela normal, visível ao imprimir) */}
      <div className="hidden print:block">
        <ProposalPrintView
          ref={printAreaRef}
          proposal={{
            ...(proposalRecord || ({} as any)),
            // [0.0.1230] condição de faturamento REAL do formulário (estado vivo),
            // não o registro do banco (que pode estar defasado até o save)
            authorization_status: authorizationStatus,
            number: officialNumber,
            proposal_seq: proposalSeq,
            proposal_year: proposalYear,
            client: clientId,
            total: totalAmount,
            valid_until: validUntil,
            issue_date: issueDate,
            execution_deadline: executionDeadline,
            service_type: serviceType,
            payment_term: paymentTerm,
            payment_modality: paymentModality,
            card_brand: cardBrand,
            ref_order_number: refOrderNumber,
            purchase_order_number: purchaseOrderNumber,
            order_responsible: (orderResponsible || '').trim(),
            requester_name: requesterName,
            requester_contact: requesterWhatsapp || requesterContact,
            requester_phone: requesterPhone,
            requester_email: requesterEmail,
            invoice_number: invoiceNumber,
            invoice_type: invoiceType,
            // [0.0.975] Impressão mostra a mesma observação gravada (com prefixo da OC)
            invoice_notes: composeInvoiceNotesWithPurchaseOrder(invoiceNotes, purchaseOrderNumber),
            frete,
            frete_tipo_terceirizado: frete === 'TERCEIRIZADO' ? freteTipoTerceirizado : '',
            frete_terceirizado_nome: frete === 'TERCEIRIZADO' ? freteTerceirizadoNome : '',
            frete_terceirizado_placa: frete === 'TERCEIRIZADO' ? freteTerceirizadoPlaca : '',
            frete_terceirizado_cpf: frete === 'TERCEIRIZADO' ? freteTerceirizadoCpf : '',
            frete_terceirizado_telefone: frete === 'TERCEIRIZADO' ? freteTerceirizadoTelefone : '',
            notes,
            items,
            installments_data: installments,
            value_composition: {
              materialValue: totalMaterialSum,
              serviceValues: serviceCosts,
              itemsComposition: items.map((it, idx) => ({
                itemId: it.itemId || `item-${idx}`,
                itemIndex: idx,
                itemName: it.name || `Item ${formatZeroPad(idx + 1, 2)}`,
                materialValue:
                  itemCompositionTotals[idx]?.materialValue ??
                  (Number(itemsCostComposition[idx]?.materialValue) || 0),
                serviceValues: itemsCostComposition[idx]?.serviceValues || {},
                serviceQuantities: itemsCostComposition[idx]?.serviceQuantities || {},
              })),
              hiddenServices: hideServicesList,
              printServiceValues,
            },
            expand: { client: selectedClient },
          }}
          hidePrices={printHidePrices || !canViewValues}
          hidePaymentTerms={!canViewPaymentTerms}
          showInstallments={true}
          contact={lastSentContact}
        />
      </div>

      {/* CABEÇALHO DA PÁGINA — Gradiente Azul Oficial MRT Busmar #2070A0 (padrão das demais telas) */}
      <div
        className="rounded-2xl p-4 sm:p-5 shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40 print:hidden"
        style={{
          background: 'linear-gradient(135deg, #2070A0 0%, #1B5E86 55%, #154C6D 100%)',
          color: '#FFFFFF',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1" style={{ color: '#FFFFFF' }}>
            <div className="flex items-center gap-2">
              {/* [0.0.1255] Ícone de voltar no topo (mesmo padrão do cabeçalho da OS) */}
              <Link
                to="/propostas"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/40 bg-white/10 text-white hover:bg-white/20 shadow-none"
                title="Voltar para a lista de propostas"
                aria-label="Voltar para a lista de propostas"
              >
                <ArrowLeft className="h-4 w-4 text-white" />
              </Link>
              <span className="text-xs text-white/70">/</span>
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                {isReadOnly
                  ? 'Visualização (Somente-leitura)'
                  : isEditing
                    ? 'Cadastro de proposta'
                    : 'Cadastro de proposta'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <span className="text-xs font-mono font-bold text-white bg-white/15 px-3 py-1 rounded-lg border border-white/30 shadow-2xs">
                {officialNumber}
              </span>

              {/* Nota de avaliação do cliente mantida no cabeçalho (agora na 1ª posição) */}
              {rating ? (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D] shadow-2xs"
                  title={`Avaliação do cliente: ${rating} de 5 estrelas${ratingDate ? ` · Registrada em ${formatDate2Digits(ratingDate)}` : ''}${ratingComment ? ` · "${ratingComment}"` : ''}`}
                >
                  <span className="flex items-center text-[#F59E0B] tracking-tight">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3 w-3 ${
                          i < rating
                            ? 'fill-current text-[#F59E0B]'
                            : 'text-amber-200 fill-amber-100'
                        }`}
                      />
                    ))}
                  </span>
                  <span className="font-extrabold text-xs text-[#92400E] ml-0.5">{rating}</span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F4F7F2] text-[#6E7A68] border border-[#DCE8D6]"
                  title="O link de avaliação é enviado automaticamente ao cliente. Aguardando resposta."
                >
                  <Star className="h-3 w-3 text-[#9AAB96]" />
                  <span>Sem avaliação</span>
                </span>
              )}

              {/* Link Abrir OS ao lado dos banners - direciona para edição técnica (agora na 2ª posição) */}
              {refOrderNumber.trim() ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const linked = availableOrders.find(
                      (o) => o.number?.trim() === refOrderNumber.trim(),
                    )
                    if (linked?.id) {
                      navigate(`/ordens-servico/${linked.id}`)
                    } else {
                      navigate(`/ordens-servico?q=${encodeURIComponent(refOrderNumber.trim())}`)
                    }
                  }}
                  className="h-7 px-2.5 rounded-lg border-white/40 text-white hover:bg-white/15 font-semibold text-xs flex items-center gap-1 shadow-none"
                  title="Abrir Ordem de Serviço vinculada (Edição Técnica)"
                >
                  <ArrowRightLeft className="h-3 w-3 text-white" />
                  <span>Abrir OS ({refOrderNumber.trim()})</span>
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-white/85">
              Ficha técnica ampliada da Proposta de Serviço · MRT Busmar Corte e Dobra RJ
            </p>
          </div>

          {/* Botões de Ação no Topo: WhatsApp, E-mail, Imprimir e Duplicar SÓ COM ÍCONES */}
          <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0">
            {/* [0.0.1256] ÍCONE VOLTAR À LISTA — 1º da linha de ações, à esquerda do
                balão de comentário (WhatsApp), na posição marcada pelo usuário
                (mesmo padrão do cabeçalho da OS, ~5908-5920). */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => navigate('/propostas')}
              className={HEADER_ICON_BTN_CLASS}
              style={HEADER_BTN_STYLE}
              title="Voltar para a lista de propostas"
              aria-label="Voltar para a lista de propostas"
            >
              <ArrowLeft className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
            </Button>

            {/* Botão EDITAR no topo quando em modo visualização somente-leitura */}
            {isReadOnly && id && (
              <Button
                type="button"
                onClick={() => navigate(`/propostas/${id}`)}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="Editar esta proposta"
                aria-label="Editar esta proposta"
              >
                <Edit className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                <span style={{ color: '#FFFFFF' }}>EDITAR</span>
              </Button>
            )}

            {/* WhatsApp - Depto. Vendas (Dropdown COM VALORES / SEM VALORES) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={HEADER_BTN_CLASS}
                  style={HEADER_BTN_STYLE}
                  title="ENVIAR PROPOSTA VIA WHATSAPP (LINHA VENDAS)"
                  aria-label="ENVIAR PROPOSTA VIA WHATSAPP"
                >
                  <MessageCircle className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="rounded-xl border-[#A5CBE3] min-w-[170px]"
              >
                {canViewValues && (
                  <DropdownMenuItem
                    onClick={() => handleSendWhatsApp(false)}
                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                  >
                    COM VALORES
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => handleSendWhatsApp(true)}
                  className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                >
                  SEM VALORES
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* E-mail com dropdown COM VALORES / SEM VALORES e reset de preferência */}
            <div className="inline-flex items-center gap-0.5">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={HEADER_BTN_CLASS}
                    style={HEADER_BTN_STYLE}
                    title={`ENVIAR PROPOSTA POR E-MAIL${getPreferredEmailClient() ? ` (${getPreferredEmailClient() === 'desktop' ? 'Cliente do computador' : getPreferredEmailClient() === 'gmail' ? 'Gmail web' : 'Outlook web'})` : ''}`}
                    aria-label="ENVIAR PROPOSTA POR E-MAIL"
                  >
                    <Mail className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="rounded-xl border-[#A5CBE3] min-w-[170px]"
                >
                  {canViewValues && (
                    <DropdownMenuItem
                      onClick={() => handleSendEmail(false)}
                      className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                    >
                      COM VALORES
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => handleSendEmail(true)}
                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                  >
                    SEM VALORES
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
                  className="h-7 w-7 rounded-lg text-white hover:text-white hover:bg-white/20 inline-flex items-center justify-center transition-colors"
                  title="Alterar cliente de e-mail padrão (limpar preferência)"
                  aria-label="Alterar cliente de e-mail padrão"
                >
                  <RotateCcw className="h-3 w-3 text-white" />
                </button>
              )}
            </div>

            {/* Botão EXPORTAR PDF (Dropdown COM VALORES / SEM VALORES) */}
            {(isAdmin || canPrint || canPrintWithValue) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={exportingPdf}
                    className={HEADER_BTN_CLASS}
                    style={HEADER_BTN_STYLE}
                    title="EXPORTAR PROPOSTA PARA PDF"
                    aria-label="EXPORTAR PDF"
                  >
                    {exportingPdf ? (
                      <Loader2
                        className="h-4 w-4 animate-spin text-white"
                        style={{ color: '#FFFFFF' }}
                      />
                    ) : (
                      <FileDown className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="rounded-xl border-[#A5CBE3] min-w-[170px]"
                >
                  {canViewValues && (
                    <DropdownMenuItem
                      onClick={() => handleExportPdf(false)}
                      className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                    >
                      COM VALORES
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => handleExportPdf(true)}
                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                  >
                    SEM VALORES
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Botão de impressão (Dropdown COM VALORES / SEM VALORES) */}
            {canPrint && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={HEADER_BTN_CLASS}
                    style={HEADER_BTN_STYLE}
                    title="IMPRIMIR PROPOSTA COMERCIAL"
                    aria-label="IMPRIMIR PROPOSTA COMERCIAL"
                  >
                    <Printer className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="rounded-xl border-[#A5CBE3] min-w-[170px]"
                >
                  {canPrintWithValue && canViewValues && (
                    <DropdownMenuItem
                      onClick={() => handlePrint(false)}
                      className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                    >
                      COM VALORES
                    </DropdownMenuItem>
                  )}
                  {canPrintWithoutValue && (
                    <DropdownMenuItem
                      onClick={() => handlePrint(true)}
                      className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                    >
                      SEM VALORES
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Botão Duplicar (apenas ícone) */}
            {canAdd && (
              <Button
                type="button"
                variant="outline"
                disabled={duplicating || saving || generatingOrder}
                onClick={handleDuplicateProposal}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="Duplicar esta proposta gerando um novo número sequencial do ano corrente"
                aria-label="Duplicar proposta"
              >
                {duplicating ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-white"
                    style={{ color: '#FFFFFF' }}
                  />
                ) : (
                  <Copy className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                )}
              </Button>
            )}

            {/* Botão GERAR OS (apenas ícone no topo) — só para proposta APROVADA sem OS */}
            {canGenerateOrderNow && (
              <Button
                type="button"
                variant="outline"
                disabled={generatingOrder || saving || duplicating}
                onClick={handleGenerateOrder}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="GERAR OS"
                aria-label="GERAR OS"
              >
                {generatingOrder ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-white"
                    style={{ color: '#FFFFFF' }}
                  />
                ) : (
                  <ClipboardList className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                )}
              </Button>
            )}

            {/* Salvar Proposta — apenas ícone (tooltip mantém o rótulo) */}
            {!effectiveReadOnly && (isEditing ? canUpdate : canAdd) && (
              <Button
                type="button"
                disabled={saving}
                onClick={handleSaveProposal}
                className={HEADER_BTN_CLASS}
                style={HEADER_BTN_STYLE}
                title="Salvar proposta"
                aria-label="Salvar proposta"
              >
                {saving ? (
                  <Loader2
                    className="h-4 w-4 animate-spin text-white"
                    style={{ color: '#FFFFFF' }}
                  />
                ) : (
                  <Save className="h-4 w-4 text-white" style={{ color: '#FFFFFF' }} />
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* BANNER DE RESPOSTA DO CLIENTE */}
      {proposalRecord?.client_response && (
        <div className="rounded-3xl p-5 border print:hidden shadow-xs bg-[#F4F7F2] border-[#DCE8D6]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-black/5 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#22301E]">
                Resposta registrada pelo cliente via{' '}
                {proposalRecord.client_response_channel || 'Link'}
              </span>
              <span className="text-[11px] font-semibold text-[#6E7A68]">(link público)</span>
            </div>
            {proposalRecord.client_response_date && (
              <span className="text-xs text-[#6E7A68]">
                {new Date(proposalRecord.client_response_date).toLocaleString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          {proposalRecord.rejection_reason && (
            <div className="pt-3">
              <span className="text-xs font-bold text-[#6E7A68] uppercase tracking-wider block">
                Motivo:
              </span>
              <p className="text-xs text-[#22301E] mt-1 bg-white p-3 rounded-xl border border-[#DCE8D6] italic font-medium">
                "{proposalRecord.rejection_reason}"
              </p>
            </div>
          )}

          {proposalRecord.ref_order_number && (
            <p className="text-xs text-[#22301E] font-medium pt-2">
              Ordem de Serviço vinculada:{' '}
              <strong className="font-mono text-[#2E7D32]">
                {proposalRecord.ref_order_number}
              </strong>
            </p>
          )}
        </div>
      )}

      {/* Portal para o cabeçalho superior: Crachá oficial da Proposta PS nº X/26 ao lado de "Cadastro de proposta" */}
      {headerPortalEl &&
        createPortal(
          <span className="text-xs sm:text-sm font-mono font-extrabold text-[#2070A0] bg-[#EFF6FA] px-2.5 py-0.5 rounded-lg border border-[#A5CBE3] shadow-2xs tracking-wide shrink-0">
            {officialNumber}
          </span>,
          headerPortalEl,
        )}

      {/* NAVEGAÇÃO POR ABAS: DADOS DA PROPOSTA (TODAS AS SEÇÕES PRINCIPAIS) E HISTÓRICO */}
      <Tabs
        value={activeFormTab}
        onValueChange={(val) => setActiveFormTab(val as 'dados' | 'historico')}
        className="w-full space-y-4 print:hidden"
      >
        <div className="flex items-center justify-between border-b border-[#2070A0] pb-2">
          <TabsList
            className="proposal-tablist p-1 rounded-xl h-auto border border-[#A5CBE3] shadow-2xs"
            style={{ backgroundColor: '#2070A0' }}
          >
            <TabsTrigger
              value="dados"
              className="proposal-tab-trigger px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all duration-200 data-[state=active]:bg-white/25 data-[state=active]:shadow-xs text-white hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 flex items-center gap-1.5"
              style={{ color: '#FFFFFF' }}
            >
              <Layers className="h-3.5 w-3.5" style={{ color: '#FFFFFF' }} />
              <span>DADOS</span>
            </TabsTrigger>
            <TabsTrigger
              value="historico"
              className="proposal-tab-trigger px-4 py-2 rounded-lg text-xs font-bold uppercase transition-all duration-200 data-[state=active]:bg-white/25 data-[state=active]:shadow-xs text-white hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 flex items-center gap-1.5"
              style={{ color: '#FFFFFF' }}
            >
              <HistoryIcon className="h-3.5 w-3.5" style={{ color: '#FFFFFF' }} />
              <span>HISTÓRICO</span>
              {proposalHistoryList.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-white text-[#2070A0] border border-[#A5CBE3]">
                  {proposalHistoryList.length}
                </span>
              )}
            </TabsTrigger>
            {canSend && (
              <Button
                type="button"
                onClick={openQuickSend}
                style={HEADER_BTN_STYLE}
                className={HEADER_BTN_CLASS + ' !h-8 px-3 text-[10px]'}
                title="Enviar proposta por WhatsApp ou E-mail com destinatário livre"
              >
                <Send className="h-3.5 w-3.5" />
                ENVIAR
              </Button>
            )}
          </TabsList>
          <div className="flex items-center gap-2">
            {isEditing && id && (
              <span className="text-[11px] font-mono font-bold text-[#6E7A68] uppercase hidden sm:inline">
                REGISTRO: {officialNumber}
              </span>
            )}
          </div>
        </div>

        {/* ABA 1: DADOS (TODOS OS CARDS EXISTENTES) */}
        <TabsContent
          value="dados"
          className="mt-0 space-y-4 sm:space-y-5 focus-visible:outline-none"
        >
          {effectiveReadOnly && (
            <div className="p-3.5 rounded-2xl bg-[#FFF9E6] border border-[#FFE082] text-xs font-bold text-[#7A5800] flex items-center gap-2 uppercase">
              <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0" />
              <span>MODO SOMENTE LEITURA — SEU CARGO POSSUI APENAS PERMISSÃO DE VISUALIZAÇÃO.</span>
            </div>
          )}

          {/* FORMULÁRIO COMPLETO */}
          <form onSubmit={handleSaveProposal} className="space-y-4 sm:space-y-5 print:hidden">
            <fieldset disabled={effectiveReadOnly} className="space-y-4 sm:space-y-5 contents">
              {/* CARD 1: DADOS GERAIS DO DOCUMENTO */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      1. DADOS DA PROPOSTA COMERCIAL
                    </h2>
                    <p className="text-xs text-[#6E7A68]">
                      IDENTIFICAÇÃO DA PROPOSTA, CLIENTE E PRAZOS DE EXECUÇÃO
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[#2070A0] bg-[#EFF6FA] px-3 py-1 rounded-lg font-bold border border-[#A5CBE3]">
                      {officialNumber}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(1)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[1] ? 'MAXIMIZAR SEÇÃO 1' : 'MINIMIZAR SEÇÃO 1'}
                      aria-label={collapsedSections[1] ? 'MAXIMIZAR SEÇÃO 1' : 'MINIMIZAR SEÇÃO 1'}
                    >
                      {collapsedSections[1] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>{' '}
                  </div>
                </div>

                {!collapsedSections[1] && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Campo Data de Emissão (no lugar da Proposta nº) */}
                      <div className="md:col-span-3 space-y-1.5">
                        <Label
                          htmlFor="issue_date"
                          className="text-xs font-semibold text-[#22301E]"
                        >
                          Data de Emissão *
                        </Label>
                        <Input
                          id="issue_date"
                          type="date"
                          value={issueDate}
                          onChange={(e) => handleIssueDateChange(e.target.value)}
                          className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-medium"
                        />
                      </div>

                      {/* Campo Cliente aumentado ocupando 9 colunas na linha 1 */}
                      <div className="md:col-span-9 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-bold text-[#22301E]">
                            Cliente *{' '}
                            <span className="font-normal text-[#6E7A68]">(empresa / tomador)</span>
                          </Label>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setClientChoiceDialogOpen(true)}
                            className="h-7 px-2.5 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center gap-1.5 shadow-none"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Novo Cliente
                          </Button>
                        </div>

                        <div>
                          <ClienteAutocomplete
                            clients={clients}
                            value={clientId}
                            onChange={setClientId}
                            placeholder="DIGITE O NOME DO CLIENTE OU SELECIONE NA LISTA..."
                            disabled={effectiveReadOnly}
                            showBadges={true}
                            highlightClient
                          />
                        </div>

                        {selectedClient && (
                          <div className="text-[11px] text-[#6E7A68] flex items-center gap-3 pt-0.5">
                            <span className="flex items-center gap-1">
                              <Building className="h-3 w-3 text-[#5B8C51]" />{' '}
                              {selectedClient.city || 'RJ'} - {selectedClient.state || 'RJ'}
                            </span>
                            <span>·</span>
                            <span>
                              {selectedClient.phone || selectedClient.whatsapp || 'Sem tel'}
                            </span>
                            <span>·</span>
                            <Link
                              to={`/clientes/${selectedClient.id}`}
                              target="_blank"
                              className="text-[#3F6B37] hover:underline inline-flex items-center gap-0.5"
                            >
                              Ver cadastro <ExternalLink className="h-2.5 w-2.5" />
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Linha 2 do Card 1: Banners de nº da proposta (no lugar da Data de Emissão) + Ref. OS nº com botão Abrir OS */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Banners de Proposta nº */}
                      <div className="md:col-span-4 space-y-1.5">
                        <Label className="text-xs font-semibold text-[#22301E]">Proposta nº</Label>
                        <div className="h-11 px-3.5 rounded-xl bg-[#F4F7F2] border border-[#DCE8D6] flex items-center font-bold text-sm text-[#22301E] font-mono">
                          {officialNumber}
                        </div>
                        <p className="text-[10px] text-[#6E7A68]">
                          Sequencial por ano ({proposalYear})
                        </p>
                      </div>

                      {/* Ref. OS nº com botão "Abrir OS" (campo somente-leitura) */}
                      <div className="md:col-span-8 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label
                            htmlFor="ref_order"
                            className="text-xs font-semibold text-[#22301E]"
                          >
                            Ref. OS nº
                          </Label>
                          {/* Selecione OS existente vinculada ao cliente se houver */}
                          {availableOrders.filter((o) => !clientId || o.client === clientId)
                            .length > 0 && (
                            <select
                              className="text-[10px] text-[#3F6B37] bg-transparent border-0 cursor-pointer underline"
                              onChange={(e) => {
                                if (e.target.value) setRefOrderNumber(e.target.value)
                              }}
                              value=""
                            >
                              <option value="">Vincular OS existente...</option>
                              {availableOrders
                                .filter((o) => !clientId || o.client === clientId)
                                .map((o) => (
                                  <option key={o.id} value={o.number}>
                                    {o.number} - {o.description?.slice(0, 30)}
                                  </option>
                                ))}
                            </select>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Input
                            id="ref_order"
                            type="text"
                            placeholder="OS-0000"
                            value={refOrderNumber}
                            readOnly
                            tabIndex={-1}
                            className="h-11 rounded-xl border-[#DCE8D6] bg-[#F4F7F2] text-xs flex-1 font-mono text-[#22301E] font-bold cursor-default select-all focus-visible:ring-0"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              if (refOrderNumber.trim()) {
                                const linked = availableOrders.find(
                                  (o) => o.number?.trim() === refOrderNumber.trim(),
                                )
                                if (linked?.id) {
                                  navigate(`/ordens-servico/${linked.id}`)
                                } else {
                                  navigate(
                                    `/ordens-servico?q=${encodeURIComponent(refOrderNumber.trim())}`,
                                  )
                                }
                              }
                            }}
                            disabled={!refOrderNumber.trim()}
                            className="h-11 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] font-semibold text-xs flex items-center gap-1.5 shrink-0"
                            title="Abrir Ordem de Serviço vinculada (Edição Técnica)"
                          >
                            <span>Abrir OS</span>
                            <ArrowRightLeft className="h-3.5 w-3.5 text-[#2070A0]" />
                          </Button>
                        </div>
                        <p className="text-[10px] text-[#6E7A68]">
                          Preenchido automaticamente ao gerar OS ou vincular.
                        </p>
                      </div>
                    </div>

                    {/* Linha: Prazo de Execução à ESQUERDA e Validade da Proposta à DIREITA */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Prazo de Execução com default "02 a 04 dias úteis" */}
                      <div className="md:col-span-6 space-y-1.5">
                        <Label
                          htmlFor="exec_deadline"
                          className="text-xs font-semibold text-[#22301E]"
                        >
                          Prazo de Execução *
                        </Label>
                        <Input
                          id="exec_deadline"
                          type="text"
                          placeholder="00 a 00 dias úteis"
                          value={executionDeadline}
                          onChange={(e) => setExecutionDeadline(e.target.value)}
                          className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-medium"
                        />
                        <p className="text-[10px] text-[#6E7A68]">
                          Padrão: 02 a 04 dias úteis (editável)
                        </p>
                      </div>

                      {/* Validade da Proposta ao lado direito */}
                      <div className="md:col-span-6 space-y-1.5">
                        <Label
                          htmlFor="valid_until"
                          className="text-xs font-semibold text-[#22301E]"
                        >
                          Validade da Proposta
                        </Label>
                        <Input
                          id="valid_until"
                          type="date"
                          value={validUntil}
                          onChange={(e) => setValidUntil(e.target.value)}
                          className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-medium"
                        />
                      </div>
                    </div>

                    {/* Linha alinhada na mesma direção: Status Comercial e Condição de Faturamento (mesma coluna / largura) */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Status Comercial (alimentado pela pasta Status Comercial) */}
                      <div className="md:col-span-6 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-[#22301E]">
                            Status Comercial
                          </Label>
                        </div>
                        {(() => {
                          const selStyle = getCommercialStatusStyle(commercialStatus)
                          // Ordem canônica estrita: Em Digitação → Enviada → Visualizada → Aprovada → Não Aprovada → Vencida → Cancelada
                          const canonicalOrdered: CanonicalCommercialStatus[] = [
                            'Em Digitação',
                            'Enviada',
                            'Visualizada',
                            'Aprovada',
                            'Não Aprovada',
                            'Vencida',
                            'Cancelada',
                          ]
                          // Apenas 'Aprovada' e 'Não Aprovada' podem ser selecionadas manualmente pelo usuário
                          const manuallyEditable = new Set<string>(['Aprovada', 'Não Aprovada'])

                          return (
                            <Select
                              value={commercialStatus}
                              onValueChange={handleCommercialStatusChange}
                            >
                              <SelectTrigger
                                className={`h-11 rounded-xl text-xs font-semibold border transition-all ${selStyle.selectClass}`}
                                style={{
                                  backgroundColor: selStyle.bg,
                                  borderColor: selStyle.border,
                                  color: selStyle.text,
                                }}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="rounded-xl border-[#DCE8D6]">
                                {canonicalOrdered.map((canonicalName) => {
                                  const itemStyle = getCommercialStatusStyle(canonicalName)
                                  const isManualAllowed = manuallyEditable.has(canonicalName)
                                  const isCurrentlySelected = commercialStatus === canonicalName
                                  const isDisabled = !isManualAllowed && !isCurrentlySelected

                                  return (
                                    <SelectItem
                                      key={canonicalName}
                                      value={canonicalName}
                                      disabled={isDisabled}
                                      className={`text-xs ${isDisabled ? 'opacity-45 cursor-not-allowed' : ''}`}
                                    >
                                      <span className="flex items-center justify-between w-full gap-2">
                                        <span className="flex items-center gap-2">
                                          <span
                                            className="h-2.5 w-2.5 rounded-full inline-block shrink-0 shadow-xs"
                                            style={{ backgroundColor: itemStyle.hex }}
                                          />
                                          <span className="font-medium">{canonicalName}</span>
                                        </span>
                                        {!isManualAllowed && (
                                          <span className="text-[10px] text-gray-400 italic">
                                            (automático)
                                          </span>
                                        )}
                                      </span>
                                    </SelectItem>
                                  )
                                })}
                              </SelectContent>
                            </Select>
                          )
                        })()}
                        {canRevertCommercialStatus && !effectiveReadOnly && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevertTarget('Enviada')
                              setRevertStatusDialogOpen(true)
                            }}
                            className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#2070A0]/60 bg-[#2070A0]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#2070A0] transition-colors hover:bg-[#2070A0] hover:text-white dark:border-[#7FB3D8]/60 dark:bg-[#7FB3D8]/10 dark:text-[#9CC8E8] dark:hover:bg-[#2070A0] dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2070A0]"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                            Reverter Status
                          </button>
                        )}
                      </div>

                      {/* Condição de Faturamento: Semáforo com dot colorido + rótulo na mesma linha do Status Comercial */}
                      <div className="md:col-span-6 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5">
                            <span>Condição de Faturamento</span>
                            {loadingDebtSummary && (
                              <span className="text-[10px] text-gray-400 font-normal">
                                (checando débitos...)
                              </span>
                            )}
                          </Label>

                          {/* Badges de Status da Solicitação de Aumento de Limite de Crédito (mantidos) */}
                          {(limitIncreaseSuccessStatus === 'pending' ||
                            limitIncreaseSuccessStatus === 'approved' ||
                            limitIncreaseSuccessStatus === 'rejected') && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {limitIncreaseSuccessStatus === 'pending' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Aguardando avaliação do financeiro
                                </span>
                              )}
                              {limitIncreaseSuccessStatus === 'approved' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#166534] border border-[#86EFAC]">
                                  <Check className="h-3 w-3 stroke-[3]" />
                                  Limite Aprovado pelo Financeiro
                                </span>
                              )}
                              {limitIncreaseSuccessStatus === 'rejected' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]">
                                  <X className="h-3 w-3" />
                                  Recusado pelo Financeiro
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Caixa/Campo com preenchimento colorido para se destacar */}
                        {(() => {
                          const isGreen =
                            authorizationStatus === 'Faturamento Liberado' ||
                            authorizationStatus === 'Liberado'
                          const isAmber =
                            authorizationStatus === 'Enviado para Análise de Crédito' ||
                            authorizationStatus === 'Autorizado à Vista' ||
                            authorizationStatus === 'Aguardando Financeiro'
                          const isRed =
                            authorizationStatus === 'CONSTA DÉBITO' ||
                            authorizationStatus === 'CONTA DÉBITO' ||
                            authorizationStatus === 'Bloqueado por Débito' ||
                            authorizationStatus === 'Bloqueado'

                          const boxClass = isRed
                            ? 'bg-red-50 border-red-300 text-red-900'
                            : isAmber
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : isGreen
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-[#F4F7F2] border-[#DCE8D6] text-[#22301E]'

                          return (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <div className="flex-1">
                                <Select
                                  value={authorizationStatus}
                                  onValueChange={handleChangeAuthorizationStatus}
                                >
                                  <SelectTrigger
                                    className={`h-11 rounded-xl text-xs font-bold border transition-all ${boxClass}`}
                                  >
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                                    <SelectItem value="Faturamento Liberado">
                                      <span className="flex items-center gap-2 font-bold text-emerald-700">
                                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 inline-block" />
                                        Faturamento Liberado
                                      </span>
                                    </SelectItem>
                                    <SelectItem value="Enviado para Análise de Crédito">
                                      <span className="flex items-center gap-2 font-medium text-amber-700">
                                        <span className="h-2.5 w-2.5 rounded-full bg-amber-500 inline-block" />
                                        Enviado para Análise de Crédito
                                      </span>
                                    </SelectItem>
                                    <SelectItem value="Autorizado à Vista">
                                      <span className="flex items-center gap-2 font-medium text-amber-800">
                                        <span className="h-2.5 w-2.5 rounded-full bg-amber-400 inline-block" />
                                        Autorizado à Vista
                                      </span>
                                    </SelectItem>
                                    <SelectItem value="Aguardando Financeiro">
                                      <span className="flex items-center gap-2 font-medium text-gray-700">
                                        <span className="h-2.5 w-2.5 rounded-full bg-gray-400 inline-block" />
                                        Aguardando Financeiro
                                      </span>
                                    </SelectItem>
                                    <SelectItem value="CONSTA DÉBITO">
                                      <span className="flex items-center gap-2 font-bold text-red-600">
                                        <span className="h-2.5 w-2.5 rounded-full bg-red-500 inline-block" />
                                        CONSTA DÉBITO
                                      </span>
                                    </SelectItem>

                                    {/* Opção sem cor de semáforo com ícone de seta para cima */}
                                    <div className="my-1 border-t border-[#EDF4E9]" />
                                    <SelectItem
                                      value="Aumento de limite de crédito"
                                      className="cursor-pointer"
                                    >
                                      <span className="flex items-center gap-2 font-semibold text-[#22301E]">
                                        <ArrowUp className="h-3.5 w-3.5 text-[#5B8C51] stroke-[2.5]" />
                                        Aumento de limite de crédito
                                      </span>
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Ação "Enviar para Análise de Crédito" disponível apenas para vendedor/comercial quando não for financeiro/admin */}
                              {authorizationStatus !== 'Faturamento Liberado' &&
                                !billingPermission.canRelease && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={handleRequestCreditAnalysis}
                                    disabled={sendingCreditAnalysis || !clientId}
                                    className="h-11 px-3 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold shrink-0 flex items-center gap-1.5"
                                    title="Solicitar análise de crédito ao Financeiro"
                                  >
                                    {sendingCreditAnalysis ? (
                                      <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Enviando...</span>
                                      </>
                                    ) : (
                                      <>
                                        <Send className="h-3.5 w-3.5" />
                                        <span>Solicitar Análise de Crédito</span>
                                      </>
                                    )}
                                  </Button>
                                )}
                            </div>
                          )
                        })()}

                        {/* Alerta contextual se o cliente possuir débitos em aberto no Financeiro */}
                        {clientDebtSummary.hasDebts && (
                          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                            <AlertTriangle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                            <div className="space-y-1 flex-1">
                              <p className="font-bold flex items-center gap-2">
                                <span>Cliente com débitos vencidos em aberto no Financeiro</span>
                              </p>
                              <p className="text-[11px] text-red-700 leading-tight">
                                Constam {clientDebtSummary.overdueCount} recebimento(s) vencido(s)
                                somando{' '}
                                <strong className="underline">
                                  {formatCurrencyBRL(clientDebtSummary.overdueTotal)}
                                </strong>
                                {(() => {
                                  const osList = Array.from(
                                    new Set(
                                      (clientDebtSummary.entries || [])
                                        .map(
                                          (e) =>
                                            e.order_number || e.expand?.service_order?.number || '',
                                        )
                                        .filter(Boolean),
                                    ),
                                  )
                                  if (osList.length > 0) {
                                    return ` referente à(s) ${osList.join(', ')}`
                                  }
                                  return ''
                                })()}
                                .
                              </p>
                              {clientDebtSummary.entries &&
                                clientDebtSummary.entries.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1.5 pt-1">
                                    {clientDebtSummary.entries.map((ent, idx) => {
                                      const osNum =
                                        ent.order_number || ent.expand?.service_order?.number
                                      return (
                                        <span
                                          key={ent.id || idx}
                                          className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-300"
                                        >
                                          {osNum || ent.description || 'DÉBITO'}:{' '}
                                          {formatCurrencyBRL(ent.amount)}
                                        </span>
                                      )
                                    })}
                                  </div>
                                )}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* CARD 2: DADOS DO PEDIDO & NOTA FISCAL (NOVOS CAMPOS) */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      2. SOLICITANTE / PEDIDO / FATURAMENTO
                    </h2>
                    <p className="text-xs text-[#6E7A68] uppercase">
                      CONTROLE DO SOLICITANTE, ORDEM DE COMPRA E NATUREZA DA NOTA FISCAL
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[2] && proposalCardHasContent[2]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(2)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[2] ? 'MAXIMIZAR SEÇÃO 2' : 'MINIMIZAR SEÇÃO 2'}
                      aria-label={collapsedSections[2] ? 'MAXIMIZAR SEÇÃO 2' : 'MINIMIZAR SEÇÃO 2'}
                    >
                      {collapsedSections[2] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>
                  </div>
                </div>

                {!collapsedSections[2] && (
                  <>
                    {/* Quadro: Solicitante do Pedido como PRIMEIRO bloco da seção */}
                    <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3">
                      <div className="flex flex-wrap items-center justify-between border-b border-[#E3EDE0] pb-2 gap-2">
                        <div className="flex items-center gap-2">
                          <UserCheck className="h-4 w-4 text-[#5B8C51]" />
                          <h3 className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                            SOLICITANTE DO PEDIDO
                          </h3>
                          {/* Ícone de pesquisa para buscar contatos do cliente */}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (!clientId) {
                                toast({
                                  title: 'SELECIONE UM CLIENTE PRIMEIRO',
                                  description:
                                    'PARA BUSCAR CONTATOS, SELECIONE O CLIENTE DA PROPOSTA NO CARD 1.',
                                  variant: 'destructive',
                                })
                                return
                              }
                              setRequesterLookupOpen(true)
                            }}
                            className="h-7 px-2 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-[11px] font-semibold flex items-center gap-1 shadow-none ml-1 uppercase"
                            title="BUSCAR CONTATOS DA EMPRESA E COMPRADORES DO CLIENTE"
                          >
                            <Search className="h-3.5 w-3.5 text-[#2070A0]" />
                            <span>BUSCAR NO CLIENTE</span>
                          </Button>
                        </div>
                        <span className="text-[10px] text-[#6E7A68] uppercase">
                          PREENCHA VIA BUSCA NO CLIENTE OU DIGITE MANUALMENTE
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <Label
                            htmlFor="req_name"
                            className="text-xs font-semibold text-[#22301E] uppercase"
                          >
                            NOME DO SOLICITANTE
                          </Label>
                          <div className="relative">
                            <Input
                              id="req_name"
                              type="text"
                              placeholder="NOME DO SOLICITANTE..."
                              value={requesterName}
                              onChange={(e) => setRequesterName(e.target.value.toUpperCase())}
                              className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs pr-8 uppercase"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!clientId) {
                                  toast({
                                    title: 'SELECIONE UM CLIENTE',
                                    description:
                                      'ESCOLHA UM CLIENTE PARA PESQUISAR SEUS CONTATOS CADASTRADOS.',
                                    variant: 'destructive',
                                  })
                                  return
                                }
                                setRequesterLookupOpen(true)
                              }}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5B8C51] hover:text-[#3F6B37] p-1 rounded transition-colors"
                              title="PESQUISAR CONTATOS DO CLIENTE"
                            >
                              <Search className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor="req_phone"
                            className="text-xs font-semibold text-[#22301E] uppercase"
                          >
                            TELEFONE
                          </Label>
                          <Input
                            id="req_phone"
                            type="text"
                            placeholder="(00) 0000-0000"
                            value={requesterPhone}
                            onChange={(e) => setRequesterPhone(e.target.value.toUpperCase())}
                            className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor="req_whatsapp"
                            className="text-xs font-semibold text-[#22301E] uppercase"
                          >
                            WHATSAPP
                          </Label>
                          <Input
                            id="req_whatsapp"
                            type="text"
                            placeholder="(00) 00000-0000"
                            value={requesterWhatsapp}
                            onChange={(e) => setRequesterWhatsapp(e.target.value.toUpperCase())}
                            className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                          />
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor="req_email"
                            className="text-xs font-semibold text-[#22301E] uppercase"
                          >
                            E-MAIL
                          </Label>
                          <Input
                            id="req_email"
                            type="email"
                            placeholder="solicitante@cliente.com"
                            value={requesterEmail}
                            onChange={(e) => setRequesterEmail(e.target.value)}
                            className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs normal-case"
                          />
                        </div>
                      </div>
                    </div>

                    {/* ABAIXO DO SOLICITANTE: VENDEDOR, ORDEM DE COMPRA Nº, NÚMERO NF E TIPO DE NF */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* VENDEDOR (ex-Responsável pela Proposta, preenchido automaticamente com o usuário logado e não editável) */}
                      <div className="md:col-span-3 space-y-1.5">
                        <Label
                          htmlFor="order_resp"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          VENDEDOR
                        </Label>
                        <Input
                          id="order_resp"
                          type="text"
                          placeholder="VENDEDOR"
                          value={orderResponsible}
                          onChange={(e) => setOrderResponsible(e.target.value.toUpperCase())}
                          className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                        />
                      </div>

                      {/* Ordem de compra nº */}
                      <div className="md:col-span-3 space-y-1.5">
                        <Label
                          htmlFor="po_number"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          ORDEM DE COMPRA Nº (OC / PC)
                        </Label>
                        <Input
                          id="po_number"
                          type="text"
                          placeholder="0000/0000"
                          value={purchaseOrderNumber}
                          onChange={(e) => setPurchaseOrderNumber(e.target.value.toUpperCase())}
                          className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                        />
                      </div>

                      {/* Número NF */}
                      <div className="md:col-span-3 space-y-1.5">
                        <Label
                          htmlFor="nf_number"
                          className="text-xs font-semibold text-[#22301E] uppercase"
                        >
                          NÚMERO NF
                        </Label>
                        <Input
                          id="nf_number"
                          type="text"
                          placeholder="0000"
                          value={invoiceNumber}
                          onChange={(e) => setInvoiceNumber(e.target.value.toUpperCase())}
                          className="h-11 rounded-xl border-[#DCE8D6] text-xs font-mono uppercase"
                        />
                      </div>

                      {/* Tipo de NF (menu suspenso com tipos relevantes de industrialização/serviço + opção em branco) */}
                      <div className="md:col-span-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-[#22301E] uppercase">
                            TIPO DE NF
                          </Label>
                          {invoiceType && (
                            <button
                              type="button"
                              onClick={() => setInvoiceType('')}
                              className="text-[10px] text-[#6E7A68] hover:text-[#C76A5A] underline uppercase"
                            >
                              LIMPAR
                            </button>
                          )}
                        </div>
                        <Select
                          value={invoiceType || '__EMPTY__'}
                          onValueChange={(val) => setInvoiceType(val === '__EMPTY__' ? '' : val)}
                        >
                          <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase">
                            <SelectValue placeholder="SELECIONE OU DEIXE EM BRANCO..." />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-[#DCE8D6]">
                            <SelectItem
                              value="__EMPTY__"
                              className="text-xs text-[#6E7A68] italic uppercase"
                            >
                              (EM BRANCO / NÃO SE APLICA)
                            </SelectItem>
                            {INVOICE_TYPES.map((t) => (
                              <SelectItem key={t} value={t} className="text-xs uppercase">
                                {t.toUpperCase()}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Quadro: Observação no corpo da nota fiscal (abaixo do Solicitante do Pedido) */}
                    <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-2">
                      <div className="flex items-center justify-between border-b border-[#E3EDE0] pb-2">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-[#5B8C51]" />
                          <h3 className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                            Observação no corpo da nota fiscal
                          </h3>
                        </div>
                        <span className="text-[10px] text-[#6E7A68]">
                          Texto que será destacado para constar nas informações complementares da NF
                        </span>
                      </div>
                      <div>
                        <Textarea
                          value={invoiceNotes}
                          onChange={(e) => setInvoiceNotes(e.target.value)}
                          placeholder="Informe os dizeres ou observações a serem impressos no corpo da nota fiscal..."
                          rows={2}
                          className="w-full min-h-[38px] max-h-[84px] resize-y rounded-xl border-[#DCE8D6] bg-white text-xs leading-relaxed placeholder:text-gray-400"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* CARD 3: PRODUTOS E SERVIÇOS */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      3. ITENS DA PROPOSTA / DETALHAMENTO DO PRODUTO
                    </h2>
                    <p className="text-xs text-[#6E7A68] uppercase">DETALHAMENTO DO PRODUTO</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[3] && proposalCardHasContent[3]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(3)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[3] ? 'MAXIMIZAR SEÇÃO 3' : 'MINIMIZAR SEÇÃO 3'}
                      aria-label={collapsedSections[3] ? 'MAXIMIZAR SEÇÃO 3' : 'MINIMIZAR SEÇÃO 3'}
                    >
                      {collapsedSections[3] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>

                    {!collapsedSections[3] && (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={toggleHideServicesList}
                          className="h-8 px-2.5 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[11px] font-bold text-[#2070A0] inline-flex items-center gap-1.5 shadow-2xs"
                          title="Recolhe ou expande os blocos de composição de valores de todos os itens"
                        >
                          {hideServicesList ? (
                            <>
                              <Eye className="h-3.5 w-3.5 text-[#2070A0]" />
                              <span>EXIBIR VALORES</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-[#6E7A68]" />
                              <span>OCULTAR VALORES</span>
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setPrintServiceValues((prev) => !prev)}
                          className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors shadow-2xs ${
                            printServiceValues
                              ? 'bg-[#EFF6FA] border-[#A5CBE3] text-[#2070A0]'
                              : 'border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#6E7A68]'
                          }`}
                          title="Quando ativo, imprime cada tipo de serviço discriminado com seu respectivo valor na proposta impressa"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>
                            {printServiceValues ? 'IMPRIMIR VALORES: SIM' : 'IMPRIMIR VALORES: NÃO'}
                          </span>
                        </Button>

                        <Button
                          type="button"
                          onClick={handleAddItem}
                          className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Plus className="h-4 w-4" />+ Inserir Item
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {!collapsedSections[3] && (
                  <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr
                            className="border-b border-[#1B5E86] font-bold uppercase tracking-wider text-[11px]"
                            style={{ backgroundColor: '#2070A0', color: '#FFFFFF' }}
                          >
                            <th
                              className="py-3.5 px-3 w-12 text-center"
                              style={{ color: '#FFFFFF' }}
                            >
                              ITEM
                            </th>
                            <th
                              className="py-3.5 px-2 w-10 text-center"
                              title="VINCULAR ITEM"
                              aria-label="VINCULAR ITEM"
                            ></th>
                            <th className="py-3.5 px-4 w-[36%]" style={{ color: '#FFFFFF' }}>
                              DESCRIÇÃO DO ITEM / SERVIÇO
                            </th>
                            <th
                              className="py-3.5 px-3 w-36 text-center"
                              style={{ color: '#FFFFFF' }}
                            >
                              CÓDIGO
                            </th>
                            <th
                              className="py-3.5 px-3 w-[13%] text-center"
                              style={{ color: '#FFFFFF' }}
                            >
                              QUANTIDADE
                            </th>
                            <th
                              className="py-3.5 px-3 w-[15%] text-right"
                              style={{ color: '#FFFFFF' }}
                            >
                              VALOR UNITÁRIO
                            </th>
                            <th
                              className="py-3.5 px-3 w-[15%] text-right"
                              style={{ color: '#FFFFFF' }}
                            >
                              SUBTOTAL
                            </th>
                            <th className="py-3.5 px-3 w-12 text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F5EE]">
                          {items.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-8 text-center text-[#6E7A68]">
                                Nenhum item inserido. Clique em "+ Inserir Item" para adicionar
                                peças ou serviços.
                              </td>
                            </tr>
                          ) : (
                            items.map((item, index) => {
                              const itemServices = Array.isArray(item.serviceTypes)
                                ? item.serviceTypes
                                : []

                              const comp = itemsCostComposition[index] || {
                                materialValue: 0,
                                serviceValues: {},
                                serviceQuantities: {},
                              }
                              const svcVals = comp.serviceValues || {}
                              const svcQtys = comp.serviceQuantities || {}
                              const itemSvcTotal = itemServices.reduce((acc, sName) => {
                                const unitVal = Number(svcVals[sName]) || 0
                                const qty = Number(svcQtys[sName]) > 0 ? Number(svcQtys[sName]) : 1
                                return acc + unitVal * qty
                              }, 0)
                              const itemUnitPrice = Number(item.unitPrice) || 0
                              const derivedItemMat = Math.max(
                                0,
                                Math.round((itemUnitPrice - itemSvcTotal) * 100) / 100,
                              )
                              const isManualMat =
                                comp.materialValue !== undefined &&
                                comp.materialValue !== null &&
                                !isNaN(Number(comp.materialValue))
                              const currentEffectiveMat = isManualMat
                                ? Number(comp.materialValue)
                                : derivedItemMat
                              const itemTotalCalculated =
                                Math.round((currentEffectiveMat + itemSvcTotal) * 100) / 100
                              const isItemExpanded =
                                expandedItems[index] !== undefined
                                  ? Boolean(expandedItems[index])
                                  : index === 0 || !hideServicesList

                              const ITEM_BADGE_PALETTES = [
                                {
                                  bg: 'bg-[#E8F5E9] hover:bg-[#D6EED8]',
                                  text: 'text-[#2E7D32]',
                                  border: 'border-[#A5D6A7]',
                                },
                                {
                                  bg: 'bg-[#EFF5FC] hover:bg-[#DCE9F9]',
                                  text: 'text-[#1D4ED8]',
                                  border: 'border-[#BFDBFE]',
                                },
                                {
                                  bg: 'bg-[#FFFBEB] hover:bg-[#FEF3C7]',
                                  text: 'text-[#B45309]',
                                  border: 'border-[#FDE68A]',
                                },
                                {
                                  bg: 'bg-[#FAF5FF] hover:bg-[#F3E8FF]',
                                  text: 'text-[#7E22CE]',
                                  border: 'border-[#E9D5FF]',
                                },
                                {
                                  bg: 'bg-[#F0FDFA] hover:bg-[#CCFBF1]',
                                  text: 'text-[#0F766E]',
                                  border: 'border-[#99F6E4]',
                                },
                                {
                                  bg: 'bg-[#FFF1F2] hover:bg-[#FFE4E6]',
                                  text: 'text-[#BE123C]',
                                  border: 'border-[#FECDD3]',
                                },
                                {
                                  bg: 'bg-[#F0FDF4] hover:bg-[#DCFCE7]',
                                  text: 'text-[#15803D]',
                                  border: 'border-[#BBF7D0]',
                                },
                                {
                                  bg: 'bg-[#ECFEFF] hover:bg-[#CFFAFE]',
                                  text: 'text-[#0E7490]',
                                  border: 'border-[#A5F3FC]',
                                },
                              ]
                              const badgeStyle =
                                ITEM_BADGE_PALETTES[index % ITEM_BADGE_PALETTES.length]

                              return (
                                <React.Fragment key={index}>
                                  <tr className="hover:bg-[#FAFCF9] transition-colors align-top">
                                    <td className="py-3 px-3 text-center font-mono font-bold text-xs text-[#556350]">
                                      {formatZeroPad(index + 1, 2)}
                                    </td>

                                    <td className="py-3 px-1 text-center">
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <button
                                            type="button"
                                            className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors border shadow-2xs mx-auto ${
                                              item.itemId
                                                ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7] hover:bg-[#D6EED8]'
                                                : 'bg-white text-[#5B8C51] border-[#DCE8D6] hover:bg-[#F4F8F2]'
                                            }`}
                                            title="VINCULAR ITEM"
                                            aria-label="VINCULAR ITEM"
                                          >
                                            <Link2 className="h-3.5 w-3.5" />
                                          </button>
                                        </PopoverTrigger>
                                        <PopoverContent
                                          className="w-[min(92vw,420px)] p-3 rounded-2xl border-[#DCE8D6] shadow-xl z-50 bg-white"
                                          align="start"
                                        >
                                          <div className="px-1 py-1 border-b border-[#EDF4E9] mb-2.5 flex items-center justify-between">
                                            <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider flex items-center gap-1.5">
                                              <Link2 className="h-3.5 w-3.5 text-[#5B8C51]" />
                                              VINCULAR ITEM DO ESTOQUE
                                            </span>
                                            {item.itemId && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleUpdateItem(index, 'itemId', '')
                                                }
                                                className="text-[10px] text-[#C76A5A] hover:underline uppercase font-semibold"
                                              >
                                                DESVINCULAR
                                              </button>
                                            )}
                                          </div>
                                          <div className="space-y-2">
                                            <Label className="text-[11px] font-semibold text-[#556350] uppercase">
                                              SELECIONAR ITEM CADASTRADO NO ESTOQUE:
                                            </Label>
                                            <select
                                              value={item.itemId || ''}
                                              onChange={(e) =>
                                                handleUpdateItem(index, 'itemId', e.target.value)
                                              }
                                              className="w-full h-10 rounded-xl border border-[#DCE8D6] bg-white text-xs px-3 text-[#22301E] focus:outline-none focus:border-[#5B8C51] font-medium uppercase"
                                            >
                                              <option value="">SELECIONE UM ITEM...</option>
                                              {catalogItems.map((ci) => (
                                                <option key={ci.id} value={ci.id}>
                                                  {ci.name} ({ci.unit}) -{' '}
                                                  {formatCurrencyBRL(ci.price)}
                                                </option>
                                              ))}
                                            </select>
                                            {item.itemId && (
                                              <p className="text-[10px] text-[#2E7D32] font-semibold uppercase">
                                                ✓ ITEM VINCULADO AO CADASTRO DO ESTOQUE
                                              </p>
                                            )}
                                          </div>
                                        </PopoverContent>
                                      </Popover>
                                    </td>

                                    <td className="py-3 px-4">
                                      <div className="space-y-2">
                                        <Input
                                          type="text"
                                          placeholder="Nome/identificação do item ou serviço..."
                                          value={item.name}
                                          onChange={(e) =>
                                            handleUpdateItem(index, 'name', e.target.value)
                                          }
                                          className="h-10 rounded-xl border-[#DCE8D6] text-xs bg-white font-medium"
                                        />

                                        {/* Resumo/tags dos tipos de serviço vinculados ao item (3 por linha) */}
                                        <div className="space-y-1.5 pt-0.5">
                                          <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-semibold text-[#556350] uppercase shrink-0">
                                              SERVIÇOS:
                                            </span>
                                            {itemServices.length === 0 && (
                                              <span className="text-[11px] text-gray-400 italic uppercase">
                                                NENHUM TIPO SELECIONADO (CLIQUE NO ÍCONE DE TAG NA
                                                COLUNA À DIREITA)
                                              </span>
                                            )}
                                          </div>
                                          {itemServices.length > 0 && (
                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                              {itemServices.map((svcName) => {
                                                // [0.0.1088] Tag FORA DOS PARÂMETROS: não existe no
                                                // cadastro → ganha Editar/Excluir ao lado (nada é
                                                // gravado no cadastro de Tipos de Serviço).
                                                const isFreeTag = isFreeServiceTagName(svcName)
                                                const isEditingThis =
                                                  editingFreeTag?.itemIndex === index &&
                                                  editingFreeTag?.tagName === svcName

                                                if (isEditingThis) {
                                                  return (
                                                    <div
                                                      key={`edit-${svcName}`}
                                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#EFF5FC] text-[#1D4ED8] border border-[#2070A0] text-[11px]"
                                                    >
                                                      <Pencil className="h-2.5 w-2.5 shrink-0" />
                                                      <input
                                                        type="text"
                                                        autoFocus
                                                        value={editingFreeTagValue}
                                                        onChange={(e) =>
                                                          setEditingFreeTagValue(e.target.value)
                                                        }
                                                        onKeyDown={(e) => {
                                                          if (e.key === 'Enter') {
                                                            e.preventDefault()
                                                            handleRenameFreeServiceType(
                                                              index,
                                                              svcName,
                                                              editingFreeTagValue,
                                                            )
                                                            setEditingFreeTag(null)
                                                          } else if (e.key === 'Escape') {
                                                            e.preventDefault()
                                                            setEditingFreeTag(null)
                                                          }
                                                        }}
                                                        className="min-w-0 flex-1 bg-transparent text-[11px] font-medium uppercase text-[#1D4ED8] outline-none"
                                                        aria-label={`Editar nome do serviço ${svcName}`}
                                                      />
                                                      <button
                                                        type="button"
                                                        onClick={() => {
                                                          handleRenameFreeServiceType(
                                                            index,
                                                            svcName,
                                                            editingFreeTagValue,
                                                          )
                                                          setEditingFreeTag(null)
                                                        }}
                                                        className="p-0.5 rounded hover:bg-[#DBEAFE] text-[#2E7D32]"
                                                        title="Salvar novo nome"
                                                        aria-label="Salvar novo nome do serviço"
                                                      >
                                                        <Check className="h-3 w-3" />
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() => setEditingFreeTag(null)}
                                                        className="p-0.5 rounded hover:bg-[#DBEAFE] text-[#C76A5A]"
                                                        title="Cancelar edição"
                                                        aria-label="Cancelar edição do nome do serviço"
                                                      >
                                                        <X className="h-3 w-3" />
                                                      </button>
                                                    </div>
                                                  )
                                                }

                                                return (
                                                  <span
                                                    key={svcName}
                                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#EDF4E9] text-[#2E7D32] border border-[#C5DEC0] text-[11px] font-medium truncate uppercase"
                                                    title={svcName}
                                                  >
                                                    <Tag className="h-2.5 w-2.5 text-[#5B8C51] shrink-0" />
                                                    <span className="truncate">{svcName}</span>
                                                    {isFreeTag && !effectiveReadOnly && (
                                                      <>
                                                        <button
                                                          type="button"
                                                          onClick={() => {
                                                            setEditingFreeTag({
                                                              itemIndex: index,
                                                              tagName: svcName,
                                                            })
                                                            setEditingFreeTagValue(svcName)
                                                          }}
                                                          className="shrink-0 p-0.5 rounded text-[#2070A0] hover:bg-[#D8EAF6] transition-colors"
                                                          title={`Editar serviço "${svcName}" (fora dos parâmetros — só nesta PS)`}
                                                          aria-label={`Editar serviço ${svcName}`}
                                                        >
                                                          <Pencil className="h-3 w-3" />
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={() =>
                                                            handleRemoveFreeServiceType(
                                                              index,
                                                              svcName,
                                                            )
                                                          }
                                                          className="shrink-0 p-0.5 rounded text-[#C76A5A] hover:bg-[#FBEAE7] transition-colors"
                                                          title={`Excluir serviço "${svcName}" desta PS`}
                                                          aria-label={`Excluir serviço ${svcName}`}
                                                        >
                                                          <X className="h-3 w-3" />
                                                        </button>
                                                      </>
                                                    )}
                                                  </span>
                                                )
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </td>

                                    {/* Campo Código */}
                                    <td className="py-3 px-2.5">
                                      <Input
                                        type="text"
                                        maxLength={15}
                                        placeholder="Ex: COD-01"
                                        value={item.code || ''}
                                        onChange={(e) =>
                                          handleUpdateItem(index, 'code', e.target.value)
                                        }
                                        className="h-10 min-w-[130px] w-full max-w-[170px] mx-auto rounded-xl border-[#DCE8D6] text-xs bg-white font-mono text-center"
                                        title="Código do produto ou serviço (máx. 15 caracteres)"
                                      />
                                    </td>

                                    <td className="py-3 px-3">
                                      <Input
                                        type="number"
                                        step="any"
                                        min="0"
                                        placeholder="0"
                                        value={item.quantity}
                                        onChange={(e) =>
                                          handleUpdateItem(index, 'quantity', e.target.value)
                                        }
                                        className="h-10 rounded-xl border-[#DCE8D6] text-xs text-center bg-white font-mono"
                                      />
                                    </td>

                                    <td className="py-3 px-3 text-right">
                                      <div className="space-y-0.5">
                                        <Input
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="0,00"
                                          value={
                                            focusedUnitPriceIndex === index
                                              ? (rawUnitPriceInputs[index] ??
                                                (item.unitPriceBase !== undefined
                                                  ? String(item.unitPriceBase)
                                                  : item.unitPrice
                                                    ? String(item.unitPrice)
                                                    : ''))
                                              : item.unitPrice
                                                ? formatCurrencyValue(item.unitPrice)
                                                : ''
                                          }
                                          onFocus={() => {
                                            setFocusedUnitPriceIndex(index)
                                            const currentBase =
                                              item.unitPriceBase !== undefined &&
                                              item.unitPriceBase !== null
                                                ? item.unitPriceBase
                                                : item.unitPrice
                                            setRawUnitPriceInputs((prev) => ({
                                              ...prev,
                                              [index]:
                                                currentBase !== undefined && currentBase !== null
                                                  ? String(currentBase).replace('.', ',')
                                                  : '',
                                            }))
                                          }}
                                          onChange={(e) => {
                                            const val = e.target.value
                                            setRawUnitPriceInputs((prev) => ({
                                              ...prev,
                                              [index]: val,
                                            }))
                                            const parsed = parseCurrencyInput(val)
                                            handleUpdateItem(index, 'unitPrice', parsed)
                                          }}
                                          onBlur={(e) => {
                                            setFocusedUnitPriceIndex(null)
                                            const parsed = parseCurrencyInput(e.target.value)
                                            handleUpdateItem(index, 'unitPrice', parsed)
                                            setRawUnitPriceInputs((prev) => {
                                              const copy = { ...prev }
                                              delete copy[index]
                                              return copy
                                            })
                                          }}
                                          className="h-10 rounded-xl border-[#DCE8D6] text-xs text-right bg-white font-mono"
                                        />
                                        {Boolean(
                                          item.freteRateadoUnitario &&
                                          item.freteRateadoUnitario > 0,
                                        ) && (
                                          <div
                                            className="text-[10px] text-[#2E7D32] font-semibold text-right leading-tight whitespace-nowrap"
                                            title={`BASE: ${formatCurrencyBRL(item.unitPriceBase ?? item.unitPrice)} + FRETE RATEADO: ${formatCurrencyBRL(item.freteRateadoUnitario)}`}
                                          >
                                            + {formatCurrencyBRL(item.freteRateadoUnitario)} FRETE
                                          </div>
                                        )}
                                      </div>
                                    </td>

                                    <td className="py-3 px-3 text-right font-bold text-[#22301E] font-mono whitespace-nowrap text-sm">
                                      {formatCurrencyBRL(item.subtotal)}
                                    </td>

                                    <td className="py-3 px-3 text-center">
                                      <div className="flex flex-col items-center justify-between gap-1.5 h-full pt-1">
                                        {/* Botão de excluir item */}
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveItem(index)}
                                          className="h-7 w-7 rounded-lg flex items-center justify-center text-[#C76A5A] hover:bg-[#FDF0EE] transition-colors"
                                          title="Remover linha"
                                        >
                                          <X className="h-4 w-4" />
                                        </button>

                                        {/* Botão com ícone Copy para duplicar o item */}
                                        <button
                                          type="button"
                                          onClick={() => handleDuplicateItem(index)}
                                          className="h-7 w-7 rounded-lg flex items-center justify-center text-[#2070A0] hover:bg-[#EFF6FA] transition-colors border border-[#A5CBE3] shadow-2xs"
                                          title="Duplicar este item (cópia logo abaixo)"
                                        >
                                          <Copy className="h-3.5 w-3.5" />
                                        </button>

                                        {/* Popover de Tipo de Serviço: apenas ícone no canto abaixo de duplicar */}
                                        <Popover>
                                          <PopoverTrigger asChild>
                                            <button
                                              type="button"
                                              className={`h-7 w-7 rounded-lg flex items-center justify-center transition-colors border shadow-2xs ${
                                                itemServices.length > 0
                                                  ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#A5D6A7] hover:bg-[#D6EED8]'
                                                  : 'bg-white text-[#5B8C51] border-[#DCE8D6] hover:bg-[#F4F8F2]'
                                              }`}
                                              title={`Tipo de Serviço (${itemServices.length} selecionado${itemServices.length === 1 ? '' : 's'})`}
                                            >
                                              <Tag className="h-3.5 w-3.5" />
                                            </button>
                                          </PopoverTrigger>
                                          <PopoverContent
                                            className="w-[min(96vw,780px)] p-3 rounded-2xl border-[#DCE8D6] shadow-xl max-h-96 overflow-y-auto overflow-x-auto z-50 bg-white"
                                            align="end"
                                          >
                                            <div className="px-2 py-1.5 border-b border-[#EDF4E9] mb-2 flex items-center justify-between gap-4">
                                              <span className="text-[11px] font-bold text-[#22301E] uppercase tracking-wider flex items-center gap-1.5">
                                                <Tag className="h-3.5 w-3.5 text-[#5B8C51]" />
                                                Tipos de Serviço (até 4 por linha)
                                              </span>
                                              <Link
                                                to="/tipos-producao"
                                                target="_blank"
                                                className="text-[10px] text-[#3F6B37] hover:underline"
                                              >
                                                Gerenciar
                                              </Link>
                                            </div>

                                            {/* Campo de pesquisa dentro do card com ícone de lupa */}
                                            <div className="mb-2.5 px-0.5">
                                              <div className="relative">
                                                <Search className="h-3.5 w-3.5 text-[#6E7A68] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                <Input
                                                  type="text"
                                                  placeholder="Buscar tipo de serviço..."
                                                  value={serviceTypeSearchTerms[index] || ''}
                                                  onChange={(e) =>
                                                    setServiceTypeSearchTerms((prev) => ({
                                                      ...prev,
                                                      [index]: e.target.value,
                                                    }))
                                                  }
                                                  className="h-8 pl-8 pr-7 text-xs rounded-lg border-[#DCE8D6] bg-[#FCFDFC] focus:bg-white"
                                                />
                                                {serviceTypeSearchTerms[index] && (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setServiceTypeSearchTerms((prev) => ({
                                                        ...prev,
                                                        [index]: '',
                                                      }))
                                                    }
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5"
                                                  >
                                                    <X className="h-3 w-3" />
                                                  </button>
                                                )}
                                              </div>
                                            </div>

                                            {/* [0.0.1065] INCLUSÃO FORA DOS PARÂMETROS: serviço digitado
                                                livremente entra como tag do item e fica gravado SOMENTE
                                                nesta PS — nunca no cadastro de Tipos de Serviço. */}
                                            <div className="mb-2.5 px-0.5">
                                              <div className="flex items-center gap-2">
                                                <Input
                                                  type="text"
                                                  placeholder="Serviço fora dos parâmetros? Digite o nome..."
                                                  value={serviceTypeFreeInputs[index] || ''}
                                                  onChange={(e) =>
                                                    setServiceTypeFreeInputs((prev) => ({
                                                      ...prev,
                                                      [index]: e.target.value,
                                                    }))
                                                  }
                                                  onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                      e.preventDefault()
                                                      handleAddFreeServiceType(index)
                                                    }
                                                  }}
                                                  className="h-8 flex-1 text-xs rounded-lg border-[#DCE8D6] bg-[#FCFDFC] focus:bg-white"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() => handleAddFreeServiceType(index)}
                                                  className="h-8 px-3 shrink-0 rounded-lg bg-[#2070A0] text-white text-[11px] font-semibold uppercase tracking-wide hover:bg-[#1A5C84] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2070A0]"
                                                  title="Incluir serviço fora dos parâmetros nesta PS"
                                                >
                                                  Incluir
                                                </button>
                                              </div>
                                              <p className="mt-1 text-[10px] text-[#6E7A68]">
                                                Grava somente nesta PS — não altera o cadastro de
                                                Tipos de Serviço.
                                              </p>
                                            </div>

                                            {(() => {
                                              const term = (serviceTypeSearchTerms[index] || '')
                                                .trim()
                                                .toLowerCase()
                                              const filteredTypes =
                                                availableServiceTypeNames.filter(
                                                  (s) => !term || s.toLowerCase().includes(term),
                                                )

                                              if (filteredTypes.length === 0) {
                                                return (
                                                  <div className="py-6 px-3 text-center text-xs text-[#6E7A68] bg-[#F8FAF7] rounded-xl border border-dashed border-[#DCE8D6]">
                                                    Nenhum serviço encontrado para "
                                                    {serviceTypeSearchTerms[index]}".
                                                  </div>
                                                )
                                              }

                                              return (
                                                <div className="min-w-[620px] grid grid-cols-4 gap-1.5">
                                                  {filteredTypes.map((svcName) => {
                                                    const currentItemTypes = Array.isArray(
                                                      item.serviceTypes,
                                                    )
                                                      ? item.serviceTypes
                                                      : []
                                                    const descTypes = currentItemTypes.map((s) =>
                                                      s.trim().toLowerCase(),
                                                    )
                                                    const isChecked = descTypes.includes(
                                                      svcName.trim().toLowerCase(),
                                                    )
                                                    return (
                                                      <label
                                                        key={svcName}
                                                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors border select-none ${
                                                          isChecked
                                                            ? 'bg-[#E8F5E9] border-[#A5D6A7] text-[#2E7D32] font-semibold'
                                                            : 'bg-[#FCFDFC] border-[#E3EDE0] hover:bg-[#F4F8F2] text-[#22301E]'
                                                        }`}
                                                      >
                                                        <Checkbox
                                                          checked={isChecked}
                                                          onCheckedChange={() =>
                                                            handleToggleItemServiceType(
                                                              index,
                                                              svcName,
                                                            )
                                                          }
                                                          className="data-[state=checked]:bg-[#2070A0] data-[state=checked]:border-[#2070A0] shrink-0"
                                                        />
                                                        <span
                                                          className="truncate text-[11px] whitespace-nowrap"
                                                          title={svcName}
                                                        >
                                                          {svcName}
                                                        </span>
                                                      </label>
                                                    )
                                                  })}
                                                </div>
                                              )
                                            })()}
                                          </PopoverContent>
                                        </Popover>
                                      </div>
                                    </td>
                                  </tr>

                                  {/* LINHA DE COMPOSIÇÃO DE VALORES (3.1) LOGO ABAIXO DA DESCRIÇÃO/SERVIÇOS DESTE ITEM */}
                                  <tr className="bg-[#FAFDF9]/70">
                                    <td
                                      colSpan={8}
                                      className="p-2 sm:p-3 border-b border-[#DCE8D6]"
                                    >
                                      <div className="rounded-xl border border-[#DCE8D6] bg-white p-3 space-y-2 transition-colors hover:border-[#8FB887] shadow-2xs">
                                        {/* Cabeçalho do agrupamento: 1ª linha sempre visível (item + descrição) */}
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-[#EDF4E9]">
                                          <div className="flex items-center gap-2 min-w-0 flex-1">
                                            <button
                                              type="button"
                                              onClick={() => toggleItemExpansion(index)}
                                              className={`font-mono font-bold text-[11px] ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border} border px-2.5 py-0.5 rounded-md shrink-0 shadow-2xs inline-flex items-center gap-1 cursor-pointer transition-colors`}
                                              title={
                                                isItemExpanded
                                                  ? 'Recolher composição'
                                                  : 'Expandir composição'
                                              }
                                            >
                                              <span>Item {formatZeroPad(index + 1, 2)}</span>
                                              <span className="text-[9px]">
                                                {isItemExpanded ? '▲' : '▼'}
                                              </span>
                                            </button>{' '}
                                            <span
                                              className="font-bold text-xs text-[#1E293B] truncate"
                                              title={item.name || 'Sem nome'}
                                            >
                                              {item.name || (
                                                <span className="italic text-gray-400 font-normal">
                                                  Item sem nome definido
                                                </span>
                                              )}
                                            </span>
                                          </div>

                                          <div className="flex flex-wrap items-center gap-2 text-xs shrink-0 font-mono">
                                            {/* Total geral da composição deste item na linha do cabeçalho (visível quando expandido) */}
                                            {isItemExpanded && (
                                              <div className="inline-flex items-center gap-1 text-[11px] bg-[#F4F8F2] px-2.5 py-1 rounded-lg border border-[#DCE8D6] text-[#22301E]">
                                                <span>Serviços</span>
                                                <strong className="font-bold text-[#1E293B]">
                                                  {formatCurrencyBRL(itemSvcTotal)}
                                                </strong>
                                                <span className="text-[#64748B]">
                                                  (
                                                  {isManualMat
                                                    ? 'Material digitado '
                                                    : 'Material automático '}
                                                  {formatCurrencyBRL(currentEffectiveMat)})
                                                </span>
                                                <span className="text-[#64748B]">=</span>
                                                <span className="font-semibold text-[#22301E]">
                                                  Total Unit.
                                                </span>
                                                <strong className="font-extrabold text-[#2E7D32]">
                                                  {formatCurrencyBRL(itemTotalCalculated)}
                                                </strong>
                                              </div>
                                            )}

                                            <button
                                              type="button"
                                              onClick={() => toggleItemExpansion(index)}
                                              className="text-[11px] font-semibold text-[#2070A0] hover:underline cursor-pointer"
                                            >
                                              {isItemExpanded
                                                ? 'Ocultar Valores'
                                                : 'Exibir Valores'}
                                            </button>
                                            <span className="text-[10px] text-[#64748B]">
                                              Valor Unitário:
                                            </span>
                                            <span className="font-bold text-[#0F172A] bg-[#F1F5F9] px-2 py-0.5 rounded border border-[#E2E8F0]">
                                              {formatCurrencyBRL(itemUnitPrice)}
                                            </span>
                                          </div>
                                        </div>

                                        {/* Bloco MATERIAL do Item (editável com digitação, prevalece sobre cálculo automático) */}
                                        {isItemExpanded && (
                                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6]">
                                            <div className="flex items-center gap-2">
                                              <span className="w-2 h-2 rounded-full bg-[#64748B] shrink-0" />
                                              <span className="font-bold text-[11px] uppercase tracking-wide text-[#334155]">
                                                MATERIAL
                                              </span>
                                              <span className="text-[10px] text-[#64748B] uppercase">
                                                {comp.materialValue !== undefined &&
                                                comp.materialValue !== null &&
                                                !isNaN(Number(comp.materialValue))
                                                  ? '(VALOR DIGITADO MANUALMENTE — PREVALECE NA COMPOSIÇÃO; LIMPE PARA VOLTAR AO CÁLCULO AUTOMÁTICO)'
                                                  : '(CÁLCULO AUTOMÁTICO: VALOR UNITÁRIO − SERVIÇOS; DIGITE PARA DEFINIR MANUALMENTE)'}
                                              </span>
                                            </div>
                                            <div className="flex items-center gap-2 sm:w-56 justify-end">
                                              <span className="text-xs font-semibold text-[#64748B]">
                                                R$
                                              </span>
                                              <Input
                                                type="text"
                                                inputMode="decimal"
                                                placeholder="0,00"
                                                value={
                                                  focusedMaterialIndex === index
                                                    ? (rawMaterialInputs[index] ??
                                                      (comp.materialValue !== undefined &&
                                                      comp.materialValue !== null
                                                        ? String(comp.materialValue).replace(
                                                            '.',
                                                            ',',
                                                          )
                                                        : derivedItemMat > 0
                                                          ? String(derivedItemMat).replace('.', ',')
                                                          : ''))
                                                    : comp.materialValue !== undefined &&
                                                        comp.materialValue !== null
                                                      ? formatCurrencyValue(
                                                          Number(comp.materialValue),
                                                        )
                                                      : derivedItemMat > 0
                                                        ? formatCurrencyValue(derivedItemMat)
                                                        : ''
                                                }
                                                onFocus={() => {
                                                  setFocusedMaterialIndex(index)
                                                  const currentVal =
                                                    comp.materialValue !== undefined &&
                                                    comp.materialValue !== null
                                                      ? comp.materialValue
                                                      : derivedItemMat > 0
                                                        ? derivedItemMat
                                                        : undefined
                                                  setRawMaterialInputs((prev) => ({
                                                    ...prev,
                                                    [index]:
                                                      currentVal !== undefined
                                                        ? String(currentVal).replace('.', ',')
                                                        : '',
                                                  }))
                                                }}
                                                onChange={(e) => {
                                                  const valStr = e.target.value
                                                  setRawMaterialInputs((prev) => ({
                                                    ...prev,
                                                    [index]: valStr,
                                                  }))
                                                  if (!valStr.trim()) {
                                                    handleUpdateItemMaterial(index, undefined)
                                                  } else {
                                                    const parsed = parseCurrencyInput(valStr)
                                                    handleUpdateItemMaterial(index, parsed)
                                                  }
                                                }}
                                                onBlur={(e) => {
                                                  setFocusedMaterialIndex(null)
                                                  const valStr = e.target.value.trim()
                                                  if (!valStr) {
                                                    handleUpdateItemMaterial(index, undefined)
                                                  } else {
                                                    const parsed = parseCurrencyInput(valStr)
                                                    handleUpdateItemMaterial(index, parsed)
                                                  }
                                                  setRawMaterialInputs((prev) => {
                                                    const copy = { ...prev }
                                                    delete copy[index]
                                                    return copy
                                                  })
                                                }}
                                                className="h-8 px-3 rounded-lg border-[#DCE8D6] text-xs font-mono font-bold text-right bg-white text-[#1E293B] min-w-[130px] focus:bg-white"
                                                title="Digite o valor do material (ex: 1500 ou 1500,50). Se deixar vazio, volta ao cálculo automático."
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {/* Lista de Serviços do Item com Quantidade e Valor Unitário (sem 'sub:') */}
                                        {isItemExpanded && (
                                          <div className="space-y-1.5 pl-1 sm:pl-2">
                                            {itemServices.length === 0 ? (
                                              <div className="py-1.5 px-2.5 rounded-lg bg-white border border-dashed border-[#CBD5E1] text-[11px] text-[#64748B]">
                                                Nenhum tipo de serviço associado a este item. Clique
                                                no ícone de tag na linha acima para vincular
                                                serviços.
                                              </div>
                                            ) : (
                                              itemServices.map((svcName) => {
                                                const curVal =
                                                  Number(comp.serviceValues?.[svcName]) || 0
                                                const curQty =
                                                  Number(comp.serviceQuantities?.[svcName]) > 0
                                                    ? Number(comp.serviceQuantities?.[svcName])
                                                    : 1

                                                return (
                                                  <div
                                                    key={svcName}
                                                    className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-1.5 px-2.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] transition-colors"
                                                  >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                      <span className="w-1.5 h-1.5 rounded-full bg-[#64748B] shrink-0" />
                                                      <span
                                                        className="font-semibold text-xs text-[#334155] truncate"
                                                        title={svcName}
                                                      >
                                                        {svcName}
                                                      </span>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                      {/* Quantidade do serviço (padrão 1, editável) */}
                                                      <div className="flex items-center gap-1">
                                                        <span className="text-[10px] font-semibold text-[#64748B]">
                                                          Qtd:
                                                        </span>
                                                        <Input
                                                          type="number"
                                                          min="1"
                                                          step="1"
                                                          value={curQty}
                                                          onChange={(e) => {
                                                            const q = parseInt(e.target.value, 10)
                                                            handleUpdateItemServiceQuantity(
                                                              index,
                                                              svcName,
                                                              isNaN(q) ? 1 : Math.max(1, q),
                                                            )
                                                          }}
                                                          className="h-8 w-16 rounded-lg border-[#CBD5E1] text-xs font-mono font-semibold text-center bg-white focus:bg-white text-[#1E293B]"
                                                          title="Quantidade de repetições deste serviço no item (padrão 1)"
                                                        />
                                                      </div>

                                                      {/* Valor unitário do serviço */}
                                                      <div className="flex items-center gap-1">
                                                        <span className="text-[10px] font-semibold text-[#64748B]">
                                                          Valor:
                                                        </span>
                                                        <div className="flex items-center gap-1 sm:w-36">
                                                          <span className="text-xs font-semibold text-[#64748B]">
                                                            R$
                                                          </span>
                                                          <Input
                                                            type="text"
                                                            inputMode="decimal"
                                                            placeholder="0,00"
                                                            defaultValue={formatCurrencyValue(
                                                              curVal,
                                                            )}
                                                            key={`svc-${index}-${svcName}`}
                                                            onBlur={(e) => {
                                                              const val = parseCurrencyInput(
                                                                e.target.value,
                                                              )
                                                              handleUpdateItemService(
                                                                index,
                                                                svcName,
                                                                val,
                                                              )
                                                              e.target.value =
                                                                formatCurrencyValue(val)
                                                            }}
                                                            className="h-8 rounded-lg border-[#CBD5E1] text-xs font-mono font-semibold text-right bg-white focus:bg-white text-[#1E293B]"
                                                          />
                                                        </div>
                                                      </div>
                                                    </div>
                                                  </div>
                                                )
                                              })
                                            )}
                                          </div>
                                        )}

                                        {/* Bloco TOTAL DO SERVIÇO (exibindo somatório dos serviços e material) */}
                                        {isItemExpanded && (
                                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 p-2 rounded-lg bg-[#F8FAF7] border border-[#DCE8D6] text-xs">
                                            <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                                              <span>
                                                Item {formatZeroPad(index + 1, 2)} — Serviços:{' '}
                                                <strong className="text-[#1E293B]">
                                                  {formatCurrencyBRL(itemSvcTotal)}
                                                </strong>
                                                {currentEffectiveMat > 0 && (
                                                  <span className="text-[#64748B]">
                                                    {' '}
                                                    (
                                                    {isManualMat
                                                      ? 'Material digitado: '
                                                      : 'Material automático: '}
                                                    <strong className="text-[#475569]">
                                                      {formatCurrencyBRL(currentEffectiveMat)}
                                                    </strong>
                                                    )
                                                  </span>
                                                )}
                                              </span>
                                            </div>
                                            <div className="font-mono font-extrabold text-xs text-[#0F172A]">
                                              Total do Serviço:{' '}
                                              <span className="font-black text-[#0F172A] text-sm">
                                                {formatCurrencyBRL(itemTotalCalculated)}
                                              </span>
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                </React.Fragment>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* [0.0.1283] CARD 3.5: OBSERVAÇÕES CLIENTE (entre Itens e Transporte/Frete) */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      3.5. OBSERVAÇÕES CLIENTE
                    </h2>
                    <p className="text-xs text-[#6E7A68] uppercase">
                      OBSERVAÇÕES E INSTRUÇÕES INFORMADAS PELO CLIENTE
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={printClientObservations}
                      onChange={(e) => setPrintClientObservations(e.target.checked)}
                      disabled={effectiveReadOnly}
                      className="h-4 w-4 accent-[#2070A0]"
                    />
                    <span className="text-[11px] font-bold text-[#2070A0] uppercase whitespace-nowrap">
                      SAIR NA IMPRESSÃO
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[35] && proposalCardHasContent[35]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(35)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[35] ? 'MAXIMIZAR SEÇÃO 3.5' : 'MINIMIZAR SEÇÃO 3.5'}
                      aria-label={
                        collapsedSections[35] ? 'MAXIMIZAR SEÇÃO 3.5' : 'MINIMIZAR SEÇÃO 3.5'
                      }
                    >
                      {collapsedSections[35] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>
                  </div>
                </div>

                {!collapsedSections[35] && (
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="prop_client_observations"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      OBSERVAÇÕES DO CLIENTE
                    </Label>
                    <Textarea
                      id="prop_client_observations"
                      rows={3}
                      maxLength={20000}
                      placeholder="Observações e instruções informadas pelo cliente para esta proposta..."
                      value={clientObservations}
                      onChange={(e) => setClientObservations(e.target.value)}
                      className="rounded-xl border-[#DCE8D6] text-xs"
                      readOnly={effectiveReadOnly}
                    />
                    <p className="text-[10px] text-[#6E7A68] text-right">
                      {clientObservations.length}/20000 CARACTERES
                    </p>
                  </div>
                )}
              </div>

              {/* CARD 4: TRANSPORTE / FRETE & PEDIDO DE COLETA */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      4. TRANSPORTE / FRETE & PEDIDO DE COLETA
                    </h2>
                    <p className="text-xs text-[#6E7A68] uppercase">
                      MODALIDADE DE FRETE, DADOS DA TRANSPORTADORA E ESPECIFICAÇÃO DE VOLUMES
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[4] && proposalCardHasContent[4]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(4)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[4] ? 'MAXIMIZAR SEÇÃO 4' : 'MINIMIZAR SEÇÃO 4'}
                      aria-label={collapsedSections[4] ? 'MAXIMIZAR SEÇÃO 4' : 'MINIMIZAR SEÇÃO 4'}
                    >
                      {collapsedSections[4] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>
                  </div>
                </div>

                {!collapsedSections[4] && (
                  <div className="space-y-4">
                    {/* DADOS DO TRANSPORTE / PEDIDO DE COLETA & ITENS DE VOLUME */}
                    <TransporteVolumeSection
                      numeroColeta={numeroColeta}
                      onNumeroColetaChange={setNumeroColeta}
                      dataPedidoColeta={dataPedidoColeta}
                      onDataPedidoColetaChange={setDataPedidoColeta}
                      nomeAtendente={nomeAtendente}
                      onNomeAtendenteChange={setNomeAtendente}
                      transporteId={transporteId}
                      onTransporteIdChange={(newId, transp) => {
                        setTransporteId(newId)
                        if (transp) {
                          setTransporteNome(transp.nome)
                          if (frete === 'TERCEIRIZADO') {
                            setFreteTerceirizadoNome(transp.nome)
                            setFreteTerceirizadoPlaca(transp.placa || '')
                            setFreteTerceirizadoCpf(transp.cpf || '')
                            if (transp.telefone) setFreteTerceirizadoTelefone(transp.telefone)
                          }
                        } else {
                          setTransporteNome('')
                        }
                      }}
                      valorTransporte={valorTransporte}
                      onValorTransporteChange={setValorTransporte}
                      frete={frete}
                      freteInclusoMercadoria={freteInclusoMercadoria}
                      onFreteInclusoMercadoriaChange={setFreteInclusoMercadoria}
                      volumeItems={volumeItems}
                      onVolumeItemsChange={setVolumeItems}
                      transportadoras={transportadorasList}
                      catalogItems={catalogItems}
                      readOnly={effectiveReadOnly}
                      onOpenQuickTransportadora={() => setQuickTransportadoraModalOpen(true)}
                    />

                    {/* TRANSPORTE / FRETE (INTEGRADO DENTRO DOS DADOS DO TRANSPORTE) */}
                    <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3">
                      <Label className="text-xs font-bold text-[#22301E] block uppercase tracking-wider">
                        Transporte / Frete *
                      </Label>
                      <TooltipProvider delayDuration={150}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <label
                            className={`relative flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                              frete === 'FOB'
                                ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                                : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="frete"
                                value="FOB"
                                checked={frete === 'FOB'}
                                onChange={() => setFrete('FOB')}
                                className="h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                              />
                              <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5 uppercase">
                                FOB
                                <span className="text-[11px] font-semibold text-[#5B8C51] bg-[#E8F5E9] px-2 py-0.5 rounded-full uppercase">
                                  PADRÃO
                                </span>
                              </span>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[#6E7A68] hover:text-[#3F6B37] p-1 rounded-full transition-colors inline-flex items-center justify-center"
                                  aria-label="INFORMAÇÕES SOBRE O FRETE FOB"
                                >
                                  <Info className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs text-xs uppercase bg-[#22301E] text-white">
                                TRANSPORTE POR CONTA DO CONTRATANTE (CLIENTE)
                              </TooltipContent>
                            </Tooltip>
                          </label>

                          <label
                            className={`relative flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                              frete === 'CIF'
                                ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                                : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="frete"
                                value="CIF"
                                checked={frete === 'CIF'}
                                onChange={() => setFrete('CIF')}
                                className="h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                              />
                              <span className="text-xs font-bold text-[#22301E] uppercase">
                                CIF
                              </span>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[#6E7A68] hover:text-[#3F6B37] p-1 rounded-full transition-colors inline-flex items-center justify-center"
                                  aria-label="INFORMAÇÕES SOBRE O FRETE CIF"
                                >
                                  <Info className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs text-xs uppercase bg-[#22301E] text-white">
                                TRANSPORTE POR CONTA DA CONTRATADA
                              </TooltipContent>
                            </Tooltip>
                          </label>

                          <label
                            className={`relative flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                              frete === 'TERCEIRIZADO'
                                ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                                : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="frete"
                                value="TERCEIRIZADO"
                                checked={frete === 'TERCEIRIZADO'}
                                onChange={() => setFrete('TERCEIRIZADO')}
                                className="h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                              />
                              <span className="text-xs font-bold text-[#22301E] uppercase">
                                TERCEIRIZADO
                              </span>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[#6E7A68] hover:text-[#3F6B37] p-1 rounded-full transition-colors inline-flex items-center justify-center"
                                  aria-label="INFORMAÇÕES SOBRE O FRETE TERCEIRIZADO"
                                >
                                  <Info className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs text-xs uppercase bg-[#22301E] text-white">
                                TRANSPORTE VIA PARCEIRO / APLICATIVO TERCEIRIZADO
                              </TooltipContent>
                            </Tooltip>
                          </label>

                          <label
                            className={`relative flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${
                              frete === 'SEM FRETE'
                                ? 'border-[#5B8C51] bg-[#F4F8F2] shadow-xs'
                                : 'border-[#DCE8D6] bg-white hover:bg-[#FAFCF9]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="frete"
                                value="SEM FRETE"
                                checked={frete === 'SEM FRETE'}
                                onChange={() => {
                                  setFrete('SEM FRETE')
                                  setValorTransporte(0)
                                }}
                                className="h-4 w-4 text-[#5B8C51] focus:ring-[#5B8C51] border-[#DCE8D6]"
                              />
                              <span className="text-xs font-bold text-[#22301E] uppercase">
                                SEM FRETE
                              </span>
                            </div>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-[#6E7A68] hover:text-[#3F6B37] p-1 rounded-full transition-colors inline-flex items-center justify-center"
                                  aria-label="INFORMAÇÕES SOBRE SEM FRETE"
                                >
                                  <Info className="h-4 w-4" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs text-xs uppercase bg-[#22301E] text-white">
                                RETIRA NO BALCÃO / SEM CUSTO DE FRETE
                              </TooltipContent>
                            </Tooltip>
                          </label>
                        </div>
                      </TooltipProvider>

                      {/* Detalhes do Frete Terceirizado quando selecionado */}
                      {frete === 'TERCEIRIZADO' && (
                        <div className="p-3.5 rounded-2xl bg-white border border-[#DCE8D6] space-y-3 animate-fade-in uppercase">
                          <div className="flex flex-wrap items-center justify-between border-b border-[#E3EDE0] pb-2 gap-2">
                            <span className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                              Dados do Transporte Terceirizado
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setQuickTransportadoraModalOpen(true)}
                                className="h-7 px-2.5 rounded-lg border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-[11px] font-semibold flex items-center gap-1 uppercase"
                                title="Cadastrar rapidamente uma transportadora/motorista e preencher os campos"
                              >
                                <Plus className="h-3 w-3" />
                                Cadastro Rápido
                              </Button>
                              <span className="text-[10px] text-[#6E7A68] uppercase">
                                Campos preenchidos sairão na impressão
                              </span>
                            </div>
                          </div>

                          {/* Sugestão / Seleção rápida de transportadora já cadastrada quando a modalidade for Transportadora ou O Próprio */}
                          {transportadorasList.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#556350] bg-[#F8FAF7] p-2 rounded-xl border border-[#E3EDE0] uppercase">
                              <span className="font-semibold text-[#22301E] uppercase">
                                Preencher com transportadora cadastrada:
                              </span>
                              <select
                                className="text-xs bg-white border border-[#DCE8D6] rounded-lg px-2 py-1 text-[#22301E] focus:outline-none focus:ring-1 focus:ring-[#5B8C51] uppercase"
                                defaultValue=""
                                onChange={(e) => {
                                  const chosen = transportadorasList.find(
                                    (t) => t.id === e.target.value,
                                  )
                                  if (chosen) {
                                    setFreteTerceirizadoNome(chosen.nome.toUpperCase())
                                    setFreteTerceirizadoPlaca(chosen.placa.toUpperCase())
                                    setFreteTerceirizadoCpf(chosen.cpf.toUpperCase())
                                    if (chosen.telefone) {
                                      setFreteTerceirizadoTelefone(chosen.telefone.toUpperCase())
                                    }
                                    if (
                                      freteTipoTerceirizado !== 'Transportadora' &&
                                      freteTipoTerceirizado !== 'O Próprio'
                                    ) {
                                      setFreteTipoTerceirizado('Transportadora')
                                    }
                                    toast({
                                      title: 'TRANSPORTADORA APLICADA',
                                      description: `DADOS DE ${chosen.nome.toUpperCase()} PREENCHIDOS.`,
                                    })
                                  }
                                  e.target.value = ''
                                }}
                              >
                                <option
                                  value=""
                                  className="bg-white text-[#0F172A] font-semibold uppercase"
                                >
                                  SELECIONE UMA TRANSPORTADORA PARA PREENCHER...
                                </option>
                                {transportadorasList.map((t) => (
                                  <option
                                    key={t.id}
                                    value={t.id}
                                    className="bg-white text-[#0F172A] uppercase"
                                  >
                                    {t.nome.toUpperCase()} — PLACA {t.placa.toUpperCase()} — CPF{' '}
                                    {t.cpf.toUpperCase()}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                            <div className="space-y-1 sm:col-span-1">
                              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                Modalidade
                              </Label>
                              <Select
                                value={freteTipoTerceirizado}
                                onValueChange={setFreteTipoTerceirizado}
                              >
                                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase">
                                  <SelectValue placeholder="Selecione..." />
                                </SelectTrigger>
                                <SelectContent className="rounded-xl border-[#DCE8D6]">
                                  <SelectItem
                                    value="Transportadora"
                                    className="text-xs font-medium uppercase"
                                  >
                                    Transportadora
                                  </SelectItem>
                                  <SelectItem
                                    value="O Próprio"
                                    className="text-xs font-medium uppercase"
                                  >
                                    O Próprio
                                  </SelectItem>
                                  <SelectItem value="Lalamove" className="text-xs uppercase">
                                    Lalamove
                                  </SelectItem>
                                  <SelectItem value="Uber carro" className="text-xs uppercase">
                                    Uber carro
                                  </SelectItem>
                                  <SelectItem value="Uber moto" className="text-xs uppercase">
                                    Uber moto
                                  </SelectItem>
                                  <SelectItem value="Outros" className="text-xs uppercase">
                                    Outros
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1 sm:col-span-1">
                              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                Transporte
                              </Label>
                              <Input
                                type="text"
                                placeholder="NOME"
                                value={freteTerceirizadoNome}
                                onChange={(e) =>
                                  setFreteTerceirizadoNome(e.target.value.toUpperCase())
                                }
                                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                              />
                            </div>

                            <div className="space-y-1 sm:col-span-1">
                              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                Placa do Veículo
                              </Label>
                              <Input
                                type="text"
                                placeholder="ABC-1234 / ABC1D23"
                                value={freteTerceirizadoPlaca}
                                onChange={(e) =>
                                  setFreteTerceirizadoPlaca(formatLicensePlate(e.target.value))
                                }
                                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono uppercase"
                                maxLength={8}
                              />
                            </div>

                            <div className="space-y-1 sm:col-span-1">
                              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                CPF do Motorista
                              </Label>
                              <Input
                                type="text"
                                placeholder="000.000.000-00"
                                value={freteTerceirizadoCpf}
                                onChange={(e) => setFreteTerceirizadoCpf(formatCpf(e.target.value))}
                                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono uppercase"
                                maxLength={14}
                              />
                            </div>

                            <div className="space-y-1 sm:col-span-1">
                              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                Telefone
                              </Label>
                              <Input
                                type="text"
                                placeholder="(00) 00000-0000"
                                value={freteTerceirizadoTelefone}
                                onChange={(e) =>
                                  setFreteTerceirizadoTelefone(formatPhone(e.target.value))
                                }
                                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono uppercase"
                                maxLength={15}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 5: CONDIÇÃO DE PAGAMENTO & DESMEMBRAMENTO */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      5. CONDIÇÃO DE PAGAMENTO & FATURAMENTO
                    </h2>
                    <p className="text-xs text-[#6E7A68] uppercase">
                      SELECIONE AS OPÇÕES CADASTRADAS NO MÓDULO DE FORMAS DE PAGAMENTO
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[5] && proposalCardHasContent[5]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(5)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[5] ? 'MAXIMIZAR SEÇÃO 5' : 'MINIMIZAR SEÇÃO 5'}
                      aria-label={collapsedSections[5] ? 'MAXIMIZAR SEÇÃO 5' : 'MINIMIZAR SEÇÃO 5'}
                    >
                      {collapsedSections[5] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>
                  </div>
                </div>

                {!collapsedSections[5] && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Condição de Pagamento com busca nas Formas de Pagamento de SISTEMA e texto livre em caixa alta */}
                      <div className="md:col-span-6 space-y-1.5" ref={paymentTermContainerRef}>
                        <div className="flex items-center justify-between">
                          <Label className="text-xs font-semibold text-[#22301E] uppercase">
                            CONDIÇÃO DE PAGAMENTO *
                          </Label>
                          {paymentMethodsList.length > 0 && (
                            <span className="text-[10px] text-[#6E7A68] uppercase font-mono">
                              {paymentMethodsList.length} FORMA(S) CADASTRADA(S) EM SISTEMA
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <Input
                            ref={paymentTermInputRef}
                            type="text"
                            role="combobox"
                            aria-expanded={paymentTermDropdownOpen}
                            aria-autocomplete="list"
                            disabled={effectiveReadOnly}
                            value={displayTerm(paymentTerm)}
                            onChange={(e) => {
                              handlePaymentTermChange(e.target.value.toUpperCase())
                              if (!paymentTermDropdownOpen) setPaymentTermDropdownOpen(true)
                            }}
                            onFocus={() => {
                              if (!effectiveReadOnly) {
                                setPaymentTermDropdownOpen(true)
                              }
                            }}
                            onKeyDown={handlePaymentTermKeyDown}
                            placeholder="DIGITE OU BUSQUE A CONDIÇÃO DE PAGAMENTO..."
                            autoComplete="off"
                            spellCheck={false}
                            className="h-11 pr-16 rounded-xl border-[#2070A0] bg-[#EFF6FA] text-xs font-semibold text-[#22301E] uppercase shadow-xs focus:ring-2 focus:ring-[#5B8C51]"
                          />
                          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[#6E7A68]">
                            {paymentTerm && !effectiveReadOnly && (
                              <button
                                type="button"
                                onClick={() => {
                                  handlePaymentTermChange('')
                                  setPaymentTermDropdownOpen(true)
                                  paymentTermInputRef.current?.focus()
                                }}
                                tabIndex={-1}
                                className="p-1 hover:text-[#22301E] rounded-md transition-colors cursor-pointer"
                                title="LIMPAR CAMPO"
                                aria-label="LIMPAR CAMPO"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (effectiveReadOnly) return
                                if (paymentTermDropdownOpen) {
                                  setPaymentTermDropdownOpen(false)
                                } else {
                                  setPaymentTermDropdownOpen(true)
                                  paymentTermInputRef.current?.focus()
                                }
                              }}
                              tabIndex={-1}
                              className="p-1 hover:text-[#22301E] transition-colors cursor-pointer"
                              title={
                                paymentTermDropdownOpen
                                  ? 'FECHAR FORMAS DE PAGAMENTO'
                                  : 'VER FORMAS CADASTRADAS EM SISTEMA'
                              }
                              aria-label={
                                paymentTermDropdownOpen
                                  ? 'FECHAR FORMAS DE PAGAMENTO'
                                  : 'VER FORMAS CADASTRADAS EM SISTEMA'
                              }
                            >
                              <ChevronDown
                                className={`h-4 w-4 transition-transform duration-200 text-[#5B8C51] ${
                                  paymentTermDropdownOpen ? 'rotate-180' : ''
                                }`}
                              />
                            </button>
                          </div>

                          {/* Dropdown com a lista de formas de pagamento de SISTEMA */}
                          {paymentTermDropdownOpen && !effectiveReadOnly && (
                            <div
                              ref={paymentTermListRef}
                              role="listbox"
                              className="absolute z-50 left-0 right-0 top-full mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-[#DCE8D6] bg-white shadow-[0_10px_30px_rgba(34,48,30,0.18)] py-1 focus:outline-none animate-in fade-in-0 zoom-in-95"
                            >
                              <div className="px-3 py-1.5 text-[10px] font-bold text-[#6E7A68] uppercase tracking-wider border-b border-[#EDF4E9] flex items-center justify-between bg-[#F8FAF7]">
                                <span>
                                  FORMAS DE PAGAMENTO EM SISTEMA ({filteredPaymentMethods.length})
                                </span>
                                <span className="font-normal text-[9px] text-[#8E9B89]">
                                  CLIQUE OU USE ↑ ↓ ENTER
                                </span>
                              </div>

                              {filteredPaymentMethods.length === 0 ? (
                                <div className="py-5 px-4 text-center">
                                  <Search className="h-5 w-5 text-[#8FB887] mx-auto mb-1.5 opacity-60" />
                                  <p className="text-xs font-bold text-[#22301E] uppercase">
                                    NENHUMA FORMA CADASTRADA ENCONTRADA
                                  </p>
                                  <p className="text-[11px] text-[#6E7A68] mt-0.5 uppercase">
                                    O TEXTO DIGITADO PERMANECE COMO VALOR LIVRE (ENTER OU ESC PARA
                                    FECHAR)
                                  </p>
                                </div>
                              ) : (
                                filteredPaymentMethods.map((pm, index) => {
                                  const pmUpper = (pm.name || '').trim().toUpperCase()
                                  const isSelected = paymentTerm.trim().toUpperCase() === pmUpper
                                  const isHighlighted = index === paymentTermHighlightedIndex
                                  const isCash =
                                    pmUpper.includes('VISTA') ||
                                    pm.installments === 1 ||
                                    !pm.installments
                                  const parcelasLabel =
                                    pm.installments && pm.installments > 1
                                      ? `${String(pm.installments).padStart(2, '0')}X`
                                      : 'À VISTA INTEGRAL (1X)'

                                  return (
                                    <div
                                      key={pm.id}
                                      data-index={index}
                                      role="option"
                                      aria-selected={isSelected}
                                      onMouseEnter={() => setPaymentTermHighlightedIndex(index)}
                                      onMouseDown={(e) => {
                                        e.preventDefault()
                                        handleSelectPaymentMethod(pm)
                                      }}
                                      className={`px-3.5 py-2.5 text-xs cursor-pointer flex items-center justify-between gap-3 transition-colors select-none border-b border-[#F7FAF5] last:border-b-0 ${
                                        isHighlighted
                                          ? 'bg-[#EFF6FA] text-[#22301E]'
                                          : isSelected
                                            ? 'bg-[#EFF6FA] text-[#2070A0]'
                                            : 'text-[#22301E] hover:bg-[#F9FCF8]'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div
                                          className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border font-mono text-[10px] font-bold ${
                                            isSelected
                                              ? 'bg-[#2070A0] text-white border-[#2070A0]'
                                              : 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
                                          }`}
                                        >
                                          {pm.installments && pm.installments > 1
                                            ? `${pm.installments}X`
                                            : '1X'}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2 flex-wrap">
                                            <span
                                              className={`font-bold uppercase truncate ${
                                                isSelected ? 'text-[#2070A0]' : 'text-[#22301E]'
                                              }`}
                                            >
                                              {pmUpper}
                                            </span>
                                            {pm.tipo_intervalo === 'alternado' &&
                                              pm.intervalos_custom && (
                                                <span className="text-[10px] font-mono text-[#6E7A68] uppercase">
                                                  ({pm.intervalos_custom} DIAS)
                                                </span>
                                              )}
                                            {pm.tipo_intervalo === 'fixo' &&
                                              pm.installments &&
                                              pm.installments > 1 && (
                                                <span className="text-[10px] font-mono text-[#6E7A68] uppercase">
                                                  (A CADA {pm.intervalo_dias || 30} DIAS)
                                                </span>
                                              )}
                                          </div>
                                          {pm.permite_dividir && (
                                            <div className="text-[10px] text-[#2070A0] font-semibold uppercase mt-0.5">
                                              DIVISÃO SINAL + RETIRADA
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span
                                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                            isCash
                                              ? 'bg-[#FFF7ED] text-[#B85D19] border-[#FED7AA]'
                                              : 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
                                          }`}
                                        >
                                          {parcelasLabel}
                                        </span>
                                        {isSelected && (
                                          <Check className="h-4 w-4 text-[#2070A0] stroke-[3]" />
                                        )}
                                      </div>
                                    </div>
                                  )
                                })
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Valor Total da Proposta dentro do cartão (layout idêntico à OS) */}
                      <div className="md:col-span-6 space-y-1.5">
                        <Label className="text-xs font-semibold text-[#22301E]">
                          VALOR TOTAL DA PROPOSTA
                        </Label>
                        <div className="h-11 px-4 rounded-xl bg-[#F4F8F2] border border-[#DCE8D6] flex items-center justify-between shadow-inner">
                          <span className="text-xs text-[#6E7A68] font-medium uppercase">
                            TOTAL CALCULADO
                          </span>
                          <span className="font-bold text-lg text-[#2E7D32] font-mono">
                            {formatCurrencyBRL(totalAmount)}
                          </span>
                        </div>
                      </div>

                      {/* PERGUNTAS CONDICIONAIS DE PAGAMENTO (BLOCO A) */}
                      {(() => {
                        const termUpper = (paymentTerm || '').trim().toUpperCase()
                        const isCardOrLink =
                          termUpper.includes('CARTÃO') ||
                          termUpper.includes('CARTAO') ||
                          termUpper.includes('LINK')
                        const isCash = termUpper.includes('VISTA')

                        if (isCardOrLink) {
                          return (
                            <>
                              <div className="md:col-span-6 space-y-1.5">
                                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                  MODALIDADE *
                                </Label>
                                <Select
                                  disabled={effectiveReadOnly}
                                  value={paymentModality}
                                  onValueChange={(val) => setPaymentModality(val)}
                                >
                                  <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold text-[#22301E] uppercase shadow-xs focus:ring-2 focus:ring-[#2070A0]">
                                    <SelectValue placeholder="SELECIONE SE SERÁ CRÉDITO OU DÉBITO" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem
                                      value="CREDITO"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      CRÉDITO
                                    </SelectItem>
                                    <SelectItem
                                      value="DEBITO"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      DÉBITO
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>

                              <div className="md:col-span-6 space-y-1.5">
                                <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                  BANDEIRA DO CARTÃO *
                                </Label>
                                <Select
                                  disabled={effectiveReadOnly}
                                  value={cardBrand}
                                  onValueChange={(val) => setCardBrand(val)}
                                >
                                  <SelectTrigger className="h-11 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold text-[#22301E] uppercase shadow-xs focus:ring-2 focus:ring-[#2070A0]">
                                    <SelectValue placeholder="SELECIONE A BANDEIRA DO CARTÃO" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem
                                      value="VISA"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      VISA
                                    </SelectItem>
                                    <SelectItem
                                      value="MASTERCARD"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      MASTERCARD
                                    </SelectItem>
                                    <SelectItem
                                      value="ELO"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      ELO
                                    </SelectItem>
                                    <SelectItem
                                      value="AMEX"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      AMEX
                                    </SelectItem>
                                    <SelectItem
                                      value="HIPERCARD"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      HIPERCARD
                                    </SelectItem>
                                    <SelectItem
                                      value="OUTRA"
                                      className="uppercase font-semibold text-xs"
                                    >
                                      OUTRA
                                    </SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </>
                          )
                        }

                        if (isCash) {
                          return (
                            <div className="md:col-span-6 space-y-1.5">
                              <Label className="text-xs font-semibold text-[#22301E] uppercase">
                                FORMA DE QUITAÇÃO À VISTA INTEGRAL *
                              </Label>
                              <Select
                                disabled={effectiveReadOnly}
                                value={paymentModality}
                                onValueChange={(val) => setPaymentModality(val)}
                              >
                                <SelectTrigger className="h-11 rounded-xl border-[#2070A0] bg-[#EFF6FA] text-xs font-semibold text-[#22301E] uppercase shadow-xs focus:ring-2 focus:ring-[#2070A0]">
                                  <SelectValue placeholder="SELECIONE A FORMA DE QUITAÇÃO" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem
                                    value="DINHEIRO"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    DINHEIRO
                                  </SelectItem>
                                  <SelectItem
                                    value="PIX"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    PIX
                                  </SelectItem>
                                  <SelectItem
                                    value="TRANSFERENCIA"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    TRANSFERÊNCIA BANCÁRIA
                                  </SelectItem>
                                  <SelectItem
                                    value="CARTAO_CREDITO"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    CARTÃO DE CRÉDITO
                                  </SelectItem>
                                  <SelectItem
                                    value="CARTAO_DEBITO"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    CARTÃO DE DÉBITO
                                  </SelectItem>
                                  <SelectItem
                                    value="LINK_PAGAMENTO"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    LINK DE PAGAMENTO
                                  </SelectItem>
                                  <SelectItem
                                    value="BOLETO"
                                    className="uppercase font-semibold text-xs"
                                  >
                                    BOLETO
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          )
                        }

                        return null
                      })()}
                    </div>

                    {/* Tabela de Parcelas 100% manual (inserir, excluir, editar valores e vencimentos) */}
                    <div className="pt-2 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h3 className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                            PARCELAS DO PAGAMENTO (CONTROLE MANUAL)
                          </h3>
                          <span className="text-[10px] font-semibold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded-md font-mono">
                            {installments.length} PARCELA(S)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleResetInstallmentsToDefault}
                            className="h-8 px-2.5 text-[11px] font-semibold border-[#DCE8D6] text-[#3F6B37] hover:bg-[#F4F8F2] rounded-lg uppercase"
                            title="RECALCULAR DISTRIBUIÇÃO PROPORCIONAL COM RESÍDUO NA ÚLTIMA PARCELA"
                          >
                            DISTRIBUIR VALORES
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleInsertInstallment}
                            className="h-8 px-2.5 text-[11px] font-semibold border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] rounded-lg uppercase inline-flex items-center gap-1"
                            title="INSERIR NOVA PARCELA"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>INSERIR PARCELA</span>
                          </Button>
                        </div>
                      </div>
                      {/* Banner de validação de soma das parcelas vs valor total da proposta */}
                      {isInstallmentsSumValid ? (
                        <div className="p-3 rounded-xl bg-[#E8F5E9] border border-[#A5D6A7] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 font-bold text-[#2E7D32]">
                            <Check className="h-4 w-4 shrink-0 text-[#2E7D32]" />
                            <span>SOMA DAS PARCELAS CONFERE COM O TOTAL DA PROPOSTA</span>
                          </div>
                          <div className="text-[11px] font-mono font-bold text-[#1B5E20] flex items-center gap-3">
                            <span>SOMA: {formatCurrencyBRL(installmentsSum)}</span>
                            <span>=</span>
                            <span>TOTAL: {formatCurrencyBRL(totalAmount)}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-[#FDF2F0] border-2 border-[#E57373] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 font-extrabold text-[#C62828]">
                            <AlertCircle className="h-4 w-4 shrink-0 text-[#C62828]" />
                            <span>
                              SOMA DAS PARCELAS ({formatCurrencyBRL(installmentsSum)}) NÃO
                              CORRESPONDE AO TOTAL DA PROPOSTA ({formatCurrencyBRL(totalAmount)}) —
                              DIFERENÇA DE {formatCurrencyBRL(Math.abs(installmentsDifference))}{' '}
                              {installmentsDifference > 0 ? '(A MAIS)' : '(A MENOS)'}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold text-[#B71C1C] uppercase shrink-0 bg-white/80 px-2.5 py-1 rounded-lg border border-[#EF9A9A]">
                            SALVAMENTO BLOQUEADO ATÉ CONFERIR
                          </div>
                        </div>
                      )}

                      <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden shadow-2xs bg-white">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr
                              className="border-b border-[#1B5E86] font-semibold uppercase text-[11px]"
                              style={{ backgroundColor: '#2070A0', color: '#FFFFFF' }}
                            >
                              <th
                                className="py-2.5 px-4 font-semibold uppercase"
                                style={{ color: '#FFFFFF' }}
                              >
                                PARCELA
                              </th>
                              <th
                                className="py-2.5 px-4 font-semibold uppercase"
                                style={{ color: '#FFFFFF' }}
                              >
                                VENCIMENTO
                              </th>
                              <th
                                className="py-2.5 px-4 font-semibold text-right uppercase"
                                style={{ color: '#FFFFFF' }}
                              >
                                VALOR R$
                              </th>
                              <th
                                className="py-2.5 px-4 font-semibold text-center uppercase"
                                style={{ color: '#FFFFFF' }}
                              >
                                STATUS
                              </th>
                              <th
                                className="py-2.5 px-4 font-semibold text-center uppercase w-24"
                                style={{ color: '#FFFFFF' }}
                              >
                                <div className="flex items-center justify-center gap-1.5">
                                  <span>AÇÕES</span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={handleInsertInstallment}
                                    className="h-6 w-6 p-0 text-white hover:bg-white/20 rounded-md transition-colors"
                                    style={{ color: '#FFFFFF' }}
                                    title="INSERIR PARCELA"
                                    aria-label="INSERIR PARCELA"
                                  >
                                    <Plus className="h-4 w-4" style={{ color: '#FFFFFF' }} />
                                  </Button>
                                </div>
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0F5EE]">
                            {installments.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="py-6 px-4 text-center text-xs text-[#6E7A68] uppercase"
                                >
                                  NENHUMA PARCELA INSERIDA.{' '}
                                  <button
                                    type="button"
                                    onClick={handleInsertInstallment}
                                    className="text-[#2E7D32] font-bold underline hover:text-[#1B5E20] cursor-pointer ml-1"
                                  >
                                    CLIQUE AQUI PARA INSERIR UMA PARCELA
                                  </button>
                                </td>
                              </tr>
                            ) : (
                              installments.map((inst, idx) => {
                                const isFocused = focusedInstallmentIndex === idx
                                const rawValue = rawInstallmentInputs[idx]
                                const displayValue = isFocused
                                  ? rawValue !== undefined
                                    ? rawValue
                                    : inst.amount !== undefined && inst.amount !== null
                                      ? String(inst.amount).replace('.', ',')
                                      : ''
                                  : inst.amount !== undefined && inst.amount !== null
                                    ? formatCurrencyValue(inst.amount)
                                    : '0,00'

                                const currentDueDate = inst.dueDate
                                  ? inst.dueDate.slice(0, 10)
                                  : inst.vencimento
                                    ? inst.vencimento.slice(0, 10)
                                    : ''

                                return (
                                  <tr key={idx} className="hover:bg-[#FAFCF9] transition-colors">
                                    <td className="py-2.5 px-4 font-semibold text-[#22301E] font-mono">
                                      {inst.label}
                                    </td>
                                    <td className="py-2 px-4">
                                      <div className="flex items-center gap-2">
                                        <Input
                                          type="date"
                                          aria-label="VENCIMENTO"
                                          value={currentDueDate}
                                          onChange={(e) =>
                                            handleUpdateInstallmentDueDate(idx, e.target.value)
                                          }
                                          className="h-9 w-40 rounded-xl border-[#DCE8D6] text-xs bg-white font-mono font-medium text-[#22301E] focus:border-[#5B8C51] focus:ring-1 focus:ring-[#5B8C51]"
                                        />
                                        {currentDueDate && (
                                          <span className="text-[11px] font-mono text-[#6E7A68] hidden sm:inline shrink-0 font-medium">
                                            ({formatDate2Digits(currentDueDate)})
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2 px-4 text-right">
                                      <div className="inline-flex items-center gap-1.5 justify-end">
                                        <span className="text-xs font-semibold text-[#6E7A68]">
                                          R$
                                        </span>
                                        <Input
                                          type="text"
                                          inputMode="decimal"
                                          value={displayValue}
                                          onFocus={() => {
                                            setFocusedInstallmentIndex(idx)
                                            setRawInstallmentInputs((prev) => ({
                                              ...prev,
                                              [idx]:
                                                inst.amount !== undefined && inst.amount !== null
                                                  ? String(inst.amount).replace('.', ',')
                                                  : '',
                                            }))
                                          }}
                                          onChange={(e) => {
                                            const val = e.target.value
                                            setRawInstallmentInputs((prev) => ({
                                              ...prev,
                                              [idx]: val,
                                            }))
                                            const parsed = parseCurrencyInput(val)
                                            handleUpdateInstallmentAmount(idx, parsed)
                                          }}
                                          onBlur={(e) => {
                                            setFocusedInstallmentIndex(null)
                                            const parsed = parseCurrencyInput(e.target.value)
                                            handleUpdateInstallmentAmount(idx, parsed)
                                            setRawInstallmentInputs((prev) => {
                                              const copy = { ...prev }
                                              delete copy[idx]
                                              return copy
                                            })
                                          }}
                                          className="h-9 w-36 rounded-xl border-[#DCE8D6] text-xs text-right bg-white font-mono font-bold text-[#22301E] focus:border-[#5B8C51] focus:ring-1 focus:ring-[#5B8C51]"
                                          placeholder="0,00"
                                        />
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-4 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleInstallmentStatus(idx)}
                                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                                          inst.status === 'Baixado'
                                            ? 'bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7] hover:bg-[#D4EDDA]'
                                            : 'bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D] hover:bg-[#FEEFC3]'
                                        }`}
                                        title="Clique para alternar status entre Pendente e Baixado"
                                      >
                                        {(inst.status || 'Pendente').toUpperCase()}
                                      </button>
                                    </td>
                                    <td className="py-2 px-4 text-center">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleRemoveInstallment(idx)}
                                        disabled={installments.length <= 1}
                                        className="h-7 w-7 p-0 text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] rounded-md transition-colors disabled:opacity-30 disabled:pointer-events-none"
                                        title={
                                          installments.length <= 1
                                            ? 'MÍNIMO DE 1 PARCELA'
                                            : 'EXCLUIR PARCELA'
                                        }
                                        aria-label="EXCLUIR PARCELA"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </Button>
                                    </td>
                                  </tr>
                                )
                              })
                            )}
                          </tbody>
                          <tfoot>
                            <tr className="bg-[#F8FAF7] border-t-2 border-[#DCE8D6] font-mono text-xs">
                              <td
                                colSpan={2}
                                className="py-3 px-4 font-bold text-[#22301E] uppercase"
                              >
                                SOMA DAS PARCELAS
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex flex-col items-end">
                                  <span
                                    className={`font-bold text-sm ${
                                      isInstallmentsSumValid ? 'text-[#2E7D32]' : 'text-[#C62828]'
                                    }`}
                                  >
                                    {formatCurrencyBRL(installmentsSum)}
                                  </span>
                                  {!isInstallmentsSumValid && (
                                    <span className="text-[10px] text-[#C62828] font-sans font-semibold">
                                      DIFERENÇA:{' '}
                                      {formatCurrencyBRL(Math.abs(installmentsDifference))}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-center">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    isInstallmentsSumValid
                                      ? 'bg-[#E8F5E9] text-[#2E7D32]'
                                      : 'bg-[#FFEBEE] text-[#C62828]'
                                  }`}
                                >
                                  {isInstallmentsSumValid ? 'CONFERIDO' : 'DIVERGENTE'}
                                </span>
                              </td>
                              <td className="py-3 px-4"></td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* CARD 6: ANEXOS E DOCUMENTAÇÕES (Grid responsivo: 1 col mobile, 2 em md, 4 em lg) */}
              {canViewFiles && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
                  <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                    <div>
                      <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                        6. ANEXOS E DOCUMENTAÇÕES
                      </h2>
                      <p className="text-xs text-[#6E7A68] uppercase">
                        QUATRO BLOCOS INDEPENDENTES: DESENHOS E PROJETOS, NOTA DO CLIENTE,
                        COMPROVANTES E DOCS
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <CardNotesIndicator
                        visible={collapsedSections[6] && proposalCardHasContent[6]}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => toggleSection(6)}
                        className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                        title={collapsedSections[6] ? 'MAXIMIZAR SEÇÃO 6' : 'MINIMIZAR SEÇÃO 6'}
                        aria-label={
                          collapsedSections[6] ? 'MAXIMIZAR SEÇÃO 6' : 'MINIMIZAR SEÇÃO 6'
                        }
                      >
                        {collapsedSections[6] ? (
                          <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                        ) : (
                          <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                        )}
                      </Button>
                    </div>
                  </div>

                  {!collapsedSections[6] && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* BLOCO 1: Desenhos e Projetos (drawings) */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3
                              className="font-bold text-xs text-[#22301E] truncate"
                              title="Desenhos e Projetos"
                            >
                              Desenhos e Projetos
                            </h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded shrink-0">
                              {drawingsAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {drawingsAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhum arquivo anexado.
                              </p>
                            ) : (
                              drawingsAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0">
                                    <FileText className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                                    <span
                                      className="truncate font-mono text-[11px]"
                                      title={att.name}
                                    >
                                      {att.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadProposalAttachment(att, proposalRecord)
                                      }
                                      className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                      title="Baixar anexo"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                    {canDeleteFiles && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveAttachment('drawings', att.id)}
                                        className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                        title="Remover anexo"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={drawingsInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('drawings', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => drawingsInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" /> Anexar Desenhos
                          </Button>
                        </div>
                      </div>

                      {/* BLOCO 2: Nota do cliente (fiscal_orders) */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3
                              className="font-bold text-xs text-[#22301E] truncate"
                              title="Nota do cliente"
                            >
                              Nota do cliente
                            </h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded shrink-0">
                              {fiscalAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {fiscalAttachments.length === 0 &&
                            financeLinkedAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhuma nota fiscal anexada.
                              </p>
                            ) : (
                              <>
                                {fiscalAttachments.map((att) => (
                                  <div
                                    key={att.id}
                                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                  >
                                    <div className="flex items-center gap-1.5 truncate min-w-0">
                                      <FileText className="h-3.5 w-3.5 text-[#245D9E] shrink-0" />
                                      <span
                                        className="truncate font-mono text-[11px]"
                                        title={att.name}
                                      >
                                        {att.name}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          downloadProposalAttachment(att, proposalRecord)
                                        }
                                        className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                        title="Baixar anexo"
                                      >
                                        <Download className="h-3.5 w-3.5" />
                                      </button>
                                      {canDeleteFiles && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRemoveAttachment('fiscal_orders', att.id)
                                          }
                                          className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                          title="Remover anexo"
                                        >
                                          <X className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                                {/* [0.0.1213] anexos vindos do FINANCEIRO (NF XML/PDF + pedido
                                    de compra OC) — somente leitura, geridos no Financeiro */}
                                {financeLinkedAttachments.map((att) => (
                                  <div
                                    key={att.id}
                                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#EFF6FA] border border-[#A5CBE3] text-xs"
                                  >
                                    <div className="flex items-center gap-1.5 truncate min-w-0">
                                      <FileText className="h-3.5 w-3.5 text-[#2070A0] shrink-0" />
                                      <span
                                        className="truncate font-mono text-[11px]"
                                        title={att.name}
                                      >
                                        {att.name}
                                      </span>
                                      <span className="shrink-0 text-[9px] font-bold uppercase bg-[#2070A0] text-white px-1.5 py-0.5 rounded">
                                        Financeiro
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => downloadProposalAttachment(att, null)}
                                        className="text-[#2070A0] hover:text-[#185880] hover:bg-white p-1 rounded-md transition-colors"
                                        title="Baixar anexo (Financeiro)"
                                      >
                                        <Download className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </>
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={fiscalInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('fiscal_orders', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => fiscalInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" /> Anexar Nota
                          </Button>
                        </div>
                      </div>

                      {/* BLOCO 3: Comprovantes de pagamento (payment_receipts) — NOVO bloco */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3
                              className="font-bold text-xs text-[#22301E] truncate"
                              title="Comprovantes de pagamento"
                            >
                              Comprovantes de pagamento
                            </h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded shrink-0">
                              {receiptAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {receiptAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhum comprovante anexado.
                              </p>
                            ) : (
                              receiptAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0">
                                    <FileText className="h-3.5 w-3.5 text-[#2E7D32] shrink-0" />
                                    <span
                                      className="truncate font-mono text-[11px]"
                                      title={att.name}
                                    >
                                      {att.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadProposalAttachment(att, proposalRecord)
                                      }
                                      className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                      title="Baixar comprovante"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                    {canDeleteFiles && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveAttachment('payment_receipts', att.id)
                                        }
                                        className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                        title="Remover comprovante"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={receiptsInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('payment_receipts', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => receiptsInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" /> Anexar Comprovante
                          </Button>
                        </div>
                      </div>

                      {/* BLOCO 4: Doc. Cliente e Img. (client_docs) — renomeado de "Anexar Outros" */}
                      <div className="bg-[#F8FAF7] rounded-2xl p-4 border border-[#DCE8D6] flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[#E3EDE0]">
                            <h3
                              className="font-bold text-xs text-[#22301E] truncate"
                              title="Doc. Cliente e Img."
                            >
                              Doc. Cliente e Img.
                            </h3>
                            <span className="text-[10px] font-mono font-bold bg-[#EDF4E9] text-[#3F6B37] px-2 py-0.5 rounded shrink-0">
                              {clientDocsAttachments.length}
                            </span>
                          </div>

                          <div className="space-y-1.5 pt-3 min-h-[90px]">
                            {clientDocsAttachments.length === 0 ? (
                              <p className="text-[11px] text-[#6E7A68] italic py-2">
                                Nenhum documento ou imagem anexada.
                              </p>
                            ) : (
                              clientDocsAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#DCE8D6] text-xs"
                                >
                                  <div className="flex items-center gap-1.5 truncate min-w-0">
                                    <FileText className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                                    <span
                                      className="truncate font-mono text-[11px]"
                                      title={att.name}
                                    >
                                      {att.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        downloadProposalAttachment(att, proposalRecord)
                                      }
                                      className="text-[#2070A0] hover:text-[#185880] hover:bg-[#EFF6FA] p-1 rounded-md transition-colors"
                                      title="Baixar anexo"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </button>
                                    {canDeleteFiles && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveAttachment('client_docs', att.id)
                                        }
                                        className="text-[#6E7A68] hover:text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md transition-colors"
                                        title="Remover anexo"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div>
                          <input
                            ref={clientDocsInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            onChange={(e) => handleUploadGroup('client_docs', e)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => clientDocsInputRef.current?.click()}
                            className="w-full h-9 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold flex items-center justify-center gap-1.5"
                          >
                            <Plus className="h-4 w-4" /> Anexar Documentos
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* CARD 7: OBSERVAÇÕES (TEXTO GERAL E COMENTÁRIOS INTERNOS) */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                        7. OBSERVAÇÕES TÉCNICAS &amp; PRODUÇÃO
                      </h2>
                      <InternalUseBadge />
                    </div>
                    <p className="text-xs text-[#6E7A68] uppercase">
                      INSTRUÇÕES TÉCNICAS DE CORTE, ACABAMENTO E PRODUÇÃO
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={printObservacoes}
                      onChange={(e) => setPrintObservacoes(e.target.checked)}
                      disabled={effectiveReadOnly}
                      className="h-4 w-4 accent-[#2070A0]"
                    />
                    <span className="text-[11px] font-bold text-[#2070A0] uppercase whitespace-nowrap">
                      SAIR NA IMPRESSÃO
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[7] && proposalCardHasContent[7]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(7)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[7] ? 'MAXIMIZAR SEÇÃO 7' : 'MINIMIZAR SEÇÃO 7'}
                      aria-label={collapsedSections[7] ? 'MAXIMIZAR SEÇÃO 7' : 'MINIMIZAR SEÇÃO 7'}
                    >
                      {collapsedSections[7] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>
                  </div>
                </div>

                {!collapsedSections[7] && (
                  <>
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="prop_notes"
                        className="text-xs font-semibold text-[#22301E] uppercase"
                      >
                        OBSERVAÇÃO (SAI NA IMPRESSÃO / PDF DA PROPOSTA)
                      </Label>
                      <Textarea
                        id="prop_notes"
                        rows={3}
                        placeholder="Instruções de corte, tolerâncias, acabamento, frete..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="rounded-xl border-[#DCE8D6] text-xs uppercase"
                        readOnly={effectiveReadOnly}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* CARD 8: COMENTÁRIOS INTERNOS (NÃO SAEM NA IMPRESSÃO POR PADRÃO) */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-3.5">
                <div className="border-b border-[#EDF4E9] pb-3 flex items-center justify-between">
                  <div>
                    <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                      8. COMENTÁRIOS INTERNOS
                    </h2>
                    <p className="text-xs text-[#6E7A68] uppercase">
                      ANOTAÇÕES EXCLUSIVAS DA EQUIPE — NÃO SAEM NA IMPRESSÃO POR PADRÃO
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={printComentarios}
                      onChange={(e) => setPrintComentarios(e.target.checked)}
                      disabled={effectiveReadOnly}
                      className="h-4 w-4 accent-[#2070A0]"
                    />
                    <span className="text-[11px] font-bold text-[#2070A0] uppercase whitespace-nowrap">
                      SAIR NA IMPRESSÃO
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <CardNotesIndicator
                      visible={collapsedSections[8] && proposalCardHasContent[8]}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => toggleSection(8)}
                      className="h-8 w-8 rounded-xl border-[#A5CBE3] bg-white hover:bg-[#EFF6FA] text-[#2070A0] inline-flex items-center justify-center shadow-2xs"
                      title={collapsedSections[8] ? 'MAXIMIZAR SEÇÃO 8' : 'MINIMIZAR SEÇÃO 8'}
                      aria-label={collapsedSections[8] ? 'MAXIMIZAR SEÇÃO 8' : 'MINIMIZAR SEÇÃO 8'}
                    >
                      {collapsedSections[8] ? (
                        <ChevronDown className="h-4 w-4 text-[#2070A0]" />
                      ) : (
                        <ChevronUp className="h-4 w-4 text-[#2070A0]" />
                      )}
                    </Button>
                  </div>
                </div>

                {!collapsedSections[8] && (
                  <>
                    <div className="p-4 sm:p-5 rounded-2xl bg-[#F6F8F5] border-2 border-dashed border-[#C5D9BE] space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DCE8D6] pb-3">
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-lg bg-[#E3EDE0] flex items-center justify-center text-[#3F6B37]">
                            <MessageSquare className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-xs font-bold text-[#22301E] uppercase tracking-wider">
                                Comentários Internos da Equipe
                              </h3>
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-[#FFF1ED] text-[#C76A5A] border border-[#F5C2BC] px-2 py-0.5 rounded-full">
                                <Lock className="h-3 w-3" />
                                Não impresso / Uso Interno
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6E7A68]">
                              Anotações exclusivas da equipe interna. <strong>NÃO</strong> saem na
                              impressão nem no WhatsApp/e-mail do cliente.
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-[#556350] bg-white px-2 py-1 rounded-lg border border-[#DCE8D6] self-start sm:self-auto">
                          {internalComments.length}{' '}
                          {internalComments.length === 1 ? 'comentário' : 'comentários'}
                        </span>
                      </div>

                      {/* Lista de comentários já adicionados (Item 4: Edição inline, Excluir com confirmação, Anexos com chip + lixeira) */}
                      <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                        {internalComments.length === 0 ? (
                          <div className="py-4 text-center text-xs text-[#6E7A68] bg-white/70 rounded-xl border border-[#EDF4E9]">
                            Nenhum comentário interno registrado ainda. Use o campo abaixo para
                            adicionar anotações internas para a equipe.
                          </div>
                        ) : (
                          internalComments.map((comm) => {
                            const isBeingEdited = editingCommentId === comm.id

                            return (
                              <div
                                key={comm.id}
                                className="p-3 bg-white rounded-xl border border-[#DCE8D6] shadow-xs space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="h-2 w-2 rounded-full bg-[#5B8C51]" />
                                    <span className="text-xs font-bold text-[#22301E]">
                                      {comm.author_name}
                                    </span>
                                    {comm.author_email && (
                                      <span className="text-[10px] text-[#6E7A68] hidden sm:inline">
                                        ({comm.author_email})
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-[#6E7A68] font-mono">
                                      {comm.created_at
                                        ? formatDateTime2Digits(comm.created_at)
                                        : ''}
                                    </span>

                                    {/* Botões Editar / Excluir (apenas se não estiver em visualização somente-leitura) */}
                                    {!isReadOnly && !isBeingEdited && (
                                      <div className="flex items-center gap-1">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleStartEditComment(comm)}
                                          className="h-7 px-2 text-[11px] text-[#2070A0] hover:bg-[#EFF6FA] rounded-lg"
                                          title="Editar comentário"
                                        >
                                          <Edit className="h-3 w-3 mr-1" />
                                          Editar
                                        </Button>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleRequestDeleteComment(comm.id)}
                                          className="h-7 px-2 text-[11px] text-[#C76A5A] hover:bg-[#FDF2F0] rounded-lg"
                                          title="Excluir comentário"
                                        >
                                          <Trash2 className="h-3 w-3 mr-1" />
                                          Excluir
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* MODO EDIÇÃO INLINE */}
                                {isBeingEdited ? (
                                  <div className="space-y-2 pt-1 border-t border-[#EDF4E9]">
                                    <Textarea
                                      rows={2}
                                      value={editingCommentText}
                                      onChange={(e) => setEditingCommentText(e.target.value)}
                                      className="rounded-xl border-[#8FB887] text-xs focus:ring-[#5B8C51]"
                                      placeholder="Editar comentário..."
                                    />

                                    {/* Anexos em edição: chips com lixeira */}
                                    {editingCommentAttachments.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5 pt-1">
                                        {editingCommentAttachments.map((att) => (
                                          <div
                                            key={att.id}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[#F4F7F2] border border-[#DCE8D6] text-[#22301E]"
                                          >
                                            <FileText className="h-3 w-3 text-[#5B8C51]" />
                                            <span
                                              className="font-mono truncate max-w-[140px]"
                                              title={att.name}
                                            >
                                              {att.name}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleRequestRemoveCommentAttachment(
                                                  'editing',
                                                  att.id,
                                                )
                                              }
                                              className="text-[#C76A5A] hover:text-[#9B3222] p-0.5 rounded ml-0.5"
                                              title="Remover anexo do comentário"
                                            >
                                              <Trash2 className="h-3 w-3" />
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    <div className="flex items-center justify-between pt-1">
                                      <div>
                                        <input
                                          ref={editCommentFileInputRef}
                                          type="file"
                                          multiple
                                          accept=".dwg,.dxf,.zip,.pdf,.jpg,.jpeg,.png,.webp,.xlsx,.docx,.csv,.txt"
                                          className="hidden"
                                          onChange={(e) => handleCommentFileUpload(e, 'editing')}
                                        />
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          disabled={editingCommentAttachments.length >= 5}
                                          onClick={() => {
                                            if (editingCommentAttachments.length >= 5) {
                                              toast({
                                                title: 'Limite de arquivos atingido',
                                                description: 'Máximo de 5 arquivos por comentário.',
                                                variant: 'destructive',
                                              })
                                              return
                                            }
                                            editCommentFileInputRef.current?.click()
                                          }}
                                          className="h-7 px-2.5 rounded-lg border-[#A5CBE3] text-xs text-[#2070A0] hover:bg-[#EFF6FA]"
                                          title="Anexar arquivo ao comentário (máx. 5)"
                                        >
                                          <Paperclip className="h-3 w-3 mr-1" />
                                          Anexar arquivo ({editingCommentAttachments.length}/5)
                                        </Button>
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          onClick={handleCancelEditComment}
                                          disabled={updatingComment}
                                          className="h-7 px-3 rounded-lg border-[#DCE8D6] text-xs"
                                        >
                                          Cancelar
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          onClick={() => handleSaveEditComment(comm.id)}
                                          disabled={updatingComment || !editingCommentText.trim()}
                                          className="h-8 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold flex items-center gap-1.5"
                                        >
                                          {updatingComment ? (
                                            <>
                                              <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                              Salvando...
                                            </>
                                          ) : (
                                            'Salvar'
                                          )}
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <p className="text-xs text-[#33412B] whitespace-pre-wrap pl-4 border-l-2 border-[#DCE8D6]">
                                      {comm.content}
                                    </p>

                                    {/* Anexos do comentário visualizados abaixo do texto como chips */}
                                    {Array.isArray(comm.attachments) &&
                                      comm.attachments.length > 0 && (
                                        <div className="pl-4 pt-1 flex flex-wrap gap-1.5">
                                          {comm.attachments.map((att) => (
                                            <div
                                              key={att.id}
                                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[#F4F7F2] border border-[#DCE8D6] text-[#22301E]"
                                            >
                                              <FileText className="h-3 w-3 text-[#5B8C51]" />
                                              <span
                                                className="font-mono truncate max-w-[140px]"
                                                title={att.name}
                                              >
                                                {att.name}
                                              </span>
                                              {(att.file_data || (att as any).file_url) && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    downloadProposalAttachment(
                                                      {
                                                        ...att,
                                                        file_data:
                                                          att.file_data || (att as any).file_url,
                                                      } as any,
                                                      proposalRecord,
                                                    )
                                                  }
                                                  className="text-[#3F6B37] hover:text-[#2E5028] p-0.5 rounded ml-0.5"
                                                  title="Baixar anexo"
                                                >
                                                  <Download className="h-3 w-3" />
                                                </button>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                  </>
                                )}
                              </div>
                            )
                          })
                        )}
                      </div>

                      {/* Campo e botão para adicionar novo comentário (oculto no modo somente-leitura) */}
                      {!isReadOnly && (
                        <div className="space-y-2 pt-2 bg-white p-3.5 rounded-xl border border-[#DCE8D6]">
                          <Label
                            htmlFor="new_internal_comment"
                            className="text-xs font-semibold text-[#22301E] flex items-center justify-between"
                          >
                            <span>Novo Comentário Interno</span>
                            <span className="text-[10px] text-[#6E7A68] font-normal">
                              Autor: <strong>{user?.name || user?.email || 'Você'}</strong>
                            </span>
                          </Label>
                          <Textarea
                            id="new_internal_comment"
                            rows={2}
                            placeholder="Escreva um comentário interno (ex.: combinar prazo especial com produção, cliente pediu flexibilidade no frete...)"
                            value={newCommentText}
                            onChange={(e) => setNewCommentText(e.target.value)}
                            className="rounded-xl border-[#DCE8D6] text-xs"
                          />

                          {/* Chips de arquivos anexados ao novo comentário */}
                          {newCommentAttachments.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {newCommentAttachments.map((att) => (
                                <div
                                  key={att.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[#F4F7F2] border border-[#DCE8D6] text-[#22301E]"
                                >
                                  <FileText className="h-3 w-3 text-[#5B8C51]" />
                                  <span
                                    className="font-mono truncate max-w-[140px]"
                                    title={att.name}
                                  >
                                    {att.name}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleRequestRemoveCommentAttachment('new', att.id)
                                    }
                                    className="text-[#C76A5A] hover:text-[#9B3222] p-0.5 rounded ml-0.5"
                                    title="Remover anexo do comentário"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-1">
                            <div>
                              <input
                                ref={newCommentFileInputRef}
                                type="file"
                                multiple
                                accept=".dwg,.dxf,.zip,.pdf,.jpg,.jpeg,.png,.webp,.xlsx,.docx,.csv,.txt"
                                className="hidden"
                                onChange={(e) => handleCommentFileUpload(e, 'new')}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={newCommentAttachments.length >= 5}
                                onClick={() => {
                                  if (newCommentAttachments.length >= 5) {
                                    toast({
                                      title: 'Limite de arquivos atingido',
                                      description: 'Máximo de 5 arquivos por comentário.',
                                      variant: 'destructive',
                                    })
                                    return
                                  }
                                  newCommentFileInputRef.current?.click()
                                }}
                                className="h-8 px-2.5 rounded-lg border-[#A5CBE3] text-xs text-[#2070A0] hover:bg-[#EFF6FA]"
                                title="Anexar arquivo ao comentário (máx. 5)"
                              >
                                <Paperclip className="h-3.5 w-3.5 mr-1" />
                                Anexar arquivo ({newCommentAttachments.length}/5)
                              </Button>
                            </div>

                            <Button
                              type="button"
                              disabled={!newCommentText.trim() || savingComment}
                              onClick={handleAddInternalComment}
                              className="h-8 px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold flex items-center gap-1.5"
                            >
                              {savingComment ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  Gravando...
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  Adicionar Comentário
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </fieldset>
          </form>
        </TabsContent>

        {/* ABA 2: HISTÓRICO DA PROPOSTA */}
        <TabsContent value="historico" className="mt-0 focus-visible:outline-none">
          <div className="bg-white rounded-2xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] space-y-4">
            <div className="border-b border-[#EDF4E9] pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#E8F5E9] border border-[#8FB887] text-[#2E7D32]">
                  <HistoryIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                    HISTÓRICO DE MOVIMENTAÇÕES DA PROPOSTA
                  </h2>
                  <p className="text-xs text-[#6E7A68] uppercase">
                    REGISTRO AUDITÁVEL DE CRIAÇÕES E ALTERAÇÕES EM ORDEM CRONOLÓGICA
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => id && loadHistory(id)}
                disabled={loadingHistory || !id || id === 'nova' || id === 'novo'}
                className="h-8 px-3 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-bold uppercase self-start sm:self-auto"
              >
                {loadingHistory ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                ) : (
                  <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" />
                )}
                ATUALIZAR
              </Button>
            </div>

            {loadingHistory ? (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#556350]">
                <Loader2 className="h-6 w-6 animate-spin text-[#5B8C51]" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  CARREGANDO HISTÓRICO...
                </span>
              </div>
            ) : !id || id === 'nova' || id === 'novo' ? (
              <div className="py-12 text-center space-y-2 bg-[#F8FAF7] rounded-xl border border-dashed border-[#DCE8D6]">
                <p className="text-xs font-bold text-[#22301E] uppercase">PROPOSTA EM CRIAÇÃO</p>
                <p className="text-[11px] text-[#6E7A68] uppercase">
                  O HISTÓRICO SERÁ INICIADO ASSIM QUE A PROPOSTA FOR SALVA PELA PRIMEIRA VEZ.
                </p>
              </div>
            ) : proposalHistoryList.length === 0 ? (
              <div className="py-12 text-center space-y-2 bg-[#F8FAF7] rounded-xl border border-dashed border-[#DCE8D6]">
                <p className="text-xs font-bold text-[#22301E] uppercase">
                  NENHUMA MOVIMENTAÇÃO REGISTRADA AINDA
                </p>
                <p className="text-[11px] text-[#6E7A68] uppercase">
                  AS ALTERAÇÕES FUTURAS NESTA PROPOSTA SERÃO REGISTRADAS AUTOMATICAMENTE AQUI.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr
                        className="border-b border-[#1B5E86] text-[11px] font-bold uppercase tracking-wider"
                        style={{ backgroundColor: '#2070A0', color: '#FFFFFF' }}
                      >
                        <th className="py-2.5 px-3 rounded-l-lg" style={{ color: '#FFFFFF' }}>
                          DATA E HORA
                        </th>
                        <th className="py-2.5 px-3" style={{ color: '#FFFFFF' }}>
                          QUEM ALTEROU (USUÁRIO)
                        </th>
                        <th className="py-2.5 px-3" style={{ color: '#FFFFFF' }}>
                          AÇÃO
                        </th>
                        <th className="py-2.5 px-3 rounded-r-lg" style={{ color: '#FFFFFF' }}>
                          DETALHE
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EDF4E9] text-xs">
                      {proposalHistoryList.map((entry) => {
                        const dateFormatted = entry.created
                          ? (() => {
                              const d = new Date(entry.created)
                              const dd = String(d.getDate()).padStart(2, '0')
                              const mm = String(d.getMonth() + 1).padStart(2, '0')
                              const yyyy = d.getFullYear()
                              const hh = String(d.getHours()).padStart(2, '0')
                              const min = String(d.getMinutes()).padStart(2, '0')
                              return `${dd}/${mm}/${yyyy} ${hh}:${min}`
                            })()
                          : '-'

                        const isCreation = (entry.acao || '').toUpperCase().includes('CRIAÇÃO')

                        return (
                          <tr key={entry.id} className="hover:bg-[#F8FAF7] transition-colors">
                            <td className="py-3 px-3 font-mono font-bold text-[#2E7D32] whitespace-nowrap">
                              {dateFormatted}
                            </td>
                            <td className="py-3 px-3 font-semibold text-[#22301E] whitespace-nowrap uppercase">
                              {entry.usuario?.toUpperCase() || 'SISTEMA'}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${
                                  isCreation
                                    ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#8FB887]'
                                    : 'bg-[#EFF5FC] text-[#1D4ED8] border-[#93C5FD]'
                                }`}
                              >
                                {entry.acao?.toUpperCase() || 'ALTERAÇÃO'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-[#556350] font-medium uppercase break-words leading-relaxed">
                              {entry.detalhe?.toUpperCase() || '-'}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* BARRA FIXA / RODAPÉ DE AÇÃO: Excluir, Cancelar Proposta, WhatsApp, E-mail, Duplicar e Salvar Proposta (SEMPRE VISÍVEIS FORA DAS ABAS) */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-wrap items-center justify-between gap-2 sm:gap-3 print:hidden">
        {/* Ações destrutivas / críticas à esquerda: Excluir e Cancelar Proposta */}
        <div className="flex items-center gap-2">
          {isEditing && id && canDelete && (
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenDeleteProposalModal}
              disabled={deleting}
              className="h-10 px-3.5 rounded-xl border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FDF0EE] hover:text-[#9B3222] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
              title="Excluir esta proposta comercial"
              aria-label="Excluir esta proposta comercial"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}

          {/* Botão Cancelar do rodapé: abre o modal de cancelamento com validação de senha */}
          {isEditing && id && !isCancelled && (
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenCancelModal}
              className="h-10 px-4 rounded-xl border-[#FED7AA] text-[#C2410C] hover:bg-[#FFF7ED] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
              title="Cancelar esta proposta comercial com justificativa e senha de gerente/administrador"
            >
              <Ban className="h-4 w-4 text-[#EA580C]" />
              <span>Cancelar</span>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          {/* WhatsApp - Depto. Vendas (Dropdown COM VALORES / SEM VALORES) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                title="ENVIAR PROPOSTA VIA LINHA VENDAS (WA.ME)"
              >
                <MessageCircle className="h-4 w-4 text-[#2070A0]" />
                <span>
                  WhatsApp <span className="text-[10px] opacity-80">(Linha Vendas)</span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#2070A0]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl border-[#A5CBE3] min-w-[170px]">
              {canViewValues && (
                <DropdownMenuItem
                  onClick={() => handleSendWhatsApp(false)}
                  className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                >
                  COM VALORES
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => handleSendWhatsApp(true)}
                className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
              >
                SEM VALORES
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* E-mail (mailto) (Dropdown COM VALORES / SEM VALORES) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                title="GERAR E-MAIL COM A PROPOSTA FORMATADA NO CORPO"
              >
                <Mail className="h-4 w-4 text-[#2070A0]" />
                <span>E-mail</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#2070A0]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl border-[#A5CBE3] min-w-[170px]">
              {canViewValues && (
                <DropdownMenuItem
                  onClick={() => handleSendEmail(false)}
                  className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                >
                  COM VALORES
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => handleSendEmail(true)}
                className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
              >
                SEM VALORES
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Botão Duplicar */}
          {canAdd && (
            <Button
              type="button"
              variant="outline"
              disabled={duplicating || saving}
              onClick={handleDuplicateProposal}
              className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
              title="Duplicar esta proposta gerando um novo número sequencial do ano corrente"
            >
              {duplicating ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
              ) : (
                <Copy className="h-4 w-4 text-[#2070A0]" />
              )}
              <span>Duplicar</span>
            </Button>
          )}

          {/* Botão EXPORTAR PDF no rodapé ao lado de Imprimir (Dropdown COM VALORES / SEM VALORES) */}
          {(isAdmin || canPrint || canPrintWithValue) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  disabled={exportingPdf}
                  className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-bold uppercase inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                  title="EXPORTAR PROPOSTA PARA PDF"
                >
                  {exportingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                  ) : (
                    <FileDown className="h-4 w-4 text-[#2070A0]" />
                  )}
                  <span>EXPORTAR PDF</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#2070A0]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="rounded-xl border-[#A5CBE3] min-w-[170px]"
              >
                {canViewValues && (
                  <DropdownMenuItem
                    onClick={() => handleExportPdf(false)}
                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                  >
                    COM VALORES
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => handleExportPdf(true)}
                  className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                >
                  SEM VALORES
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Botão Imprimir no rodapé ENTRE Duplicar e Salvar Proposta (Dropdown COM VALORES / SEM VALORES) */}
          {canPrint && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
                  title="IMPRIMIR PROPOSTA"
                >
                  <Printer className="h-4 w-4 text-[#2070A0]" />
                  <span>Imprimir</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#2070A0]" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="rounded-xl border-[#A5CBE3] min-w-[170px]"
              >
                {canPrintWithValue && canViewValues && (
                  <DropdownMenuItem
                    onClick={() => handlePrint(false)}
                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#2070A0]"
                  >
                    COM VALORES
                  </DropdownMenuItem>
                )}
                {canPrintWithoutValue && (
                  <DropdownMenuItem
                    onClick={() => handlePrint(true)}
                    className="text-xs font-bold uppercase cursor-pointer py-2 text-[#22301E]"
                  >
                    SEM VALORES
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Botão SALVAR no rodapé ENTRE Imprimir e Gerar OS — mesma ação do Salvar do cabeçalho */}
          {!effectiveReadOnly && (isEditing ? canUpdate : canAdd) && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={handleSaveProposal}
              className="h-10 px-3.5 rounded-xl border-[#A5CBE3] text-[#2070A0] hover:bg-[#EFF6FA] text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
              title="SALVAR PROPOSTA"
              aria-label="SALVAR PROPOSTA"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
              ) : (
                <Save className="h-4 w-4 text-[#2070A0]" />
              )}
              <span>SALVAR</span>
            </Button>
          )}

          {/* Botão GERAR OS no rodapé ENTRE Imprimir e Salvar — só APROVADA sem OS */}
          {canGenerateOrderNow && (
            <Button
              type="button"
              disabled={generatingOrder || saving || duplicating}
              onClick={handleGenerateOrder}
              className="h-10 px-3.5 rounded-xl bg-[#2E7D32] hover:bg-[#256428] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs shrink-0"
              title="GERAR ORDEM DE SERVIÇO — CÓPIA FIEL DA PROPOSTA"
            >
              {generatingOrder ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                  <span>GERANDO OS...</span>
                </>
              ) : (
                <>
                  <ClipboardList className="h-4 w-4 text-white" />
                  <span>GERAR OS</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* DIÁLOGO: ESCOLHA NOVO CLIENTE (RÁPIDO OU COMPLETO) */}
      <NewClientChoiceDialog
        open={clientChoiceDialogOpen}
        onOpenChange={setClientChoiceDialogOpen}
        onChooseQuick={() => setQuickClientModalOpen(true)}
        onChooseFull={() => window.open('/clientes/novo', '_blank')}
      />

      {/* MODAL: NOVO CLIENTE RÁPIDO */}
      <QuickClientModal
        open={quickClientModalOpen}
        onOpenChange={setQuickClientModalOpen}
        defaultBillingReleased={false}
        sourceLabel="proposta de serviço"
        onSuccess={(newClient) => {
          setClients((prev) => {
            const exists = prev.some((c) => c.id === newClient.id)
            if (exists) return prev.map((c) => (c.id === newClient.id ? newClient : c))
            return [newClient, ...prev]
          })
          setClientId(newClient.id)
          // Solicitante fica EM BRANCO ao criar cliente novo — preenchimento manual ou via "BUSCAR NO CLIENTE"
        }}
      />

      {/* MODAL DE BUSCA DE CONTATOS DO CLIENTE (SOLICITANTE) */}
      <Dialog open={requesterLookupOpen} onOpenChange={setRequesterLookupOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-xl p-6 bg-white shadow-2xl">
          <DialogHeader className="text-left space-y-1">
            <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E] flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-[#5B8C51]" />
              Selecionar Solicitante do Pedido
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Contatos cadastrados para o cliente{' '}
              <strong>{selectedClient?.name || 'selecionado'}</strong>. Clique para preencher os
              campos do solicitante.
            </DialogDescription>
          </DialogHeader>

          {(() => {
            const companyContacts = parseClientContactList(selectedClient?.company_contacts)
            const purchaseContacts = parseClientContactList(selectedClient?.purchase_contacts)
            const allContacts: Array<ClientContactPerson & { source: string }> = [
              ...purchaseContacts.map((c) => ({ ...c, source: 'Setor de Compras' })),
              ...companyContacts.map((c) => ({ ...c, source: 'Contatos da Empresa' })),
            ]

            const handleSelectContact = (c: ClientContactPerson) => {
              if (c.name) setRequesterName(c.name.toUpperCase())
              if (c.phone) {
                setRequesterPhone(c.phone.toUpperCase())
              } else if (c.whatsapp && !requesterPhone) {
                setRequesterPhone(c.whatsapp.toUpperCase())
              }
              if (c.whatsapp) {
                setRequesterWhatsapp(c.whatsapp.toUpperCase())
              } else if (c.phone && !requesterWhatsapp) {
                setRequesterWhatsapp(c.phone.toUpperCase())
              }
              if (c.email) setRequesterEmail(c.email)
              setRequesterLookupOpen(false)
              toast({
                title: 'SOLICITANTE PREENCHIDO',
                description: `DADOS DE ${(c.name || 'CONTATO').toUpperCase()} CARREGADOS COM SUCESSO.`,
              })
            }

            if (allContacts.length === 0) {
              return (
                <div className="py-8 text-center space-y-3">
                  <div className="mx-auto w-12 h-12 rounded-full bg-[#F4F7F2] border border-[#DCE8D6] flex items-center justify-center text-[#6E7A68]">
                    <Search className="h-6 w-6 text-[#9AAB96]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#22301E]">
                      Nenhum contato encontrado
                    </p>
                    <p className="text-xs text-[#6E7A68] max-w-sm mx-auto">
                      O cliente selecionado ainda não possui contatos cadastrados no Setor de
                      Compras ou na Empresa. Você pode digitar manualmente ou abrir a ficha do
                      cliente para adicioná-los.
                    </p>
                  </div>
                  {selectedClient?.id && (
                    <Link
                      to={`/clientes/${selectedClient.id}`}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3F6B37] hover:underline pt-2"
                    >
                      Abrir ficha de {selectedClient.name} <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              )
            }

            return (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1 py-2">
                {allContacts.map((c, idx) => (
                  <div
                    key={`${c.name}-${idx}`}
                    onClick={() => handleSelectContact(c)}
                    className="p-3.5 rounded-2xl border border-[#DCE8D6] bg-[#F8FAF7] hover:bg-[#EDF4E9] hover:border-[#8FB887] cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#22301E] group-hover:text-[#2E7D32]">
                          {c.name || '(Sem nome)'}
                        </span>
                        {c.role && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-[#DCE8D6] text-[#3F6B37]">
                            {c.role}
                          </span>
                        )}
                        <span className="text-[10px] text-[#6E7A68] bg-[#E8F5E9] text-[#2E7D32] px-1.5 py-0.5 rounded font-medium">
                          {c.source}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#556350]">
                        {(c.whatsapp || c.phone) && (
                          <span className="flex items-center gap-1">
                            <span className="font-semibold text-[#6E7A68]">Tel/WhatsApp:</span>{' '}
                            {c.whatsapp || c.phone}
                          </span>
                        )}
                        {c.email && (
                          <span className="flex items-center gap-1">
                            <span className="font-semibold text-[#6E7A68]">E-mail:</span> {c.email}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 rounded-xl border-[#A5CBE3] text-[#2070A0] group-hover:bg-[#2070A0] group-hover:text-white shrink-0 font-semibold text-xs"
                    >
                      Selecionar
                    </Button>
                  </div>
                ))}
              </div>
            )
          })()}

          <DialogFooter className="border-t border-[#EDF4E9] pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRequesterLookupOpen(false)}
              className="rounded-xl border-[#DCE8D6] text-xs h-9 px-4"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: CADASTRO RÁPIDO DE TRANSPORTADORA */}
      <QuickTransportadoraModal
        open={quickTransportadoraModalOpen}
        onOpenChange={setQuickTransportadoraModalOpen}
        defaultName={freteTerceirizadoNome}
        onCreated={(newTransp) => {
          setTransportadorasList((prev) => {
            const exists = prev.some((t) => t.id === newTransp.id)
            if (exists) return prev.map((t) => (t.id === newTransp.id ? newTransp : t))
            return [newTransp, ...prev]
          })
          setFreteTerceirizadoNome(newTransp.nome)
          setFreteTerceirizadoPlaca(newTransp.placa)
          setFreteTerceirizadoCpf(newTransp.cpf)
          if (newTransp.telefone) {
            setFreteTerceirizadoTelefone(newTransp.telefone)
          }
          if (freteTipoTerceirizado !== 'Transportadora' && freteTipoTerceirizado !== 'O Próprio') {
            setFreteTipoTerceirizado('Transportadora')
          }
        }}
      />

      {/* MODAL DE AVISO E VALIDAÇÃO DE FATURAMENTO (> 6 MESES SEM COMPRA) */}
      <Dialog open={billingValidationModalOpen} onOpenChange={setBillingValidationModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2.5 text-[#B85D19]">
              <div className="p-2.5 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] shrink-0">
                <AlertTriangle className="h-5 w-5 text-[#B85D19]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E]">
                  Aviso de Faturamento — Cliente sem Compra Recente
                </DialogTitle>
                <p className="text-[11px] font-mono font-bold text-[#6E7A68]">
                  Proposta {officialNumber} · {selectedClient?.name || 'Cliente'}
                </p>
              </div>
            </div>
            <DialogDescription className="text-xs sm:text-sm text-[#22301E] pt-2 font-medium leading-relaxed">
              Cliente sem compras há {monthsWithoutPurchaseState} meses — faturamento condicionado à
              análise de crédito/liberação.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 my-2">
            {billingPermission.canRelease ? (
              <div className="p-3.5 rounded-2xl bg-[#F4F9F2] border border-[#A5D6A7] text-xs text-[#2E7D32] space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Permissão de Liberação Identificada</span>
                </div>
                <p className="text-[11px] text-[#3F6B37] leading-relaxed">
                  Você possui permissão de Financeiro ou Administrador. Ao validar, um registro será
                  formalizado no histórico de análise de crédito do cliente vinculado a esta
                  proposta comercial.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] text-xs text-[#B85D19] space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>Liberação Restrita ao Financeiro ou Administrador</span>
                </div>
                <p className="text-[11px] text-[#8C430E] leading-relaxed">
                  A liberação do faturamento para clientes sem compras recentes precisa ser efetuada
                  pelo Financeiro ou Administrador. Solicite a liberação ao responsável antes de
                  aprovar com faturamento a prazo.
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBillingValidationModalOpen(false)}
              className="rounded-xl border-[#DCE8D6] text-xs font-semibold h-10 px-4"
            >
              Voltar
            </Button>

            {billingPermission.canRelease && (
              <Button
                type="button"
                disabled={validatingBilling}
                onClick={handleConfirmBillingValidation}
                className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold h-10 px-4 shadow-[0_2px_8px_rgba(32,112,160,0.25)] flex items-center gap-1.5"
              >
                {validatingBilling ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Validando...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                    <span>Estou ciente — Validar</span>
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE SOLICITAÇÃO DE AUMENTO DE LIMITE DE CRÉDITO */}
      <Dialog open={limitIncreaseModalOpen} onOpenChange={setLimitIncreaseModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2.5 text-[#2E7D32]">
              <div className="p-2.5 rounded-2xl bg-[#EDF4E9] border border-[#CDE1C8] shrink-0">
                <ArrowUp className="h-5 w-5 text-[#2E7D32]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E]">
                  Solicitação de Aumento de Limite de Crédito
                </DialogTitle>
                <p className="text-[11px] font-mono font-bold text-[#6E7A68]">
                  Proposta {officialNumber} · {selectedClient?.name || 'Cliente'}
                </p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#556350] pt-1 leading-relaxed">
              Informe o valor desejado e a justificativa para que o setor Financeiro avalie o
              aumento do limite de crédito do cliente.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 my-2">
            {selectedClient && (
              <div className="p-3 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] flex items-center justify-between text-xs">
                <span className="text-[#6E7A68]">Limite atual de crédito:</span>
                <span className="font-mono font-bold text-[#22301E]">
                  {formatCurrencyBRL(Number(selectedClient.credit_limit) || 0)}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="modal_req_limit_val" className="text-xs font-semibold text-[#22301E]">
                Valor Solicitado <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                id="modal_req_limit_val"
                type="text"
                inputMode="decimal"
                placeholder="R$ 0,00"
                value={
                  limitIncreaseRawInput ||
                  (limitIncreaseRequestedAmount > 0
                    ? formatCurrencyBRL(limitIncreaseRequestedAmount)
                    : '')
                }
                onChange={(e) => {
                  const raw = e.target.value
                  setLimitIncreaseRawInput(raw)
                  const numeric = parseCurrencyInput(raw)
                  setLimitIncreaseRequestedAmount(numeric)
                }}
                onBlur={() => {
                  if (limitIncreaseRequestedAmount > 0) {
                    setLimitIncreaseRawInput(formatCurrencyBRL(limitIncreaseRequestedAmount))
                  } else {
                    setLimitIncreaseRawInput('')
                  }
                }}
                className="h-11 rounded-xl border-[#DCE8D6] bg-white text-sm font-mono font-bold"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="modal_req_limit_just"
                className="text-xs font-semibold text-[#22301E]"
              >
                Justificativa <span className="text-[#C76A5A]">*</span>
              </Label>
              <Textarea
                id="modal_req_limit_just"
                rows={3}
                value={limitIncreaseJustification}
                onChange={(e) => setLimitIncreaseJustification(e.target.value)}
                placeholder="Informe o motivo da solicitação (ex.: pedido expressivo, histórico positivo, demanda recorrente)..."
                className="rounded-xl border-[#DCE8D6] bg-white text-xs resize-y min-h-[70px]"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-3 pt-2 border-t border-[#EDF4E9]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLimitIncreaseModalOpen(false)}
              className="rounded-xl border-[#DCE8D6] text-xs font-semibold h-10 px-4"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={
                sendingLimitIncrease ||
                !limitIncreaseRequestedAmount ||
                limitIncreaseRequestedAmount <= 0 ||
                !limitIncreaseJustification.trim()
              }
              onClick={handleConfirmRequestLimitIncrease}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold h-10 px-5 flex items-center gap-2 shadow-xs"
            >
              {sendingLimitIncrease ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Transmitindo...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  <span>Enviar ao Financeiro</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO PÓS-IMPRESSÃO: "Deseja imprimir sem valor em seguida?" */}
      <Dialog open={postPrintDialogOpen} onOpenChange={setPostPrintDialogOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <Printer className="h-5 w-5 text-[#5B8C51]" />
              Impressão da Proposta
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Você acabou de imprimir a proposta com valor. Deseja realizar a impressão da versão
              técnica <strong>sem valor</strong> em seguida para a equipe de fábrica?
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
            <Button
              type="button"
              onClick={() => {
                setPostPrintDialogOpen(false)
                setTimeout(() => {
                  handlePrint(true)
                }, 150)
              }}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white font-semibold"
            >
              Sim, Imprimir Sem Valor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CANCELAMENTO DA PROPOSTA COM VALIDAÇÃO DE SENHA DE GERENTE/ADMIN */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg p-6 bg-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] flex items-center gap-2">
              <Ban className="h-5 w-5 text-[#C76A5A]" />
              Cancelar Proposta Comercial
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] leading-relaxed pt-1">
              Confirme o cancelamento da proposta comercial{' '}
              <strong className="text-[#22301E] font-mono">{officialNumber}</strong>. O cancelamento
              torna a proposta somente-leitura, impede geração de Ordem de Serviço e exige
              autorização de um gerente ou administrador com validação de senha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            {/* 1. Motivo do Cancelamento (obrigatório) */}
            <div className="space-y-1.5">
              <Label htmlFor="cancel_reason" className="text-xs font-semibold text-[#22301E]">
                Motivo do cancelamento <span className="text-[#C76A5A]">* (obrigatório)</span>
              </Label>
              <Textarea
                id="cancel_reason"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Descreva detalhadamente o motivo do cancelamento da proposta..."
                rows={3}
                className="rounded-xl border-[#DCE8D6] text-xs resize-y min-h-[72px]"
              />
              {!cancelReason.trim() && (
                <p className="text-[11px] text-[#C76A5A]">
                  O preenchimento do motivo do cancelamento é obrigatório.
                </p>
              )}
            </div>

            {/* 2. Responsável pelo Cancelamento (pré-preenchido com usuário logado) */}
            <div className="space-y-1.5">
              <Label htmlFor="cancel_resp" className="text-xs font-semibold text-[#22301E]">
                Responsável pelo cancelamento
              </Label>
              <Input
                id="cancel_resp"
                type="text"
                value={cancelResponsibleName}
                onChange={(e) => setCancelResponsibleName(e.target.value)}
                placeholder="Nome do responsável"
                className="h-10 rounded-xl border-[#DCE8D6] bg-gray-50/60 text-xs font-medium"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Pré-preenchido automaticamente com o usuário atualmente autenticado.
              </p>
            </div>

            {/* 3. Autorização: Select de Gerentes/Administradores */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">
                Gerente ou Administrador autorizador <span className="text-[#C76A5A]">*</span>
              </Label>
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
                      <span className="text-[#6E7A68]">
                        ({m.roleTitle || 'Gerente/Administrador'})
                      </span>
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

            {/* 4. Campo de Senha do Gerente/Administrador */}
            <div className="space-y-1.5">
              <Label htmlFor="mgr_pass" className="text-xs font-semibold text-[#22301E]">
                Senha do Gerente ou Administrador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                id="mgr_pass"
                type="password"
                value={managerPassword}
                onChange={(e) => setManagerPassword(e.target.value)}
                placeholder="Digite a senha para confirmar..."
                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                autoComplete="current-password"
              />
              <p className="text-[10px] text-[#6E7A68]">
                A validação será realizada de forma segura pelo serviço de credenciais.
              </p>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-3 border-t border-[#EDF4E9] pt-3">
            <Button
              type="button"
              variant="outline"
              disabled={cancelling}
              onClick={() => {
                setCancelModalOpen(false)
                setCancelReason('')
                setManagerPassword('')
              }}
              className="rounded-xl border-[#DCE8D6] text-xs h-10 px-4"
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
              onClick={handleConfirmCancelProposal}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white font-semibold text-xs h-10 px-4"
            >
              {cancelling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  Validando e Cancelando...
                </>
              ) : (
                'Confirmar Cancelamento'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE CONFIRMAÇÃO DE REENVIO DE PROPOSTA CANCELADA */}
      <Dialog open={resendConfirmDialogOpen} onOpenChange={setResendConfirmDialogOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg text-[#B85D19] flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#B85D19]" />
              Proposta Cancelada — Confirmar Envio
            </DialogTitle>
            <DialogDescription className="text-xs text-[#22301E] pt-1 leading-relaxed">
              Esta proposta <strong className="font-mono">{officialNumber}</strong> encontra-se{' '}
              <strong className="text-[#C76A5A]">CANCELADA</strong> no sistema. Deseja realmente
              enviá-la ao cliente via {pendingResendAction === 'whatsapp' ? 'WhatsApp' : 'E-mail'}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setResendConfirmDialogOpen(false)
                setPendingResendAction(null)
              }}
              className="rounded-xl border-[#DCE8D6]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              onClick={async () => {
                const action = pendingResendAction
                setResendConfirmDialogOpen(false)
                setPendingResendAction(null)
                if (action === 'whatsapp') {
                  promptAttachAndSend('whatsapp')
                } else if (action === 'email') {
                  promptAttachAndSend('email')
                }
              }}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white font-semibold"
            >
              Sim, Enviar Mesmo Assim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: REVERTER STATUS COMERCIAL (Aprovada → Enviada/Em Digitação; Não Aprovada → Enviada) */}
      <Dialog open={revertStatusDialogOpen} onOpenChange={setRevertStatusDialogOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-md max-h-[85vh] overflow-y-auto p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2.5 text-left">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-2xl bg-[#EFF6FA] border border-[#A5CBE3] shrink-0">
                <ArrowUp className="h-5 w-5 text-[#2070A0]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-lg text-[#22301E]">
                  Reverter Status da Proposta
                </DialogTitle>
                <p className="text-[11px] font-mono font-bold text-[#6E7A68]">{officialNumber}</p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#556350] leading-relaxed pt-1">
              Use esta ação quando o cliente aprovou sem querer pelo link de aprovação ou desistiu.
              A proposta volta para trás em PAR CONSISTENTE (status + status comercial) e a resposta
              registrada do cliente é limpa, voltando a ficar pendente de resposta.
            </DialogDescription>
          </DialogHeader>

          <fieldset className="grid grid-cols-1 gap-2 py-2">
            <legend className="sr-only">Escolha o status de destino da reversão</legend>
            {(() => {
              const currentNorm = normalizeCommercialStatusName(commercialStatus) || ''
              const targetOptions: Array<{
                value: 'Enviada' | 'Em Digitação'
                label: string
                hint: string
              }> =
                currentNorm === 'Aprovada'
                  ? [
                      {
                        value: 'Enviada',
                        label: 'Enviada',
                        hint: 'Volta para ENVIADA (o cliente pode aprovar novamente pelo link)',
                      },
                      {
                        value: 'Em Digitação',
                        label: 'Em Digitação',
                        hint: 'Volta para EDIÇÃO — a proposta volta a poder ser editada',
                      },
                    ]
                  : [
                      {
                        value: 'Enviada',
                        label: 'Enviada',
                        hint: 'Volta para ENVIADA (o cliente pode responder novamente pelo link)',
                      },
                    ]
              return targetOptions.map((opt) => {
                const checked = revertTarget === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={revertingStatus}
                    onClick={() => setRevertTarget(opt.value)}
                    className={`flex flex-col items-start gap-0.5 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2070A0] ${
                      checked
                        ? 'border-[#2070A0] bg-[#2070A0]/10'
                        : 'border-[#DCE8D6] bg-white hover:bg-[#EFF6FA]'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center gap-2 text-xs font-bold ${
                        checked ? 'text-[#2070A0]' : 'text-[#22301E]'
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full inline-block shrink-0 ${checked ? 'bg-[#2070A0]' : 'border border-[#9CB8A8] bg-transparent'}`}
                        aria-hidden="true"
                      />
                      {opt.label}
                    </span>
                    <span className="pl-[18px] text-[10px] leading-snug text-[#6E7A68]">
                      {opt.hint}
                    </span>
                  </button>
                )
              })
            })()}
          </fieldset>

          {(refOrderNumber || '').trim() && (
            <p className="flex items-start gap-1.5 rounded-xl border border-[#E4C87F] bg-[#FFFBEB] px-3 py-2 text-[10px] leading-snug text-[#8A5A00]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                ATENÇÃO: esta proposta POSSUI ORDEM DE SERVIÇO VINCULADA (
                <strong className="font-mono">{(refOrderNumber || '').trim()}</strong>). Reverter o
                status NÃO altera a OS — verifique a situação dela depois.
              </span>
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              disabled={revertingStatus}
              onClick={() => setRevertStatusDialogOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={revertingStatus}
              onClick={handleConfirmRevertStatus}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white font-semibold"
            >
              {revertingStatus ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Revertendo...
                </>
              ) : (
                'Confirmar Reversão'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ITEM 2: MODAL PÓS-SALVAMENTO: "Enviar a proposta?" com 4 opções */}
      <Dialog open={postSaveModalOpen} onOpenChange={setPostSaveModalOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2.5 text-[#2E7D32]">
              <div className="p-2.5 rounded-2xl bg-[#E8F5E9] border border-[#A5D6A7] shrink-0">
                <Check className="h-5 w-5 text-[#2E7D32] stroke-[3]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                  Enviar a proposta?
                </DialogTitle>
                <p className="text-[11px] font-mono font-bold text-[#6E7A68]">
                  Proposta {officialNumber} salva com sucesso!
                </p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#556350] leading-relaxed pt-1">
              Deseja transmitir a proposta comercial ao cliente agora? Escolha uma das opções
              abaixo:
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2.5 py-3">
            {/* Opção 1: WhatsApp */}
            <Button
              type="button"
              variant="outline"
              disabled={sendingPostSave}
              onClick={() => {
                setPostSaveModalOpen(false)
                promptAttachAndSend('whatsapp')
              }}
              className="h-11 justify-start px-4 rounded-xl border-[#A5CBE3] hover:bg-[#EFF6FA] text-xs font-semibold text-[#2070A0] flex items-center gap-2.5"
            >
              <MessageCircle className="h-4 w-4 text-[#25D366] shrink-0" />
              <span>Enviar via WhatsApp</span>
            </Button>

            {/* Opção 2: E-mail */}
            <Button
              type="button"
              variant="outline"
              disabled={sendingPostSave}
              onClick={() => {
                setPostSaveModalOpen(false)
                promptAttachAndSend('email')
              }}
              className="h-11 justify-start px-4 rounded-xl border-[#A5CBE3] hover:bg-[#EFF5FC] text-xs font-semibold text-[#245D9E] flex items-center gap-2.5"
            >
              <Mail className="h-4 w-4 text-[#245D9E] shrink-0" />
              <span>Enviar via E-mail</span>
            </Button>
          </div>

          <DialogFooter className="mt-1">
            <Button
              type="button"
              variant="ghost"
              disabled={sendingPostSave}
              onClick={() => setPostSaveModalOpen(false)}
              className="w-full rounded-xl text-xs text-[#6E7A68] hover:text-[#22301E] hover:bg-[#F4F7F2] h-9"
            >
              Agora não
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIÁLOGO: PERGUNTAR SE QUER ANEXAR ARQUIVOS ANTES DO ENVIO (WhatsApp / E-mail) */}
      <Dialog open={attachPromptDialogOpen} onOpenChange={setAttachPromptDialogOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2.5 text-left">
            {/* IDENTIFICAÇÃO DA EMPRESA COM LOGO EM CORES ORIGINAIS */}
            {(() => {
              const cLogo = getCompanyLogoUrl(companyProfile)
              const cName = (
                companyProfile?.legal_name ||
                companyProfile?.trade_name ||
                companyProfile?.company_name ||
                'MRT BUSMAR'
              ).toUpperCase()

              return (
                <div className="flex items-center justify-between pb-2 border-b border-[#EDF4E9]">
                  <div className="flex items-center gap-2.5">
                    {cLogo && !companyLogoFailed ? (
                      <div className="h-9 w-auto max-w-[120px] bg-white rounded-lg flex items-center justify-center p-0.5 border border-[#DCE8D6] shrink-0">
                        <img
                          src={cLogo}
                          alt={cName}
                          onError={() => setCompanyLogoFailed(true)}
                          className="max-h-8 max-w-full object-contain"
                          style={{ filter: 'none', colorScheme: 'light' }}
                        />
                      </div>
                    ) : (
                      <div className="h-8 w-8 rounded-lg bg-[#2070A0] text-white flex items-center justify-center font-bold text-xs shrink-0">
                        MB
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold text-[#22301E] uppercase block truncate leading-tight">
                        {cName}
                      </span>
                      <span className="text-[9px] text-[#2070A0] font-bold uppercase tracking-wider block">
                        MINHA EMPRESA · REMETENTE
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#EBF3E8] border border-[#C5DDC0] text-[#3F6B37] uppercase shrink-0">
                    {officialNumber}
                  </span>
                </div>
              )
            })()}

            <div className="flex items-center gap-2.5 text-[#3F6B37] pt-1">
              <div className="p-2.5 rounded-2xl bg-[#EBF3E8] border border-[#C5DDC0] shrink-0">
                <Paperclip className="h-5 w-5 text-[#3F6B37]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                  ANEXAR ARQUIVOS À PROPOSTA?
                </DialogTitle>
                <p className="text-[11px] font-mono font-bold text-[#6E7A68]">
                  {pendingSendTarget === 'whatsapp'
                    ? 'ENVIO VIA WHATSAPP'
                    : pendingSendTarget === 'email'
                      ? 'ENVIO VIA E-MAIL'
                      : 'ENVIO VIA WHATSAPP E E-MAIL'}
                </p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#556350] leading-relaxed pt-1 uppercase font-medium">
              DESEJA ANEXAR ARQUIVOS (PDF, DESENHOS DWG/DXF, FOTOS OU COMPROVANTES) PARA SEREM
              ENVIADOS JUNTO ABAIXO DA PROPOSTA?
            </DialogDescription>
          </DialogHeader>

          {/* Área de seleção de arquivos caso o usuário queira anexar */}
          <div className="space-y-3 py-2">
            <input
              ref={sendFilesInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf,.zip,.rar,.doc,.docx,.xls,.xlsx"
              className="hidden"
              onChange={(e) => {
                const files = e.target.files
                if (files && files.length > 0) {
                  const arr = Array.from(files)
                  setSelectedLocalFilesForSend((prev) => [...prev, ...arr])
                }
                if (sendFilesInputRef.current) sendFilesInputRef.current.value = ''
              }}
            />

            <Button
              type="button"
              variant="outline"
              onClick={() => sendFilesInputRef.current?.click()}
              className="w-full h-11 rounded-xl border-dashed border-2 border-[#A5CBE3] hover:bg-[#EFF6FA] text-xs font-semibold text-[#2070A0] flex items-center justify-center gap-2"
            >
              <Upload className="h-4 w-4" />
              <span>Escolher Arquivos para Anexar</span>
            </Button>

            {selectedLocalFilesForSend.length > 0 && (
              <div className="rounded-2xl border border-[#DCE8D6] bg-[#F8FAF7] p-3 space-y-1.5 max-h-40 overflow-y-auto">
                <p className="text-[11px] font-bold text-[#22301E] flex items-center justify-between">
                  <span>Arquivos selecionados ({selectedLocalFilesForSend.length}):</span>
                  <button
                    type="button"
                    onClick={() => setSelectedLocalFilesForSend([])}
                    className="text-[10px] text-[#C76A5A] hover:underline"
                  >
                    Limpar
                  </button>
                </p>
                {selectedLocalFilesForSend.map((file, idx) => (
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
              disabled={uploadingSendFiles}
              onClick={() => handleProceedSend(false)}
              className="rounded-xl border-[#DCE8D6] text-xs h-10 px-4 text-[#6E7A68] hover:text-[#22301E]"
            >
              Não, Enviar sem Anexos
            </Button>
            <Button
              type="button"
              disabled={uploadingSendFiles}
              onClick={() => handleProceedSend(true)}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold h-10 px-4"
            >
              {uploadingSendFiles ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Enviando...
                </>
              ) : (
                `Sim, Enviar com ${selectedLocalFilesForSend.length} Anexo(s)`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ITEM 4: MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE COMENTÁRIO */}
      <Dialog open={deleteCommentModalOpen} onOpenChange={setDeleteCommentModalOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2.5 text-[#C76A5A]">
              <div className="p-2.5 rounded-2xl bg-[#FFF8F7] border border-[#F6C6C0] shrink-0">
                <Trash2 className="h-5 w-5 text-[#C76A5A]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-lg text-[#22301E]">
                  Excluir Comentário Interno
                </DialogTitle>
                <p className="text-[11px] text-[#6E7A68]">Esta ação não poderá ser desfeita</p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#22301E] pt-2 font-medium leading-relaxed">
              Tem certeza que deseja excluir este comentário?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <Button
              type="button"
              variant="outline"
              disabled={deletingComment}
              onClick={() => {
                setDeleteCommentModalOpen(false)
                setCommentToDeleteId(null)
              }}
              className="rounded-xl border-[#DCE8D6] text-xs h-9 px-4"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingComment}
              onClick={handleConfirmDeleteComment}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white text-xs font-semibold h-9 px-4"
            >
              {deletingComment ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Excluindo...
                </>
              ) : (
                'Confirmar'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ITEM 4: MODAL DE CONFIRMAÇÃO DE REMOÇÃO DE ANEXO DO COMENTÁRIO */}
      <Dialog open={deleteCommentAttModalOpen} onOpenChange={setDeleteCommentAttModalOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto p-6 bg-white shadow-2xl">
          <DialogHeader className="space-y-2 text-left">
            <div className="flex items-center gap-2.5 text-[#C76A5A]">
              <div className="p-2.5 rounded-2xl bg-[#FFF8F7] border border-[#F6C6C0] shrink-0">
                <Trash2 className="h-5 w-5 text-[#C76A5A]" />
              </div>
              <div>
                <DialogTitle className="font-serif italic text-lg text-[#22301E]">
                  Remover Anexo do Comentário
                </DialogTitle>
                <p className="text-[11px] text-[#6E7A68]">Confirmação de remoção</p>
              </div>
            </div>
            <DialogDescription className="text-xs text-[#22301E] pt-2 font-medium leading-relaxed">
              Tem certeza que deseja remover este anexo do comentário?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteCommentAttModalOpen(false)
                setCommentAttToDelete(null)
              }}
              className="rounded-xl border-[#DCE8D6] text-xs h-9 px-4"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmRemoveCommentAttachment}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white text-xs font-semibold h-9 px-4"
            >
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE ESCOLHA DO CLIENTE DE E-MAIL */}
      <EmailClientChoiceModal
        open={emailChoiceModalOpen}
        onOpenChange={setEmailChoiceModalOpen}
        currentPreference={getPreferredEmailClient()}
        onSelect={(clientOption, remember) => {
          if (remember) {
            setPreferredEmailClient(clientOption)
          }
          void dispatchEmailWithClient(
            clientOption,
            pendingEmailAttachments,
            pendingEmailHidePrices,
          )
        }}
      />

      {/* [0.0.1045] MODAL DE ENVIO COM DESTINATÁRIO LIVRE — usado pelo botão ENVIAR
          e agora também pelos botões WhatsApp/E-mail do topo (envio clássico) */}
      <SendRecipientModal
        open={quickSendModalOpen}
        onOpenChange={setQuickSendModalOpen}
        title="ENVIAR PROPOSTA"
        description="ESCOLHA O CANAL E O DESTINATÁRIO — CAMPOS EDITÁVEIS"
        defaultPhone={quickSendPhoneDefault}
        defaultEmail={quickSendEmailDefault}
        whatsappLabel="WHATSAPP"
        emailLabel="E-MAIL"
        enableExtras
        banks={quickSendBanks}
        defaultBankId={quickSendDefaultBankId}
        units={quickSendUnits}
        defaultUnitId={quickSendDefaultUnitId}
        operatingHoursText={quickSendOperatingHoursText}
        pickupHoursText={resolvePickupHoursText(companyProfile)}
        clientRecipients={quickSendClientRecipients}
        copyRecipients={quickSendClientRecipients}
        docFormat="link"
        onSend={handleQuickSend}
      />

      {/* ITEM 5: MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DA PROPOSTA COM VERIFICAÇÃO DE OS VINCULADA */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="w-[95vw] rounded-3xl border-[#DCE8D6] sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader className="space-y-2">
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-[#C76A5A]" />
              Excluir Proposta Comercial?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] leading-relaxed">
              Tem certeza que deseja excluir esta proposta?
            </DialogDescription>
            <div className="p-2.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs font-mono font-bold text-[#22301E]">
              {officialNumber}
            </div>

            {/* Alerta em destaque se houver OS vinculada (bloqueia o botão Confirmar) */}
            {(linkedOsInfo || (refOrderNumber && refOrderNumber.trim())) && (
              <div className="p-3.5 rounded-2xl bg-[#FFF8F7] border-2 border-[#F6C6C0] text-xs text-[#C76A5A] font-medium space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-sm">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#C76A5A]" />
                  <span>Proposta vinculada à Ordem de Serviço</span>
                </div>
                <p className="leading-relaxed">
                  Proposta vinculada à Ordem de Serviço{' '}
                  <strong className="font-mono text-[#9B3222]">
                    {linkedOsInfo?.number || refOrderNumber}
                  </strong>
                  . Exclua primeiro a Ordem de Serviço.
                </p>
              </div>
            )}
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6] h-10 px-4 text-xs font-semibold"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                deleting ||
                checkingLinkedOs ||
                Boolean(linkedOsInfo) ||
                Boolean(refOrderNumber && refOrderNumber.trim())
              }
              onClick={handleDeleteProposal}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white h-10 px-4 text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Excluindo...
                </>
              ) : (
                'Confirmar'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* [0.0.1255] Rodapé da ficha: botão Voltar à lista (mesmo padrão do rodapé da OS) */}
      <div className="mt-6 flex justify-end border-t border-[#DCE8D6] pt-4 pb-2">
        <Link
          to="/propostas"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCE8D6] bg-white px-4 text-xs font-semibold text-[#22301E] hover:bg-[#F4F7F2]"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar à lista
        </Link>
      </div>
    </div>
  )
}
