import React, { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  Trash2,
  Printer,
  Building,
  User,
  MapPin,
  UserCheck,
  Phone,
  Mail,
  FileText,
  DollarSign,
  Receipt,
  Upload,
  Paperclip,
  X,
  Search,
  Loader2,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  CreditCard,
  Edit2,
  Plus,
  AlertTriangle,
  Download,
  Send,
  Clock,
  ShoppingBag,
  Calendar,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getClientById,
  createClient,
  updateClient,
  deleteClient,
  getClientAttachmentUrl,
  normalizeAttachmentCategory,
  type ClientModel,
  type AttachmentCategory,
  type AttachmentMeta,
  type CreditStatus,
} from '@/services/clients'
import {
  CREDIT_STATUS_LABELS,
  CREDIT_STATUS_BADGE_CLASSES,
  getCreditAnalysisHistory,
  requestCreditAnalysis,
  updateCreditAnalysisStatus,
  type CreditAnalysisHistoryModel,
} from '@/services/creditAnalysis'
import { formatCurrencyBRL, formatDate2Digits, formatDateTime2Digits } from '@/lib/formatters'
import {
  getPaymentMethods,
  type PaymentMethodModel,
  formatPaymentMethodLabel,
} from '@/services/paymentMethods'
import {
  getClientNotes,
  createClientNote,
  updateClientNote,
  deleteClientNote,
  type ClientNoteModel,
} from '@/services/clientNotes'
import {
  getBillingReleaseHistory,
  createBillingReleaseHistory,
  type BillingReleaseHistoryModel,
} from '@/services/billingReleaseHistory'
import {
  cleanDigits,
  formatCnpj,
  formatCep,
  formatPhone,
  formatCpf,
  lookupCnpj,
  lookupCep,
} from '@/services/externalLookup'
import {
  getClientDebtSummary,
  getFinanceEntries,
  type ClientDebtSummary,
  type FinanceEntryModel,
} from '@/services/finance'
import {
  getServiceProposals,
  formatProposalOfficialNumber,
  type ServiceProposalModel,
} from '@/services/serviceProposals'
import { parseClientContactList, type ClientContactPerson } from '@/services/clients'
import { checkBillingPermission, type BillingPermissionResult } from '@/services/billingPermissions'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'

interface StagedAttachment {
  file: File
  category: AttachmentCategory
}

const BRAZIL_STATES = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
]

export default function ClienteForm() {
  const { id } = useParams<{ id: string }>()
  const isEditing = Boolean(id && id !== 'novo')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const { canViewFiles, canDeleteFiles } = useModulePermission('clientes')

  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // Tipo de Pessoa: PJ (Pessoa Jurídica) ou PF (Pessoa Física)
  const [personType, setPersonType] = useState<'PJ' | 'PF'>('PJ')

  // Liberação para Faturamento & Auditoria de Liberação
  const [billingReleased, setBillingReleased] = useState<boolean>(false)
  const [releaseResponsible, setReleaseResponsible] = useState<string>('')
  const [releaseDate, setReleaseDate] = useState<string>('')

  // Histórico das 5 últimas alterações na liberação para faturamento
  const [billingHistory, setBillingHistory] = useState<BillingReleaseHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false)
  // Guarda o valor original persistido no banco para detectar mudança
  const [initialBillingReleased, setInitialBillingReleased] = useState<boolean>(false)

  // Débitos em Atraso (identificado automaticamente pelo Módulo Financeiro)
  const [debtSummary, setDebtSummary] = useState<ClientDebtSummary>({
    hasDebts: false,
    overdueCount: 0,
    overdueTotal: 0,
    entries: [],
  })

  // Permissão restrita para Liberação para Faturamento e Condições de Crédito
  const [permission, setPermission] = useState<BillingPermissionResult>({
    canRelease: false,
    isAdmin: false,
    isFinanceRole: false,
  })

  // Vendedor / Responsável Comercial pelo Cadastro (Usuário logado no cadastro)
  const [responsibleName, setResponsibleName] = useState<string>('')
  const [responsibleUserId, setResponsibleUserId] = useState<string>('')

  // Empresa (dados carregados para referência)
  const [, setCompanyProfile] = useState<CompanyProfileModel | null>(null)

  // Condições de Pagamento & Crédito Aprovado (quando faturamento liberado)
  const [paymentMethodsList, setPaymentMethodsList] = useState<PaymentMethodModel[]>([])
  const [paymentTerm, setPaymentTerm] = useState<string>('')
  const [approvedCredit, setApprovedCredit] = useState<string>('')

  // Análise de Crédito (Versão 0.0.76 / 0.0.77)
  const [creditStatus, setCreditStatus] = useState<CreditStatus>('somente_a_vista')
  const [creditLimit, setCreditLimit] = useState<string>('')
  const [creditNotes, setCreditNotes] = useState<string>('')
  const [creditAnalyzedAt, setCreditAnalyzedAt] = useState<string>('')
  const [creditAnalyzedByName, setCreditAnalyzedByName] = useState<string>('')
  const [creditRequestedAt, setCreditRequestedAt] = useState<string>('')
  const [creditRequestedByName, setCreditRequestedByName] = useState<string>('')
  const [creditProposalNumber, setCreditProposalNumber] = useState<string>('')
  const [lastPurchaseDate, setLastPurchaseDate] = useState<string>('')
  const [creditAnalysisHistoryList, setCreditAnalysisHistoryList] = useState<
    CreditAnalysisHistoryModel[]
  >([])
  const [loadingCreditHistory, setLoadingCreditHistory] = useState<boolean>(false)

  // Modais de Análise de Crédito
  const [requestModalOpen, setRequestModalOpen] = useState(false)
  const [requestNotesInput, setRequestNotesInput] = useState('')
  const [requestProposalNumberInput, setRequestProposalNumberInput] = useState('')
  const [sendingRequest, setSendingRequest] = useState(false)

  const [concludeModalOpen, setConcludeModalOpen] = useState(false)
  const [concludeStatus, setConcludeStatus] = useState<CreditStatus>('liberado_limite')
  const [concludeLimitInput, setConcludeLimitInput] = useState('')
  const [concludeNotesInput, setConcludeNotesInput] = useState('')
  const [concludingAnalysis, setConcludingAnalysis] = useState(false)

  const [uploadingCreditDoc, setUploadingCreditDoc] = useState(false)
  const creditFileInputRef = React.useRef<HTMLInputElement>(null)

  // 1. Dados Principais (PJ ou PF)
  const [name, setName] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [cpf, setCpf] = useState('')
  const [rg, setRg] = useState('')
  const [stateRegistration, setStateRegistration] = useState('')
  const [municipalRegistration, setMunicipalRegistration] = useState('')
  const [nire, setNire] = useState('')
  const [searchingCnpj, setSearchingCnpj] = useState(false)

  // 2. Endereço e Localização
  const [postalCode, setPostalCode] = useState('')
  const [address, setAddress] = useState('')
  const [number, setNumber] = useState('')
  const [complement, setComplement] = useState('')
  const [neighborhood, setNeighborhood] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('RJ')
  const [searchingCep, setSearchingCep] = useState(false)

  // 3. Contatos Estruturados (Setor de Compras, Setor Financeiro / Contas a Pagar, Contatos da Empresa)
  const [purchaseContact, setPurchaseContact] = useState<ClientContactPerson>({
    name: '',
    role: '',
    whatsapp: '',
    email: '',
    birthday: '',
  })
  const [financeContact, setFinanceContact] = useState<ClientContactPerson>({
    name: '',
    role: '',
    whatsapp: '',
    email: '',
    birthday: '',
  })
  const [companyContactsList, setCompanyContactsList] = useState<ClientContactPerson[]>([
    { name: '', role: '', whatsapp: '', email: '', birthday: '' },
  ])

  // Campos legados mantidos para compatibilidade com busca e backend existente
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [purchaseEmail, setPurchaseEmail] = useState('')
  const [purchasePhone, setPurchasePhone] = useState('')
  const [purchaseWhatsapp, setPurchaseWhatsapp] = useState('')
  const [financeEmail, setFinanceEmail] = useState('')
  const [financePhone, setFinancePhone] = useState('')
  const [financeWhatsapp, setFinanceWhatsapp] = useState('')

  // Últimas Compras e Títulos a Vencer (para substituir Status de Débitos)
  const [recentProposals, setRecentProposals] = useState<ServiceProposalModel[]>([])
  const [loadingRecentProposals, setLoadingRecentProposals] = useState(false)
  const [pendingReceivables, setPendingReceivables] = useState<FinanceEntryModel[]>([])
  const [loadingPendingReceivables, setLoadingPendingReceivables] = useState(false)

  // 6. Fiscal
  const [invoiceEmail, setInvoiceEmail] = useState('')

  // 7. Observações (Lista interativa de observações internas com CRUD)
  const [notes, setNotes] = useState('')
  const [clientNotesList, setClientNotesList] = useState<ClientNoteModel[]>([])
  const [loadingNotes, setLoadingNotes] = useState(false)
  const [noteModalOpen, setNoteModalOpen] = useState(false)
  const [editingNote, setEditingNote] = useState<ClientNoteModel | null>(null)
  const [noteContentInput, setNoteContentInput] = useState('')
  const [savingNote, setSavingNote] = useState(false)
  const [deleteNoteModalOpen, setDeleteNoteModalOpen] = useState(false)
  const [noteToDelete, setNoteToDelete] = useState<ClientNoteModel | null>(null)
  const [deletingNote, setDeletingNote] = useState(false)

  // 9. Anexos e documentos
  const [existingAttachments, setExistingAttachments] = useState<string[]>([])
  const [attachmentsMeta, setAttachmentsMeta] = useState<AttachmentMeta[]>([])
  const [stagedFiles, setStagedFiles] = useState<StagedAttachment[]>([])
  const [defaultNewCategory, setDefaultNewCategory] =
    useState<AttachmentCategory>('Contrato Social')
  const [clientRecord, setClientRecord] = useState<ClientModel | null>(null)

  // Erros de validação
  const [errors, setErrors] = useState<{ [key: string]: string }>({})

  // Nome do usuário logado atual formatado
  const currentLoggedUserName = user?.name || user?.email || 'Operador Logado'

  // Verifica permissão do usuário logado (Admin ou Financeiro)
  useEffect(() => {
    checkBillingPermission(user).then((res) => {
      setPermission(res)
    })
  }, [user])

  // Ao criar novo cliente, preenche o Responsável automaticamente com o usuário logado
  useEffect(() => {
    if (!isEditing) {
      setResponsibleName(currentLoggedUserName)
      if (user?.id) {
        setResponsibleUserId(user.id)
      }
    }
  }, [isEditing, user, currentLoggedUserName])

  // Carregar formas de pagamento disponíveis e dados da empresa
  useEffect(() => {
    getPaymentMethods()
      .then((methods) => {
        setPaymentMethodsList(methods)
      })
      .catch((err) => {
        console.error('Erro ao buscar formas de pagamento:', err)
      })
    getCompanyProfile()
      .then((p) => {
        if (p) setCompanyProfile(p)
      })
      .catch(() => {})
  }, [])

  // Carregar histórico de liberação para faturamento (5 últimas)
  const refreshBillingHistory = (clientId: string) => {
    if (!clientId || clientId === 'novo') return
    setLoadingHistory(true)
    getBillingReleaseHistory(clientId, 5)
      .then((items) => {
        setBillingHistory(items)
      })
      .catch((err) => {
        console.error('Erro ao carregar histórico de liberação:', err)
      })
      .finally(() => setLoadingHistory(false))
  }

  // Carregar histórico completo de análises/crédito
  const refreshCreditAnalysisHistory = (clientId: string) => {
    if (!clientId || clientId === 'novo') return
    setLoadingCreditHistory(true)
    getCreditAnalysisHistory(clientId, 10)
      .then((items) => {
        setCreditAnalysisHistoryList(items)
      })
      .catch((err) => {
        console.error('Erro ao carregar histórico de análises de crédito:', err)
      })
      .finally(() => setLoadingCreditHistory(false))
  }

  // Carregar observações internas do cliente (se já salvo)
  const refreshNotes = (clientId: string) => {
    if (!clientId) return
    setLoadingNotes(true)
    getClientNotes(clientId)
      .then((data) => {
        setClientNotesList(data)
      })
      .catch((err) => {
        console.error('Erro ao carregar observações:', err)
      })
      .finally(() => setLoadingNotes(false))
  }

  // Carregar dados do cliente em modo edição
  useEffect(() => {
    if (!isEditing || !id) return

    setLoading(true)
    getClientById(id)
      .then((c) => {
        setClientRecord(c)
        setPersonType((c.person_type as 'PJ' | 'PF') || 'PJ')
        setName(c.name || '')
        setCnpj(c.cnpj ? formatCnpj(c.cnpj) : '')
        setCpf(c.cpf ? formatCpf(c.cpf) : '')
        setRg(c.rg || '')
        setStateRegistration(c.state_registration || '')
        setMunicipalRegistration(c.municipal_registration || '')
        setNire(c.nire || '')

        // Faturamento liberado e auditoria
        const isRel = Boolean(c.billing_released)
        setBillingReleased(isRel)
        setInitialBillingReleased(isRel)
        setReleaseResponsible(c.release_responsible || '')
        setReleaseDate(c.release_date || '')
        setPaymentTerm(c.payment_term || '')
        setApprovedCredit(
          c.approved_credit !== undefined && c.approved_credit !== null
            ? String(c.approved_credit)
            : '',
        )

        // Carrega campos de Análise de Crédito
        const cStatus =
          (c.credit_status as CreditStatus) || (isRel ? 'liberado_limite' : 'somente_a_vista')
        setCreditStatus(cStatus)
        setCreditLimit(
          c.credit_limit !== undefined && c.credit_limit !== null
            ? String(c.credit_limit)
            : c.approved_credit !== undefined && c.approved_credit !== null
              ? String(c.approved_credit)
              : '',
        )
        setCreditNotes(c.credit_notes || '')
        setCreditAnalyzedAt(c.credit_analyzed_at || '')
        setCreditAnalyzedByName(c.credit_analyzed_by_name || '')
        setCreditRequestedAt(c.credit_requested_at || '')
        setCreditRequestedByName(c.credit_requested_by_name || '')
        setLastPurchaseDate(c.last_purchase_date || '')

        // Responsável pelo cadastro
        const initialResp =
          c.responsible_name || c.expand?.responsible_user?.name || c.expand?.seller?.name || ''
        setResponsibleName(initialResp)
        setResponsibleUserId(c.responsible_user || '')

        // Endereço
        setPostalCode(c.postal_code ? formatCep(c.postal_code) : '')
        setAddress(c.address || '')
        setNumber(c.number || '')
        setComplement(c.complement || '')
        setNeighborhood(c.neighborhood || '')
        setCity(c.city || '')
        setState(c.state || 'RJ')

        // Contatos estruturados e legados
        const parsedCompany = parseClientContactList(c.company_contacts)
        const parsedPurchase = parseClientContactList(c.purchase_contacts)
        const parsedFinance = parseClientContactList(c.finance_contacts)

        if (parsedPurchase.length > 0) {
          setPurchaseContact(parsedPurchase[0])
        } else {
          setPurchaseContact({
            name: '',
            role: 'Comprador',
            whatsapp: c.purchase_whatsapp ? formatPhone(c.purchase_whatsapp) : '',
            phone: c.purchase_phone ? formatPhone(c.purchase_phone) : '',
            email: c.purchase_email || '',
            birthday: '',
          })
        }

        if (parsedFinance.length > 0) {
          setFinanceContact(parsedFinance[0])
        } else {
          setFinanceContact({
            name: '',
            role: 'Financeiro',
            whatsapp: c.finance_whatsapp ? formatPhone(c.finance_whatsapp) : '',
            phone: c.finance_phone ? formatPhone(c.finance_phone) : '',
            email: c.finance_email || '',
            birthday: '',
          })
        }

        if (parsedCompany.length > 0) {
          setCompanyContactsList(parsedCompany)
        } else if (c.email || c.phone || c.whatsapp) {
          setCompanyContactsList([
            {
              name: c.name || '',
              role: '',
              whatsapp: c.whatsapp ? formatPhone(c.whatsapp) : '',
              phone: c.phone ? formatPhone(c.phone) : '',
              email: c.email || '',
              birthday: '',
            },
          ])
        } else {
          setCompanyContactsList([{ name: '', role: '', whatsapp: '', email: '', birthday: '' }])
        }

        setEmail(c.email || '')
        setPhone(c.phone ? formatPhone(c.phone) : '')
        setWhatsapp(c.whatsapp ? formatPhone(c.whatsapp) : '')
        setPurchaseEmail(c.purchase_email || '')
        setPurchasePhone(c.purchase_phone ? formatPhone(c.purchase_phone) : '')
        setPurchaseWhatsapp(c.purchase_whatsapp ? formatPhone(c.purchase_whatsapp) : '')
        setFinanceEmail(c.finance_email || '')
        setFinancePhone(c.finance_phone ? formatPhone(c.finance_phone) : '')
        setFinanceWhatsapp(c.finance_whatsapp ? formatPhone(c.finance_whatsapp) : '')
        setInvoiceEmail(c.invoice_email || '')
        setNotes(c.notes || '')

        const rawFiles = c.attachments || []
        setExistingAttachments(rawFiles)

        // Parse dos metadados de anexos existentes (e normalização das categorias para as novas)
        let parsedMeta: AttachmentMeta[] = []
        if (c.attachments_meta) {
          if (Array.isArray(c.attachments_meta)) {
            parsedMeta = c.attachments_meta
          } else if (typeof c.attachments_meta === 'string') {
            try {
              parsedMeta = JSON.parse(c.attachments_meta)
            } catch (_) {
              parsedMeta = []
            }
          }
        }
        // Normaliza categorias legadas
        parsedMeta = parsedMeta.map((m) => ({
          ...m,
          category: normalizeAttachmentCategory(m.category),
        }))
        setAttachmentsMeta(parsedMeta)

        // Carrega proposta de crédito vinculada
        setCreditProposalNumber(c.credit_proposal_number || '')

        // Carrega observações vinculadas e históricos
        refreshNotes(c.id)
        refreshBillingHistory(c.id)
        refreshCreditAnalysisHistory(c.id)

        // Busca débitos reais via módulo financeiro
        getClientDebtSummary(c.id).then((summary) => {
          setDebtSummary(summary)
        })

        // Carrega 5 últimas propostas (Últimas Compras)
        setLoadingRecentProposals(true)
        getServiceProposals({ clientId: c.id })
          .then((props) => {
            const sorted = [...props].sort((a, b) => {
              const da = a.issue_date || a.created || ''
              const db = b.issue_date || b.created || ''
              return db.localeCompare(da)
            })
            setRecentProposals(sorted.slice(0, 5))
          })
          .catch((pErr) => {
            console.error('Erro ao carregar últimas compras do cliente:', pErr)
          })
          .finally(() => setLoadingRecentProposals(false))

        // Carrega parcelas a vencer (type: receivable, status: pendentes)
        setLoadingPendingReceivables(true)
        getFinanceEntries({ clientId: c.id, type: 'receivable', status: 'pendentes' })
          .then((entries) => {
            const sorted = [...entries].sort((a, b) => {
              const da = a.due_date || ''
              const db = b.due_date || ''
              return da.localeCompare(db)
            })
            setPendingReceivables(sorted)
          })
          .catch((fErr) => {
            console.error('Erro ao carregar títulos a vencer do cliente:', fErr)
          })
          .finally(() => setLoadingPendingReceivables(false))
      })
      .catch((err) => {
        console.error('Erro ao carregar cliente:', err)
        toast({
          title: 'Erro ao carregar',
          description: 'Cliente não encontrado.',
          variant: 'destructive',
        })
        navigate('/clientes')
      })
      .finally(() => setLoading(false))
  }, [id, isEditing])

  // Manipulador da troca de Liberação para Faturamento (Sim / Não) - Restrito
  const handleToggleBillingReleased = async (released: boolean) => {
    if (!permission.canRelease) {
      toast({
        title: 'Acesso Restrito',
        description:
          'A liberação pode ser feita apenas pelo responsável do Financeiro ou administrador.',
        variant: 'destructive',
      })
      return
    }

    if (released === billingReleased) return

    setBillingReleased(released)
    if (released) {
      // Preencher automaticamente com usuário logado e data/hora atual
      setReleaseResponsible(currentLoggedUserName)
      setReleaseDate(new Date().toISOString())
      toast({
        title: 'Liberado para Faturamento',
        description: `Cadastro liberado por ${currentLoggedUserName} em ${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}.`,
      })
    } else {
      // Ao desmarcar, limpa ou mantém histórico
      setReleaseResponsible('')
      setReleaseDate('')
      toast({
        title: 'Somente à vista',
        description: 'Faturamento não liberado. Condição definida como somente à vista.',
      })
    }

    // Se já estiver editando um cliente existente, grava imediatamente no histórico
    // e atualiza a lista de 5 últimas alterações no card
    if (isEditing && id && id !== 'novo') {
      try {
        await createBillingReleaseHistory({
          client: id,
          billing_released: released,
          status_label: released ? 'Liberado para faturamento' : 'Somente à vista',
          responsible_name: currentLoggedUserName,
          responsible_user: user?.id,
          notes: released
            ? 'Liberação alterada para Sim pelo Financeiro/Administrador'
            : 'Liberação alterada para Não (Somente à vista) pelo Financeiro/Administrador',
        })
        // Atualiza a lista exibida no card do cliente
        refreshBillingHistory(id)
        // Atualiza initialBillingReleased para evitar gravação duplicada no handleSubmit
        setInitialBillingReleased(released)
      } catch (err) {
        console.error('Erro ao registrar histórico imediato de liberação:', err)
      }
    }
  }

  // Alternador de Pessoa Jurídica / Pessoa Física
  const handleTogglePersonType = (type: 'PJ' | 'PF') => {
    setPersonType(type)
    setErrors((prev) => ({ ...prev, name: '' }))
  }

  // Busca Automática de CNPJ (exclusivo para PJ)
  const handleSearchCnpj = async () => {
    if (!cnpj.trim()) {
      toast({
        title: 'Informe o CNPJ',
        description: 'Digite o CNPJ para realizar a consulta automática.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSearchingCnpj(true)
      const data = await lookupCnpj(cnpj)

      if (data.razao_social) {
        setName(data.razao_social)
      }
      if (data.inscricao_estadual) {
        setStateRegistration(data.inscricao_estadual)
      }
      if (data.email && !email) {
        setEmail(data.email)
      }
      if (data.telefone && !phone) {
        setPhone(data.telefone)
      }

      // Preenchimento de endereço vindo do CNPJ
      if (data.cep) setPostalCode(data.cep)
      if (data.logradouro) setAddress(data.logradouro)
      if (data.numero) setNumber(data.numero)
      if (data.complemento) setComplement(data.complemento)
      if (data.bairro) setNeighborhood(data.bairro)
      if (data.cidade) setCity(data.cidade)
      if (data.uf) setState(data.uf.toUpperCase())

      // Anotação sobre CNAE nas observações se houver
      if (data.cnae && !notes.includes(data.cnae)) {
        setNotes((prev) =>
          prev
            ? `${prev}\nAtividade principal (CNAE): ${data.cnae}`
            : `Atividade principal (CNAE): ${data.cnae}`,
        )
      }

      toast({
        title: 'CNPJ localizado com sucesso!',
        description: `${data.razao_social || 'Empresa'} preenchida automaticamente.`,
      })
    } catch (err: any) {
      toast({
        title: 'Consulta de CNPJ',
        description:
          err?.message || 'Não foi possível encontrar o CNPJ. Você pode preencher manualmente.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCnpj(false)
    }
  }

  // Busca Automática de CEP
  const handleSearchCep = async () => {
    if (!postalCode.trim()) {
      toast({
        title: 'Informe o CEP',
        description: 'Digite o CEP com 8 dígitos para consultar.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSearchingCep(true)
      const data = await lookupCep(postalCode)

      if (data.logradouro) setAddress(data.logradouro)
      if (data.complemento && !complement) setComplement(data.complemento)
      if (data.bairro) setNeighborhood(data.bairro)
      if (data.localidade) setCity(data.localidade)
      if (data.uf) setState(data.uf.toUpperCase())

      toast({
        title: 'Endereço localizado!',
        description: `${data.logradouro || ''}, ${data.localidade || ''} - ${data.uf || ''}`,
      })
    } catch (err: any) {
      toast({
        title: 'Consulta de CEP',
        description:
          err?.message || 'CEP não encontrado. Preencha os campos de endereço manualmente.',
        variant: 'destructive',
      })
    } finally {
      setSearchingCep(false)
    }
  }

  // Manipulação de Anexos
  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    category: AttachmentCategory = defaultNewCategory,
  ) => {
    if (e.target.files) {
      const files = Array.from(e.target.files)
      const staged: StagedAttachment[] = files.map((file) => ({
        file,
        category,
      }))
      setStagedFiles((prev) => [...prev, ...staged])
    }
  }

  const removeStagedFile = (index: number) => {
    setStagedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const removeExistingAttachment = (fileName: string) => {
    setExistingAttachments((prev) => prev.filter((f) => f !== fileName))
    setAttachmentsMeta((prev) => prev.filter((m) => m.fileName !== fileName))
  }

  const updateStagedCategory = (index: number, newCat: AttachmentCategory) => {
    setStagedFiles((prev) =>
      prev.map((item, i) => (i === index ? { ...item, category: newCat } : item)),
    )
  }

  const getExistingCategory = (fileName: string): 'Contrato Social' | 'Ficha Serasa' | 'Outros' => {
    const meta = attachmentsMeta.find((m) => m.fileName === fileName)
    if (meta) return normalizeAttachmentCategory(meta.category)
    const lower = fileName.toLowerCase()
    if (lower.includes('contrato') || lower.includes('social') || lower.includes('estatuto')) {
      return 'Contrato Social'
    }
    if (lower.includes('serasa') || lower.includes('spc') || lower.endsWith('.xml')) {
      return 'Ficha Serasa'
    }
    return 'Outros'
  }

  // Operações de Observações Internas (Item 7)
  const openNewNoteModal = () => {
    setEditingNote(null)
    setNoteContentInput('')
    setNoteModalOpen(true)
  }

  const openEditNoteModal = (noteItem: ClientNoteModel) => {
    setEditingNote(noteItem)
    setNoteContentInput(noteItem.content || '')
    setNoteModalOpen(true)
  }

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteContentInput.trim()) {
      toast({
        title: 'Observação vazia',
        description: 'Digite o conteúdo da observação antes de salvar.',
        variant: 'destructive',
      })
      return
    }

    setSavingNote(true)
    try {
      if (editingNote) {
        await updateClientNote(editingNote.id, noteContentInput.trim())
        toast({
          title: 'Observação salva',
          description: 'A anotação interna foi atualizada com sucesso.',
        })
      } else {
        if (!id || id === 'novo') {
          // Cliente ainda não foi salvo no banco: salvar na memória temporária/campo notes
          const now = new Date()
          const nowStr = `${now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
          const author = currentLoggedUserName
          const header = `[${nowStr} · ${author}]:`
          setNotes((prev) =>
            prev
              ? `${prev}\n\n${header}\n${noteContentInput.trim()}`
              : `${header}\n${noteContentInput.trim()}`,
          )
          toast({
            title: 'Observação adicionada',
            description: 'A anotação foi inserida e será gravada com o cadastro do cliente.',
          })
          setNoteModalOpen(false)
          setNoteContentInput('')
          setSavingNote(false)
          return
        }

        await createClientNote({
          client: id,
          content: noteContentInput.trim(),
          author_name: currentLoggedUserName,
          author_user: user?.id,
        })
        toast({
          title: 'Observação criada',
          description: 'Nova anotação interna registrada com sucesso.',
        })
      }

      setNoteModalOpen(false)
      setNoteContentInput('')
      if (id && id !== 'novo') {
        refreshNotes(id)
      }
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar observação',
        description: err?.message || 'Falha ao persistir a anotação.',
        variant: 'destructive',
      })
    } finally {
      setSavingNote(false)
    }
  }

  const confirmDeleteNote = (noteItem: ClientNoteModel) => {
    setNoteToDelete(noteItem)
    setDeleteNoteModalOpen(true)
  }

  const handleDeleteNote = async () => {
    if (!noteToDelete) return
    setDeletingNote(true)
    try {
      await deleteClientNote(noteToDelete.id)
      toast({
        title: 'Observação excluída',
        description: 'A anotação interna foi removida.',
      })
      setDeleteNoteModalOpen(false)
      setNoteToDelete(null)
      if (id && id !== 'novo') {
        refreshNotes(id)
      }
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir observação',
        description: err?.message || 'Não foi possível remover a anotação.',
        variant: 'destructive',
      })
    } finally {
      setDeletingNote(false)
    }
  }

  // Enviar para Análise de Crédito (Vendedor)
  const handleOpenRequestAnalysisModal = () => {
    if (!isEditing || !id || id === 'novo') {
      toast({
        title: 'Salve o cliente primeiro',
        description: 'É necessário cadastrar o cliente antes de enviar para análise de crédito.',
        variant: 'destructive',
      })
      return
    }
    setRequestNotesInput('')
    setRequestProposalNumberInput(creditProposalNumber || '')
    setRequestModalOpen(true)
  }

  const handleConfirmRequestAnalysis = async () => {
    if (!id || id === 'novo') return
    setSendingRequest(true)
    try {
      const updated = await requestCreditAnalysis({
        clientId: id,
        requestedByName: currentLoggedUserName,
        requestedByUserId: user?.id,
        proposalNumber: requestProposalNumberInput.trim() || undefined,
        notes: requestNotesInput.trim(),
      })
      setCreditStatus('enviado_analise')
      setCreditRequestedAt(updated.credit_requested_at || new Date().toISOString())
      setCreditRequestedByName(updated.credit_requested_by_name || currentLoggedUserName)
      if (updated.credit_proposal_number) {
        setCreditProposalNumber(updated.credit_proposal_number)
      }
      refreshCreditAnalysisHistory(id)
      setRequestModalOpen(false)
      toast({
        title: 'Enviado para análise!',
        description:
          'A equipe financeira foi notificada com Nº do cliente, nome e telefone para realizar a análise de crédito.',
      })
    } catch (err: any) {
      console.error('Erro ao enviar para análise:', err)
      toast({
        title: 'Erro ao enviar para análise',
        description: err?.message || 'Falha ao solicitar análise de crédito.',
        variant: 'destructive',
      })
    } finally {
      setSendingRequest(false)
    }
  }

  // Concluir Análise de Crédito (Financeiro / Admin)
  const handleOpenConcludeModal = () => {
    setConcludeStatus(
      creditStatus === 'enviado_analise' || creditStatus === 'em_analise'
        ? 'liberado_limite'
        : creditStatus,
    )
    setConcludeLimitInput(creditLimit || approvedCredit || '')
    setConcludeNotesInput(creditNotes || '')
    setConcludeModalOpen(true)
  }

  const handleConfirmConcludeAnalysis = async () => {
    if (!id || id === 'novo') {
      toast({
        title: 'Salve o cliente primeiro',
        description: 'É necessário salvar o cliente antes de concluir a análise.',
        variant: 'destructive',
      })
      return
    }

    setConcludingAnalysis(true)
    try {
      const limitVal =
        concludeStatus === 'liberado_limite' && concludeLimitInput
          ? parseFloat(concludeLimitInput.replace(/\./g, '').replace(',', '.'))
          : undefined

      const updated = await updateCreditAnalysisStatus({
        clientId: id,
        status: concludeStatus,
        creditLimit: limitVal,
        notes: concludeNotesInput.trim(),
        operatorName: currentLoggedUserName,
        operatorUserId: user?.id,
      })

      setCreditStatus(concludeStatus)
      if (limitVal !== undefined) {
        setCreditLimit(String(limitVal))
        setApprovedCredit(String(limitVal))
      }
      setCreditNotes(concludeNotesInput.trim())
      setCreditAnalyzedAt(updated.credit_analyzed_at || new Date().toISOString())
      setCreditAnalyzedByName(updated.credit_analyzed_by_name || currentLoggedUserName)

      const isRel = concludeStatus === 'liberado_limite'
      setBillingReleased(isRel)
      setInitialBillingReleased(isRel)
      if (isRel) {
        setReleaseResponsible(currentLoggedUserName)
        setReleaseDate(new Date().toISOString())
      }

      setConcludeModalOpen(false)
      refreshCreditAnalysisHistory(id)
      toast({
        title: 'Análise concluída!',
        description: `Status de crédito definido como "${CREDIT_STATUS_LABELS[concludeStatus]}". Vendedor notificado.`,
      })
    } catch (err: any) {
      console.error('Erro ao concluir análise:', err)
      toast({
        title: 'Erro ao concluir análise',
        description: err?.message || 'Falha ao salvar conclusão da análise.',
        variant: 'destructive',
      })
    } finally {
      setConcludingAnalysis(false)
    }
  }

  // Upload rápido de documentação no quadro de crédito (mesmo padrão de anexos)
  const handleCreditDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const selectedFiles = Array.from(files)

    // Se estiver em modo edição direta com cliente já salvo, faz upload imediato
    if (isEditing && id && id !== 'novo') {
      setUploadingCreditDoc(true)
      try {
        const newMetas: AttachmentMeta[] = selectedFiles.map((f) => ({
          fileName: f.name,
          category: 'Ficha Serasa',
          uploadedAt: new Date().toISOString(),
        }))

        const combinedMeta: AttachmentMeta[] = [
          ...attachmentsMeta.filter((m) => existingAttachments.includes(m.fileName)),
          ...newMetas,
        ]

        const updatedClientRec = await updateClient(
          id,
          { attachments_meta: combinedMeta },
          selectedFiles,
          existingAttachments,
        )

        setClientRecord(updatedClientRec)
        setExistingAttachments(updatedClientRec.attachments || [])
        let parsed: AttachmentMeta[] = []
        if (updatedClientRec.attachments_meta) {
          if (Array.isArray(updatedClientRec.attachments_meta)) {
            parsed = updatedClientRec.attachments_meta
          } else if (typeof updatedClientRec.attachments_meta === 'string') {
            try {
              parsed = JSON.parse(updatedClientRec.attachments_meta)
            } catch {
              parsed = []
            }
          }
        }
        setAttachmentsMeta(
          parsed.map((m) => ({
            ...m,
            category: normalizeAttachmentCategory(m.category),
          })),
        )

        toast({
          title: 'Documentação anexada',
          description: `${selectedFiles.length} arquivo(s) adicionado(s) à ficha do cliente com sucesso.`,
        })
      } catch (err: any) {
        console.error('Erro ao anexar arquivo de crédito:', err)
        toast({
          title: 'Erro no upload',
          description: err?.message || 'Falha ao anexar documentação.',
          variant: 'destructive',
        })
      } finally {
        setUploadingCreditDoc(false)
        if (creditFileInputRef.current) creditFileInputRef.current.value = ''
      }
    } else {
      // Cliente novo: adiciona aos stagedFiles como Ficha Serasa / Documentação
      const staged: StagedAttachment[] = selectedFiles.map((file) => ({
        file,
        category: 'Ficha Serasa',
      }))
      setStagedFiles((prev) => [...prev, ...staged])
      toast({
        title: 'Arquivo pronto para envio',
        description: 'O documento foi adicionado e será salvo junto com o cadastro do cliente.',
      })
      if (creditFileInputRef.current) creditFileInputRef.current.value = ''
    }
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name =
        personType === 'PJ' ? 'Razão Social é obrigatória.' : 'Nome Completo é obrigatório.'
    }
    const hasContactPhone = cleanDigits(phone).length >= 8 || cleanDigits(whatsapp).length >= 8
    if (!hasContactPhone) {
      errs.phone = 'Informe ao menos um Telefone ou WhatsApp de contato.'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) {
      const desc = !name.trim()
        ? personType === 'PJ'
          ? 'Razão Social é obrigatória.'
          : 'Nome Completo é obrigatório.'
        : 'Informe ao menos um Telefone ou WhatsApp de contato.'
      toast({
        title: 'Verifique os campos obrigatórios',
        description: desc,
        variant: 'destructive',
      })
      return
    }

    setSaving(true)

    // Montar os metadados finais dos anexos
    const updatedMeta: AttachmentMeta[] = [
      ...attachmentsMeta.filter((m) => existingAttachments.includes(m.fileName)),
    ]

    existingAttachments.forEach((f) => {
      if (!updatedMeta.some((m) => m.fileName === f)) {
        updatedMeta.push({
          fileName: f,
          category: getExistingCategory(f),
        })
      }
    })

    stagedFiles.forEach((sf) => {
      updatedMeta.push({
        fileName: sf.file.name,
        category: sf.category,
        uploadedAt: new Date().toISOString(),
      })
    })

    const newRawFiles = stagedFiles.map((s) => s.file)

    // Responsável pelo cadastro: se novo, garante o usuário logado
    const finalResponsibleName = responsibleName || currentLoggedUserName
    const finalResponsibleUserId = responsibleUserId || user?.id || undefined

    const creditNum = approvedCredit
      ? parseFloat(approvedCredit.replace(/\./g, '').replace(',', '.'))
      : 0

    // Sincroniza campos legados e estruturados
    const effectivePurchaseWhatsapp = purchaseContact.whatsapp?.trim() || purchaseWhatsapp.trim()
    const effectivePurchaseEmail = purchaseContact.email?.trim() || purchaseEmail.trim()
    const effectivePurchasePhone = purchaseContact.phone?.trim() || purchasePhone.trim()

    const effectiveFinanceWhatsapp = financeContact.whatsapp?.trim() || financeWhatsapp.trim()
    const effectiveFinanceEmail = financeContact.email?.trim() || financeEmail.trim()
    const effectiveFinancePhone = financeContact.phone?.trim() || financePhone.trim()

    const primaryCompany: Partial<ClientContactPerson> = companyContactsList[0] || {}
    const effectiveCompanyEmail = primaryCompany.email?.trim() || email.trim()
    const effectiveCompanyPhone = primaryCompany.phone?.trim() || phone.trim()
    const effectiveCompanyWhatsapp = primaryCompany.whatsapp?.trim() || whatsapp.trim()

    // Filtra múltiplos contatos da empresa removendo os totalmente vazios
    const cleanedCompanyContacts = companyContactsList.filter(
      (c) =>
        c.name?.trim() ||
        c.role?.trim() ||
        c.whatsapp?.trim() ||
        c.email?.trim() ||
        c.birthday?.trim(),
    )

    const payload: Partial<ClientModel> = {
      name: name.trim(),
      person_type: personType,
      cnpj: personType === 'PJ' ? cnpj.trim() : '',
      cpf: personType === 'PF' ? cpf.trim() : '',
      rg: personType === 'PF' ? rg.trim() : '',
      state_registration: personType === 'PJ' ? stateRegistration.trim() : '',
      municipal_registration: personType === 'PJ' ? municipalRegistration.trim() : '',
      nire: personType === 'PJ' ? nire.trim() : '',

      // Responsável comercial pelo cadastro (sem comissão)
      responsible_name: finalResponsibleName.trim(),
      responsible_user: finalResponsibleUserId,

      // Endereço
      postal_code: postalCode.trim(),
      address: address.trim(),
      number: number.trim(),
      complement: complement.trim(),
      neighborhood: neighborhood.trim(),
      city: city.trim(),
      state: state.trim(),

      // Contatos legados
      email: effectiveCompanyEmail,
      phone: effectiveCompanyPhone,
      whatsapp: effectiveCompanyWhatsapp,
      purchase_email: effectivePurchaseEmail,
      purchase_phone: effectivePurchasePhone,
      purchase_whatsapp: effectivePurchaseWhatsapp,
      finance_email: effectiveFinanceEmail,
      finance_phone: effectiveFinancePhone,
      finance_whatsapp: effectiveFinanceWhatsapp,
      invoice_email: invoiceEmail.trim(),

      // Contatos estruturados (JSON)
      purchase_contacts: [
        {
          ...purchaseContact,
          whatsapp: effectivePurchaseWhatsapp,
          email: effectivePurchaseEmail,
          phone: effectivePurchasePhone,
        },
      ],
      finance_contacts: [
        {
          ...financeContact,
          whatsapp: effectiveFinanceWhatsapp,
          email: effectiveFinanceEmail,
          phone: effectiveFinancePhone,
        },
      ],
      company_contacts:
        cleanedCompanyContacts.length > 0
          ? cleanedCompanyContacts
          : [
              {
                name: name.trim(),
                role: '',
                whatsapp: effectiveCompanyWhatsapp,
                phone: effectiveCompanyPhone,
                email: effectiveCompanyEmail,
                birthday: '',
              },
            ],

      notes: notes.trim(),
      attachments_meta: updatedMeta,
    }

    // Sincroniza campos de Crédito
    payload.credit_status = creditStatus
    if (creditLimit) {
      const parsedLim = parseFloat(creditLimit.replace(/\./g, '').replace(',', '.'))
      if (!isNaN(parsedLim)) payload.credit_limit = parsedLim
    }
    if (creditNotes) payload.credit_notes = creditNotes.trim()
    if (lastPurchaseDate) payload.last_purchase_date = lastPurchaseDate

    // Se o usuário tem permissão para liberar faturamento, inclui as alterações de liberação e crédito
    if (permission.canRelease) {
      payload.billing_released = billingReleased
      payload.release_responsible = releaseResponsible.trim()
      payload.release_date = releaseDate ? releaseDate.trim() : undefined
      payload.payment_term = personType === 'PJ' && billingReleased ? paymentTerm : ''
      payload.approved_credit =
        personType === 'PJ' && billingReleased && !isNaN(creditNum) ? creditNum : 0
    }

    try {
      let savedClientId = id
      if (isEditing && id) {
        await updateClient(id, payload, newRawFiles, existingAttachments)

        // Se o valor de billing_released mudou em relação ao que veio do banco, registra no histórico
        if (permission.canRelease && billingReleased !== initialBillingReleased) {
          try {
            await createBillingReleaseHistory({
              client: id,
              billing_released: billingReleased,
              status_label: billingReleased ? 'Liberado para faturamento' : 'Somente à vista',
              responsible_name: currentLoggedUserName,
              responsible_user: user?.id,
              notes: billingReleased
                ? 'Liberação autorizada na atualização do cadastro'
                : 'Alterado para somente à vista na atualização do cadastro',
            })
          } catch (hErr) {
            console.error('Erro ao gravar histórico de liberação:', hErr)
          }
        }

        toast({
          title: 'Cliente atualizado',
          description: `Os dados de "${payload.name}" foram salvos com sucesso.`,
        })
      } else {
        const createdRec = await createClient(payload, newRawFiles)
        savedClientId = createdRec?.id

        // Se foi criado com faturamento liberado (ou foi explicitamente definido), registra no histórico
        if (createdRec?.id && billingReleased) {
          try {
            await createBillingReleaseHistory({
              client: createdRec.id,
              billing_released: true,
              status_label: 'Liberado para faturamento',
              responsible_name: currentLoggedUserName,
              responsible_user: user?.id,
              notes: 'Liberação autorizada no momento do cadastro inicial',
            })
          } catch (hErr) {
            console.error('Erro ao gravar histórico inicial de liberação:', hErr)
          }
        }

        // Se tinha anotação digitada em novo cliente, persiste na tabela client_notes também
        if (notes && notes.trim() && createdRec?.id) {
          try {
            await createClientNote({
              client: createdRec.id,
              content: notes.trim(),
              author_name: finalResponsibleName,
              author_user: finalResponsibleUserId,
            })
          } catch {
            /* intentionally ignored */
          }
        }
        toast({
          title: 'Cliente cadastrado com sucesso!',
          description: `Novo cadastro de ${personType === 'PJ' ? 'empresa' : 'pessoa física'} incluído no sistema.`,
        })
      }
      navigate('/clientes')
    } catch (err: any) {
      console.error('Erro ao salvar cliente:', err)
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Ocorreu uma falha ao persistir os dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setDeleting(true)
    try {
      await deleteClient(id)
      toast({
        title: 'Cliente excluído',
        description: 'O registro foi removido com sucesso.',
      })
      navigate('/clientes')
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível excluir o cliente.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
      setDeleteModalOpen(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
        <p className="text-xs text-[#6E7A68]">Carregando informações do cliente...</p>
      </div>
    )
  }

  // Agrupamentos por categoria de anexo da Ficha PJ: Contrato Social, Ficha Serasa e Outros
  const categoriesList: AttachmentCategory[] = ['Contrato Social', 'Ficha Serasa', 'Outros']

  // Formatação legível da data de liberação
  const formattedReleaseDate = releaseDate
    ? (() => {
        try {
          const d = new Date(releaseDate)
          if (isNaN(d.getTime())) return releaseDate
          const datePart = d.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          })
          const timePart = d.toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
          })
          return `${datePart} às ${timePart}`
        } catch {
          return releaseDate
        }
      })()
    : null

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-16">
      {/* BARRA SUPERIOR: Voltar (esquerda) + Indicador de Ficha */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-3xl p-4 sm:p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.05)] print:hidden">
        <div className="flex items-center gap-3">
          <Link
            to="/clientes"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5B8C51] hover:text-[#3F6B37] px-3 py-2 rounded-xl hover:bg-[#EDF4E9] transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para Lista de Clientes
          </Link>
          <span className="text-[#B5C9B0] hidden sm:inline">|</span>
          <span className="text-xs font-bold text-[#22301E]">
            {isEditing ? `Editando: ${name || 'Cliente'}` : 'Novo Cadastro de Cliente'}
          </span>
        </div>

        {/* Indicador sutil de status na barra superior */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              billingReleased
                ? 'bg-[#EDF4E9] text-[#3F6B37] border-[#8FB887]/50'
                : 'bg-[#FFF7ED] text-[#B85D19] border-[#FED7AA]'
            }`}
          >
            {billingReleased ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-[#5B8C51]" />
                Liberado para faturamento
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5 text-[#B85D19]" />
                Somente à vista
              </>
            )}
          </span>
        </div>
      </div>

      {/* BANNER DE SEMÁFORO NO TOPO DA FICHA */}
      {(() => {
        const isDebtBlocked = creditStatus === 'bloqueado' || debtSummary.hasDebts
        const isUnderAnalysis =
          !isDebtBlocked &&
          (creditStatus === 'em_analise' ||
            creditStatus === 'enviado_analise' ||
            Boolean(creditProposalNumber && !billingReleased))
        const isReleased =
          !isDebtBlocked &&
          !isUnderAnalysis &&
          (billingReleased || creditStatus === 'liberado_limite')

        if (isDebtBlocked) {
          return (
            <div className="bg-[#FFF5F3] border-2 border-[#E57373] text-[#B71C1C] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_24px_rgba(229,115,115,0.18)] animate-fade-in print:hidden">
              <div className="flex items-center gap-3.5">
                <div className="h-11 w-11 rounded-2xl bg-[#FFEBEE] flex items-center justify-center shrink-0 border border-[#FFCDD2]">
                  <XCircle className="h-6 w-6 text-[#D32F2F]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider bg-[#D32F2F] text-white">
                      Semáforo Vermelho
                    </span>
                    <h3 className="font-serif italic font-bold text-lg text-[#B71C1C]">
                      Bloqueado por Débito
                    </h3>
                  </div>
                  <p className="text-xs text-[#880E4F]/90 mt-0.5">
                    {debtSummary.hasDebts
                      ? `Identificado pelo Financeiro: ${debtSummary.overdueCount} título(s) vencido(s) no total de ${formatCurrencyBRL(debtSummary.overdueTotal)}. Faturamento suspenso até regularização.`
                      : 'Cliente bloqueado para vendas a prazo pelo departamento financeiro.'}
                  </p>
                </div>
              </div>
              <Link
                to={id ? `/financeiro?client=${id}` : '/financeiro'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#FFEBEE] hover:bg-[#FFCDD2] text-[#C62828] border border-[#FFCDD2] shrink-0 transition-colors self-start sm:self-auto"
              >
                Abrir Financeiro →
              </Link>
            </div>
          )
        }

        if (isUnderAnalysis) {
          return (
            <div className="bg-[#FFFBEB] border-2 border-[#F59E0B] text-[#92400E] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_24px_rgba(245,158,11,0.18)] animate-fade-in print:hidden">
              <div className="flex items-center gap-3.5">
                <div className="h-11 w-11 rounded-2xl bg-[#FEF3C7] flex items-center justify-center shrink-0 border border-[#FDE68A]">
                  <Clock className="h-6 w-6 text-[#D97706]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider bg-[#D97706] text-white">
                      Semáforo Âmbar
                    </span>
                    <h3 className="font-serif italic font-bold text-lg text-[#92400E]">
                      Enviado para Análise de Crédito
                    </h3>
                  </div>
                  <p className="text-xs text-[#92400E]/90 mt-0.5">
                    Solicitação de faturamento em tramitação no Departamento Financeiro.
                    {creditProposalNumber
                      ? ` Proposta vinculada: PS nº ${creditProposalNumber}.`
                      : ''}{' '}
                    Pedidos e Ordens de Serviço a prazo aguardam liberação oficial.
                  </p>
                </div>
              </div>
              {permission.canRelease && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleOpenConcludeModal}
                  className="rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold shrink-0 self-start sm:self-auto"
                >
                  Avaliar Análise de Crédito
                </Button>
              )}
            </div>
          )
        }

        if (isReleased) {
          return (
            <div className="bg-[#F0FDF4] border-2 border-[#22C55E] text-[#166534] rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_24px_rgba(34,197,94,0.15)] animate-fade-in print:hidden">
              <div className="flex items-center gap-3.5">
                <div className="h-11 w-11 rounded-2xl bg-[#DCFCE7] flex items-center justify-center shrink-0 border border-[#BBF7D0]">
                  <CheckCircle2 className="h-6 w-6 text-[#16A34A]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black uppercase tracking-wider bg-[#16A34A] text-white">
                      Semáforo Verde
                    </span>
                    <h3 className="font-serif italic font-bold text-lg text-[#166534]">
                      Faturamento LIBERADO pelo Depto. Financeiro
                    </h3>
                  </div>
                  <p className="text-xs text-[#166534]/90 mt-0.5">
                    Cliente regularizado com faturamento e emissão de Ordens de Serviço autorizados
                    {releaseResponsible ? ` por ${releaseResponsible}` : ''}
                    {formattedReleaseDate ? ` em ${formattedReleaseDate}` : ''}.
                    {creditLimit && !isNaN(Number(creditLimit)) && Number(creditLimit) > 0
                      ? ` Limite aprovado: ${formatCurrencyBRL(Number(creditLimit))}.`
                      : ''}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#BBF7D0] text-xs font-bold text-[#166534] shrink-0 self-start sm:self-auto">
                <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                Cadastro Autorizado
              </span>
            </div>
          )
        }

        // Sem dado definido / Neutro informativo
        return (
          <div className="bg-[#F8FAF7] border border-[#DCE8D6] text-[#22301E] rounded-3xl p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs print:hidden">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#5B8C51]" />
              <span className="font-semibold">Condição Cadastral:</span>
              <span className="text-[#6E7A68]">
                Cliente cadastrado com condição padrão (à vista). Faturamento a prazo sujeito à
                análise de crédito.
              </span>
            </div>
            <span className="text-[11px] font-bold text-[#3F6B37] bg-white px-2.5 py-1 rounded-lg border border-[#DCE8D6] shrink-0">
              Somente à vista
            </span>
          </div>
        )
      })()}

      {/* ÁREA DE IMPRESSÃO EXCLUSIVA (@media print) */}
      <div className="hidden print:block print:bg-white print:text-black p-6 font-sans">
        <div className="border-b-2 border-black pb-4 mb-6 flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-tight">MRT BUSMAR</h1>
            <p className="text-sm text-gray-700">
              Corte e Dobra de Chapas Metálicas · Rio de Janeiro - RJ
            </p>
            <p className="text-xs text-gray-500">
              Ficha Cadastral ({personType === 'PJ' ? 'Pessoa Jurídica' : 'Pessoa Física'})
            </p>
          </div>
          <div className="text-right text-xs text-gray-500">
            <p>
              Data de emissão:{' '}
              {new Date().toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              })}
            </p>
            <p>ID: {id || 'NOVO'}</p>
            <p>
              Status:{' '}
              <strong>{billingReleased ? 'LIBERADO PARA FATURAMENTO' : 'SOMENTE À VISTA'}</strong>
            </p>
            {debtSummary.hasDebts && (
              <p className="font-bold text-red-600">
                ⚠ CLIENTE EM ATRASO ({debtSummary.overdueCount} título(s) vencido(s) — R${' '}
                {debtSummary.overdueTotal.toLocaleString('pt-BR', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
                )
              </p>
            )}
            {releaseResponsible && (
              <p>
                Liberado por: {releaseResponsible} em {formattedReleaseDate || '-'}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4 text-xs">
          <div className="border border-gray-300 rounded p-3">
            <h2 className="font-bold text-sm uppercase text-gray-800 mb-2 border-b pb-1">
              1. Dados do Cliente ({personType === 'PJ' ? 'Pessoa Jurídica' : 'Pessoa Física'})
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <p>
                <strong>{personType === 'PJ' ? 'Razão Social' : 'Nome Completo'}:</strong>{' '}
                {name || '-'}
              </p>
              {personType === 'PJ' ? (
                <>
                  <p>
                    <strong>CNPJ:</strong> {cnpj || '-'}
                  </p>
                  <p>
                    <strong>Inscrição Estadual:</strong> {stateRegistration || '-'}
                  </p>
                  <p>
                    <strong>Inscrição Municipal:</strong> {municipalRegistration || '-'}
                  </p>
                  <p>
                    <strong>NIRE:</strong> {nire || '-'}
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>CPF:</strong> {cpf || '-'}
                  </p>
                  <p>
                    <strong>RG:</strong> {rg || '-'}
                  </p>
                </>
              )}
              <p>
                <strong>Vendedor / Responsável:</strong> {responsibleName || '-'}
              </p>
              <p>
                <strong>Liberado para Faturamento:</strong>{' '}
                {billingReleased ? 'Sim' : 'Não (Somente à vista)'}
              </p>
              <p>
                <strong>Possui Débitos em Atraso:</strong>{' '}
                <strong className={debtSummary.hasDebts ? 'text-red-600' : ''}>
                  {debtSummary.hasDebts
                    ? `Sim (${debtSummary.overdueCount} título(s) vencido(s) no Financeiro — R$ ${debtSummary.overdueTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
                    : 'Não (Nenhum débito em aberto)'}
                </strong>
              </p>
              {billingReleased && personType === 'PJ' && (
                <>
                  <p>
                    <strong>Condição de Pagamento:</strong> {paymentTerm || 'Não informada'}
                  </p>
                  <p>
                    <strong>Crédito Aprovado:</strong>{' '}
                    {approvedCredit
                      ? `R$ ${Number(approvedCredit).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                      : 'R$ 0,00'}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="border border-gray-300 rounded p-3">
            <h2 className="font-bold text-sm uppercase text-gray-800 mb-2 border-b pb-1">
              2. Endereço e Localização
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <p>
                <strong>Logradouro:</strong> {address || '-'}, Nº {number || 'S/N'}
              </p>
              <p>
                <strong>Complemento:</strong> {complement || '-'}
              </p>
              <p>
                <strong>Bairro:</strong> {neighborhood || '-'}
              </p>
              <p>
                <strong>Cidade / UF:</strong> {city || '-'} / {state || '-'}
              </p>
              <p>
                <strong>CEP:</strong> {postalCode || '-'}
              </p>
            </div>
          </div>

          <div className="border border-gray-300 rounded p-3">
            <h2 className="font-bold text-sm uppercase text-gray-800 mb-2 border-b pb-1">
              3. Contatos & Departamentos
            </h2>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <p className="font-bold underline mb-1">Geral</p>
                <p>E-mail: {email || '-'}</p>
                <p>Tel: {phone || '-'}</p>
                <p>WhatsApp: {whatsapp || '-'}</p>
              </div>
              <div>
                <p className="font-bold underline mb-1">Compras / Cotações</p>
                <p>E-mail: {purchaseEmail || '-'}</p>
                <p>Tel: {purchasePhone || '-'}</p>
                <p>WhatsApp: {purchaseWhatsapp || '-'}</p>
              </div>
              <div>
                <p className="font-bold underline mb-1">Financeiro</p>
                <p>E-mail: {financeEmail || '-'}</p>
                <p>Tel: {financePhone || '-'}</p>
                <p>WhatsApp: {financeWhatsapp || '-'}</p>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t">
              <p>
                <strong>E-mail Envio NF-e (XML/PDF):</strong> {invoiceEmail || '-'}
              </p>
            </div>
          </div>

          {notes && (
            <div className="border border-gray-300 rounded p-3">
              <h2 className="font-bold text-sm uppercase text-gray-800 mb-1 border-b pb-1">
                4. Observações & Especificações de Corte / Dobra
              </h2>
              <p className="whitespace-pre-wrap">{notes}</p>
            </div>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 print:hidden">
        {/* SEÇÃO: RESPONSÁVEL PELO CADASTRO (COM CONTROLE DE LIBERAÇÃO PARA FATURAMENTO E HISTÓRICO DAS 5 ÚLTIMAS ALTERAÇÕES) */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#EDF4E9]">
            <div className="flex items-center gap-2.5">
              <UserCheck className="h-5 w-5 text-[#5B8C51]" />
              <div>
                <h3 className="font-serif italic font-bold text-base text-[#22301E]">
                  Responsável pelo Cadastro
                </h3>
                <p className="text-[11px] text-[#6E7A68]">
                  O responsável é preenchido automaticamente com o usuário que está logado no
                  sistema no momento do cadastro.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-xl bg-[#EDF4E9] text-[#3F6B37] text-xs font-semibold border border-[#8FB887]/30 shrink-0">
              Operador Vinculado
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Nome do Responsável (somente leitura) */}
            <div className="space-y-1.5">
              <Label htmlFor="responsibleDisplay" className="text-xs font-semibold text-[#22301E]">
                Nome do Responsável
              </Label>
              <Input
                id="responsibleDisplay"
                type="text"
                readOnly
                value={responsibleName || currentLoggedUserName}
                className="h-11 rounded-xl bg-[#F8FAF7] border-[#DCE8D6] text-xs sm:text-sm font-semibold text-[#22301E] cursor-not-allowed"
              />
              <p className="text-[11px] text-[#6E7A68]">
                Usuário logado responsável pelo atendimento e lançamento.
              </p>
            </div>

            {/* SEMÁFORO DA CONDIÇÃO DE FATURAMENTO (SOMENTE-LEITURA / SEM INTERAÇÃO MANUAL) */}
            <div className="space-y-1.5">
              {(() => {
                const isUnderAnalysis =
                  creditStatus === 'enviado_analise' || creditStatus === 'em_analise'
                const isDebtBlocked = debtSummary.hasDebts || creditStatus === 'bloqueado'
                const isReleased =
                  !isDebtBlocked &&
                  !isUnderAnalysis &&
                  (billingReleased || creditStatus === 'liberado_limite')

                const isGreen = isReleased
                const isAmber = !isDebtBlocked && isUnderAnalysis
                const isRed = isDebtBlocked

                const dotColor = isRed
                  ? 'bg-red-500'
                  : isAmber
                    ? 'bg-amber-500'
                    : isGreen
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'

                const badgeClass = isRed
                  ? 'bg-red-50 text-red-700 border-red-300'
                  : isAmber
                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                    : isGreen
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                      : 'bg-amber-50 text-amber-800 border-amber-300'

                const labelText = isRed
                  ? 'Bloqueado por Débito'
                  : isAmber
                    ? 'Enviado para Análise de Crédito'
                    : isGreen
                      ? 'Faturamento Liberado'
                      : 'Aguardando Análise de Crédito'

                return (
                  <>
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-[#22301E] flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#5B8C51]" />
                        <span>Condição de Faturamento</span>
                      </Label>

                      {/* Dot colorido + rótulo (mesmo estilo do PropostaForm.tsx) */}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}
                        title={
                          debtSummary.hasDebts
                            ? `Cliente com ${debtSummary.overdueCount} débito(s) vencido(s) totalizando ${formatCurrencyBRL(debtSummary.overdueTotal)}.`
                            : isAmber
                              ? 'Solicitação de crédito em tramitação no Financeiro.'
                              : isGreen
                                ? 'Faturamento liberado sem pendências.'
                                : 'Condição de faturamento sob gestão do Financeiro/Administrador.'
                        }
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotColor} shadow-xs animate-pulse`}
                        />
                        <span>{labelText}</span>
                      </span>
                    </div>

                    <div className="min-h-11 rounded-2xl p-3 bg-[#F8FAF7] border border-[#DCE8D6] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 pl-1">
                        <span className={`h-3 w-3 rounded-full shrink-0 ${dotColor} shadow-xs`} />
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-[#22301E]">{labelText}</span>
                          <span className="text-[10px] text-[#6E7A68]">
                            {isRed
                              ? debtSummary.hasDebts
                                ? `Identificado(s) ${debtSummary.overdueCount} recebimento(s) vencido(s) em aberto no Financeiro (${formatCurrencyBRL(debtSummary.overdueTotal)})`
                                : 'Cadastro bloqueado pelo Financeiro'
                              : isAmber
                                ? `Solicitação enviada por ${creditRequestedByName || 'vendedor'}${creditRequestedAt ? ` em ${formatDateTime2Digits(creditRequestedAt)}` : ''}`
                                : isGreen
                                  ? releaseResponsible
                                    ? `Liberado por ${releaseResponsible}${formattedReleaseDate ? ` (${formattedReleaseDate})` : ''}`
                                    : 'Faturamento a prazo liberado pelo Financeiro/Administrador'
                                  : 'Liberação exclusiva pelo Financeiro ou Administrador'}
                          </span>
                        </div>
                      </div>

                      <div className="px-3 py-1.5 rounded-xl bg-white border border-[#DCE8D6] text-xs font-semibold text-[#6E7A68] self-end sm:self-auto shrink-0 select-none cursor-default">
                        Somente Leitura (Financeiro / Admin)
                      </div>
                    </div>

                    <p className="text-[11px] text-[#6E7A68]">
                      Campo 100% não-editável na ficha: a liberação e alteração da condição de
                      faturamento é exclusiva do módulo Financeiro ou do Administrador através da
                      Análise de Crédito.
                    </p>
                  </>
                )
              })()}
            </div>
          </div>

          {/* HISTÓRICO DE LIBERAÇÃO: 5 ÚLTIMAS ALTERAÇÕES */}
          <div className="pt-3 border-t border-[#EDF4E9] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#5B8C51]" />
                Histórico de Liberação para Faturamento (últimas 5 alterações)
              </span>
              {billingHistory.length > 0 && (
                <span className="text-[10px] text-[#6E7A68]">
                  {billingHistory.length} {billingHistory.length === 1 ? 'registro' : 'registros'}
                </span>
              )}
            </div>

            {loadingHistory ? (
              <div className="py-3 px-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5B8C51]" />
                Carregando histórico de liberação...
              </div>
            ) : billingHistory.length > 0 ? (
              <div className="space-y-2">
                {billingHistory.map((item) => {
                  const itemDate = item.created
                    ? (() => {
                        try {
                          const d = new Date(item.created)
                          if (isNaN(d.getTime())) return item.created
                          const datePart = d.toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })
                          const timePart = d.toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                          return `${datePart} ${timePart}`
                        } catch {
                          return item.created
                        }
                      })()
                    : '-'
                  const isSim = Boolean(item.billing_released)
                  const respDisplay =
                    item.responsible_name ||
                    item.expand?.responsible_user?.name ||
                    item.expand?.responsible_user?.email ||
                    'Operador'

                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-[#FAFCF9] border border-[#DCE8D6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border shrink-0 ${
                            isSim
                              ? 'bg-[#EDF4E9] text-[#3F6B37] border-[#8FB887]/50'
                              : 'bg-[#FFF7ED] text-[#B85D19] border-[#FED7AA]'
                          }`}
                        >
                          {isSim ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 text-[#5B8C51]" />
                              Liberado para faturamento
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3 text-[#B85D19]" />
                              Somente à vista
                            </>
                          )}
                        </span>
                        <div className="flex flex-col">
                          <span className="font-semibold text-[#22301E]">
                            Alterado por: <strong className="text-[#3F6B37]">{respDisplay}</strong>
                          </span>
                          {item.notes && (
                            <span className="text-[10px] text-[#6E7A68] italic">{item.notes}</span>
                          )}
                        </div>
                      </div>

                      <span className="text-[11px] text-[#6E7A68] self-end sm:self-auto font-mono bg-white px-2.5 py-1 rounded-lg border border-[#DCE8D6]">
                        {itemDate}
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-3 px-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-center text-xs text-[#6E7A68]">
                Nenhuma alteração registrada ainda.
              </div>
            )}
          </div>

          {/* ÚLTIMAS COMPRAS E TÍTULOS A VENCER (SUBSTITUI O ANTIGO BLOCO "STATUS DE DÉBITOS") */}
          <div className="pt-4 border-t border-[#EDF4E9] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#5B8C51]" />
                <h4 className="font-serif italic font-bold text-sm sm:text-base text-[#22301E]">
                  Últimas Compras e a Vencer
                </h4>
              </div>
              <span className="text-[11px] text-[#6E7A68]">
                Histórico Comercial & Fluxo a Receber
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Card 1: Últimas Compras (5 últimas propostas) */}
              <div className="p-4 rounded-2xl bg-[#FAFCF9] border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#EDF4E9]">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#5B8C51]" />
                    <span className="text-xs font-bold text-[#22301E]">Últimas Compras</span>
                  </div>
                  <span className="text-[10px] text-[#6E7A68] bg-white px-2 py-0.5 rounded-md border border-[#DCE8D6]">
                    5 mais recentes
                  </span>
                </div>

                {loadingRecentProposals ? (
                  <div className="py-6 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                    Carregando propostas...
                  </div>
                ) : recentProposals.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#6E7A68]">
                    Nenhuma proposta ou compra registrada para este cliente.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recentProposals.map((prop) => {
                      const numLabel =
                        prop.proposal_number && prop.proposal_year
                          ? formatProposalOfficialNumber(prop.proposal_number, prop.proposal_year)
                          : prop.proposal_number
                            ? `PS nº ${prop.proposal_number}`
                            : 'Sem nº'
                      const isApproved =
                        prop.status === 'aceita' ||
                        (prop.commercial_status &&
                          prop.commercial_status.trim().toLowerCase().startsWith('aprovad')) ||
                        (prop as any).commercial_status_canonical === 'Aprovada'
                      const issueFormatted = prop.issue_date
                        ? formatDate2Digits(prop.issue_date)
                        : prop.created
                          ? formatDate2Digits(prop.created)
                          : '-'

                      return (
                        <div
                          key={prop.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                            isApproved
                              ? 'bg-[#F0FDF4] border-[#BBF7D0]'
                              : 'bg-white border-[#E2ECE0]'
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/propostas/${prop.id}`}
                                target="_blank"
                                className="font-mono font-bold text-xs text-[#22301E] hover:text-[#2E7D32] hover:underline inline-flex items-center gap-1"
                              >
                                {numLabel} <ExternalLink className="h-2.5 w-2.5 text-[#5B8C51]" />
                              </Link>
                              {isApproved && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]">
                                  Aprovada
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#6E7A68]">
                              Emissão: {issueFormatted}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-bold text-xs text-[#22301E] block">
                              {formatCurrencyBRL(prop.total_amount || 0)}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Card 2: A Vencer (títulos/parcelas pendentes a receber) */}
              <div className="p-4 rounded-2xl bg-[#FAFCF9] border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#EDF4E9]">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#D97706]" />
                    <span className="text-xs font-bold text-[#22301E]">
                      A Vencer (Recebimentos)
                    </span>
                  </div>
                  <Link
                    to={id ? `/financeiro?client=${id}` : '/financeiro'}
                    className="text-[10px] text-[#3F6B37] hover:underline inline-flex items-center gap-1 font-semibold"
                  >
                    Abrir Financeiro <ExternalLink className="h-2.5 w-2.5" />
                  </Link>
                </div>

                {loadingPendingReceivables ? (
                  <div className="py-6 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#D97706]" />
                    Carregando títulos...
                  </div>
                ) : pendingReceivables.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[#6E7A68]">
                    Nenhum título pendente a vencer encontrado.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {pendingReceivables.map((entry) => {
                      const dueFormatted = entry.due_date ? formatDate2Digits(entry.due_date) : '-'
                      const isOverdue =
                        entry.due_date &&
                        new Date(entry.due_date).setHours(0, 0, 0, 0) <
                          new Date().setHours(0, 0, 0, 0)

                      return (
                        <div
                          key={entry.id}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                            isOverdue
                              ? 'bg-[#FEF2F2] border-[#FECACA]'
                              : 'bg-white border-[#E2ECE0]'
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-xs text-[#22301E]">
                                {entry.description || 'Título a receber'}
                              </span>
                              {entry.installment_number && (
                                <span className="text-[10px] text-[#6E7A68]">
                                  (Parc. {entry.installment_number}/
                                  {entry.total_installments || '1'})
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] flex items-center gap-2">
                              <span
                                className={isOverdue ? 'text-red-700 font-bold' : 'text-[#6E7A68]'}
                              >
                                Vencimento: {dueFormatted} {isOverdue ? '• Vencido' : ''}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`font-bold text-xs ${
                                isOverdue ? 'text-red-700' : 'text-[#22301E]'
                              }`}
                            >
                              {formatCurrencyBRL(entry.amount || 0)}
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
        </div>

        {/* REQUISITO ITEM 3: CONDIÇÕES COMERCIAIS & CRÉDITO APROVADO LOGO ABAIXO DA SEÇÃO RESPONSÁVEL PELO CADASTRO */}
        {personType === 'PJ' && (
          <div
            className={`rounded-3xl p-5 sm:p-6 border transition-all ${
              billingReleased
                ? 'bg-white border-[#8FB887] shadow-[0_4px_20px_rgba(91,140,81,0.08)] ring-1 ring-[#5B8C51]/20'
                : 'bg-[#F8FAF7] border-[#DCE8D6] opacity-80'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#EDF4E9]">
              <div className="flex items-center gap-2.5">
                <CreditCard className="h-5 w-5 text-[#5B8C51]" />
                <div>
                  <h3 className="font-serif italic font-bold text-base text-[#22301E]">
                    Condições Comerciais & Crédito Aprovado (Pessoa Jurídica)
                  </h3>
                  <p className="text-[11px] text-[#6E7A68]">
                    {billingReleased
                      ? 'Faturamento liberado: selecione a condição de pagamento autorizada e o valor de crédito aprovado.'
                      : 'Faturamento não liberado: compras sob gestão do Financeiro via Análise de Crédito.'}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border shrink-0 ${
                  billingReleased
                    ? 'bg-[#EDF4E9] text-[#3F6B37] border-[#8FB887]/50'
                    : 'bg-[#FFF7ED] text-[#B85D19] border-[#FED7AA]'
                }`}
              >
                {billingReleased ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#5B8C51]" />
                    Faturamento Liberado
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5 text-[#B85D19]" />
                    Faturamento Não Liberado
                  </>
                )}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Condição de Pagamento */}
              <div className="space-y-1.5">
                <Label htmlFor="paymentTermSelect" className="text-xs font-semibold text-[#22301E]">
                  Condição de Pagamento
                </Label>
                {billingReleased && permission.canRelease ? (
                  <Select value={paymentTerm} onValueChange={setPaymentTerm}>
                    <SelectTrigger
                      id="paymentTermSelect"
                      className="h-11 rounded-xl border-[#8FB887] bg-white text-xs sm:text-sm font-semibold text-[#22301E]"
                    >
                      <SelectValue placeholder="Selecione a condição de pagamento..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      {paymentMethodsList.map((pm) => {
                        const label = formatPaymentMethodLabel(pm)
                        return (
                          <SelectItem key={pm.id} value={label}>
                            {label}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    disabled
                    value={
                      paymentTerm ||
                      (billingReleased ? 'Condição padrão' : 'Sob gestão do Financeiro')
                    }
                    className="h-11 rounded-xl bg-[#F0F4EE] border-[#DCE8D6] text-xs text-[#6E7A68] cursor-not-allowed font-medium"
                  />
                )}
                <p className="text-[11px] text-[#6E7A68]">
                  {billingReleased
                    ? 'Opções cadastradas em "Formas de Pagamento" no menu lateral.'
                    : 'Definido pelo Financeiro ou Administrador via Análise de Crédito.'}
                </p>{' '}
              </div>

              {/* Valor de Crédito Aprovado */}
              <div className="space-y-1.5">
                <Label
                  htmlFor="approvedCreditInput"
                  className="text-xs font-semibold text-[#22301E]"
                >
                  Valor de Crédito Aprovado (R$)
                </Label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6E7A68]">
                    R$
                  </span>
                  <Input
                    id="approvedCreditInput"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    disabled={!billingReleased || !permission.canRelease}
                    value={approvedCredit}
                    onChange={(e) => setApprovedCredit(e.target.value)}
                    className={`h-11 rounded-xl pl-10 text-xs sm:text-sm font-semibold ${
                      billingReleased && permission.canRelease
                        ? 'bg-white border-[#8FB887] text-[#22301E]'
                        : 'bg-[#F0F4EE] border-[#DCE8D6] text-[#6E7A68] cursor-not-allowed'
                    }`}
                  />
                </div>
                <p className="text-[11px] text-[#6E7A68]">
                  Limite de crédito aprovado para pedidos e faturamento a prazo.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* PARTE SEGUINTE: SELETOR PESSOA JURÍDICA / PESSOA FÍSICA (CLASSIFICAÇÃO CADASTRAL) */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B8C51]">
              Tipo de Cadastro
            </span>
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Classificação Cadastral do Cliente
            </h3>
            <p className="text-xs text-[#6E7A68]">
              Selecione se o cliente é Pessoa Jurídica (empresa/CNPJ) ou Pessoa Física (CPF).
            </p>
          </div>

          {/* Botões Pessoa Jurídica / Pessoa Física */}
          <div className="inline-flex p-1.5 rounded-2xl bg-[#EDF4E9] border border-[#DCE8D6] shadow-inner gap-1.5">
            <button
              type="button"
              onClick={() => handleTogglePersonType('PJ')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                personType === 'PJ'
                  ? 'bg-[#5B8C51] text-white shadow-[0_2px_8px_rgba(91,140,81,0.25)]'
                  : 'text-[#22301E] hover:bg-[#DCE8D6]'
              }`}
            >
              <Building className="h-4 w-4" />
              Pessoa Jurídica
            </button>
            <button
              type="button"
              onClick={() => handleTogglePersonType('PF')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${
                personType === 'PF'
                  ? 'bg-[#5B8C51] text-white shadow-[0_2px_8px_rgba(91,140,81,0.25)]'
                  : 'text-[#22301E] hover:bg-[#DCE8D6]'
              }`}
            >
              <User className="h-4 w-4" />
              Pessoa Física
            </button>
          </div>
        </div>
        {/* SEÇÃO 1: DADOS DA EMPRESA (PJ) ou DADOS PESSOAIS (PF) - REORGANIZADO PARA NÃO CORTAR */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#DCE8D6] gap-2">
            <div className="flex items-center gap-2.5">
              {personType === 'PJ' ? (
                <Building className="h-5 w-5 text-[#5B8C51] shrink-0" />
              ) : (
                <User className="h-5 w-5 text-[#5B8C51] shrink-0" />
              )}
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                {personType === 'PJ' ? '1. Dados da Empresa' : '1. Dados Pessoais'}
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">
              {personType === 'PJ'
                ? 'Busque por CNPJ para autocompletar os dados cadastrais da empresa'
                : 'Preencha os dados do cliente pessoa física'}
            </span>
          </div>

          {personType === 'PJ' ? (
            /* LAYOUT REORGANIZADO PARA PJ - CAMPOS AMPLOS SEM CORTES */
            <div className="space-y-4">
              {/* Linha 1: CNPJ com botão de busca amplo + Razão Social com largura total */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* CNPJ */}
                <div className="lg:col-span-5 space-y-1.5">
                  <Label htmlFor="cnpj" className="text-xs font-semibold text-[#22301E]">
                    CNPJ
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="cnpj"
                      type="text"
                      placeholder="00.000.000/0000-00"
                      value={cnpj}
                      onChange={(e) => setCnpj(formatCnpj(e.target.value))}
                      className="h-11 rounded-xl border-[#DCE8D6] flex-1 font-mono text-xs sm:text-sm"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSearchCnpj}
                      disabled={searchingCnpj}
                      className="h-11 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0 flex items-center gap-1.5"
                      title="Buscar dados do CNPJ na Receita Federal"
                    >
                      {searchingCnpj ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                      ) : (
                        <Search className="h-4 w-4" />
                      )}
                      <span>Buscar CNPJ</span>
                    </Button>
                  </div>
                </div>

                {/* Razão Social / Nome Fantasia em destaque */}
                <div className="lg:col-span-7 space-y-1.5">
                  <Label htmlFor="name" className="text-xs font-semibold text-[#22301E]">
                    Razão Social / Nome Fantasia *
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Razão Social da Empresa"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value.toUpperCase())
                      if (errors.name) setErrors((prev) => ({ ...prev, name: '' }))
                    }}
                    className={`h-11 rounded-xl text-xs sm:text-sm uppercase ${
                      errors.name ? 'border-red-500 focus-visible:ring-red-500' : 'border-[#DCE8D6]'
                    }`}
                  />
                  {errors.name && (
                    <p className="text-[11px] text-red-500 font-medium">{errors.name}</p>
                  )}
                </div>
              </div>

              {/* Linha 2: Inscrições Fiscal/Junta (IE, IM, NIRE) em grid balanceado de 3 colunas */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="stateRegistration"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Inscrição Estadual (IE)
                  </Label>
                  <Input
                    id="stateRegistration"
                    type="text"
                    placeholder="00.000.000-0"
                    value={stateRegistration}
                    onChange={(e) => setStateRegistration(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="municipalRegistration"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Inscrição Municipal (IM)
                  </Label>
                  <Input
                    id="municipalRegistration"
                    type="text"
                    placeholder="0.000.000-0"
                    value={municipalRegistration}
                    onChange={(e) => setMunicipalRegistration(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nire" className="text-xs font-semibold text-[#22301E]">
                    NIRE (Junta Comercial)
                  </Label>
                  <Input
                    id="nire"
                    type="text"
                    placeholder="00000000000"
                    value={nire}
                    onChange={(e) => setNire(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm font-mono"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* LAYOUT PARA PESSOA FÍSICA - CPF, RG, NOME */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-8 space-y-1.5">
                  <Label htmlFor="pfName" className="text-xs font-semibold text-[#22301E]">
                    Nome Completo *
                  </Label>
                  <Input
                    id="pfName"
                    type="text"
                    placeholder="Nome Completo"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value.toUpperCase())
                      if (errors.name) setErrors((prev) => ({ ...prev, name: '' }))
                    }}
                    className={`h-11 rounded-xl text-xs sm:text-sm uppercase ${
                      errors.name ? 'border-red-500 focus-visible:ring-red-500' : 'border-[#DCE8D6]'
                    }`}
                  />
                  {errors.name && (
                    <p className="text-[11px] text-red-500 font-medium">{errors.name}</p>
                  )}
                </div>

                <div className="sm:col-span-4 space-y-1.5">
                  <Label htmlFor="pfCpf" className="text-xs font-semibold text-[#22301E]">
                    CPF
                  </Label>
                  <Input
                    id="pfCpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    className="h-11 rounded-xl border-[#DCE8D6] font-mono text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pfRg" className="text-xs font-semibold text-[#22301E]">
                    RG / Órgão Emissor
                  </Label>
                  <Input
                    id="pfRg"
                    type="text"
                    placeholder="00.000.000-0"
                    value={rg}
                    onChange={(e) => setRg(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pfObs" className="text-xs font-semibold text-[#22301E]">
                    Atividade / Profissão (Opcional)
                  </Label>
                  <Input
                    id="pfObs"
                    type="text"
                    placeholder="Ex.: Serralheiro, Arquiteto, Engenheiro..."
                    value={notes.split('\n')[0] || ''}
                    onChange={(e) => {
                      const first = e.target.value.toUpperCase()
                      const rest = notes.includes('\n') ? notes.substring(notes.indexOf('\n')) : ''
                      setNotes(first + rest)
                    }}
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm uppercase"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SEÇÃO 2: ENDEREÇO E LOCALIZAÇÃO - REORGANIZADO PARA NENHUM CAMPO FICAR CORTADO */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#DCE8D6] gap-2">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-5 w-5 text-[#5B8C51] shrink-0" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                2. Endereço e Localização
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">
              Preencha o CEP para preenchimento automático de logradouro, bairro e cidade via ViaCEP
            </span>
          </div>

          <div className="space-y-4">
            {/* Linha 1: CEP (com busca ampla) + Logradouro/Endereço */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* CEP com Busca sem truncar */}
              <div className="lg:col-span-4 space-y-1.5">
                <Label htmlFor="postalCode" className="text-xs font-semibold text-[#22301E]">
                  CEP
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="postalCode"
                    type="text"
                    placeholder="00000-000"
                    value={postalCode}
                    onChange={(e) => setPostalCode(formatCep(e.target.value))}
                    className="h-11 rounded-xl border-[#DCE8D6] font-mono text-xs sm:text-sm flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSearchCep}
                    disabled={searchingCep}
                    className="h-11 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold shrink-0 flex items-center gap-1.5"
                    title="Buscar endereço por CEP"
                  >
                    {searchingCep ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                    ) : (
                      <Search className="h-4 w-4" />
                    )}
                    <span>Buscar CEP</span>
                  </Button>
                </div>
              </div>

              {/* Logradouro / Endereço com bastante espaço */}
              <div className="lg:col-span-8 space-y-1.5">
                <Label htmlFor="address" className="text-xs font-semibold text-[#22301E]">
                  Endereço / Logradouro
                </Label>
                <Input
                  id="address"
                  type="text"
                  placeholder="Logradouro / Endereço"
                  value={address}
                  onChange={(e) => setAddress(e.target.value.toUpperCase())}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm uppercase"
                />
              </div>
            </div>

            {/* Linha 2: Número (espaço próprio) + Complemento */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-3 space-y-1.5">
                <Label htmlFor="number" className="text-xs font-semibold text-[#22301E]">
                  Número
                </Label>
                <Input
                  id="number"
                  type="text"
                  placeholder="S/N"
                  value={number}
                  onChange={(e) => setNumber(e.target.value.toUpperCase())}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm uppercase"
                />
              </div>

              <div className="sm:col-span-9 space-y-1.5">
                <Label htmlFor="complement" className="text-xs font-semibold text-[#22301E]">
                  Complemento
                </Label>
                <Input
                  id="complement"
                  type="text"
                  placeholder="Ex.: Galpão 3, Bloco B, Sala 201, Ao lado do posto..."
                  value={complement}
                  onChange={(e) => setComplement(e.target.value.toUpperCase())}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm uppercase"
                />
              </div>
            </div>

            {/* Linha 3: Bairro + Cidade + Estado (UF) em proporções generosas */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5 space-y-1.5">
                <Label htmlFor="neighborhood" className="text-xs font-semibold text-[#22301E]">
                  Bairro
                </Label>
                <Input
                  id="neighborhood"
                  type="text"
                  placeholder="Bairro"
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value.toUpperCase())}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm uppercase"
                />
              </div>

              <div className="sm:col-span-5 space-y-1.5">
                <Label htmlFor="city" className="text-xs font-semibold text-[#22301E]">
                  Cidade
                </Label>
                <Input
                  id="city"
                  type="text"
                  placeholder="Cidade"
                  value={city}
                  onChange={(e) => setCity(e.target.value.toUpperCase())}
                  className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm uppercase"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <Label htmlFor="state" className="text-xs font-semibold text-[#22301E]">
                  Estado (UF)
                </Label>
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger
                    id="state"
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm font-semibold"
                  >
                    <SelectValue placeholder="UF" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                    {BRAZIL_STATES.map((uf) => (
                      <SelectItem key={uf} value={uf}>
                        {uf}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {/* REESTRUTURAÇÃO DOS BLOCOS DE CONTATOS NA ORDEM:
            1º Setor de Compras
            2º Setor Financeiro / Contas a Pagar
            3º Contatos da Empresa (com múltiplos contatos via botão "+")
            Campos em cada bloco: Nome / Cargo / WhatsApp / E-mail / Data de Aniversário
        */}

        {/* 1º: Setor de Compras */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <Mail className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                3. Setor de Compras
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">Responsável por cotações e pedidos</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="purchase_name" className="text-xs font-semibold text-[#22301E]">
                Nome
              </Label>
              <Input
                id="purchase_name"
                type="text"
                placeholder="Nome do Comprador"
                value={purchaseContact.name || ''}
                onChange={(e) => setPurchaseContact((prev) => ({ ...prev, name: e.target.value }))}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purchase_role" className="text-xs font-semibold text-[#22301E]">
                Cargo
              </Label>
              <Input
                id="purchase_role"
                type="text"
                placeholder="Ex: Comprador Pleno"
                value={purchaseContact.role || ''}
                onChange={(e) => setPurchaseContact((prev) => ({ ...prev, role: e.target.value }))}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purchase_whatsapp" className="text-xs font-semibold text-[#22301E]">
                WhatsApp
              </Label>
              <Input
                id="purchase_whatsapp"
                type="text"
                placeholder="(00) 00000-0000"
                value={purchaseContact.whatsapp || purchaseWhatsapp}
                onChange={(e) => {
                  const val = formatPhone(e.target.value)
                  setPurchaseContact((prev) => ({ ...prev, whatsapp: val }))
                  setPurchaseWhatsapp(val)
                }}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purchase_email" className="text-xs font-semibold text-[#22301E]">
                E-mail
              </Label>
              <Input
                id="purchase_email"
                type="email"
                placeholder="compras@empresa.com.br"
                value={purchaseContact.email || purchaseEmail}
                onChange={(e) => {
                  const val = e.target.value
                  setPurchaseContact((prev) => ({ ...prev, email: val }))
                  setPurchaseEmail(val)
                }}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="purchase_birthday" className="text-xs font-semibold text-[#22301E]">
                Data de Aniversário
              </Label>
              <Input
                id="purchase_birthday"
                type="date"
                value={purchaseContact.birthday || ''}
                onChange={(e) =>
                  setPurchaseContact((prev) => ({ ...prev, birthday: e.target.value }))
                }
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
              />
            </div>
          </div>
        </div>

        {/* 2º: Setor Financeiro / Contas a Pagar */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <DollarSign className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                4. Setor Financeiro / Contas a Pagar
              </h2>
            </div>
            <span className="text-[11px] text-[#6E7A68]">Gestão de pagamentos e cobrança</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="finance_name" className="text-xs font-semibold text-[#22301E]">
                Nome
              </Label>
              <Input
                id="finance_name"
                type="text"
                placeholder="Nome do Financeiro"
                value={financeContact.name || ''}
                onChange={(e) => setFinanceContact((prev) => ({ ...prev, name: e.target.value }))}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="finance_role" className="text-xs font-semibold text-[#22301E]">
                Cargo
              </Label>
              <Input
                id="finance_role"
                type="text"
                placeholder="Ex: Contas a Pagar"
                value={financeContact.role || ''}
                onChange={(e) => setFinanceContact((prev) => ({ ...prev, role: e.target.value }))}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="finance_whatsapp" className="text-xs font-semibold text-[#22301E]">
                WhatsApp
              </Label>
              <Input
                id="finance_whatsapp"
                type="text"
                placeholder="(00) 00000-0000"
                value={financeContact.whatsapp || financeWhatsapp}
                onChange={(e) => {
                  const val = formatPhone(e.target.value)
                  setFinanceContact((prev) => ({ ...prev, whatsapp: val }))
                  setFinanceWhatsapp(val)
                }}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="finance_email" className="text-xs font-semibold text-[#22301E]">
                E-mail
              </Label>
              <Input
                id="finance_email"
                type="email"
                placeholder="financeiro@empresa.com.br"
                value={financeContact.email || financeEmail}
                onChange={(e) => {
                  const val = e.target.value
                  setFinanceContact((prev) => ({ ...prev, email: val }))
                  setFinanceEmail(val)
                }}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="finance_birthday" className="text-xs font-semibold text-[#22301E]">
                Data de Aniversário
              </Label>
              <Input
                id="finance_birthday"
                type="date"
                value={financeContact.birthday || ''}
                onChange={(e) =>
                  setFinanceContact((prev) => ({ ...prev, birthday: e.target.value }))
                }
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
              />
            </div>
          </div>

          {/* Campo adicional do Financeiro: E-mail de envio de nota fiscal (XML/PDF) */}
          <div className="pt-3 border-t border-[#EDF4E9]">
            <div className="max-w-md space-y-1.5">
              <Label htmlFor="invoiceEmail" className="text-xs font-semibold text-[#22301E]">
                E-mail de envio de nota fiscal (XML/PDF)
              </Label>
              <Input
                id="invoiceEmail"
                type="email"
                placeholder="fiscal.nfe@empresa.com.br"
                value={invoiceEmail}
                onChange={(e) => setInvoiceEmail(e.target.value)}
                className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
              <p className="text-[11px] text-[#6E7A68]">
                Endereço onde a contabilidade e o faturamento recebem as NF-e emitidas.
              </p>
            </div>
          </div>
        </div>

        {/* 3º: Contatos da Empresa (suporta múltiplos contatos, com botão apenas de ícone "+") */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-2.5">
              <Building className="h-5 w-5 text-[#5B8C51]" />
              <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                5. Contatos da Empresa
              </h2>
            </div>

            {/* Botão apenas de ícone "+" ("Anexar novo contato") */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => {
                setCompanyContactsList((prev) => [
                  ...prev,
                  { name: '', role: '', whatsapp: '', email: '', birthday: '' },
                ])
              }}
              className="h-9 w-9 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9]"
              title="Anexar novo contato"
              aria-label="Anexar novo contato"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-4">
            {companyContactsList.map((contact, index) => (
              <div
                key={index}
                className="p-4 rounded-2xl bg-[#FAFCF9] border border-[#DCE8D6] space-y-3 relative group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#22301E]">Contato {index + 1}</span>
                  {companyContactsList.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setCompanyContactsList((prev) => prev.filter((_, i) => i !== index))
                      }}
                      className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg"
                      title="Remover contato"
                    >
                      Remover
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">Nome</Label>
                    <Input
                      type="text"
                      placeholder="Nome completo"
                      value={contact.name || ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setCompanyContactsList((prev) =>
                          prev.map((c, i) => (i === index ? { ...c, name: val } : c)),
                        )
                      }}
                      className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">Cargo</Label>
                    <Input
                      type="text"
                      placeholder="Ex: Diretor / Gerente"
                      value={contact.role || ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setCompanyContactsList((prev) =>
                          prev.map((c, i) => (i === index ? { ...c, role: val } : c)),
                        )
                      }}
                      className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">WhatsApp</Label>
                    <Input
                      type="text"
                      placeholder="(00) 00000-0000"
                      value={contact.whatsapp || ''}
                      onChange={(e) => {
                        const val = formatPhone(e.target.value)
                        setCompanyContactsList((prev) =>
                          prev.map((c, i) => (i === index ? { ...c, whatsapp: val } : c)),
                        )
                        if (index === 0) {
                          setWhatsapp(val)
                          if (errors.phone)
                            setErrors((prevErrors) => ({ ...prevErrors, phone: '' }))
                        }
                      }}
                      className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">E-mail</Label>
                    <Input
                      type="email"
                      placeholder="contato@empresa.com.br"
                      value={contact.email || ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setCompanyContactsList((prev) =>
                          prev.map((c, i) => (i === index ? { ...c, email: val } : c)),
                        )
                        if (index === 0) setEmail(val)
                      }}
                      className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Data de Aniversário
                    </Label>
                    <Input
                      type="date"
                      value={contact.birthday || ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setCompanyContactsList((prev) =>
                          prev.map((c, i) => (i === index ? { ...c, birthday: val } : c)),
                        )
                      }}
                      className="h-11 rounded-xl border-[#DCE8D6] text-xs sm:text-sm bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {errors.phone && (
            <p className="text-[11px] text-red-500 font-medium pt-1">{errors.phone}</p>
          )}
        </div>

        {/* SEÇÃO DE CRÉDITO & ANÁLISE (ITEM 1 VERSÃO 0.0.76 / 0.0.77) */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#DCE8D6] gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#EDF4E9] flex items-center justify-center text-[#3F6B37]">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                  Crédito & Análise Cadastral
                </h2>
                <p className="text-[11px] text-[#6E7A68]">
                  Status de crédito, limite concedido, histórico de solicitação/análise e
                  documentação comprobatória.
                </p>
              </div>
            </div>

            {/* Badges de Status & Ações Rápidas */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  CREDIT_STATUS_BADGE_CLASSES[creditStatus] ||
                  'bg-gray-100 text-gray-700 border-gray-200'
                }`}
              >
                {creditStatus === 'liberado_limite' && <CheckCircle2 className="h-3.5 w-3.5" />}
                {creditStatus === 'bloqueado' && <XCircle className="h-3.5 w-3.5" />}
                {creditStatus === 'enviado_analise' && <Clock className="h-3.5 w-3.5" />}
                {creditStatus === 'em_analise' && <Clock className="h-3.5 w-3.5" />}
                {CREDIT_STATUS_LABELS[creditStatus] || creditStatus}
              </span>

              {/* Botão Enviar para Análise (Visível ao Vendedor / quando não está já aprovado ou em análise recente) */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleOpenRequestAnalysisModal}
                className="h-8 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
                title="Enviar solicitação de análise de crédito ao Financeiro"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enviar para análise</span>
              </Button>

              {/* Concluir Análise (Se o usuário for Financeiro ou Admin) */}
              {permission.canRelease && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleOpenConcludeModal}
                  className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.2)]"
                  title="Concluir ou atualizar análise de crédito deste cliente"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Concluir Análise</span>
                </Button>
              )}
            </div>
          </div>

          {/* Grid de Informações de Crédito */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Status de Crédito
              </span>
              <p className="text-sm font-bold text-[#22301E]">
                {CREDIT_STATUS_LABELS[creditStatus] || creditStatus}
              </p>
              <p className="text-[11px] text-[#6E7A68]">
                {creditStatus === 'liberado_limite'
                  ? 'Faturamento liberado conforme limite'
                  : creditStatus === 'bloqueado'
                    ? 'Bloqueado para pedidos faturados'
                    : creditStatus === 'somente_a_vista'
                      ? 'Liberado apenas para pagamentos à vista'
                      : 'Aguardando avaliação financeira'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Proposta Vinculada
              </span>
              <p className="text-sm font-bold text-[#2E7D32] font-mono truncate">
                {creditProposalNumber
                  ? creditProposalNumber.startsWith('PS')
                    ? creditProposalNumber
                    : `PS nº ${creditProposalNumber}`
                  : 'Nenhuma vinculada'}
              </p>
              <p className="text-[11px] text-[#6E7A68]">Origem da análise de crédito</p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Limite de Crédito Aprovado
              </span>
              <p className="text-sm font-bold text-[#3F6B37]">
                {creditLimit && !isNaN(Number(creditLimit)) && Number(creditLimit) > 0
                  ? formatCurrencyBRL(Number(creditLimit))
                  : approvedCredit && !isNaN(Number(approvedCredit)) && Number(approvedCredit) > 0
                    ? formatCurrencyBRL(Number(approvedCredit))
                    : 'Sem limite fixado'}
              </p>
              <p className="text-[11px] text-[#6E7A68]">
                {creditStatus === 'liberado_limite'
                  ? 'Teto autorizado para faturamento a prazo'
                  : 'Necessário status liberado com limite'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Solicitado por
              </span>
              <p className="text-sm font-bold text-[#22301E] truncate">
                {creditRequestedByName || '—'}
              </p>
              <p className="text-[11px] text-[#6E7A68]">
                {creditRequestedAt
                  ? formatDateTime2Digits(creditRequestedAt)
                  : 'Nenhuma solicitação recente'}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Analisado por
              </span>
              <p className="text-sm font-bold text-[#22301E] truncate">
                {creditAnalyzedByName || releaseResponsible || '—'}
              </p>
              <p className="text-[11px] text-[#6E7A68]">
                {creditAnalyzedAt
                  ? formatDateTime2Digits(creditAnalyzedAt)
                  : releaseDate
                    ? formatDateTime2Digits(releaseDate)
                    : 'Ainda não analisado'}
              </p>
            </div>
          </div>

          {/* Última Compra & Observações de Crédito */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Data da Última Compra
              </span>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={
                    lastPurchaseDate
                      ? lastPurchaseDate.includes('T')
                        ? lastPurchaseDate.split('T')[0]
                        : lastPurchaseDate.slice(0, 10)
                      : ''
                  }
                  onChange={(e) => setLastPurchaseDate(e.target.value)}
                  disabled={!permission.canRelease}
                  className="h-9 rounded-xl border-[#DCE8D6] text-xs bg-white"
                />
              </div>
              <p className="text-[10px] text-[#6E7A68]">
                {lastPurchaseDate
                  ? `Registrado: ${formatDate2Digits(lastPurchaseDate)}`
                  : 'Sem compra recente registrada (> 6 meses)'}
              </p>
            </div>

            <div className="md:col-span-2 p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6E7A68]">
                Parecer / Observações de Crédito
              </span>
              <p className="text-xs text-[#22301E] italic whitespace-pre-wrap">
                {creditNotes ||
                  'Nenhuma observação ou parecer registrado pelo analista financeiro.'}
              </p>
            </div>
          </div>

          {/* HISTÓRICO DE ANÁLISES DE CRÉDITO DO CLIENTE */}
          <div className="pt-2 border-t border-[#EDF4E9] space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#5B8C51]" />
                Histórico de Análise de Crédito & Validações
              </span>
              {creditAnalysisHistoryList.length > 0 && (
                <span className="text-[10px] text-[#6E7A68]">
                  {creditAnalysisHistoryList.length} registro(s)
                </span>
              )}
            </div>

            {loadingCreditHistory ? (
              <div className="py-3 px-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#5B8C51]" />
                Carregando histórico de análise...
              </div>
            ) : creditAnalysisHistoryList.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {creditAnalysisHistoryList.map((item) => {
                  const itemDate = item.created ? formatDate2Digits(item.created) : '-'
                  const propDisplay = item.proposal_number
                    ? item.proposal_number.startsWith('PS')
                      ? item.proposal_number
                      : `PS nº ${item.proposal_number}`
                    : null

                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-[#FAFCF9] border border-[#DCE8D6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[#22301E]">
                            {item.status_label || CREDIT_STATUS_LABELS[item.status] || item.status}
                          </span>
                          {propDisplay && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EDF4E9] border border-[#A5D6A7] font-mono font-bold text-[10px] text-[#2E7D32]">
                              <FileText className="h-3 w-3" />
                              {propDisplay}
                            </span>
                          )}
                          {item.credit_limit ? (
                            <span className="text-[#2E7D32] font-mono font-bold text-[11px]">
                              Limite: {formatCurrencyBRL(item.credit_limit)}
                            </span>
                          ) : null}
                        </div>
                        {item.notes && (
                          <p className="text-[11px] text-[#556350] leading-snug">{item.notes}</p>
                        )}
                        {item.operator_name && (
                          <p className="text-[10px] text-[#6E7A68]">
                            Operador:{' '}
                            <strong className="text-[#22301E]">{item.operator_name}</strong>
                          </p>
                        )}
                      </div>

                      <span className="text-[10px] text-[#6E7A68] shrink-0 font-mono bg-white px-2 py-0.5 rounded-lg border border-[#DCE8D6]">
                        {itemDate}
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-3 px-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-center text-xs text-[#6E7A68]">
                Nenhuma solicitação ou análise registrada ainda para este cliente.
              </div>
            )}
          </div>

          {/* Área de Anexo de Documentação no Quadro de Crédito */}
          <div className="p-4 rounded-2xl bg-[#FAFCF9] border border-dashed border-[#8FB887] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-[#5B8C51]" />
                <div>
                  <h3 className="font-semibold text-xs text-[#22301E]">
                    Anexos e Documentos para Análise de Crédito
                  </h3>
                  <p className="text-[11px] text-[#6E7A68]">
                    Aviso ao vendedor: anexe Ficha Serasa, Contrato Social, faturamentos recentes ou
                    comprovantes ao solicitar a análise.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  multiple
                  ref={creditFileInputRef}
                  onChange={handleCreditDocumentUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingCreditDoc}
                  onClick={() => creditFileInputRef.current?.click()}
                  className="h-8 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingCreditDoc ? 'Enviando...' : 'Anexar Documentação'}</span>
                </Button>
              </div>
            </div>

            {/* Lista dos documentos anexados com botão de download funcionando */}
            {existingAttachments.length > 0 && clientRecord ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                {existingAttachments.map((file) => {
                  const cat = getExistingCategory(file)
                  const fileUrl = getClientAttachmentUrl(clientRecord, file)
                  return (
                    <div
                      key={file}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#DCE8D6] text-xs hover:border-[#8FB887] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <FileText className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                        <span
                          className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                            cat === 'Ficha Serasa'
                              ? 'bg-[#E8EFFB] text-[#2952A3]'
                              : cat === 'Contrato Social'
                                ? 'bg-[#E5F2E1] text-[#3F6B37]'
                                : 'bg-[#FEF3D6] text-[#8F6306]'
                          }`}
                        >
                          {cat}
                        </span>
                        <span className="truncate text-[#22301E] font-medium" title={file}>
                          {file}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          download={file}
                          className="inline-flex items-center justify-center h-6 w-6 rounded-md hover:bg-[#EDF4E9] text-[#3F6B37]"
                          title="Baixar/Visualizar arquivo"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        {canDeleteFiles && (
                          <button
                            type="button"
                            onClick={() => removeExistingAttachment(file)}
                            className="inline-flex items-center justify-center h-6 w-6 rounded-md hover:bg-[#FDF2F0] text-[#C76A5A]"
                            title="Remover anexo"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-[11px] text-[#6E7A68] italic">
                Nenhum documento anexado ainda a este cliente. Anexe Ficha Serasa e Contrato Social
                antes de submeter ao financeiro.
              </p>
            )}
          </div>
        </div>

        {/* SEÇÃO DE OBSERVAÇÕES INTERNAS: ITEM 7 EM PJ OU ITEM 4 EM PF */}
        <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#DCE8D6] gap-3">
            <div className="flex items-center gap-2.5">
              <FileText className="h-5 w-5 text-[#5B8C51]" />
              <div>
                <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                  {personType === 'PJ' ? '7. Observações Internas' : '4. Observações Internas'}
                </h2>
                <p className="text-[11px] text-[#6E7A68]">
                  Histórico de observações, especificações técnicas, preferências e anotações da
                  equipe.
                </p>
              </div>
            </div>

            {/* BOTÃO ITEM 7 OBSERVAÇÕES INTERNAS: NOVA OBSERVAÇÃO */}
            <Button
              type="button"
              onClick={openNewNoteModal}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shrink-0 flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.2)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova Observação
            </Button>
          </div>

          {/* LISTA DE OBSERVAÇÕES INTERNAS (CARD A CARD COM EDITAR, SALVAR E EXCLUIR) */}
          {clientNotesList.length > 0 ? (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#22301E]">
                Observações registradas ({clientNotesList.length}):
              </p>
              <div className="grid grid-cols-1 gap-3">
                {clientNotesList.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] hover:border-[#8FB887] transition-all flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 text-[11px] text-[#6E7A68]">
                        <span className="font-semibold text-[#3F6B37]">
                          {item.author_name ||
                            item.expand?.author_user?.name ||
                            'Equipe MRT Busmar'}
                        </span>
                        <span>•</span>
                        <span>
                          {item.created
                            ? (() => {
                                try {
                                  const d = new Date(item.created)
                                  if (isNaN(d.getTime())) return item.created
                                  const datePart = d.toLocaleDateString('pt-BR', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                  })
                                  const timePart = d.toLocaleTimeString('pt-BR', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                  return `${datePart} ${timePart}`
                                } catch {
                                  return item.created
                                }
                              })()
                            : '-'}
                        </span>
                        {item.updated && item.updated !== item.created && (
                          <span className="text-[10px] text-[#8FB887] italic">(editado)</span>
                        )}
                      </div>

                      {/* Ações da observação: Editar e Excluir */}
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditNoteModal(item)}
                          className="h-7 px-2 text-xs text-[#3F6B37] hover:bg-[#EDF4E9] rounded-lg flex items-center gap-1"
                        >
                          <Edit2 className="h-3 w-3" />
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDeleteNote(item)}
                          className="h-7 px-2 text-xs text-[#C76A5A] hover:bg-[#FDF2F0] rounded-lg flex items-center gap-1"
                        >
                          <Trash2 className="h-3 w-3" />
                          Excluir
                        </Button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#22301E] whitespace-pre-wrap leading-relaxed font-sans">
                      {item.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-6 px-4 rounded-2xl border border-dashed border-[#DCE8D6] bg-[#FAFCF9] text-center">
              <FileText className="h-8 w-8 text-[#8FB887] mx-auto mb-2 opacity-60" />
              <p className="text-xs text-[#6E7A68]">
                Nenhuma observação interna detalhada registrada ainda.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openNewNoteModal}
                className="mt-2 text-xs border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] rounded-xl"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Adicionar primeira observação
              </Button>
            </div>
          )}

          {/* Campo de texto livre para anotação rápida / especificações gerais */}
          <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9]">
            <Label htmlFor="notes" className="text-xs font-semibold text-[#22301E]">
              Anotações Rápidas & Especificações Gerais
            </Label>
            <Textarea
              id="notes"
              rows={3}
              placeholder="Ex.: Demanda regular de corte a laser em inox 304 2mm com tolerância de ±0,2mm. Retirada com caminhão próprio às quartas-feiras."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-2xl border-[#DCE8D6] focus-visible:ring-[#8FB887] text-xs sm:text-sm"
            />
          </div>
        </div>

        {/* SEÇÃO DE ANEXOS: ITEM 8/9 EM PJ OU ITEM 5 EM PF (Respeita canViewFiles / canDeleteFiles) */}
        {canViewFiles && (
          <div className="bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.04)] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#DCE8D6] gap-2">
              <div className="flex items-center gap-2.5">
                <Paperclip className="h-5 w-5 text-[#5B8C51] shrink-0" />
                <h2 className="font-serif italic font-bold text-lg text-[#22301E]">
                  {personType === 'PJ'
                    ? '8. Anexos e Documentos (Contrato Social, Ficha Serasa e Outros)'
                    : '5. Anexos e Documentos'}
                </h2>
              </div>
              <span className="text-[11px] text-[#6E7A68]">
                {personType === 'PJ'
                  ? 'Categorias: Contrato Social, Ficha Serasa e Outros'
                  : 'Upload de documentos de identificação, comprovantes e anexos'}
              </span>
            </div>

            {/* Seletor Rápido de Upload por Categoria: Contrato Social, Ficha Serasa e Outros */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {categoriesList.map((cat) => {
                const iconMap: Record<string, any> = {
                  'Contrato Social': FileText,
                  'Ficha Serasa': ShieldCheck,
                  Outros: Paperclip,
                }
                const CatIcon = iconMap[cat] || Paperclip
                return (
                  <div
                    key={cat}
                    className="p-4 rounded-2xl border border-[#DCE8D6] bg-[#F8FAF7] hover:border-[#8FB887] hover:bg-[#F2F7F0] transition-all text-center flex flex-col justify-between items-center gap-2"
                  >
                    <CatIcon className="h-6 w-6 text-[#5B8C51]" />
                    <div>
                      <h3 className="font-semibold text-xs text-[#22301E]">{cat}</h3>
                      <p className="text-[10px] text-[#6E7A68]">
                        {cat === 'Contrato Social' &&
                          'Contrato Social, Estatuto ou Requerimento de Empresário'}
                        {cat === 'Ficha Serasa' && 'Consulta Serasa, Experian ou Bureau de Crédito'}
                        {cat === 'Outros' &&
                          'Boletos, notas fiscais, XMLs, fotos e outros comprovantes'}
                      </p>
                    </div>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF4E9] text-[#3F6B37] hover:bg-[#DCE8D6] text-xs font-semibold transition-all">
                      <Upload className="h-3.5 w-3.5" />
                      Anexar {cat}
                      <input
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFileChange(e, cat)}
                      />
                    </label>
                  </div>
                )
              })}
            </div>

            {/* Anexos Existentes Agrupados */}
            {existingAttachments.length > 0 && clientRecord && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-semibold text-[#22301E]">Arquivos já anexados:</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {existingAttachments.map((file) => {
                    const cat = getExistingCategory(file)
                    return (
                      <div
                        key={file}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md shrink-0 ${
                              cat === 'Contrato Social'
                                ? 'bg-[#E5F2E1] text-[#3F6B37]'
                                : cat === 'Ficha Serasa'
                                  ? 'bg-[#E8EFFB] text-[#2952A3]'
                                  : 'bg-[#FEF3D6] text-[#8F6306]'
                            }`}
                          >
                            {cat}
                          </span>
                          <a
                            href={getClientAttachmentUrl(clientRecord, file)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#22301E] hover:text-[#3F6B37] hover:underline truncate max-w-[170px] font-medium"
                            title={file}
                          >
                            {file}
                          </a>
                        </div>
                        {canDeleteFiles && (
                          <button
                            type="button"
                            onClick={() => removeExistingAttachment(file)}
                            className="text-[#C76A5A] hover:bg-[#FDF2F0] p-1 rounded-md shrink-0"
                            title="Remover anexo"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Novos Arquivos Aguardando Salvar */}
            {stagedFiles.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-semibold text-[#5B8C51]">
                  Novos arquivos a serem salvos:
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {stagedFiles.map((staged, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#EDF4E9] border border-[#8FB887] text-xs gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[#22301E]">{staged.file.name}</p>
                        <p className="text-[10px] text-[#6E7A68]">
                          {(staged.file.size / 1024).toFixed(0)} KB
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Select
                          value={staged.category}
                          onValueChange={(val: AttachmentCategory) =>
                            updateStagedCategory(idx, val)
                          }
                        >
                          <SelectTrigger className="h-7 w-32 text-[11px] rounded-lg bg-white border-[#8FB887]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-[#DCE8D6]">
                            <SelectItem value="Contrato Social">Contrato Social</SelectItem>
                            <SelectItem value="Ficha Serasa">Ficha Serasa</SelectItem>
                            <SelectItem value="Outros">Outros</SelectItem>
                          </SelectContent>
                        </Select>

                        <button
                          type="button"
                          onClick={() => removeStagedFile(idx)}
                          className="text-[#C76A5A] hover:bg-white p-1 rounded-md"
                          title="Cancelar envio"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* BARRA DE AÇÕES DO FIM DA FOLHA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-[#DCE8D6]">
          {/* Lado Esquerdo: Cancelar */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/clientes')}
              className="h-11 px-6 rounded-2xl border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F4F8F2] text-xs font-semibold w-full sm:w-auto"
            >
              Cancelar
            </Button>
          </div>

          {/* Lado Direito: Imprimir ENTRE Cancelar e Salvar, e Excluir ao lado de Salvar */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handlePrint}
              className="h-11 px-5 rounded-2xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-2"
              title="Imprimir ficha cadastral do cliente"
            >
              <Printer className="h-4 w-4" />
              <span>Imprimir Ficha</span>
            </Button>

            {/* REQUISITO: O BOTÃO CADASTRAR CLIENTE ALTERAR A DESCRIÇÃO PARA 'Cadastrar Cliente (Salvar)' */}
            <Button
              type="submit"
              disabled={saving}
              className="h-11 px-8 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
            >
              <Save className="h-4 w-4" />
              {saving
                ? 'Salvando...'
                : isEditing
                  ? 'Salvar Alterações'
                  : 'Cadastrar Cliente (Salvar)'}
            </Button>

            {isEditing && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteModalOpen(true)}
                className="h-11 px-4 rounded-2xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-xs font-semibold flex items-center gap-1.5"
                title="Excluir este cadastro"
              >
                <Trash2 className="h-4 w-4" />
                <span>Excluir</span>
              </Button>
            )}
          </div>
        </div>
      </form>

      {/* Modal de Confirmação de Exclusão de Cliente */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Cliente?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja excluir o cadastro de <strong>"{name}"</strong>? Esta ação não
              pode ser desfeita e removerá os dados cadastrais da base.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Nova / Edição de Observação Interna (Item 7) */}
      <Dialog open={noteModalOpen} onOpenChange={setNoteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <form onSubmit={handleSaveNote}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingNote ? 'Editar Observação Interna' : 'Nova Observação Interna'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Registre anotações da negociação, histórico de compras, prazos combinados e
                orientações da equipe.
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="noteContent" className="text-xs font-semibold text-[#22301E]">
                  Texto da Observação *
                </Label>
                <Textarea
                  id="noteContent"
                  rows={5}
                  placeholder="Digite aqui os detalhes da observação interna..."
                  value={noteContentInput}
                  onChange={(e) => setNoteContentInput(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] focus-visible:ring-[#8FB887] text-xs sm:text-sm"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#6E7A68] bg-[#F8FAF7] p-2.5 rounded-xl border border-[#EDF4E9]">
                <span>
                  Autor:{' '}
                  <strong className="text-[#3F6B37]">
                    {editingNote?.author_name || currentLoggedUserName}
                  </strong>
                </span>
                <span>
                  Data/Hora: <strong>Hoje</strong>
                </span>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNoteModalOpen(false)}
                className="rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={savingNote}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
              >
                {savingNote ? 'Salvando...' : 'Salvar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão de Observação Interna */}
      <Dialog open={deleteNoteModalOpen} onOpenChange={setDeleteNoteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Observação?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover esta anotação interna? Ela será excluída
              permanentemente do histórico do cliente.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteNoteModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deletingNote}
              onClick={handleDeleteNote}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white"
            >
              {deletingNote ? 'Excluindo...' : 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Solicitar Análise de Crédito (Vendedor) */}
      <Dialog open={requestModalOpen} onOpenChange={setRequestModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Enviar Cliente para Análise de Crédito
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Ao confirmar, o status do cliente passará para <strong>Enviado para análise</strong> e
              uma notificação será disparada imediatamente ao Financeiro com Nº do cliente, Razão
              Social/Nome e Telefone.
            </DialogDescription>
          </DialogHeader>

          <div className="py-3 space-y-3">
            <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs space-y-1">
              <p>
                <strong>Cliente:</strong> {name || 'Não informado'}
              </p>
              <p>
                <strong>Nº do Cliente:</strong> #{id?.slice(0, 8) || '—'}
              </p>
              <p>
                <strong>Telefone:</strong> {phone || whatsapp || purchasePhone || 'Não informado'}
              </p>
            </div>

            <div className="p-3 rounded-2xl bg-[#FFF9E6] border border-[#FFE082] text-[11px] text-[#7A5800] flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span>
                Lembre-se de anexar a documentação (Ficha Serasa, Contrato Social, faturamentos) no
                quadro de crédito antes de solicitar.
              </span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reqProposalNumber" className="text-xs font-semibold text-[#22301E]">
                Número da Proposta Vinculada (opcional)
              </Label>
              <Input
                id="reqProposalNumber"
                placeholder="Ex.: PS nº 000123/25 ou 000123"
                value={requestProposalNumberInput}
                onChange={(e) => setRequestProposalNumberInput(e.target.value)}
                className="h-10 rounded-xl border-[#DCE8D6] font-mono text-xs"
              />
              <p className="text-[10px] text-[#6E7A68]">
                Se deixado em branco, o sistema vincula automaticamente a proposta mais recente
                deste cliente.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reqNotes" className="text-xs font-semibold text-[#22301E]">
                Observações / Informações para o Financeiro (opcional)
              </Label>
              <Textarea
                id="reqNotes"
                rows={3}
                placeholder="Ex.: Cliente solicitando prazo de 30 dias para compras recorrentes. Anexei Serasa recente."
                value={requestNotesInput}
                onChange={(e) => setRequestNotesInput(e.target.value)}
                className="rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRequestModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={sendingRequest}
              onClick={handleConfirmRequestAnalysis}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white flex items-center gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {sendingRequest ? 'Enviando...' : 'Confirmar e Notificar Financeiro'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Concluir Análise de Crédito (Financeiro / Admin) */}
      <Dialog open={concludeModalOpen} onOpenChange={setConcludeModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Concluir Análise de Crédito
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Defina o parecer de crédito deste cliente. O vendedor solicitante será notificado
              automaticamente sobre a decisão.
            </DialogDescription>
          </DialogHeader>

          <div className="py-3 space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">
                Decisão / Status de Crédito *
              </Label>
              <Select
                value={concludeStatus}
                onValueChange={(val: CreditStatus) => setConcludeStatus(val)}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  <SelectItem value="liberado_limite">Liberado com limite de crédito</SelectItem>
                  <SelectItem value="somente_a_vista">
                    Somente à vista (sem limite a prazo)
                  </SelectItem>
                  <SelectItem value="bloqueado">Bloqueado (vedado faturamento)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {concludeStatus === 'liberado_limite' && (
              <div className="space-y-1.5 animate-fade-in">
                <Label htmlFor="concludeLimit" className="text-xs font-semibold text-[#22301E]">
                  Valor do Limite de Crédito Aprovado (R$) *
                </Label>
                <Input
                  id="concludeLimit"
                  placeholder="0,00"
                  value={concludeLimitInput}
                  onChange={(e) => setConcludeLimitInput(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs"
                />
                <p className="text-[11px] text-[#6E7A68]">
                  Define o teto autorizado para compras faturadas deste cliente.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="concludeNotes" className="text-xs font-semibold text-[#22301E]">
                Observações / Justificativa do Parecer
              </Label>
              <Textarea
                id="concludeNotes"
                rows={3}
                placeholder="Ex.: Limite concedido com base em faturamento médio e histórico de 3 anos sem pendências no Serasa."
                value={concludeNotesInput}
                onChange={(e) => setConcludeNotesInput(e.target.value)}
                className="rounded-xl border-[#DCE8D6] text-xs sm:text-sm"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConcludeModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={concludingAnalysis}
              onClick={handleConfirmConcludeAnalysis}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {concludingAnalysis ? 'Gravando...' : 'Salvar Decisão de Crédito'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
