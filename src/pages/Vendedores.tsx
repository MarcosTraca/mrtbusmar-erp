import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Users,
  Plus,
  Search,
  Phone,
  MessageSquare,
  Percent,
  Mail,
  Trash2,
  Building2,
  KeyRound,
  RefreshCw,
  Eye,
  EyeOff,
  Copy,
  Check,
  Lock,
  Sparkles,
  PenLine,
  Wand2,
  UserX,
  UserCheck2,
  History,
  Cake,
  Clock,
  CalendarCheck,
  Timer,
  FileSpreadsheet,
  Printer,
  Calendar,
  AlertCircle,
  AlertTriangle,
  Briefcase,
  DollarSign,
  Coffee,
  CheckCircle2,
  TrendingUp,
  RotateCw,
  FolderOpen,
  Upload,
  Download,
  FileText,
  ArrowLeft,
  ArrowRightLeft,
  Save,
  Bus,
  Gift,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { formatAccessSummary, WEEK_DAYS, parseAllowedDays } from '@/services/accessControl'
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
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  getCollaborators,
  createCollaborator,
  updateCollaborator,
  deleteCollaborator,
  migrateClientSeller,
  type CollaboratorModel,
  type WeekScheduleByDay,
  type DayScheduleConfig,
} from '@/services/sellers'
import {
  findCollaboratorReferences,
  deleteCollaboratorWithMigration,
  type CollaboratorReferenceGroup,
} from '@/services/collaboratorDelete'
import {
  filterMigrationEligibleTargets,
  checkClientMigrationPermission,
  getMigrationAuthorizersList,
  verifyMigrationManagerOrAdminPassword,
  type MigrationAuthorizerOption,
  MIGRATION_PERMISSION_DENIED_MESSAGE,
} from '@/services/clientMigrationPermissions'
import { getClients, type ClientModel } from '@/services/clients'
import ComissaoPorAvaliacaoSection from '@/components/ComissaoPorAvaliacaoSection'
import { getDepartments, type DepartmentModel } from '@/services/departments'
import {
  setCollaboratorPassword,
  generateRandomPassword,
  sendCollaboratorPasswordResetEmail,
  getCollaboratorAuthInfo,
  type CollaboratorAuthInfo,
} from '@/services/sellerAccounts'
import { buildPasswordResetWhatsAppUrl, normalizeEmail } from '@/services/authAttempts'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import { useToast } from '@/hooks/use-toast'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import {
  blockCollaborator,
  unblockCollaborator,
  getCollaboratorLockHistory,
  type CollaboratorLockHistoryModel,
} from '@/services/collaboratorLock'
import {
  DEFAULT_PROFESSIONAL_CATEGORIES,
  INSALUBRIDADE_LABELS,
  calculateFullPayroll,
  CONVENCAO_CARGA_HORARIA_SEMANAL,
  CONVENCAO_CARGA_HORARIA_MENSAL,
  type InsalubridadeGrau,
  type PayrollCalculationResult,
} from '@/services/payrollCalculations'
import {
  savePayrollRecord,
  getPayrollRecords,
  type PayrollRecordModel,
} from '@/services/payrollRecords'
import {
  getTimeTrackingEntries,
  upsertTimeTracking,
  deleteTimeTracking,
  getOvertimeRequests,
  decideOvertimeRequest,
  type TimeTrackingModel,
  type OvertimeRequestModel,
  minutesToDisplay,
  timeStringToMinutes,
} from '@/services/timeTracking'
import { HoleriteVisual } from '@/components/HoleriteVisual'
import { RelatorioFolhaConsolidada } from '@/components/RelatorioFolhaConsolidada'
import { RelatorioPontoConsolidado } from '@/components/RelatorioPontoConsolidado'
import { RelatorioGeralBancoHoras } from '@/components/RelatorioGeralBancoHoras'
import { RelatorioComissoesConsolidado } from '@/components/RelatorioComissoesConsolidado'
import { RelatorioColaboradoresLista } from '@/components/RelatorioColaboradoresLista'
import { FichaColaboradorImpressao } from '@/components/FichaColaboradorImpressao'
import {
  getCollaboratorDocuments,
  createCollaboratorDocument,
  deleteCollaboratorDocument,
  getCollaboratorDocumentUrl,
  type CollaboratorDocumentModel,
  type CollaboratorDocCategory,
} from '@/services/collaboratorDocuments'
import {
  calculateSellerCommissions,
  saveCommissionRecord,
  getSellerCommissionRecords,
  sweepAndReleaseWithheldCommissions,
  type CommissionCalculationSummary,
  type CommissionRecordModel,
} from '@/services/commissions'
import { formatCurrencyBRL } from '@/lib/formatters'
import { checkBillingPermission } from '@/services/billingPermissions'

function formatFirstAndLastName(fullName?: string | null): string {
  if (!fullName) return ''
  const clean = fullName.trim()
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].toUpperCase()
  // Retorna primeiro nome + último sobrenome completo sem cortar nada
  return `${parts[0]} ${parts[parts.length - 1]}`.toUpperCase()
}

function getContractStatus(
  admissionDate?: string | null,
  terminationDate?: string | null,
): { label: string; className: string } {
  const hasTermination = Boolean(terminationDate && terminationDate.trim())
  const hasAdmission = Boolean(admissionDate && admissionDate.trim())

  if (hasTermination) {
    return {
      label: 'DESLIGADO',
      className: 'bg-red-100 text-red-700 border-red-300',
    }
  }
  if (hasAdmission) {
    return {
      label: 'ADMITIDO',
      className: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    }
  }
  return {
    label: 'EM ANÁLISE',
    className: 'bg-gray-100 text-gray-700 border-gray-300',
  }
}

export default function Vendedores() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const { canAdd, canUpdate, canDelete } = useModulePermission('colaboradores')

  // Permissão financeira (admin ou departamento/cargo financeiro)
  const [isFinance, setIsFinance] = useState(false)
  useEffect(() => {
    checkBillingPermission(user).then((res) => {
      setIsFinance(res.isAdmin || res.isFinanceRole)
    })
  }, [user])

  // Permissão estrita de migração de clientes (apenas COMERCIAL e ADMINISTRATIVO/ADMINISTRADOR)
  const [canMigrateClients, setCanMigrateClients] = useState<boolean>(false)
  useEffect(() => {
    checkClientMigrationPermission(user)
      .then((res) => {
        setCanMigrateClients(res.canMigrate)
      })
      .catch(() => {
        setCanMigrateClients(false)
      })
  }, [user])

  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [authStatusMap, setAuthStatusMap] = useState<Record<string, CollaboratorAuthInfo>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal com Abas da Ficha do Colaborador (Criação / Edição / RH completo)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingCollaborator, setEditingCollaborator] = useState<CollaboratorModel | null>(null)
  const [activeTab, setActiveTab] = useState('dados')
  const [saving, setSaving] = useState(false)
  // [0.0.1094] Hook para a seção COMISSÃO POR AVALIAÇÃO: a seção registra seu
  // próprio salvamento e o SALVAR da ficha o chama também (gravando os valores
  // por estrela junto com os dados da ficha).
  const comissaoAvaliacaoSaveRef = useRef<(() => Promise<void>) | null>(null)

  // ================= ABA 1: DADOS DO COLABORADOR =================
  const [name, setName] = useState('')
  const [department, setDepartment] = useState('')
  const [role, setRole] = useState('')
  const [cpf, setCpf] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  // [0.0.1401] Ramal e celular do colaborador — usados na assinatura de e-mail
  const [extension, setExtension] = useState('')
  const [cellphone, setCellphone] = useState('')
  const [address, setAddress] = useState('')
  const [ctpsNumber, setCtpsNumber] = useState('')
  const [admissionDate, setAdmissionDate] = useState('')
  const [terminationDate, setTerminationDate] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [weeklyHours, setWeeklyHours] = useState<number | string>(CONVENCAO_CARGA_HORARIA_SEMANAL)
  const [monthlyHours, setMonthlyHours] = useState<number | string>(CONVENCAO_CARGA_HORARIA_MENSAL)
  const [weeklyOffDays, setWeeklyOffDays] = useState<number[]>([0, 6]) // Sáb e Dom como folga padrão (42h = Seg a Sex)
  const [notes, setNotes] = useState('')
  const [commissionRate, setCommissionRate] = useState<number | string>('')
  const [commissionRateMigrated, setCommissionRateMigrated] = useState<number | string>('')

  // ================= ABA 2: HOLERITE / SALÁRIO =================
  const [agreedSalary, setAgreedSalary] = useState<number | string>('')
  const [insalubridadeGrau, setInsalubridadeGrau] = useState<InsalubridadeGrau>('nenhum')
  const [holeriteCompetence, setHoleriteCompetence] = useState('2025-05')
  const [absenceDays, setAbsenceDays] = useState<number | string>(0)
  const [delayHours, setDelayHours] = useState<number | string>(0)
  const [overtimeHours50, setOvertimeHours50] = useState<number | string>(0)
  const [overtimeHours100, setOvertimeHours100] = useState<number | string>(0)
  const [otherEarnings, setOtherEarnings] = useState<number | string>(0)
  const [otherDiscounts, setOtherDiscounts] = useState<number | string>(0)
  // Campos de VALE (adiantamento salarial) e FÉRIAS (+1/3)
  const [advanceSalaryDiscount, setAdvanceSalaryDiscount] = useState<number | string>(0)

  // 13º Salário (Adiantamento 50% 1ª parcela e Pagamento 2ª parcela / Integral)
  const [thirteenthFirstHalf, setThirteenthFirstHalf] = useState<number | string>(0)
  const [thirteenthAdvanceDate, setThirteenthAdvanceDate] = useState('')
  const [thirteenthFinalPay, setThirteenthFinalPay] = useState<number | string>(0)
  const [thirteenthFinalDate, setThirteenthFinalDate] = useState('')

  // Vale Transporte (CLT: desconto legal máx 6% do salário base + operadoras + VT Fixo e Inclusão)
  const [vtDiscountVal, setVtDiscountVal] = useState<number | string>(0)
  const [vtDiscountPct, setVtDiscountPct] = useState<number | string>(6)
  const [vtOperator, setVtOperator] = useState('')
  const [autoCalcVt, setAutoCalcVt] = useState(true)
  const [vtIncluded, setVtIncluded] = useState(true)
  const [vtFixedVal, setVtFixedVal] = useState<number | string>(0)

  // Férias e Férias Coletivas CLT
  const [vacationDays, setVacationDays] = useState<number | string>(0)
  const [vacationStartDate, setVacationStartDate] = useState('')
  const [vacationEndDate, setVacationEndDate] = useState('')
  const [vacationPay, setVacationPay] = useState<number | string>(0)
  const [vacationOneThird, setVacationOneThird] = useState<number | string>(0)
  const [vacationIsCollective, setVacationIsCollective] = useState(false)
  const [vacationAcquisitivePeriod, setVacationAcquisitivePeriod] = useState('')
  const [vacationConcessivePeriod, setVacationConcessivePeriod] = useState('')
  const [vacationAbonoPecuniario, setVacationAbonoPecuniario] = useState<number | string>(0)
  const [autoCalcVacation, setAutoCalcVacation] = useState(true)
  const [calculatedPayroll, setCalculatedPayroll] = useState<PayrollCalculationResult | null>(null)
  const [savingPayroll, setSavingPayroll] = useState(false)

  // ================= ABA 3: CREDENCIAIS E SENHA =================
  // Regra Conjunto 1: Somente Administrador pode vincular e editar credenciais (e-mail, gerar senha, redefinir).
  // Usuários com permissão de liberação (ou admin) podem realizar liberações. Demais perfis veem apenas em modo leitura.
  const [canReleaseSystem, setCanReleaseSystem] = useState(false)
  useEffect(() => {
    checkBillingPermission(user).then((res) => {
      setCanReleaseSystem(res.canRelease || res.isAdmin)
    })
  }, [user])

  const [email, setEmail] = useState('')
  const [initialPassword, setInitialPassword] = useState('')
  const [showInitialPassword, setShowInitialPassword] = useState(false)
  const [credPasswordMode, setCredPasswordMode] = useState<'manual' | 'auto'>('manual')
  const [credNewPassword, setCredNewPassword] = useState('')
  const [showCredPassword, setShowCredPassword] = useState(false)
  const [copiedCred, setCopiedCred] = useState(false)
  const [savingCredPassword, setSavingCredPassword] = useState(false)
  const [sendingResetEmail, setSendingResetEmail] = useState(false)

  // ================= ABA 4: CONTROLE DE ACESSO E HORÁRIO =================
  const [allowedDays, setAllowedDays] = useState<number[]>([]) // vazio = sem restrição
  const [allowedStart, setAllowedStart] = useState('') // faixa única
  const [allowedEnd, setAllowedEnd] = useState('') // faixa única
  const [inactivityTimeoutMin, setInactivityTimeoutMin] = useState<number | ''>('')
  // Horário por dia da semana individual (Convenção 42h: Seg-Sex 07:00 às 16:24 com 1h almoço = 8h24/dia = 42h/sem)
  const [useIndividualSchedule, setUseIndividualSchedule] = useState(true)
  const [scheduleByDay, setScheduleByDay] = useState<WeekScheduleByDay>({
    '0': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' }, // Dom (folga)
    '1': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' }, // Seg (8h24)
    '2': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' }, // Ter (8h24)
    '3': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' }, // Qua (8h24)
    '4': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' }, // Qui (8h24)
    '5': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' }, // Sex (8h24)
    '6': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' }, // Sáb (folga)
  })
  const [lunchStart, setLunchStart] = useState('12:00')
  const [lunchEnd, setLunchEnd] = useState('13:00')
  const [bulkScheduleStart, setBulkScheduleStart] = useState('07:00')
  const [bulkScheduleEnd, setBulkScheduleEnd] = useState('16:24')
  const [bulkLunchStart, setBulkLunchStart] = useState('12:00')
  const [bulkLunchEnd, setBulkLunchEnd] = useState('13:00')

  // ================= ABA 5: CARTÃO DE PONTO =================
  // (0.0.823) Mês corrente por padrão: '2025-05' fixo fazia a aba abrir em
  // maio/2025 e exibir "Nenhum apontamento no mês" mesmo com registros existentes.
  const [pontoMonth, setPontoMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [pontoEntries, setPontoEntries] = useState<TimeTrackingModel[]>([])
  const [loadingPonto, setLoadingPonto] = useState(false)
  const [overtimeRequestsList, setOvertimeRequestsList] = useState<OvertimeRequestModel[]>([])
  // Formulário de lançamento manual de ponto
  const [newPontoDate, setNewPontoDate] = useState('')
  const [newPontoE1, setNewPontoE1] = useState('07:00')
  const [newPontoS1, setNewPontoS1] = useState('12:00')
  const [newPontoE2, setNewPontoE2] = useState('13:00')
  const [newPontoS2, setNewPontoS2] = useState('17:00')
  const [newPontoNotes, setNewPontoNotes] = useState('')
  const [savingPontoEntry, setSavingPontoEntry] = useState(false)

  // ================= ABA 6: COMISSÃO =================
  const currentMonthCompetence = new Date().toISOString().substring(0, 7)
  const [commissionCompetence, setCommissionCompetence] = useState(currentMonthCompetence)
  const [commissionPctInput, setCommissionPctInput] = useState<number | string>('')
  const [commissionSummary, setCommissionSummary] = useState<CommissionCalculationSummary | null>(
    null,
  )
  const [loadingCommission, setLoadingCommission] = useState(false)
  const [commissionRecordsHistory, setCommissionRecordsHistory] = useState<CommissionRecordModel[]>(
    [],
  )
  const [savingCommissionRecord, setSavingCommissionRecord] = useState(false)
  const [sweepingCommissions, setSweepingCommissions] = useState(false)
  const [modalRelatorioComissaoOpen, setModalRelatorioComissaoOpen] = useState(false)

  // ================= MODAL MIGRAR CLIENTES PARA VENDEDOR =================
  const [migrateClientsModalOpen, setMigrateClientsModalOpen] = useState(false)
  const [migrationTargetSellerId, setMigrationTargetSellerId] = useState('')
  const [migrationReason, setMigrationReason] = useState('')
  const [migrationSelectionMode, setMigrationSelectionMode] = useState<'all' | 'selected'>('all')
  const [sellerClientsList, setSellerClientsList] = useState<ClientModel[]>([])
  const [loadingSellerClients, setLoadingSellerClients] = useState(false)
  const [selectedClientIdsForMigration, setSelectedClientIdsForMigration] = useState<string[]>([])
  const [migratingClients, setMigratingClients] = useState(false)

  // Estado de Confirmação por Senha de Gerência / Administrador (Migração em Lote)
  const [batchAuthorizersList, setBatchAuthorizersList] = useState<MigrationAuthorizerOption[]>([])
  const [batchAuthorizerEmail, setBatchAuthorizerEmail] = useState('')
  const [batchAuthorizerPassword, setBatchAuthorizerPassword] = useState('')
  const [batchAuthError, setBatchAuthError] = useState<string | null>(null)

  // Cálculo de total trabalhado em um dia na grade semanal (saída - entrada - almoço)
  const calculateDayDurationMinutes = (cfg?: DayScheduleConfig): number => {
    if (!cfg || !cfg.active || !cfg.start || !cfg.end) return 0
    const startMin = timeStringToMinutes(cfg.start)
    const endMin = timeStringToMinutes(cfg.end)
    if (startMin === null || endMin === null || endMin <= startMin) return 0

    let lunchDuration = 0
    if (cfg.lunch_start && cfg.lunch_end) {
      const lsMin = timeStringToMinutes(cfg.lunch_start)
      const leMin = timeStringToMinutes(cfg.lunch_end)
      if (lsMin !== null && leMin !== null && leMin > lsMin) {
        lunchDuration = leMin - lsMin
      }
    }
    const net = endMin - startMin - lunchDuration
    return Math.max(0, net)
  }

  const formatDailyWorkHours = (cfg?: DayScheduleConfig): string => {
    if (!cfg || !cfg.active) return 'Folga'
    const mins = calculateDayDurationMinutes(cfg)
    if (mins === 0) return '0h00'
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return `${h}h${String(m).padStart(2, '0')}`
  }

  // Atalho 1: Copiar horário e almoço de um dia específico para todos os outros dias marcados como trabalho
  const handleCopyDayToWorkingDays = (sourceDayIndex: number) => {
    const source = scheduleByDay[String(sourceDayIndex)]
    if (!source) return
    const sStart = source.start || '07:00'
    const sEnd = source.end || '17:00'
    const sLStart = source.lunch_start || '12:00'
    const sLEnd = source.lunch_end || '13:00'

    setScheduleByDay((prev) => {
      const next: WeekScheduleByDay = { ...prev }
      for (let d = 0; d <= 6; d++) {
        const key = String(d)
        const current = next[key] || { active: false }
        if (current.active) {
          next[key] = {
            ...current,
            start: sStart,
            end: sEnd,
            lunch_start: sLStart,
            lunch_end: sLEnd,
          }
        }
      }
      return next
    })
    toast({
      title: 'Horário copiado',
      description: `Horário de ${WEEK_DAYS.find((w) => w.val === sourceDayIndex)?.label} (${sStart}–${sEnd}, almoço ${sLStart}–${sLEnd}) aplicado a todos os dias de trabalho.`,
    })
  }

  // Atalho 2: Aplicar Seg–Sex (marca Seg-Sex ativos, preenche horário/almoço padrão, deixa Sáb/Dom como folga)
  const handleApplyMondayToFriday = (
    customStart = '07:00',
    customEnd = '17:00',
    customLStart = '12:00',
    customLEnd = '13:00',
  ) => {
    setScheduleByDay((prev) => {
      const next: WeekScheduleByDay = { ...prev }
      for (let d = 0; d <= 6; d++) {
        const key = String(d)
        const isMonToFri = d >= 1 && d <= 5
        next[key] = {
          active: isMonToFri,
          start: isMonToFri ? next[key]?.start || customStart : '',
          end: isMonToFri ? next[key]?.end || customEnd : '',
          lunch_start: isMonToFri ? next[key]?.lunch_start || customLStart : '',
          lunch_end: isMonToFri ? next[key]?.lunch_end || customLEnd : '',
        }
      }
      return next
    })
    setAllowedDays([1, 2, 3, 4, 5])
    setAllowedStart(customStart)
    setAllowedEnd(customEnd)
    setLunchStart(customLStart)
    setLunchEnd(customLEnd)
    setWeeklyOffDays([0, 6])
    toast({
      title: 'Segunda a Sexta aplicado',
      description: `Seg–Sex configurados (${customStart}–${customEnd}, almoço ${customLStart}–${customLEnd}). Sáb e Dom definidos como folga.`,
    })
  }

  // Modal: Copiar Horários para Outros Colaboradores
  const [copyScheduleModalOpen, setCopyScheduleModalOpen] = useState(false)
  const [copyTargetCollabIds, setCopyTargetCollabIds] = useState<string[]>([])
  const [copyIncludeSchedule, setCopyIncludeSchedule] = useState(true)
  const [copyIncludeInactivity, setCopyIncludeInactivity] = useState(false)
  const [copyingSchedule, setCopyingSchedule] = useState(false)

  // Erros de validação
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modais de Relatórios Consolidados
  const [modalRelatorioFolhaOpen, setModalRelatorioFolhaOpen] = useState(false)
  const [modalRelatorioPontoGeralOpen, setModalRelatorioPontoGeralOpen] = useState(false)
  const [modalRelatorioListaOpen, setModalRelatorioListaOpen] = useState(false)
  const [modalFichaImpressaoOpen, setModalFichaImpressaoOpen] = useState(false)
  const [modalEspelhoPontoOpen, setModalEspelhoPontoOpen] = useState(false)
  const [collaboratorDocuments, setCollaboratorDocuments] = useState<CollaboratorDocumentModel[]>(
    [],
  )
  const [relatorioCompetence, setRelatorioCompetence] = useState('2025-05')

  // ================= ABA DOCUMENTOS =================
  const [docCategoryTab, setDocCategoryTab] = useState<'admissao' | 'mensal'>('admissao')
  const [docFilterCompetence, setDocFilterCompetence] = useState(currentMonthCompetence)
  const [uploadDocTitle, setUploadDocTitle] = useState('')
  const [uploadDocType, setUploadDocType] = useState('Contrato de Trabalho')
  const [uploadDocCategory, setUploadDocCategory] = useState<CollaboratorDocCategory>('admissao')
  const [uploadDocCompetence, setUploadDocCompetence] = useState(currentMonthCompetence)
  const [uploadDocDate, setUploadDocDate] = useState(new Date().toISOString().substring(0, 10))
  const [uploadDocNotes, setUploadDocNotes] = useState('')
  const [uploadDocFile, setUploadDocFile] = useState<File | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)
  const [loadingDocs, setLoadingDocs] = useState(false)
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null)

  // Abertura e Execução da Cópia de Horários para Outros Colaboradores
  const otherCollaboratorsForCopy = collaborators.filter((c) => c.id !== editingCollaborator?.id)

  const handleOpenCopyScheduleModal = () => {
    // Inicializa seleção com todos os outros colaboradores
    setCopyTargetCollabIds(otherCollaboratorsForCopy.map((c) => c.id))
    setCopyIncludeSchedule(true)
    setCopyIncludeInactivity(false)
    setCopyScheduleModalOpen(true)
  }

  const handleToggleSelectAllTargets = (selectAll: boolean) => {
    if (selectAll) {
      setCopyTargetCollabIds(otherCollaboratorsForCopy.map((c) => c.id))
    } else {
      setCopyTargetCollabIds([])
    }
  }

  const handleToggleTargetCollab = (targetId: string) => {
    setCopyTargetCollabIds((prev) =>
      prev.includes(targetId) ? prev.filter((id) => id !== targetId) : [...prev, targetId],
    )
  }

  const handleExecuteCopySchedule = async () => {
    if (!copyIncludeSchedule && !copyIncludeInactivity) {
      toast({
        title: 'SELEÇÃO INVÁLIDA',
        description: 'SELECIONE AO MENOS UMA OPÇÃO PARA COPIAR.',
        variant: 'destructive',
      })
      return
    }

    if (copyTargetCollabIds.length === 0) {
      toast({
        title: 'NENHUM COLABORADOR SELECIONADO',
        description: 'MARQUE AO MENOS UM COLABORADOR DESTINO PARA RECEBER A CÓPIA.',
        variant: 'destructive',
      })
      return
    }

    setCopyingSchedule(true)

    // Extrai dados da grade atual do colaborador origem
    const activeDaysFromSchedule: number[] = []
    const offDaysFromSchedule: number[] = []
    let primaryStart = allowedStart || ''
    let primaryEnd = allowedEnd || ''
    let primaryLunchStart = lunchStart || '12:00'
    let primaryLunchEnd = lunchEnd || '13:00'

    for (let d = 0; d <= 6; d++) {
      const cfg = scheduleByDay[String(d)]
      if (cfg && cfg.active) {
        activeDaysFromSchedule.push(d)
        if (!primaryStart && cfg.start) primaryStart = cfg.start
        if (!primaryEnd && cfg.end) primaryEnd = cfg.end
        if (cfg.lunch_start) primaryLunchStart = cfg.lunch_start
        if (cfg.lunch_end) primaryLunchEnd = cfg.lunch_end
      } else {
        offDaysFromSchedule.push(d)
      }
    }

    if (scheduleByDay['1']?.active) {
      if (scheduleByDay['1'].start) primaryStart = scheduleByDay['1'].start
      if (scheduleByDay['1'].end) primaryEnd = scheduleByDay['1'].end
      if (scheduleByDay['1'].lunch_start) primaryLunchStart = scheduleByDay['1'].lunch_start
      if (scheduleByDay['1'].lunch_end) primaryLunchEnd = scheduleByDay['1'].lunch_end
    }

    const payloadToMerge: Partial<CollaboratorModel> = {}

    if (copyIncludeSchedule) {
      payloadToMerge.allowed_days =
        activeDaysFromSchedule.length > 0 ? JSON.stringify(activeDaysFromSchedule) : ''
      payloadToMerge.allowed_start = primaryStart || '07:00'
      payloadToMerge.allowed_end = primaryEnd || '17:00'
      payloadToMerge.schedule_by_day = JSON.stringify(scheduleByDay)
      payloadToMerge.lunch_start = primaryLunchStart
      payloadToMerge.lunch_end = primaryLunchEnd
      payloadToMerge.weekly_off_days = JSON.stringify(offDaysFromSchedule)
    }

    if (copyIncludeInactivity) {
      payloadToMerge.inactivity_timeout_min =
        inactivityTimeoutMin !== '' && Number(inactivityTimeoutMin) > 0
          ? Number(inactivityTimeoutMin)
          : 0
    }

    let successCount = 0
    let failureCount = 0

    // Executa em lote tolerante a falha
    for (const targetId of copyTargetCollabIds) {
      try {
        await updateCollaborator(targetId, payloadToMerge)
        successCount++
      } catch (err) {
        console.error(`Erro ao copiar horários para colaborador ID ${targetId}:`, err)
        failureCount++
      }
    }

    setCopyingSchedule(false)
    setCopyScheduleModalOpen(false)

    // Recarrega lista para atualizar resumos nos cards
    loadData(search)

    if (successCount > 0 && failureCount === 0) {
      toast({
        title: 'HORÁRIOS COPIADOS',
        description: `HORÁRIOS COPIADOS PARA ${successCount} COLABORADOR(ES) COM SUCESSO.`,
      })
    } else if (successCount > 0 && failureCount > 0) {
      toast({
        title: 'CÓPIA PARCIAL DE HORÁRIOS',
        description: `HORÁRIOS COPIADOS PARA ${successCount} COLABORADOR(ES). ${failureCount} COLABORADOR(ES) FALHOU(ARAM).`,
      })
    } else {
      toast({
        title: 'ERRO AO COPIAR HORÁRIOS',
        description: 'NÃO FOI POSSÍVEL COPIAR OS HORÁRIOS PARA OS COLABORADORES SELECIONADOS.',
        variant: 'destructive',
      })
    }
  }

  // Ações de Apuração da Comissão na Aba 6
  const handleCalculateCommissions = async (
    collabOverride?: CollaboratorModel,
    competenceOverride?: string,
  ) => {
    const targetCollab = collabOverride || editingCollaborator
    if (!targetCollab) return

    const targetComp = competenceOverride || commissionCompetence || currentMonthCompetence
    const targetPct = commissionPctInput !== '' ? Number(commissionPctInput) : undefined

    setLoadingCommission(true)
    try {
      const summary = await calculateSellerCommissions(targetCollab, targetComp, targetPct)
      setCommissionSummary(summary)
      // Carrega histórico de fechamentos salvos
      const history = await getSellerCommissionRecords(targetCollab.id)
      setCommissionRecordsHistory(history)
    } catch (err: any) {
      console.error('Erro ao calcular comissão:', err)
      toast({
        title: 'Erro no cálculo de comissão',
        description: err?.message || 'Falha ao processar vendas e débitos da competência.',
        variant: 'destructive',
      })
    } finally {
      setLoadingCommission(false)
    }
  }

  const handleSaveCommissionClose = async () => {
    if (!commissionSummary) return
    setSavingCommissionRecord(true)
    try {
      await saveCommissionRecord(commissionSummary)
      toast({
        title: 'Apuração de comissão gravada!',
        description: `Competência ${commissionSummary.competence} salva com sucesso para ${commissionSummary.sellerName}.`,
      })
      if (editingCollaborator) {
        const history = await getSellerCommissionRecords(editingCollaborator.id)
        setCommissionRecordsHistory(history)
      }
    } catch (err: any) {
      toast({
        title: 'Erro ao gravar comissão',
        description: err?.message || 'Falha ao salvar fechamento de comissões.',
        variant: 'destructive',
      })
    } finally {
      setSavingCommissionRecord(false)
    }
  }

  const handleSweepAndRelease = async () => {
    setSweepingCommissions(true)
    try {
      const res = await sweepAndReleaseWithheldCommissions(editingCollaborator?.id)
      if (res.releasedCount > 0) {
        toast({
          title: 'Varredura concluída!',
          description: `${res.releasedCount} comissão(ões) liberada(s) totalizando ${formatCurrencyBRL(res.totalReleasedAmount)} de clientes quitados.`,
        })
      } else {
        toast({
          title: 'Varredura de atrasos concluída',
          description: 'Nenhum novo recebimento elegível para liberação no momento.',
        })
      }
      if (editingCollaborator) {
        handleCalculateCommissions(editingCollaborator, commissionCompetence)
      }
    } catch (err: any) {
      toast({
        title: 'Erro na varredura',
        description: err?.message || 'Falha ao verificar títulos quitados.',
        variant: 'destructive',
      })
    } finally {
      setSweepingCommissions(false)
    }
  }

  // Abertura e Execução da Migração de Clientes na Aba Comissão
  const handleOpenMigrateClientsModal = async () => {
    if (!editingCollaborator) return
    if (!canMigrateClients) {
      toast({
        title: 'PERMISSÃO NEGADA',
        description: MIGRATION_PERMISSION_DENIED_MESSAGE,
        variant: 'destructive',
      })
      return
    }
    setMigrationTargetSellerId('')
    setMigrationReason('')
    setMigrationSelectionMode('all')
    setBatchAuthorizerPassword('')
    setBatchAuthError(null)

    // Carrega autorizadores habilitados
    try {
      const auths = await getMigrationAuthorizersList()
      setBatchAuthorizersList(auths)
      if (auths.length > 0) {
        const userEmail = (user?.email || '').trim().toLowerCase()
        const matchUser = auths.find((a) => a.email.toLowerCase() === userEmail)
        setBatchAuthorizerEmail(matchUser ? matchUser.email : auths[0].email)
      }
    } catch (err) {
      console.warn('Erro ao carregar autorizadores:', err)
    }

    setMigrateClientsModalOpen(true)
    setLoadingSellerClients(true)
    try {
      const allClients = await getClients()
      // Filtra clientes vinculados ao colaborador atual
      const linked = allClients.filter((c) => c.seller === editingCollaborator.id)
      setSellerClientsList(linked)
      setSelectedClientIdsForMigration(linked.map((c) => c.id))
    } catch (err) {
      console.error('Erro ao buscar clientes do vendedor:', err)
      toast({
        title: 'ERRO AO CARREGAR CLIENTES',
        description: 'NÃO FOI POSSÍVEL LISTAR OS CLIENTES DO VENDEDOR.',
        variant: 'destructive',
      })
    } finally {
      setLoadingSellerClients(false)
    }
  }

  const handleConfirmMigrateClients = async () => {
    if (!editingCollaborator) return
    if (!migrationTargetSellerId) {
      toast({
        title: 'VENDEDOR DESTINO OBRIGATÓRIO',
        description: 'SELECIONE O NOVO VENDEDOR DESTINO DA CARTEIRA.',
        variant: 'destructive',
      })
      return
    }

    const targetSeller = collaborators.find((c) => c.id === migrationTargetSellerId)
    if (!targetSeller) {
      toast({
        title: 'VENDEDOR DESTINO INVÁLIDO',
        description: 'VENDEDOR SELECIONADO NÃO ENCONTRADO.',
        variant: 'destructive',
      })
      return
    }

    const clientIdsToMigrate =
      migrationSelectionMode === 'all'
        ? sellerClientsList.map((c) => c.id)
        : selectedClientIdsForMigration

    if (clientIdsToMigrate.length === 0) {
      toast({
        title: 'NENHUM CLIENTE SELECIONADO',
        description: 'SELECIONE AO MENOS UM CLIENTE PARA MIGRAR.',
        variant: 'destructive',
      })
      return
    }

    if (!batchAuthorizerEmail) {
      setBatchAuthError('SELECIONE O RESPONSÁVEL PELA AUTORIZAÇÃO (GERÊNCIA OU ADMINISTRADOR).')
      return
    }

    if (!batchAuthorizerPassword.trim()) {
      setBatchAuthError(
        'SENHA DE GERÊNCIA OU ADMINISTRADOR É OBRIGATÓRIA PARA AUTORIZAR A MIGRAÇÃO.',
      )
      return
    }

    setBatchAuthError(null)
    setMigratingClients(true)

    // Validação estrita da senha de Gerência ou Administrador
    const authCheck = await verifyMigrationManagerOrAdminPassword(
      batchAuthorizerEmail,
      batchAuthorizerPassword,
    )

    if (!authCheck.valid) {
      const errorMsg = (
        authCheck.error || 'BLOQUEIO: SENHA INVÁLIDA DE GERÊNCIA/ADMINISTRADOR.'
      ).toUpperCase()
      setBatchAuthError(errorMsg)
      toast({
        title: 'BLOQUEIO DE MIGRAÇÃO',
        description: errorMsg,
        variant: 'destructive',
      })
      setMigratingClients(false)
      return
    }

    const operatorName = user?.name || user?.email || 'ADMINISTRADOR'
    const authorizedByName = authCheck.authorizedBy || 'GERÊNCIA / ADMINISTRADOR'

    let successCount = 0
    let failureCount = 0

    for (const cId of clientIdsToMigrate) {
      const clientObj = sellerClientsList.find((c) => c.id === cId)
      if (!clientObj) continue
      try {
        await migrateClientSeller(
          clientObj.id,
          targetSeller.id,
          targetSeller.name,
          operatorName,
          migrationReason.trim().toUpperCase() || 'MIGRAÇÃO DE CARTEIRA DE VENDEDOR',
          authorizedByName,
        )
        successCount++
      } catch (err) {
        console.error(`Erro ao migrar cliente ID ${cId}:`, err)
        failureCount++
      }
    }

    setMigratingClients(false)
    setMigrateClientsModalOpen(false)

    if (successCount > 0 && failureCount === 0) {
      toast({
        title: 'CLIENTES MIGRADOS COM SUCESSO',
        description: `${successCount} CLIENTE(S) MIGRADO(S) PARA ${targetSeller.name.toUpperCase()} COM AUTORIZAÇÃO DE ${authorizedByName.toUpperCase()}.`,
      })
    } else if (successCount > 0 && failureCount > 0) {
      toast({
        title: 'MIGRAÇÃO PARCIAL',
        description: `${successCount} CLIENTE(S) MIGRADO(S). ${failureCount} FALHOU(ARAM).`,
      })
    } else {
      toast({
        title: 'ERRO AO MIGRAR CLIENTES',
        description: 'NENHUM CLIENTE PÔDE SER MIGRADO.',
        variant: 'destructive',
      })
    }

    // Recalcula apuração de comissões para refletir nova carteira
    if (editingCollaborator) {
      handleCalculateCommissions(editingCollaborator, commissionCompetence)
    }
  }

  // Modal de Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [collaboratorToDelete, setCollaboratorToDelete] = useState<CollaboratorModel | null>(null)
  const [deleting, setDeleting] = useState(false)
  // [0.0.1119] Passo de MIGRAÇÃO DE VÍNCULOS: após "SIM, EXCLUIR" verificamos as
  // relações obrigatórias do PocketBase (ponto, holerite, comissões, clientes,
  // credenciais etc.). Havendo vínculos, o modal pede o destino da migração.
  const [deleteStep, setDeleteStep] = useState<'confirm' | 'migrate'>('confirm')
  const [deleteReferences, setDeleteReferences] = useState<CollaboratorReferenceGroup[]>([])
  const [scanningReferences, setScanningReferences] = useState(false)
  const [migrationTargetId, setMigrationTargetId] = useState('')
  const [scanError, setScanError] = useState<string | null>(null)
  const [deleteProgressMsg, setDeleteProgressMsg] = useState('')
  const otherCollaboratorsForDelete = collaborators.filter((c) => c.id !== collaboratorToDelete?.id)

  // Modal de Bloqueio / Desbloqueio Individual
  const [blockModalOpen, setBlockModalOpen] = useState(false)
  const [collaboratorToBlock, setCollaboratorToBlock] = useState<CollaboratorModel | null>(null)
  const [blockActionType, setBlockActionType] = useState<'block' | 'unblock'>('block')
  const [blockReason, setBlockReason] = useState('')
  const [processingBlock, setProcessingBlock] = useState(false)
  const [collabAuditHistory, setCollabAuditHistory] = useState<CollaboratorLockHistoryModel[]>([])
  const [loadingAuditHistory, setLoadingAuditHistory] = useState(false)

  const loadData = async (query = '') => {
    // [0.0.1107] A LISTA DE COLABORADORES É A CARGA CRÍTICA: carrega primeiro e
    // sozinha. Antes o Promise.all derrubava colaboradores E departamentos juntos
    // quando qualquer carga secundária falhava (rede/rate-limit), e a tela
    // mostrava "0 COLABORADORES" mesmo com os registros intactos no banco.
    try {
      setLoading(true)
      const collabsData = await getCollaborators(query)
      setCollaborators(collabsData)

      // [0.0.1101] Background auth em PARALELO (antes: 2 consultas sequenciais por
      // colaborador — ~2N requests, chegou a 52s de load). Continua em segundo
      // plano: a tabela renderiza primeiro e os status preenchem em seguida.
      const statusEntries: Record<string, CollaboratorAuthInfo> = {}
      setAuthStatusMap(statusEntries)
      const authTasks = collabsData
        .filter((c) => c.email)
        .map(async (c) => {
          try {
            const info = await getCollaboratorAuthInfo(c)
            return [c.id, info] as const
          } catch {
            return null
          }
        })
      Promise.all(authTasks).then((results) => {
        const merged: Record<string, CollaboratorAuthInfo> = { ...statusEntries }
        for (const r of results) {
          if (r) merged[r[0]] = r[1]
        }
        setAuthStatusMap(merged)
      })
    } catch {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar a lista de colaboradores.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }

    // Cargas secundárias tolerantes a falha: nunca derrubam a listagem.
    try {
      setDepartments(await getDepartments())
    } catch {
      console.warn('[colaboradores] Departamentos indisponíveis; a listagem segue com fallback.')
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  // Auto-cálculo de férias (+1/3) se ativado
  useEffect(() => {
    if (!autoCalcVacation) return
    const sal = Number(agreedSalary) || 0
    const days = Number(vacationDays) || 0
    if (days > 0 && sal > 0) {
      const pay = Math.round((sal / 30) * days * 100) / 100
      const oneThird = Math.round((pay / 3) * 100) / 100
      setVacationPay(pay)
      setVacationOneThird(oneThird)
    } else if (days === 0) {
      setVacationPay(0)
      setVacationOneThird(0)
    }
  }, [autoCalcVacation, agreedSalary, vacationDays])

  // Auto-cálculo do Vale Transporte (CLT: desconto máx 6% do salário base)
  useEffect(() => {
    if (!autoCalcVt) return
    const sal = Number(agreedSalary) || 0
    const pct = Number(vtDiscountPct) || 0
    if (sal > 0 && pct > 0) {
      const effectivePct = Math.min(6, pct)
      const val = Math.round(((sal * effectivePct) / 100) * 100) / 100
      setVtDiscountVal(val)
    } else if (pct === 0) {
      setVtDiscountVal(0)
    }
  }, [autoCalcVt, agreedSalary, vtDiscountPct])

  // Recalcula holerite automaticamente ao mudar parâmetros
  useEffect(() => {
    const calc = calculateFullPayroll({
      agreedSalary: Number(agreedSalary) || 0,
      weeklyHours: Number(weeklyHours) || CONVENCAO_CARGA_HORARIA_SEMANAL,
      monthlyHours: Number(monthlyHours) || CONVENCAO_CARGA_HORARIA_MENSAL,
      absenceDays: Number(absenceDays) || 0,
      delayHours: Number(delayHours) || 0,
      overtimeHours50: Number(overtimeHours50) || 0,
      overtimeHours100: Number(overtimeHours100) || 0,
      insalubridadeGrau,
      otherEarnings: Number(otherEarnings) || 0,
      otherDiscounts: Number(otherDiscounts) || 0,
      advanceSalaryDiscount: Number(advanceSalaryDiscount) || 0,
      thirteenthFirstHalf: Number(thirteenthFirstHalf) || 0,
      thirteenthAdvanceDate: thirteenthAdvanceDate || undefined,
      thirteenthFinalPay: Number(thirteenthFinalPay) || 0,
      thirteenthFinalDate: thirteenthFinalDate || undefined,
      vtDiscountVal: Number(vtDiscountVal) || 0,
      vtDiscountPct: Number(vtDiscountPct) || 0,
      vtOperator: vtOperator || undefined,
      vtFixedVal: Number(vtFixedVal) || 0,
      vtIncluded,
      vacationDays: Number(vacationDays) || 0,
      vacationStartDate: vacationStartDate || undefined,
      vacationEndDate: vacationEndDate || undefined,
      vacationPay: Number(vacationPay) || 0,
      vacationOneThird: Number(vacationOneThird) || 0,
      vacationIsCollective,
      vacationAcquisitivePeriod: vacationAcquisitivePeriod || undefined,
      vacationConcessivePeriod: vacationConcessivePeriod || undefined,
      vacationAbonoPecuniario: Number(vacationAbonoPecuniario) || 0,
    })
    setCalculatedPayroll(calc)
  }, [
    agreedSalary,
    weeklyHours,
    monthlyHours,
    absenceDays,
    delayHours,
    overtimeHours50,
    overtimeHours100,
    insalubridadeGrau,
    otherEarnings,
    otherDiscounts,
    advanceSalaryDiscount,
    thirteenthFirstHalf,
    thirteenthAdvanceDate,
    thirteenthFinalPay,
    thirteenthFinalDate,
    vtDiscountVal,
    vtDiscountPct,
    vtOperator,
    vtFixedVal,
    vtIncluded,
    vacationDays,
    vacationStartDate,
    vacationEndDate,
    vacationPay,
    vacationOneThird,
    vacationIsCollective,
    vacationAcquisitivePeriod,
    vacationConcessivePeriod,
    vacationAbonoPecuniario,
  ])

  // Carrega pontos e horas extras do colaborador ao selecionar competência ou abrir aba
  const loadPontoData = async (collabId: string, month: string) => {
    try {
      setLoadingPonto(true)
      const userUnidade = user?.unidade || 'MATRIZ'
      const isAdm = isUserAdmin(user)
      const [entries, requests] = await Promise.all([
        getTimeTrackingEntries({
          sellerId: collabId,
          startDate: `${month}-01`,
          endDate: `${month}-31`,
          userUnidade,
          isAdmin: isAdm,
        }),
        getOvertimeRequests({ sellerId: collabId }),
      ])
      setPontoEntries(entries)
      setOvertimeRequestsList(requests)
    } catch (e) {
      console.warn('Erro ao carregar registros de ponto:', e)
    } finally {
      setLoadingPonto(false)
    }
  }

  useEffect(() => {
    if (editingCollaborator && (activeTab === 'ponto' || activeTab === 'holerite')) {
      loadPontoData(editingCollaborator.id, pontoMonth)
    }
    if (editingCollaborator && activeTab === 'comissao') {
      handleCalculateCommissions(editingCollaborator, commissionCompetence)
    }
    if (editingCollaborator && activeTab === 'documentos') {
      loadCollaboratorDocs(editingCollaborator.id)
    }
  }, [editingCollaborator, pontoMonth, commissionCompetence, activeTab])

  // Manipulação de Categorias Profissionais: preenche horas semanais e mensais automaticamente
  const handleSelectCategory = (catIdOrName: string) => {
    const found = DEFAULT_PROFESSIONAL_CATEGORIES.find(
      (c) => c.id === catIdOrName || c.name === catIdOrName,
    )
    if (found) {
      setCategoryName(found.name)
      // Mantém o padrão do sistema de 42h semanais / 210h mensais caso a categoria seja a padrão ou geral
      const wHours = found.id === 'geral' ? CONVENCAO_CARGA_HORARIA_SEMANAL : found.weeklyHours
      const mHours = found.id === 'geral' ? CONVENCAO_CARGA_HORARIA_MENSAL : found.monthlyHours
      setWeeklyHours(wHours)
      setMonthlyHours(mHours)
      if (found.defaultInsalubridade && insalubridadeGrau === 'nenhum') {
        setInsalubridadeGrau(found.defaultInsalubridade)
      }
    } else {
      setCategoryName(catIdOrName)
    }
  }

  // Ações da Aba Documentos (Admissão / Arquivo Mensal)
  const loadCollaboratorDocs = async (collabId: string) => {
    setLoadingDocs(true)
    try {
      const docs = await getCollaboratorDocuments(collabId)
      setCollaboratorDocuments(docs)
    } catch (e) {
      console.warn('Erro ao carregar documentos do colaborador:', e)
      setCollaboratorDocuments([])
    } finally {
      setLoadingDocs(false)
    }
  }

  const handleUploadCollaboratorDocument = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCollaborator) {
      toast({
        title: 'SALVE A FICHA ANTES',
        description: 'SALVE O COLABORADOR ANTES DE ANEXAR DOCUMENTOS.',
        variant: 'destructive',
      })
      return
    }
    if (!uploadDocFile) {
      toast({
        title: 'ARQUIVO OBRIGATÓRIO',
        description: 'SELECIONE UM ARQUIVO PARA ANEXAR.',
        variant: 'destructive',
      })
      return
    }
    const finalTitle = (uploadDocTitle.trim() || uploadDocType || uploadDocFile.name).toUpperCase()

    setUploadingDoc(true)
    try {
      await createCollaboratorDocument({
        sellerId: editingCollaborator.id,
        category: uploadDocCategory,
        documentType: uploadDocType,
        title: finalTitle,
        competence: uploadDocCategory === 'mensal' ? uploadDocCompetence : undefined,
        documentDate: uploadDocDate || undefined,
        notes: uploadDocNotes.trim() ? uploadDocNotes.trim().toUpperCase() : undefined,
        file: uploadDocFile,
      })

      toast({
        title: 'DOCUMENTO ANEXADO',
        description: `O ARQUIVO "${finalTitle}" FOI ENVIADO COM SUCESSO.`,
      })

      setUploadDocTitle('')
      setUploadDocNotes('')
      setUploadDocFile(null)
      loadCollaboratorDocs(editingCollaborator.id)
    } catch (err: any) {
      toast({
        title: 'ERRO AO ENVIAR DOCUMENTO',
        description: err?.message || 'FALHA NO UPLOAD DO ARQUIVO.',
        variant: 'destructive',
      })
    } finally {
      setUploadingDoc(false)
    }
  }

  const handleDeleteCollaboratorDoc = async (docId: string, title: string) => {
    if (!editingCollaborator) return
    setDeletingDocId(docId)
    try {
      await deleteCollaboratorDocument(docId)
      toast({
        title: 'DOCUMENTO EXCLUÍDO',
        description: `DOCUMENTO "${title.toUpperCase()}" REMOVIDO COM SUCESSO.`,
      })
      loadCollaboratorDocs(editingCollaborator.id)
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR DOCUMENTO',
        description: err?.message || 'NÃO FOI POSSÍVEL REMOVER O DOCUMENTO.',
        variant: 'destructive',
      })
    } finally {
      setDeletingDocId(null)
    }
  }

  // Sincroniza horas semanais automaticamente a partir do total da grade semanal
  const totalWeeklyMinutesFromSchedule = Object.values(scheduleByDay).reduce(
    (sum, cfg) => sum + calculateDayDurationMinutes(cfg),
    0,
  )
  const totalWeeklyHoursFromSchedule = (totalWeeklyMinutesFromSchedule / 60).toFixed(1)

  const openCreateModal = () => {
    setEditingCollaborator(null)
    setActiveTab('dados')
    setName('')
    setDepartment(departments[0]?.id || '')
    setRole('')
    setCpf('')
    setBirthDate('')
    setPhone('')
    setWhatsapp('')
    // [0.0.1401] Ramal e celular para o default de novo colaborador
    setExtension('')
    setCellphone('')
    setAddress('')
    setCtpsNumber('')
    setAdmissionDate('')
    setTerminationDate('')
    setCategoryName('Geral (42h semanais / 210h mensais)')
    setWeeklyHours(CONVENCAO_CARGA_HORARIA_SEMANAL)
    setMonthlyHours(CONVENCAO_CARGA_HORARIA_MENSAL)
    setWeeklyOffDays([0, 6])
    setCommissionRate('')
    setCommissionPctInput('')
    setCommissionRateMigrated('')
    setNotes('')

    // Holerite
    setAgreedSalary(2800)
    setInsalubridadeGrau('medio')
    setAbsenceDays(0)
    setDelayHours(0)
    setOvertimeHours50(0)
    setOvertimeHours100(0)
    setOtherEarnings(0)
    setOtherDiscounts(0)
    setAdvanceSalaryDiscount(0)
    setThirteenthFirstHalf(0)
    setThirteenthAdvanceDate('')
    setThirteenthFinalPay(0)
    setThirteenthFinalDate('')
    setVtDiscountVal(0)
    setVtDiscountPct(6)
    setVtOperator('')
    setAutoCalcVt(true)
    setVtIncluded(true)
    setVtFixedVal(0)
    setVacationDays(0)
    setVacationStartDate('')
    setVacationEndDate('')
    setVacationPay(0)
    setVacationOneThird(0)
    setVacationIsCollective(false)
    setVacationAcquisitivePeriod('')
    setVacationConcessivePeriod('')
    setVacationAbonoPecuniario(0)
    setAutoCalcVacation(true)

    // Credenciais
    setEmail('')
    setInitialPassword(generateRandomPassword(8))
    setShowInitialPassword(false)
    setCredNewPassword('')

    // Acessos
    setAllowedDays([])
    setAllowedStart('')
    setAllowedEnd('')
    setInactivityTimeoutMin('')
    setUseIndividualSchedule(true)
    setScheduleByDay({
      '0': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
      '1': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' },
      '2': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' },
      '3': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' },
      '4': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' },
      '5': { active: true, start: '07:00', end: '16:24', lunch_start: '12:00', lunch_end: '13:00' },
      '6': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
    })
    setLunchStart('12:00')
    setLunchEnd('13:00')

    setPontoEntries([])
    setOvertimeRequestsList([])
    setFormErrors({})
    setSheetOpen(true)
  }

  const openEditModal = (collab: CollaboratorModel, initialTab = 'dados') => {
    setEditingCollaborator(collab)
    setActiveTab(initialTab)

    // Aba 1
    setName(collab.name || '')
    setDepartment(collab.department || '')
    setRole(collab.role || '')
    setCpf(collab.cpf ? formatCpf(collab.cpf) : '')
    setBirthDate(collab.birth_date ? collab.birth_date.substring(0, 10) : '')
    setPhone(collab.phone ? formatPhone(collab.phone) : '')
    setWhatsapp(collab.whatsapp ? formatPhone(collab.whatsapp) : '')
    // [0.0.1401] Ramal e celular do colaborador (assinatura de e-mail)
    setExtension(collab.extension || '')
    setCellphone(collab.cellphone || '')
    setAddress(collab.address || '')
    setCtpsNumber(collab.ctps_number || '')
    setAdmissionDate(collab.admission_date ? collab.admission_date.substring(0, 10) : '')
    setTerminationDate(collab.termination_date ? collab.termination_date.substring(0, 10) : '')
    setCategoryName(collab.category_name || 'Geral (42h semanais / 210h mensais)')
    setWeeklyHours(collab.weekly_hours ?? CONVENCAO_CARGA_HORARIA_SEMANAL)
    setMonthlyHours(collab.monthly_hours ?? CONVENCAO_CARGA_HORARIA_MENSAL)
    let parsedOffDays = [0, 6]
    if (collab.weekly_off_days) {
      try {
        const arr = JSON.parse(collab.weekly_off_days)
        if (Array.isArray(arr)) parsedOffDays = arr.map(Number)
      } catch {
        parsedOffDays = [0, 6]
      }
    }
    setWeeklyOffDays(parsedOffDays)
    const effectiveCommission = collab.commission_pct ?? collab.commission_rate ?? ''
    setCommissionRate(effectiveCommission)
    setCommissionPctInput(effectiveCommission)
    setCommissionRateMigrated(collab.commission_rate_migrated ?? '')
    setNotes(collab.notes || '')

    // Aba 2
    setAgreedSalary(collab.agreed_salary ?? 2800)
    setInsalubridadeGrau(collab.insalubridade_grau || 'medio')
    setAbsenceDays(0)
    setDelayHours(0)
    setOvertimeHours50(0)
    setOvertimeHours100(0)
    setOtherEarnings(0)
    setOtherDiscounts(0)
    setAdvanceSalaryDiscount(collab.advance_salary ?? 0)
    setThirteenthFirstHalf(collab.thirteenth_advance_pay ?? collab.thirteenth_first_half ?? 0)
    setThirteenthAdvanceDate(
      collab.thirteenth_advance_date ? collab.thirteenth_advance_date.substring(0, 10) : '',
    )
    setThirteenthFinalPay(collab.thirteenth_final_pay ?? 0)
    setThirteenthFinalDate(
      collab.thirteenth_final_date ? collab.thirteenth_final_date.substring(0, 10) : '',
    )
    setVtDiscountVal(collab.vt_discount_val ?? 0)
    setVtDiscountPct(
      collab.vt_discount_pct ??
        (collab.vt_discount_val
          ? Math.min(
              6,
              Math.round((collab.vt_discount_val / (collab.agreed_salary || 1)) * 100 * 100) / 100,
            )
          : 6),
    )
    setVtOperator(collab.vt_operator ?? '')
    setVtFixedVal(collab.vt_discount_val || 0)
    setVtIncluded(true)
    setAutoCalcVt(collab.vt_discount_val ? false : true)
    setVacationDays(collab.vacation_days ?? 0)
    setVacationStartDate(
      collab.vacation_start_date ? collab.vacation_start_date.substring(0, 10) : '',
    )
    setVacationEndDate(collab.vacation_end_date ? collab.vacation_end_date.substring(0, 10) : '')
    setVacationIsCollective(Boolean(collab.vacation_is_collective))
    setVacationAcquisitivePeriod(collab.vacation_acquisitive_period || '')
    setVacationConcessivePeriod(collab.vacation_concessive_period || '')
    setVacationAbonoPecuniario(collab.vacation_abono_pecuniario ?? 0)
    setVacationPay(0)
    setVacationOneThird(0)
    setAutoCalcVacation(true)

    // Aba 3
    setEmail(collab.email || '')
    setInitialPassword('')
    setCredNewPassword('')

    // Aba 4
    let parsedDays: number[] = []
    if (collab.allowed_days) {
      try {
        const d = JSON.parse(collab.allowed_days)
        if (Array.isArray(d)) parsedDays = d.map(Number)
      } catch {
        parsedDays = []
      }
    }
    setAllowedDays(parsedDays)
    setAllowedStart(collab.allowed_start || '')
    setAllowedEnd(collab.allowed_end || '')
    setInactivityTimeoutMin(
      collab.inactivity_timeout_min !== undefined && collab.inactivity_timeout_min !== null
        ? collab.inactivity_timeout_min
        : '',
    )

    const fallbackLunchStart = collab.lunch_start || '12:00'
    const fallbackLunchEnd = collab.lunch_end || '13:00'
    const fallbackStart = collab.allowed_start || '07:00'
    const fallbackEnd = collab.allowed_end || '17:00'

    if (collab.schedule_by_day) {
      try {
        const parsed = JSON.parse(collab.schedule_by_day)
        // Garante que cada dia possua campos de almoço se faltarem
        const normalized: WeekScheduleByDay = {}
        for (let d = 0; d <= 6; d++) {
          const key = String(d)
          const item = parsed[key] || {}
          normalized[key] = {
            active: item.active !== undefined ? Boolean(item.active) : d >= 1 && d <= 5,
            start: item.start || (d >= 1 && d <= 5 ? fallbackStart : ''),
            end: item.end || (d >= 1 && d <= 5 ? fallbackEnd : ''),
            lunch_start: item.lunch_start || (d >= 1 && d <= 5 ? fallbackLunchStart : ''),
            lunch_end: item.lunch_end || (d >= 1 && d <= 5 ? fallbackLunchEnd : ''),
          }
        }
        setScheduleByDay(normalized)
        setUseIndividualSchedule(true)
      } catch {
        setUseIndividualSchedule(true)
      }
    } else {
      // Se não havia schedule_by_day salvo, inicializa a partir de allowed_days ou Seg-Sex padrão
      const activeDays = parsedDays.length > 0 ? parsedDays : [1, 2, 3, 4, 5]
      const initialMap: WeekScheduleByDay = {}
      for (let d = 0; d <= 6; d++) {
        const isActive = activeDays.includes(d)
        initialMap[String(d)] = {
          active: isActive,
          start: isActive ? fallbackStart : '',
          end: isActive ? fallbackEnd : '',
          lunch_start: isActive ? fallbackLunchStart : '',
          lunch_end: isActive ? fallbackLunchEnd : '',
        }
      }
      setScheduleByDay(initialMap)
      setUseIndividualSchedule(true)
    }
    setLunchStart(fallbackLunchStart)
    setLunchEnd(fallbackLunchEnd)

    // Carrega documentos do colaborador em segundo plano para ficha cadastral
    getCollaboratorDocuments(collab.id)
      .then((docs) => setCollaboratorDocuments(docs))
      .catch(() => setCollaboratorDocuments([]))

    setFormErrors({})
    setSheetOpen(true)
  }

  // Validação dos dados obrigatórios
  // [0.0.1111] Obrigatórios reais da ficha: NOME e CPF (mesmo com a máscara
  // "000.000.000-00", que antes era comparada contra um esperado de 11 dígitos).
  // E-mail/senha de login NÃO são mais validados aqui: a ficha não tem campo
  // para eles — a credencial é gerada depois em setCollaboratorPassword (com
  // senha aleatória de 8+ caracteres) e é tolerante a falha. Antes, o cadastro
  // novo SEMPRE falhava (e-mail vazio sem input para preencher) e o toast
  // genérico culpava "NOME E CPF" mesmo preenchidos.
  const validateForm = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do colaborador é obrigatório.'
    }
    if (!cpf.replace(/\D/g, '').trim()) {
      errs.cpf = 'CPF é obrigatório.'
    }

    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  // Salva ficha completa do colaborador
  const handleSaveCollaborator = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!validateForm()) {
      setActiveTab('dados')
      // Lê do estado VIVO (formErrors acabou de ser setado e ainda está velho aqui)
      const missing = [
        !name.trim() ? 'NOME' : null,
        !cpf.replace(/\D/g, '').trim() ? 'CPF' : null,
      ].filter(Boolean)
      toast({
        title: 'CAMPOS OBRIGATÓRIOS PENDENTES',
        description:
          missing.length > 0
            ? `POR FAVOR PREENCHA ${missing.join(' E ')} NA ABA DADOS DO COLABORADOR.`
            : 'POR FAVOR PREENCHA NOME E CPF NA ABA DADOS DO COLABORADOR.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)

    // Extrai dias de trabalho ativos da grade para manter allowed_days e weekly_off_days sincronizados
    const activeDaysFromSchedule: number[] = []
    const offDaysFromSchedule: number[] = []
    let primaryStart = allowedStart || ''
    let primaryEnd = allowedEnd || ''
    let primaryLunchStart = lunchStart || '12:00'
    let primaryLunchEnd = lunchEnd || '13:00'

    for (let d = 0; d <= 6; d++) {
      const cfg = scheduleByDay[String(d)]
      if (cfg && cfg.active) {
        activeDaysFromSchedule.push(d)
        if (!primaryStart && cfg.start) primaryStart = cfg.start
        if (!primaryEnd && cfg.end) primaryEnd = cfg.end
        if (cfg.lunch_start) primaryLunchStart = cfg.lunch_start
        if (cfg.lunch_end) primaryLunchEnd = cfg.lunch_end
      } else {
        offDaysFromSchedule.push(d)
      }
    }

    // Se houver dia 1 (Segunda) ativo, usa ele como espelho padrão
    if (scheduleByDay['1']?.active) {
      if (scheduleByDay['1'].start) primaryStart = scheduleByDay['1'].start
      if (scheduleByDay['1'].end) primaryEnd = scheduleByDay['1'].end
      if (scheduleByDay['1'].lunch_start) primaryLunchStart = scheduleByDay['1'].lunch_start
      if (scheduleByDay['1'].lunch_end) primaryLunchEnd = scheduleByDay['1'].lunch_end
    }

    const payload = {
      name: name.trim(),
      department: department || undefined,
      role: role.trim(),
      cpf: cpf.trim(),
      birth_date: birthDate || undefined,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      // [0.0.1401] Ramal e celular do colaborador (assinatura de e-mail)
      extension: extension.trim(),
      cellphone: cellphone.trim(),
      address: address.trim(),
      ctps_number: ctpsNumber.trim(),
      admission_date: admissionDate || undefined,
      termination_date: terminationDate || undefined,
      category_name: categoryName.trim(),
      weekly_hours: Number(weeklyHours) || CONVENCAO_CARGA_HORARIA_SEMANAL,
      monthly_hours: Number(monthlyHours) || CONVENCAO_CARGA_HORARIA_MENSAL,
      weekly_off_days: JSON.stringify(offDaysFromSchedule),
      commission_rate: commissionRate === '' ? 0 : Number(commissionRate),
      commission_pct: commissionRate === '' ? 0 : Number(commissionRate),
      commission_rate_migrated: commissionRateMigrated === '' ? 0 : Number(commissionRateMigrated),
      // [0.0.1047] E-mail gravado sempre em minúsculas
      email: normalizeEmail(email),
      notes: notes.trim(),

      // Salário e holerite
      agreed_salary: agreedSalary === '' ? 0 : Number(agreedSalary),
      insalubridade_grau: insalubridadeGrau,
      advance_salary: advanceSalaryDiscount === '' ? 0 : Number(advanceSalaryDiscount),
      vacation_days: vacationDays === '' ? 0 : Number(vacationDays),
      vacation_start_date: vacationStartDate || undefined,
      vacation_end_date: vacationEndDate || undefined,

      // Controle de Horários: persiste a grade completa
      allowed_days: activeDaysFromSchedule.length > 0 ? JSON.stringify(activeDaysFromSchedule) : '',
      allowed_start: primaryStart || '07:00',
      allowed_end: primaryEnd || '17:00',
      inactivity_timeout_min:
        inactivityTimeoutMin !== '' && Number(inactivityTimeoutMin) > 0
          ? Number(inactivityTimeoutMin)
          : 0,
      schedule_by_day: JSON.stringify(scheduleByDay),
      lunch_start: primaryLunchStart,
      lunch_end: primaryLunchEnd,
    }

    try {
      // [0.0.1094/0.0.1098] A ficha também grava a comissão por avaliação: a
      // seção registra seu próprio salvar e o SALVAR da ficha o chama junto.
      // [0.0.1107] A comissão NÃO PODE bloquear o cadastro: antes um erro aqui
      // abortava create/update antes de começar e a ficha terminava em erro
      // genérico ("colaborador não encontrado" na visão do usuário). Agora é
      // tolerante a falha — o colaborador grava, a comissão tenta em sequência.
      try {
        await comissaoAvaliacaoSaveRef.current?.()
      } catch (avErr) {
        console.warn(
          '[colaboradores] Comissão por avaliação não gravou; ficha segue salvando:',
          avErr,
        )
      }
      if (editingCollaborator) {
        const updated = await updateCollaborator(editingCollaborator.id, payload)
        setEditingCollaborator(updated)
        toast({
          title: 'FICHA SALVA',
          description: `OS DADOS DE ${payload.name} FORAM ATUALIZADOS COM SUCESSO.`,
        })
      } else {
        const created = await createCollaborator(payload)
        setEditingCollaborator(created)
        if (payload.email && initialPassword) {
          try {
            await setCollaboratorPassword({
              sellerId: created.id,
              email: payload.email,
              name: payload.name,
              newPassword: initialPassword,
            })
          } catch (pwdErr: any) {
            console.warn('Erro ao criar credencial:', pwdErr)
          }
        }
        toast({
          title: 'FICHA SALVA',
          description: `COLABORADOR ${payload.name} CADASTRADO COM SUCESSO.`,
        })
      }
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao gravar os dados do colaborador.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Grava fechamento de holerite no banco de dados
  const handleSavePayrollToDb = async () => {
    if (!editingCollaborator || !calculatedPayroll) return
    setSavingPayroll(true)
    try {
      await savePayrollRecord({
        seller: editingCollaborator.id,
        competence: holeriteCompetence,
        base_salary: calculatedPayroll.baseSalary,
        weekly_hours: calculatedPayroll.weeklyHours,
        monthly_hours: calculatedPayroll.monthlyHours,
        worked_days: 30 - Number(absenceDays || 0),
        absences_days: Number(absenceDays || 0),
        delay_hours: Number(delayHours || 0),
        overtime_hours_50: Number(overtimeHours50 || 0),
        overtime_hours_100: Number(overtimeHours100 || 0),
        insalubridade_grau: insalubridadeGrau,
        insalubridade_val: calculatedPayroll.insalubridadeValue,
        gross_salary: calculatedPayroll.totalGrossEarnings,
        inss_discount: calculatedPayroll.inssDiscount,
        inss_effective_rate: calculatedPayroll.inssEffectiveRate,
        irrf_discount: calculatedPayroll.irrfDiscount,
        fgts_value: calculatedPayroll.fgtsValue,
        absences_discount: calculatedPayroll.absenceDiscountValue,
        delay_discount: calculatedPayroll.delayDiscountValue,
        other_earnings: calculatedPayroll.otherEarnings,
        other_discounts: calculatedPayroll.otherDiscounts,
        net_salary: calculatedPayroll.netSalary,
        advance_salary_discount: Number(advanceSalaryDiscount) || 0,
        thirteenth_first_half: Number(thirteenthFirstHalf) || 0,
        thirteenth_advance_pay: Number(thirteenthFirstHalf) || 0,
        thirteenth_advance_date: thirteenthAdvanceDate || undefined,
        thirteenth_final_pay: Number(thirteenthFinalPay) || 0,
        thirteenth_final_date: thirteenthFinalDate || undefined,
        vt_discount_val: Number(calculatedPayroll.vtDiscountValue ?? vtDiscountVal) || 0,
        vt_discount_pct: Number(calculatedPayroll.vtDiscountPct ?? vtDiscountPct) || 0,
        vt_operator: vtOperator || undefined,
        vt_fixed_val: Number(vtFixedVal) || 0,
        vt_included: vtIncluded,
        vacation_days: Number(vacationDays) || 0,
        vacation_start_date: vacationStartDate || undefined,
        vacation_end_date: vacationEndDate || undefined,
        vacation_pay: Number(vacationPay) || 0,
        vacation_one_third: Number(vacationOneThird) || 0,
        vacation_is_collective: vacationIsCollective,
        vacation_acquisitive_period: vacationAcquisitivePeriod || undefined,
        vacation_concessive_period: vacationConcessivePeriod || undefined,
        vacation_abono_pecuniario: Number(vacationAbonoPecuniario) || 0,
        calculation_details: calculatedPayroll,
      })

      toast({
        title: 'HOLERITE GRAVADO COM SUCESSO',
        description: `COMPETÊNCIA ${holeriteCompetence} FECHADA E REGISTRADA PARA ${editingCollaborator.name.toUpperCase()}.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar holerite',
        description: err?.message || 'Falha ao registrar holerite.',
        variant: 'destructive',
      })
    } finally {
      setSavingPayroll(false)
    }
  }

  // Lança registro de ponto manual
  const handleAddPontoEntry = async () => {
    if (!editingCollaborator) return
    if (!newPontoDate) {
      toast({
        title: 'Data obrigatória',
        description: 'Selecione a data do registro de ponto.',
        variant: 'destructive',
      })
      return
    }

    setSavingPontoEntry(true)
    try {
      await upsertTimeTracking({
        seller: editingCollaborator.id,
        date: newPontoDate,
        entry_1: newPontoE1,
        exit_1: newPontoS1,
        entry_2: newPontoE2,
        exit_2: newPontoS2,
        notes: newPontoNotes.trim() || undefined,
      })

      toast({
        title: 'Registro de ponto salvo!',
        description: `Ponto de ${newPontoDate} gravado com sucesso.`,
      })

      setNewPontoDate('')
      setNewPontoNotes('')
      loadPontoData(editingCollaborator.id, pontoMonth)
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar ponto',
        description: err?.message || 'Falha ao registrar batida de ponto.',
        variant: 'destructive',
      })
    } finally {
      setSavingPontoEntry(false)
    }
  }

  const handleDeletePonto = async (id: string) => {
    try {
      await deleteTimeTracking(id)
      toast({ title: 'Apontamento removido' })
      if (editingCollaborator) loadPontoData(editingCollaborator.id, pontoMonth)
    } catch (err: any) {
      toast({ title: 'Erro ao remover', variant: 'destructive' })
    }
  }

  // Autorizar solicitação de hora extra (pelo Financeiro/Admin/Gerente)
  const handleAuthorizeOvertime = async (
    reqId: string,
    status: 'aprovada' | 'rejeitada',
    minutes = 60,
  ) => {
    try {
      await decideOvertimeRequest({
        requestId: reqId,
        status,
        authorizedMinutes: minutes,
        approverName: user?.name || user?.email || 'Gestor Autorizado',
        approverRole: isFinance ? 'Financeiro / DP' : 'Administrador',
      })

      toast({
        title: status === 'aprovada' ? 'Hora extra liberada!' : 'Solicitação rejeitada',
        description:
          status === 'aprovada'
            ? `Autorizado ${minutes} minutos de hora extra para o colaborador.`
            : 'A solicitação foi recusada.',
      })

      if (editingCollaborator) loadPontoData(editingCollaborator.id, pontoMonth)
    } catch (err: any) {
      toast({ title: 'Erro ao atualizar solicitação', variant: 'destructive' })
    }
  }

  // Ações de Credencial dentro da Aba 3
  const handleSaveCredPassword = async () => {
    if (!editingCollaborator) return
    const targetEmail = (editingCollaborator.email || email || '').trim().toLowerCase()
    if (!targetEmail) {
      toast({
        title: 'E-mail não informado',
        description: 'Cadastre um e-mail antes de alterar a senha.',
        variant: 'destructive',
      })
      return
    }

    if (!credNewPassword || credNewPassword.trim().length < 6) {
      toast({
        title: 'Senha muito curta',
        description: 'A senha de acesso deve ter no mínimo 6 caracteres.',
        variant: 'destructive',
      })
      return
    }

    setSavingCredPassword(true)
    try {
      const res = await setCollaboratorPassword({
        sellerId: editingCollaborator.id,
        email: targetEmail,
        name: editingCollaborator.name,
        newPassword: credNewPassword,
      })
      toast({
        title: 'SENHA ATUALIZADA!',
        description: (
          res?.message || `NOVA SENHA DEFINIDA PARA ${editingCollaborator.name}.`
        ).toUpperCase(),
      })
      setCredNewPassword('')
      loadData(search)
    } catch (err: any) {
      const rawMsg = err?.data?.message || err?.message || 'FALHA AO ATUALIZAR SENHA.'
      toast({
        title: 'ERRO AO DEFINIR SENHA',
        description: String(rawMsg).toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSavingCredPassword(false)
    }
  }

  const handleSendResetEmailAba = async () => {
    const targetEmail = (editingCollaborator?.email || email || '').trim().toLowerCase()
    if (!targetEmail) return
    setSendingResetEmail(true)
    try {
      const res = await sendCollaboratorPasswordResetEmail(targetEmail)
      toast({ title: 'Recuperação enviada!', description: res.message })
    } catch (err: any) {
      toast({
        title: 'Envio indisponível',
        description: err?.message || 'Servidor de e-mail não disponível no momento.',
        variant: 'destructive',
      })
    } finally {
      setSendingResetEmail(false)
    }
  }

  const handleSendResetWhatsAppAba = () => {
    const targetEmail = (editingCollaborator?.email || email || '').trim().toLowerCase()
    const targetPhone = whatsapp || phone
    if (!targetPhone) {
      toast({
        title: 'WhatsApp não cadastrado',
        description: 'Cadastre o celular/WhatsApp do colaborador na aba Dados.',
        variant: 'destructive',
      })
      return
    }

    const { url, phoneFormatted } = buildPasswordResetWhatsAppUrl({
      phoneOrWa: targetPhone,
      name: editingCollaborator?.name || name,
      email: targetEmail,
      source: 'admin_collaborator',
    })
    toast({
      title: 'Abrindo WhatsApp...',
      description: `Iniciando contato com ${phoneFormatted || targetPhone}.`,
    })
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }

  // Modais de Bloqueio/Desbloqueio Individual
  const openBlockModal = async (collab: CollaboratorModel, action: 'block' | 'unblock') => {
    setCollaboratorToBlock(collab)
    setBlockActionType(action)
    setBlockReason('')
    setBlockModalOpen(true)
    setLoadingAuditHistory(true)
    try {
      const history = await getCollaboratorLockHistory(collab.id, 10)
      setCollabAuditHistory(history)
    } catch {
      setCollabAuditHistory([])
    } finally {
      setLoadingAuditHistory(false)
    }
  }

  const handleConfirmBlockAction = async () => {
    if (!collaboratorToBlock || !user) return
    setProcessingBlock(true)
    const adminName = user.name || user.email || 'Administrador'
    const adminEmail = user.email || ''

    try {
      if (blockActionType === 'block') {
        await blockCollaborator({
          collaborator: collaboratorToBlock,
          adminName,
          adminEmail,
          reason: blockReason.trim() || undefined,
        })
        toast({
          title: 'Colaborador bloqueado',
          description: `${collaboratorToBlock.name} teve seu acesso suspenso.`,
          variant: 'destructive',
        })
      } else {
        await unblockCollaborator({
          collaborator: collaboratorToBlock,
          adminName,
          adminEmail,
          reason: blockReason.trim() || undefined,
        })
        toast({
          title: 'Colaborador desbloqueado',
          description: `Acesso restabelecido para ${collaboratorToBlock.name}.`,
        })
      }
      setBlockModalOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao processar',
        description: err?.message || 'Falha ao alterar status.',
        variant: 'destructive',
      })
    } finally {
      setProcessingBlock(false)
    }
  }

  const confirmDelete = (collab: CollaboratorModel) => {
    setCollaboratorToDelete(collab)
    setDeleteStep('confirm')
    setDeleteReferences([])
    setMigrationTargetId('')
    setScanError(null)
    setDeleteModalOpen(true)
  }

  // [0.0.1119] Após "SIM, EXCLUIR": detecta os vínculos reais antes de tentar
  // o delete. Sem vínculos exclui direto; com vínculos mostra o passo MIGRAR.
  const handleDelete = async () => {
    if (!collaboratorToDelete) return
    setScanningReferences(true)
    setScanError(null)
    try {
      const refs = await findCollaboratorReferences(collaboratorToDelete.id)
      if (refs.length === 0) {
        await performDelete([])
      } else {
        setDeleteReferences(refs)
        setDeleteStep('migrate')
      }
    } catch (err: any) {
      setScanError(
        err?.message || 'Não foi possível verificar os vínculos do colaborador. Tente novamente.',
      )
    } finally {
      setScanningReferences(false)
    }
  }

  const performDelete = async (refs: CollaboratorReferenceGroup[]) => {
    if (!collaboratorToDelete) return
    const target = otherCollaboratorsForDelete.find((c) => c.id === migrationTargetId)
    setDeleting(true)
    try {
      await deleteCollaboratorWithMigration(
        collaboratorToDelete.id,
        migrationTargetId,
        refs,
        (msg) => setDeleteProgressMsg(msg),
      )
      toast({
        title: 'Colaborador excluído',
        description: target
          ? `${collaboratorToDelete.name} foi removido — vínculos migrados para ${target.name}.`
          : `${collaboratorToDelete.name} foi removido com sucesso.`,
      })
      setDeleteModalOpen(false)
      setCollaboratorToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível remover o colaborador.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-[1520px] mx-auto">
      {/* Cabeçalho do Módulo de Colaboradores & RH — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              Recursos Humanos & Equipe
            </span>
            <span className="text-[11px] text-white/80 font-semibold uppercase">
              {collaborators.length} {collaborators.length === 1 ? 'colaborador' : 'colaboradores'}
            </span>
          </div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase">
            Gestão de Colaboradores
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl uppercase">
            Quadro de funcionários, gestão de contratos, folha de pagamento, ponto eletrônico e
            comissões.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Botão de Impressão da Relação Geral de Colaboradores */}
          <Button
            variant="outline"
            onClick={() => setModalRelatorioListaOpen(true)}
            className="h-10 px-3.5 rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
            title="IMPRIMIR RELATÓRIO COMPLETO DE COLABORADORES"
          >
            <Printer className="h-4 w-4" />
            <span>IMPRIMIR</span>
          </Button>

          {/* Relatórios Consolidados para Financeiro / Admin */}
          {(isAdmin || isFinance) && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  if (collaborators.length > 0) {
                    const firstSeller =
                      collaborators.find((c) => (c.commission_pct || c.commission_rate || 0) > 0) ||
                      collaborators[0]
                    setEditingCollaborator(firstSeller)
                    setActiveTab('comissao')
                    setSheetOpen(true)
                  }
                }}
                className="h-10 px-3.5 rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
                title="APURAÇÃO E RELATÓRIO DE COMISSÕES DE VENDAS"
              >
                <TrendingUp className="h-4 w-4" />
                <span>COMISSÕES</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setModalRelatorioFolhaOpen(true)}
                className="h-10 px-3.5 rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
                title="RELATÓRIO CONSOLIDADO DE FOLHA DE PAGAMENTO"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>FOLHA GERAL</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setModalRelatorioPontoGeralOpen(true)}
                className="h-10 px-3.5 rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
                title="RELATÓRIO CONSOLIDADO DE BANCO DE HORAS DE TODA A EQUIPE"
              >
                <Clock className="h-4 w-4" />
                <span>BANCO DE HORAS</span>
              </Button>
            </>
          )}

          {canAdd && (
            <Button
              variant="outline"
              onClick={openCreateModal}
              className="h-10 px-3.5 rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>NOVO COLABORADOR</span>
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtro / Busca — Padrão Azul MRT Busmar (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 flex items-center gap-3">
        <Search className="h-4 w-4 text-white/80 shrink-0" />
        <Input
          type="text"
          placeholder="BUSCAR COLABORADOR POR NOME, CARGO, DEPARTAMENTO, CPF, CTPS OU E-MAIL..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-sm placeholder:text-white/60 text-white uppercase bg-transparent"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="text-xs font-bold text-amber-200 hover:text-white px-2 py-1 rounded-md uppercase"
          >
            LIMPAR
          </button>
        )}
      </div>

      {/* Listagem de Colaboradores em Cards Modernos */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Carregando colaboradores e dados de RH...</p>
        </div>
      ) : collaborators.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Users className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
            Nenhum colaborador encontrado
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto">
            {search
              ? 'Não encontramos nenhum colaborador com os termos pesquisados.'
              : 'Cadastre os colaboradores da empresa para gerenciar dados contratuais, folha de pagamento e ponto eletrônico.'}
          </p>
          {canAdd && (
            <Button
              onClick={openCreateModal}
              className="h-10 px-5 rounded-2xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-semibold"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Cadastrar Colaborador
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {collaborators.map((collab) => {
            const deptName =
              collab.expand?.department?.name ||
              departments.find((d) => d.id === collab.department)?.name ||
              'Geral'

            const authInfo = authStatusMap[collab.id]
            const hasAuthAccount = Boolean(
              collab.has_login || collab.user_account || authInfo?.hasUserAccount,
            )

            return (
              <div
                key={collab.id}
                onClick={() => openEditModal(collab, 'dados')}
                className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between cursor-pointer hover:border-[#5B8C51]/60"
              >
                <div>
                  <div className="space-y-2.5 pb-3 border-b border-[#EDF4E9]">
                    {/* Linha 1: Avatar à esquerda + NOME COMPLETO à direita, 100% horizontal e sozinho */}
                    <div className="flex items-center gap-3 w-full min-w-0">
                      <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-serif italic font-bold text-lg border border-[#8FB887]/40 shrink-0 select-none">
                        {(collab.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          className="font-bold text-sm sm:text-base text-[#22301E] uppercase whitespace-normal break-words leading-snug tracking-tight"
                          title={(collab.name || '').toUpperCase()}
                        >
                          {(
                            formatFirstAndLastName(collab.name || '') ||
                            collab.name ||
                            'COLABORADOR'
                          ).toUpperCase()}
                        </h3>
                      </div>
                    </div>

                    {/* Linha 2: Balões agrupados (Status Contratual + Salário Acordado + Departamento) */}
                    <div className="flex items-center gap-1.5 flex-wrap w-full min-w-0">
                      {/* Balão 1: Status (ADMITIDO / DESLIGADO / EM ANÁLISE) */}
                      {(() => {
                        const status = getContractStatus(
                          collab.admission_date,
                          collab.termination_date,
                        )
                        return (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-lg font-semibold text-[10.5px] border shrink-0 uppercase tracking-wide ${status.className}`}
                            title="STATUS CONTRATUAL"
                          >
                            {status.label}
                          </span>
                        )
                      })()}

                      {/* Balão 2: Salário acordado (se informado) */}
                      {collab.agreed_salary !== undefined &&
                        collab.agreed_salary !== null &&
                        collab.agreed_salary > 0 && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F2F7F0] text-[#3F6B37] font-semibold text-[10.5px] border border-[#8FB887]/30 shrink-0 font-mono"
                            title="SALÁRIO ACORDADO"
                          >
                            {formatCurrencyBRL(collab.agreed_salary)}
                          </span>
                        )}

                      {/* Balão 3: Departamento */}
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#3F6B37] font-semibold text-[10.5px] border border-[#8FB887]/30 uppercase shrink-0 max-w-full truncate"
                        title={deptName.toUpperCase()}
                      >
                        <Building2 className="h-3 w-3 shrink-0" />
                        <span className="truncate uppercase">{deptName.toUpperCase()}</span>
                      </span>
                    </div>

                    {/* Linha 3: Cargo em caixa alta, quebra por palavra */}
                    {collab.role && (
                      <div className="w-full min-w-0 text-[11px] text-[#6E7A68] font-medium uppercase break-words leading-tight flex items-center gap-1">
                        <span className="text-[#8FB887] font-bold">·</span>
                        <span className="break-words">{collab.role.toUpperCase()}</span>
                      </div>
                    )}
                  </div>

                  {/* Banner de Bloqueio se aplicável */}
                  {collab.is_blocked && (
                    <div className="mt-3 p-2.5 rounded-2xl bg-red-50 border border-red-300 text-red-900 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-wider">
                          <UserX className="h-3 w-3" />
                          ACESSO BLOQUEADO
                        </span>
                        {collab.blocked_by_name && (
                          <span className="text-[10px] text-red-600 uppercase">
                            POR: {collab.blocked_by_name}
                          </span>
                        )}
                      </div>
                      {collab.block_reason && (
                        <p className="text-[11px] text-red-800 italic">"{collab.block_reason}"</p>
                      )}
                    </div>
                  )}

                  {/* Dados contratuais rápidos (Categoria & Carga horária) */}
                  <div className="mt-3 p-2 rounded-2xl bg-[#F8FAF7] border border-[#E4ECE1] text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[#22301E] min-w-0">
                      <span className="text-[#6E7A68] uppercase font-semibold shrink-0">
                        CATEGORIA:
                      </span>
                      <strong
                        className="truncate min-w-0 text-right uppercase font-bold"
                        title={collab.category_name || 'METALÚRGICO CLT'}
                      >
                        {collab.category_name || 'METALÚRGICO CLT'}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[#22301E] min-w-0">
                      <span className="text-[#6E7A68] uppercase font-semibold shrink-0">
                        JORNADA:
                      </span>
                      <span className="font-mono uppercase shrink-0 text-right">
                        {collab.weekly_hours || CONVENCAO_CARGA_HORARIA_SEMANAL}H/SEM ·{' '}
                        {collab.monthly_hours || CONVENCAO_CARGA_HORARIA_MENSAL}H/MÊS
                      </span>
                    </div>
                    {collab.insalubridade_grau && collab.insalubridade_grau !== 'nenhum' && (
                      <div className="flex items-center justify-between text-[#22301E]">
                        <span className="text-[#6E7A68] uppercase font-semibold">
                          INSALUBRIDADE:
                        </span>
                        <span className="font-semibold text-amber-700 uppercase">
                          {(() => {
                            const raw =
                              INSALUBRIDADE_LABELS[collab.insalubridade_grau]?.split('—')[1] ||
                              collab.insalubridade_grau
                            const pctMatch = raw.match(/\d+%/)
                            return pctMatch ? pctMatch[0] : raw
                          })()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Resumo de Acesso & Horário */}
                  {(() => {
                    const summary = formatAccessSummary(collab)
                    return (
                      <div
                        className={`mt-2 p-2.5 rounded-2xl border text-xs transition-colors ${
                          summary.hasRestriction
                            ? 'bg-[#F2F7F0] border-[#BCD4B4] text-[#22301E]'
                            : 'bg-[#FAFBF9] border-[#E8EEE6] text-[#6E7A68]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                            <Clock
                              className={`h-3.5 w-3.5 shrink-0 ${
                                summary.hasRestriction ? 'text-[#3F6B37]' : 'text-[#8A9684]'
                              }`}
                            />
                            <span className="uppercase">HORÁRIOS PERMITIDOS:</span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase ${
                              summary.hasRestriction
                                ? 'bg-[#3F6B37] text-white'
                                : 'bg-[#E8EEE6] text-[#556350]'
                            }`}
                            style={summary.hasRestriction ? { color: '#FFFFFF' } : undefined}
                          >
                            {summary.badgeText}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#556350] truncate uppercase">
                          {summary.fullSummary}
                        </p>
                      </div>
                    )
                  })()}

                  <div className="py-3 space-y-1.5 text-xs text-[#4A5545]">
                    {collab.cpf && (
                      <p className="text-[11px] text-[#6E7A68] font-mono">
                        CPF: {formatCpf(collab.cpf)}
                      </p>
                    )}
                    {collab.ctps_number && (
                      <p className="text-[11px] text-[#6E7A68]">
                        CTPS: <span className="font-mono">{collab.ctps_number}</span>
                      </p>
                    )}
                    {collab.birth_date && (
                      <p className="text-[11px] text-[#5B8C51] flex items-center gap-1.5 font-medium uppercase">
                        <Cake className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                        <span>
                          ANIVERSÁRIO:{' '}
                          {(() => {
                            const raw = collab.birth_date.substring(0, 10)
                            const [y, m, d] = raw.split('-')
                            return d && m && y ? `${d}/${m}/${y}` : raw
                          })()}
                        </span>
                      </p>
                    )}
                    {collab.whatsapp && (
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                        <span className="truncate uppercase">WHATSAPP: {collab.whatsapp}</span>
                      </div>
                    )}
                    {collab.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                        <span className="truncate font-mono text-[11px] lowercase">
                          {collab.email}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ações do Card: Abertura Direta nas Abas de RH */}
                <div
                  className="pt-3 border-t border-[#EDF4E9] flex flex-wrap items-center justify-between gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        openEditModal(collab, 'comissao')
                      }}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold text-[#2D5A27] bg-[#E4ECE1] hover:bg-[#D4E4CF] flex items-center gap-1 border border-[#BCD4B4] uppercase"
                      title="VER E APURAR COMISSÕES DE VENDAS"
                    >
                      <TrendingUp className="h-3 w-3 text-[#3F6B37]" />
                      <span>
                        COMISSÃO
                        {(collab.commission_pct ?? collab.commission_rate)
                          ? ` (${collab.commission_pct ?? collab.commission_rate}%)`
                          : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        openEditModal(collab, 'holerite')
                      }}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#3F6B37] bg-[#EDF4E9] hover:bg-[#DCE8D6] flex items-center gap-1 uppercase"
                      title="VER HOLERITE E CÁLCULOS SALARIAIS"
                    >
                      <DollarSign className="h-3 w-3" />
                      <span>HOLERITE</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        openEditModal(collab, 'ponto')
                      }}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#2D5A27] bg-[#F2F7F0] hover:bg-[#E4ECE1] flex items-center gap-1 uppercase"
                      title="VER CARTÃO DE PONTO E BANCO DE HORAS"
                    >
                      <Clock className="h-3 w-3" />
                      <span>PONTO</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate('/credenciais-colaboradores')
                      }}
                      className="p-1.5 rounded-lg text-[#3F6B37] hover:text-[#22301E] hover:bg-[#EDF4E9]"
                      title="GESTÃO DE CREDENCIAIS (SISTEMA)"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          openBlockModal(collab, collab.is_blocked ? 'unblock' : 'block')
                        }}
                        className={`h-8 px-2 rounded-xl text-xs font-semibold ${
                          collab.is_blocked
                            ? 'text-emerald-700 hover:bg-emerald-50'
                            : 'text-red-600 hover:bg-red-50'
                        }`}
                        title={collab.is_blocked ? 'DESBLOQUEAR' : 'BLOQUEAR'}
                      >
                        {collab.is_blocked ? (
                          <UserCheck2 className="h-3.5 w-3.5" />
                        ) : (
                          <UserX className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    )}
                    {canUpdate && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          openEditModal(collab, 'dados')
                        }}
                        className="h-8 px-3 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold uppercase flex items-center"
                      >
                        <span>FICHA</span>
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          confirmDelete(collab)
                        }}
                        className="h-8 w-8 p-0 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] flex items-center justify-center"
                        title="EXCLUIR COLABORADOR"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL PRINCIPAL: FICHA DO COLABORADOR ORGANIZADA EM ABAS (RH COMPLETO)    */}
      {/* ========================================================================= */}
      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[96vw] sm:max-w-6xl lg:max-w-7xl max-h-[94vh] overflow-y-auto p-3 sm:p-6">
          <DialogHeader className="pb-3 border-b border-[#EDF4E9] print:hidden">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3">
              {/* Bloco de Identificação: Nome SEMPRE na horizontal no topo e badges abaixo */}
              <div className="min-w-0 flex-1 w-full sm:w-auto">
                {/* Nome horizontal: quebra POR PALAVRA (nome + sobrenome), sem quebra letra por letra, ocupando toda a linha superior */}
                <div className="w-full min-w-0 py-0.5">
                  <DialogTitle
                    className="font-serif italic text-xl sm:text-2xl text-[#22301E] uppercase font-bold tracking-tight block break-words whitespace-normal leading-tight"
                    title={(name || editingCollaborator?.name || '').toUpperCase()}
                  >
                    {(
                      formatFirstAndLastName(name || editingCollaborator?.name || '') ||
                      name ||
                      editingCollaborator?.name ||
                      'NOVO COLABORADOR'
                    ).toUpperCase()}
                  </DialogTitle>
                </div>

                {/* Subtítulo: Nome completo quando disponível */}
                {(name || editingCollaborator?.name) && (
                  <div className="w-full min-w-0">
                    <p
                      className="text-[11px] font-bold text-[#3F6B37] uppercase tracking-wide mt-0.5 block break-words whitespace-normal leading-tight"
                      title={(name || editingCollaborator?.name || '').toUpperCase()}
                    >
                      {(name || editingCollaborator?.name || '').toUpperCase()}
                    </p>
                  </div>
                )}

                {/* Linha própria para badges abaixo do nome — nunca sobrepostos */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {/* Badge de Status Contratual: ADMITIDO (verde) / DESLIGADO (vermelho) / EM ANÁLISE (cinza) */}
                  {(() => {
                    const status = getContractStatus(
                      admissionDate || editingCollaborator?.admission_date,
                      terminationDate || editingCollaborator?.termination_date,
                    )
                    return (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border uppercase tracking-wide shrink-0 ${status.className}`}
                        title="STATUS CONTRATUAL"
                      >
                        {status.label}
                      </span>
                    )
                  })()}

                  {/* Balão Financeiro / Salário Acordado (se preenchido) */}
                  {((agreedSalary !== '' && Number(agreedSalary) > 0) ||
                    (editingCollaborator?.agreed_salary !== undefined &&
                      editingCollaborator?.agreed_salary !== null &&
                      editingCollaborator.agreed_salary > 0)) && (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F2F7F0] text-[#3F6B37] font-bold text-[10.5px] border border-[#8FB887]/40 shrink-0 font-mono uppercase"
                      title="SALÁRIO ACORDADO / BASE"
                    >
                      <DollarSign className="h-3 w-3" />
                      <span>
                        {formatCurrencyBRL(
                          agreedSalary !== ''
                            ? Number(agreedSalary)
                            : editingCollaborator?.agreed_salary || 0,
                        )}
                      </span>
                    </span>
                  )}

                  {/* Cargo / Função */}
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F4F8F2] text-[#4A5545] font-semibold text-[10.5px] border border-[#DCE8D6] uppercase shrink-0 max-w-full sm:max-w-md truncate"
                    title={(
                      role ||
                      editingCollaborator?.role ||
                      'CARGO NÃO INFORMADO'
                    ).toUpperCase()}
                  >
                    <Briefcase className="h-3 w-3 text-[#5B8C51] shrink-0" />
                    <span className="truncate">
                      {(role || editingCollaborator?.role || 'RECURSOS HUMANOS & DP').toUpperCase()}
                    </span>
                  </span>
                </div>
              </div>

              {/* Botões de Ação do Cabeçalho da Ficha */}
              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSheetOpen(false)}
                  className="h-9 px-2.5 sm:px-3 rounded-xl border-[#DCE8D6] text-[#4A5545] hover:bg-[#EDF4E9] text-xs font-bold flex items-center gap-1 uppercase"
                  title="VOLTAR À LISTA SEM SALVAR"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>VOLTAR</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  onClick={handleSaveCollaborator}
                  className="h-9 px-3 sm:px-4 rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-bold flex items-center gap-1 uppercase shadow-xs"
                  title="SALVAR FICHA SEM SAIR DA TELA"
                >
                  <Save className="h-4 w-4" />
                  <span style={{ color: '#FFFFFF' }}>{saving ? 'GRAVANDO...' : 'SALVAR'}</span>
                </Button>

                {editingCollaborator && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setModalFichaImpressaoOpen(true)}
                    className="h-9 px-2.5 sm:px-3 rounded-xl border-[#A5CBE3] bg-[#EFF6FA] text-[#2070A0] hover:bg-[#DCE8F5] text-xs font-bold flex items-center gap-1 uppercase shadow-xs"
                    title="IMPRIMIR FICHA COMPLETA DO COLABORADOR"
                  >
                    <Printer className="h-4 w-4" />
                    <span className="hidden xs:inline sm:inline">IMPRIMIR FICHA</span>
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>

          {/* Abas Clicáveis dentro da Ficha do Colaborador com suporte a scroll horizontal e sem truncamento */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mt-3 min-w-0">
            <div className="overflow-x-auto pb-1.5 scrollbar-thin max-w-full print:hidden">
              <TabsList className="inline-flex min-w-max lg:min-w-full lg:grid lg:grid-cols-6 h-auto p-1 bg-[#EFF6FA] border border-[#A5CBE3]/60 rounded-2xl gap-1">
                <TabsTrigger
                  value="dados"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3 shrink-0 text-slate-700 hover:text-[#2070A0]"
                >
                  1. DADOS
                </TabsTrigger>
                <TabsTrigger
                  value="comissao"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3 shrink-0 text-slate-700 hover:text-[#2070A0]"
                >
                  <TrendingUp className="h-3.5 w-3.5 mr-1 inline" />
                  2. COMISSÃO
                </TabsTrigger>
                <TabsTrigger
                  value="holerite"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3 shrink-0 text-slate-700 hover:text-[#2070A0]"
                >
                  3. HOLERITE
                </TabsTrigger>
                <TabsTrigger
                  value="documentos"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3 shrink-0 text-slate-700 hover:text-[#2070A0]"
                >
                  <FolderOpen className="h-3.5 w-3.5 mr-1 inline" />
                  4. DOCUMENTOS
                </TabsTrigger>
                <TabsTrigger
                  value="horarios"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3 shrink-0 text-slate-700 hover:text-[#2070A0]"
                >
                  5. HORÁRIOS
                </TabsTrigger>
                <TabsTrigger
                  value="ponto"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#2070A0] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3 shrink-0 text-slate-700 hover:text-[#2070A0]"
                >
                  6. PONTO
                </TabsTrigger>
              </TabsList>
            </div>
            {/* =================================================================== */}
            {/* ABA 1: DADOS DO COLABORADOR (Nome e CPF obrigatórios, Cargo/Função opcional e outros) */}
            {/* =================================================================== */}
            <TabsContent value="dados" className="space-y-4 py-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabName"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    NOME COMPLETO *
                  </Label>
                  <Input
                    id="abaCollabName"
                    type="text"
                    placeholder="EX.: CARLOS EDUARDO SILVEIRA"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`h-10 rounded-xl border-[#DCE8D6] uppercase ${
                      formErrors.name ? 'border-red-500' : ''
                    }`}
                  />
                  {formErrors.name && (
                    <p className="text-[11px] text-red-600 uppercase">{formErrors.name}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabRole"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    CARGO / FUNÇÃO
                  </Label>
                  <Input
                    id="abaCollabRole"
                    type="text"
                    placeholder="EX.: OPERADOR DE DOBRADEIRA CNC / VENDEDOR INDUSTRIAL (OPCIONAL)"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabDept"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    DEPARTAMENTO
                  </Label>
                  <Select value={department} onValueChange={setDepartment}>
                    <SelectTrigger
                      id="abaCollabDept"
                      className="h-10 rounded-xl border-[#DCE8D6] uppercase"
                    >
                      <SelectValue placeholder="SELECIONE O DEPTO..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id} className="uppercase">
                          {d.name.toUpperCase()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabCpf"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    CPF *
                  </Label>
                  <Input
                    id="abaCollabCpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    className={`h-10 rounded-xl border-[#DCE8D6] font-mono ${
                      formErrors.cpf ? 'border-red-500' : ''
                    }`}
                  />
                  {formErrors.cpf && (
                    <p className="text-[11px] text-red-600 uppercase">{formErrors.cpf}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabBirthDate"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    DATA ANIVERSÁRIO
                  </Label>
                  <Input
                    id="abaCollabBirthDate"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabWhatsapp"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    TEL / WHATSAPP
                  </Label>
                  <Input
                    id="abaCollabWhatsapp"
                    type="text"
                    placeholder="(00) 00000-0000"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatPhone(e.target.value))}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabPhone"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    TELEFONE FIXO
                  </Label>
                  <Input
                    id="abaCollabPhone"
                    type="text"
                    placeholder="(00) 0000-0000"
                    value={phone}
                    onChange={(e) => setPhone(formatPhone(e.target.value))}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              {/* [0.0.1401] Ramal e celular — usados na assinatura de e-mail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabExtension"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    RAMAL
                  </Label>
                  <Input
                    id="abaCollabExtension"
                    type="text"
                    inputMode="numeric"
                    placeholder="Ex.: 1234"
                    value={extension}
                    onChange={(e) => setExtension(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabCellphone"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    CELULAR
                  </Label>
                  <Input
                    id="abaCollabCellphone"
                    type="text"
                    inputMode="numeric"
                    placeholder="(00) 00000-0000"
                    value={cellphone}
                    onChange={(e) => setCellphone(formatPhone(e.target.value))}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="abaCollabAddress"
                  className="text-xs font-bold text-[#22301E] uppercase"
                >
                  ENDEREÇO RESIDENCIAL COMPLETO
                </Label>
                <Input
                  id="abaCollabAddress"
                  type="text"
                  placeholder="RUA, NÚMERO, COMPLEMENTO, BAIRRO, CIDADE - UF, CEP"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] uppercase"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabCtps"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    Nº CARTEIRA DE TRABALHO (CTPS)
                  </Label>
                  <Input
                    id="abaCollabCtps"
                    type="text"
                    placeholder="Nº / SÉRIE / ESOCIAL"
                    value={ctpsNumber}
                    onChange={(e) => setCtpsNumber(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] uppercase"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabAdmission"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    DATA ADMISSÃO
                  </Label>
                  <Input
                    id="abaCollabAdmission"
                    type="date"
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabTermination"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    DATA DESLIGAMENTO
                  </Label>
                  <Input
                    id="abaCollabTermination"
                    type="date"
                    value={terminationDate}
                    onChange={(e) => setTerminationDate(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              {/* Bloco de Categoria e Horas Derivadas */}
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5 uppercase">
                    <Briefcase className="h-4 w-4 text-[#5B8C51]" />
                    CATEGORIA PROFISSIONAL & CARGA HORÁRIA
                  </span>
                  <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full uppercase">
                    CONVENÇÃO: {CONVENCAO_CARGA_HORARIA_SEMANAL}H SEMANAIS (
                    {CONVENCAO_CARGA_HORARIA_MENSAL}H/MÊS)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-bold text-[#22301E] uppercase">
                      SELECIONAR CATEGORIA
                    </Label>
                    <Select value={categoryName} onValueChange={handleSelectCategory}>
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white uppercase">
                        <SelectValue placeholder="ESCOLHA A CATEGORIA..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                        {DEFAULT_PROFESSIONAL_CATEGORIES.map((cat) => (
                          <SelectItem key={cat.id} value={cat.name} className="uppercase">
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaWeeklyHours"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      HORAS SEMANAIS
                    </Label>
                    <Input
                      id="abaWeeklyHours"
                      type="number"
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaMonthlyHours"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      HORAS MENSAIS
                    </Label>
                    <Input
                      id="abaMonthlyHours"
                      type="number"
                      value={monthlyHours}
                      onChange={(e) => setMonthlyHours(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-3">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="abaCommissionRateQuick"
                        className="text-xs font-semibold text-[#22301E] uppercase"
                      >
                        % DE COMISSÃO PADRÃO SOBRE VENDAS
                      </Label>
                      <button
                        type="button"
                        onClick={() => setActiveTab('comissao')}
                        className="text-[11px] font-semibold text-[#3F6B37] hover:underline flex items-center gap-1 uppercase"
                      >
                        <TrendingUp className="h-3 w-3" />
                        VER APURAÇÃO COMPLETA NA ABA "COMISSÃO"
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="relative">
                        <Label
                          htmlFor="abaCommissionRateQuick"
                          className="text-[11px] font-bold text-[#6E7A68] uppercase block mb-1"
                        >
                          CLIENTE NOVO (%)
                        </Label>
                        <div className="relative">
                          <Input
                            id="abaCommissionRateQuick"
                            type="number"
                            step="0.01"
                            min={0}
                            max={100}
                            placeholder="0.00"
                            value={commissionRate}
                            onChange={(e) => {
                              const val = e.target.value
                              setCommissionRate(val)
                              setCommissionPctInput(val)
                            }}
                            className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-bold pr-8"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">
                            %
                          </span>
                        </div>
                      </div>

                      <div className="relative">
                        <Label
                          htmlFor="abaCommissionMigratedQuick"
                          className="text-[11px] font-bold text-[#6E7A68] uppercase block mb-1"
                        >
                          % COMISSÃO MIGRADA
                        </Label>
                        <div className="relative">
                          <Input
                            id="abaCommissionMigratedQuick"
                            type="number"
                            step="0.01"
                            min={0}
                            max={100}
                            placeholder="0.00"
                            value={commissionRateMigrated}
                            onChange={(e) => setCommissionRateMigrated(e.target.value)}
                            className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-bold pr-8"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Folgas semanais sincronizadas com a grade semanal */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-[#22301E] uppercase">
                      DIAS DE TRABALHO & FOLGAS DA SEMANA
                    </Label>
                    <button
                      type="button"
                      onClick={() => setActiveTab('horarios')}
                      className="text-[11px] font-semibold text-[#3F6B37] hover:underline flex items-center gap-1 uppercase"
                    >
                      <Clock className="h-3 w-3" />
                      EDITAR GRADE COMPLETA NA ABA "HORÁRIOS"
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEK_DAYS.map((d) => {
                      const cfg = scheduleByDay[String(d.val)]
                      const isActive = cfg ? cfg.active : !weeklyOffDays.includes(d.val)
                      return (
                        <button
                          key={d.val}
                          type="button"
                          onClick={() => {
                            const newActive = !isActive
                            setScheduleByDay((prev) => ({
                              ...prev,
                              [String(d.val)]: {
                                ...(prev[String(d.val)] || {}),
                                active: newActive,
                                start: newActive ? prev[String(d.val)]?.start || '07:00' : '',
                                end: newActive ? prev[String(d.val)]?.end || '17:00' : '',
                                lunch_start: newActive
                                  ? prev[String(d.val)]?.lunch_start || '12:00'
                                  : '',
                                lunch_end: newActive
                                  ? prev[String(d.val)]?.lunch_end || '13:00'
                                  : '',
                              },
                            }))
                            setWeeklyOffDays((prev) =>
                              newActive ? prev.filter((x) => x !== d.val) : [...prev, d.val],
                            )
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                            isActive
                              ? 'bg-[#3F6B37] text-white border-[#3F6B37]'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                          style={isActive ? { color: '#FFFFFF' } : undefined}
                        >
                          {d.label} {isActive ? '(Trabalho)' : '(Folga)'}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[10.5px] text-[#6E7A68] uppercase">
                    CLIQUE EM QUALQUER DIA PARA ALTERNAR ENTRE TRABALHO E FOLGA. OS HORÁRIOS
                    DETALHADOS DE CADA DIA FICAM NA ABA "HORÁRIOS".
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor="abaCollabNotes"
                  className="text-xs font-semibold text-[#22301E] uppercase"
                >
                  OBSERVAÇÕES / RAMAL
                </Label>
                <Textarea
                  id="abaCollabNotes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] uppercase"
                  placeholder="ANOTAÇÕES INTERNAS SOBRE O COLABORADOR..."
                />
              </div>
            </TabsContent>
            {/* =================================================================== */}
            {/* ABA 2: COMISSÃO (Percentual, Apuração sobre vendas, Atrasos, etc)  */}
            {/* =================================================================== */}
            <TabsContent value="comissao" className="space-y-4 py-3">
              {/* [0.0.1087] COMISSÃO POR AVALIAÇÃO — valores por estrela definidos pelo usuário.
                  [0.0.1094] A ficha guarda o hook da seção: o SALVAR do topo grava
                  também a comissão por avaliação junto com os dados da ficha. */}
              <ComissaoPorAvaliacaoSection
                defaultPeriod="mes"
                registerSaveHandle={(fn) => (comissaoAvaliacaoSaveRef.current = fn)}
              />
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE8D6]">
                  <div>
                    <h3 className="text-sm font-bold text-[#22301E] flex items-center gap-1.5 uppercase">
                      <TrendingUp className="h-4 w-4 text-[#5B8C51]" />
                      APURAÇÃO DE COMISSÕES SOBRE VENDAS & RECEBIMENTOS
                    </h3>
                    <p className="text-[11px] text-[#6E7A68] uppercase">
                      A COMISSÃO INCIDE SOBRE AS VENDAS DO MÊS. SE HOUVER DÉBITO EM ATRASO NO CONTAS
                      A RECEBER, A COMISSÃO É DESCONTADA PREVENTIVAMENTE E RETORNA AUTOMATICAMENTE
                      ASSIM QUE O CLIENTE QUITAR.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canMigrateClients}
                      onClick={handleOpenMigrateClientsModal}
                      className={`h-9 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 uppercase shadow-2xs ${
                        canMigrateClients
                          ? 'bg-[#EDF4E9] hover:bg-[#DCE8D6] text-[#2D5A27] border-[#DCE8D6]'
                          : 'opacity-50 cursor-not-allowed bg-gray-100 text-gray-500 border-gray-200'
                      }`}
                      title={
                        canMigrateClients
                          ? 'MIGRAR CLIENTES DESTE VENDEDOR PARA OUTRO VENDEDOR'
                          : MIGRATION_PERMISSION_DENIED_MESSAGE
                      }
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5 text-[#3F6B37]" />
                      <span>MIGRAR CLIENTES PARA VENDEDOR</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={sweepingCommissions}
                      onClick={handleSweepAndRelease}
                      className="h-9 px-3 rounded-xl border-[#DCE8D6] text-xs font-semibold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center gap-1.5 uppercase"
                      title="FAZER VARREDURA NO CONTAS A RECEBER E LIBERAR COMISSÕES"
                    >
                      <RotateCw
                        className={`h-3.5 w-3.5 ${sweepingCommissions ? 'animate-spin' : ''}`}
                      />
                      <span>{sweepingCommissions ? 'VERIFICANDO...' : 'VARREDURA DE ATRASOS'}</span>
                    </Button>

                    {commissionSummary && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setModalRelatorioComissaoOpen(true)}
                        className="h-9 px-3.5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 uppercase"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span style={{ color: '#FFFFFF' }}>RELATÓRIO & GRÁFICOS</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Parâmetros de Configuração da Comissão */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label
                      htmlFor="abaCommissionPctInput"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      % COMISSÃO (CLIENTE NOVO) *
                    </Label>
                    <div className="relative">
                      <Input
                        id="abaCommissionPctInput"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        placeholder="EX: 2.50"
                        value={commissionPctInput}
                        onChange={(e) => {
                          const val = e.target.value
                          setCommissionPctInput(val)
                          setCommissionRate(val)
                        }}
                        className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-bold pr-8"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">
                        %
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#6E7A68] uppercase">
                      PERCENTUAL APLICADO SOBRE VENDAS A CLIENTES NOVOS / PRÓPRIOS.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaCommissionMigratedInput"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      % COMISSÃO MIGRADA
                    </Label>
                    <div className="relative">
                      <Input
                        id="abaCommissionMigratedInput"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        placeholder="EX: 1.50"
                        value={commissionRateMigrated}
                        onChange={(e) => setCommissionRateMigrated(e.target.value)}
                        className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-bold pr-8"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-500">
                        %
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[#6E7A68] uppercase">
                      PERCENTUAL PARA CLIENTE MIGRADO / CARTEIRA HERDADA.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaCommissionCompInput"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      COMPETÊNCIA DE APURAÇÃO
                    </Label>
                    <Input
                      id="abaCommissionCompInput"
                      type="month"
                      value={commissionCompetence}
                      onChange={(e) => setCommissionCompetence(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold"
                    />
                    <p className="text-[10.5px] text-[#6E7A68] uppercase">
                      MÊS DE REFERÊNCIA DAS ORDENS DE SERVIÇO FATURADAS.
                    </p>
                  </div>

                  <div className="flex items-end sm:col-span-3">
                    <Button
                      type="button"
                      disabled={loadingCommission}
                      onClick={() => handleCalculateCommissions()}
                      className="w-full h-10 rounded-xl bg-[#2D5A27] hover:bg-[#22301E] text-white text-xs font-bold uppercase flex items-center justify-center gap-2 shadow-xs"
                    >
                      <RotateCw
                        className={`h-3.5 w-3.5 ${loadingCommission ? 'animate-spin' : ''}`}
                      />
                      <span style={{ color: '#FFFFFF' }}>
                        {loadingCommission ? 'APURANDO VENDAS...' : 'CALCULAR COMISSÃO DO MÊS'}
                      </span>
                    </Button>
                  </div>
                </div>

                {/* Resumo da Apuração do Mês Corrente */}
                {loadingCommission ? (
                  <div className="py-8 text-center bg-white rounded-2xl border border-[#DCE8D6]">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
                    <p className="text-xs text-[#6E7A68]">
                      Cruzando ordens de serviço, propostas e varredura de débitos no financeiro...
                    </p>
                  </div>
                ) : commissionSummary ? (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 bg-white border border-[#DCE8D6] rounded-2xl shadow-2xs">
                        <span className="text-[10px] font-bold text-gray-500 uppercase block">
                          Base de Vendas
                        </span>
                        <span className="text-sm sm:text-base font-bold font-mono text-gray-900">
                          {formatCurrencyBRL(commissionSummary.totalSales)}
                        </span>
                        <span className="text-[10px] text-gray-500 block mt-0.5">
                          {commissionSummary.salesCount} venda(s) apurada(s)
                        </span>
                      </div>

                      <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl">
                        <span className="text-[10px] font-bold text-emerald-800 uppercase block">
                          Comissão Devida ({commissionSummary.commissionPct}%)
                        </span>
                        <span className="text-sm sm:text-base font-bold font-mono text-emerald-900">
                          {formatCurrencyBRL(commissionSummary.totalCommissionGross)}
                        </span>
                        <span className="text-[10px] text-emerald-700 block mt-0.5">
                          Total bruto apurado
                        </span>
                      </div>

                      <div className="p-3 bg-red-50 border border-red-200 rounded-2xl">
                        <span className="text-[10px] font-bold text-red-700 uppercase block">
                          Retida por Atraso
                        </span>
                        <span className="text-sm sm:text-base font-bold font-mono text-red-800">
                          {formatCurrencyBRL(commissionSummary.totalCommissionWithheld)}
                        </span>
                        <span className="text-[10px] text-red-600 block mt-0.5">
                          {commissionSummary.clientsWithOverdueCount} cliente(s) com débitos
                        </span>
                      </div>

                      <div className="p-3 bg-[#EDF4E9] border border-[#BCD4B4] rounded-2xl">
                        <span className="text-[10px] font-bold text-[#2D5A27] uppercase block">
                          Comissão Líquida a Pagar
                        </span>
                        <span className="text-sm sm:text-base font-bold font-mono text-[#22301E]">
                          {formatCurrencyBRL(commissionSummary.totalCommissionNetPayable)}
                        </span>
                        <span className="text-[10px] text-[#3F6B37] font-semibold block mt-0.5">
                          {commissionSummary.totalCommissionReleased > 0
                            ? `Inclui +${formatCurrencyBRL(commissionSummary.totalCommissionReleased)} liberados`
                            : 'Disponível p/ pagamento'}
                        </span>
                      </div>
                    </div>

                    {/* Previsão de Recebíveis dos Clientes Atendidos */}
                    <div className="p-3.5 bg-blue-50/50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-blue-700 shrink-0" />
                        <div>
                          <span className="font-bold text-blue-950">
                            Previsão de Recebíveis no Contas a Receber:
                          </span>
                          <span className="text-blue-800 ml-1">
                            A receber no mês atual:{' '}
                            <strong>
                              {formatCurrencyBRL(commissionSummary.receivablesCurrentMonthTotal)}
                            </strong>
                            {' · '}
                            A receber no próximo mês:{' '}
                            <strong>
                              {formatCurrencyBRL(commissionSummary.receivablesNextMonthTotal)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        disabled={savingCommissionRecord}
                        onClick={handleSaveCommissionClose}
                        className="h-8 px-3 rounded-xl bg-[#3F6B37] hover:bg-[#2D5A27] text-white text-xs font-semibold shrink-0"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        <span style={{ color: '#FFFFFF' }}>
                          {savingCommissionRecord ? 'Salvando...' : 'Gravar Fechamento'}
                        </span>
                      </Button>
                    </div>

                    {/* Tabela de Vendas / Clientes da Competência — cabeçalho no azul oficial com letras brancas FIXAS (pedido do usuário) */}
                    <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden bg-white">
                      <div
                        className="p-3 border-b border-[#A5CBE3] text-white flex items-center justify-between"
                        style={{ backgroundColor: '#2070A0' }}
                      >
                        <span className="text-xs font-bold" style={{ color: '#FFFFFF' }}>
                          Vendas Apuradas da Competência ({commissionSummary.items.length})
                        </span>
                        <span className="text-[11px]" style={{ color: '#FFFFFF' }}>
                          Varredura automática de inadimplência ativa
                        </span>
                      </div>

                      <div className="overflow-x-auto max-h-64">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#A5CBE3] bg-[#E5EFF6] text-[10px] uppercase font-bold text-[#154C6D]">
                              <th className="py-2 px-3">OS / Documento</th>
                              <th className="py-2 px-3">Cliente</th>
                              <th className="py-2 px-3 text-right">Valor Venda</th>
                              <th className="py-2 px-2 text-center">%</th>
                              <th className="py-2 px-3 text-right">Comissão</th>
                              <th className="py-2 px-3 text-right text-red-700">Retida (Atraso)</th>
                              <th className="py-2 px-3 text-right font-bold text-[#2D5A27]">
                                Líquido
                              </th>
                              <th className="py-2 px-3 text-center">Status Cliente</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 text-[11px]">
                            {commissionSummary.items.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="py-6 text-center text-gray-500">
                                  Nenhuma venda vinculada a este colaborador na competência{' '}
                                  {commissionSummary.competence}.
                                </td>
                              </tr>
                            ) : (
                              commissionSummary.items.map((item, idx) => (
                                <tr key={idx} className="hover:bg-gray-50">
                                  <td className="py-2 px-3 font-semibold text-gray-900">
                                    {item.orderNumber}
                                  </td>
                                  <td className="py-2 px-3 text-gray-800">{item.clientName}</td>
                                  <td className="py-2 px-3 text-right font-mono">
                                    {formatCurrencyBRL(item.saleAmount)}
                                  </td>
                                  <td className="py-2 px-2 text-center font-mono text-gray-600">
                                    {item.commissionRate}%
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono text-gray-700">
                                    {formatCurrencyBRL(item.commissionAmount)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono text-red-600">
                                    {item.withheldAmount > 0
                                      ? formatCurrencyBRL(item.withheldAmount)
                                      : '-'}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold text-[#2D5A27]">
                                    {formatCurrencyBRL(item.payableAmount)}
                                  </td>
                                  <td className="py-2 px-3 text-center">
                                    {item.hasOverdueDebts ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-red-100 text-red-800">
                                        <AlertTriangle className="h-3 w-3" />
                                        Inadimplente ({formatCurrencyBRL(item.overdueAmount)})
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-emerald-100 text-emerald-800">
                                        <CheckCircle2 className="h-3 w-3" />
                                        Em Dia / Quitado
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* Histórico de Fechamentos Anteriores de Comissão */}
                {commissionRecordsHistory.length > 0 && (
                  <div className="pt-2">
                    <h4 className="text-xs font-bold text-[#22301E] mb-2 uppercase tracking-wider">
                      Histórico de Fechamentos de Comissão Gravados
                    </h4>
                    <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden bg-white">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase font-bold text-gray-700">
                            <th className="py-2 px-3">Competência</th>
                            <th className="py-2 px-3 text-right">Vendas Base</th>
                            <th className="py-2 px-2 text-center">%</th>
                            <th className="py-2 px-3 text-right">Bruto</th>
                            <th className="py-2 px-3 text-right text-red-700">Retido</th>
                            <th className="py-2 px-3 text-right text-blue-700">Liberado</th>
                            <th className="py-2 px-3 text-right font-bold text-[#2D5A27]">
                              Líquido
                            </th>
                            <th className="py-2 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-[11px]">
                          {commissionRecordsHistory.map((rec) => (
                            <tr key={rec.id} className="hover:bg-gray-50">
                              <td className="py-2 px-3 font-semibold text-gray-900">
                                {rec.competence}
                              </td>
                              <td className="py-2 px-3 text-right font-mono">
                                {formatCurrencyBRL(rec.sales_amount)}
                              </td>
                              <td className="py-2 px-2 text-center font-mono">
                                {rec.commission_pct}%
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-gray-700">
                                {formatCurrencyBRL(rec.commission_gross)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-red-600">
                                {rec.commission_withheld > 0
                                  ? formatCurrencyBRL(rec.commission_withheld)
                                  : '-'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono text-blue-700 font-medium">
                                {rec.commission_released > 0
                                  ? `+${formatCurrencyBRL(rec.commission_released)}`
                                  : '-'}
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-[#2D5A27]">
                                {formatCurrencyBRL(rec.commission_net_payable)}
                              </td>
                              <td className="py-2 px-3 text-center">
                                <Badge
                                  variant="outline"
                                  className={`text-[9.5px] uppercase font-bold ${
                                    rec.status === 'paga'
                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                      : rec.status === 'retida_atraso'
                                        ? 'border-red-300 bg-red-50 text-red-800'
                                        : rec.status === 'parcialmente_retida'
                                          ? 'border-amber-300 bg-amber-50 text-amber-800'
                                          : 'border-blue-300 bg-blue-50 text-blue-800'
                                  }`}
                                >
                                  {rec.status === 'paga'
                                    ? 'Paga'
                                    : rec.status === 'retida_atraso'
                                      ? 'Retida por Atraso'
                                      : rec.status === 'parcialmente_retida'
                                        ? 'Parcialm. Retida'
                                        : 'Apurada'}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </TabsContent>
            {/* =================================================================== */}
            {/* ABA 3: HOLERITE (Cálculos salariais vigentes, INSS, IRRF, FGTS, etc)*/}
            {/* =================================================================== */}
            <TabsContent value="holerite" className="space-y-4 py-3">
              {/* BLOCOS CONFIGURÁVEIS: PARÂMETROS SALARIAIS, VALE TRANSPORTE, 13º E VALE
                  Ocultos na impressão (print:hidden + holerite-editor-blocks) para que a folha contenha apenas o recibo oficial em 2 vias */}
              <div
                className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3 print:hidden holerite-editor-blocks holerite-config-blocks"
                data-print-hidden="true"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-[#22301E] uppercase">
                      PARÂMETROS SALARIAIS & COMPETÊNCIA
                    </h3>
                    <p className="text-[11px] text-[#6E7A68] uppercase">
                      CÁLCULOS EM CONFORMIDADE COM O SISTEMA GOVERNAMENTAL BRASILEIRO (INSS
                      PROGRESSIVO 2025, IRRF E FGTS 8%).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor="compInput"
                      className="text-xs font-semibold text-[#22301E] shrink-0 uppercase"
                    >
                      COMPETÊNCIA:
                    </Label>
                    <Input
                      id="compInput"
                      type="month"
                      value={holeriteCompetence}
                      onChange={(e) => setHoleriteCompetence(e.target.value)}
                      className="h-9 w-36 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label
                      htmlFor="agreedSal"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      SALÁRIO ACORDADO (R$)
                    </Label>
                    <Input
                      id="agreedSal"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={agreedSalary}
                      onChange={(e) => setAgreedSalary(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-semibold"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#22301E] uppercase">
                      ADICIONAL DE INSALUBRIDADE
                    </Label>
                    <Select
                      value={insalubridadeGrau}
                      onValueChange={(v) => setInsalubridadeGrau(v as InsalubridadeGrau)}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                        <SelectItem value="nenhum">NENHUM ADICIONAL (0%)</SelectItem>
                        <SelectItem value="minimo">GRAU MÍNIMO — 10% (R$ 151,80)</SelectItem>
                        <SelectItem value="medio">GRAU MÉDIO — 20% (R$ 303,60)</SelectItem>
                        <SelectItem value="maximo">GRAU MÁXIMO — 40% (R$ 607,20)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-[#22301E] uppercase">
                        CARGA HORÁRIA DERIVADA
                      </Label>
                      <button
                        type="button"
                        onClick={() => setActiveTab('horarios')}
                        className="text-[10.5px] font-semibold text-[#3F6B37] hover:underline flex items-center gap-1 uppercase"
                      >
                        <Clock className="h-3 w-3" />
                        VER GRADE SEMANAL
                      </button>
                    </div>
                    <div className="h-10 rounded-xl border border-[#DCE8D6] bg-white px-3 flex items-center justify-between text-xs font-mono text-[#22301E]">
                      <span>
                        {weeklyHours}H SEMANAIS / {monthlyHours}H MÊS
                      </span>
                      <span className="text-[10px] text-gray-500 font-sans uppercase">
                        (GRADE: {totalWeeklyHoursFromSchedule}H/SEM)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Campos adicionais: Faltas, Atrasos e Horas Extras */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label
                      htmlFor="faltasInput"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      FALTAS (DIAS)
                    </Label>
                    <Input
                      id="faltasInput"
                      type="number"
                      min={0}
                      max={30}
                      value={absenceDays}
                      onChange={(e) => setAbsenceDays(e.target.value)}
                      className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="atrasosInput"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      ATRASOS (HORAS)
                    </Label>
                    <Input
                      id="atrasosInput"
                      type="number"
                      min={0}
                      step="0.5"
                      value={delayHours}
                      onChange={(e) => setDelayHours(e.target.value)}
                      className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="he50Input"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      H. EXTRAS 50% (HORAS)
                    </Label>
                    <Input
                      id="he50Input"
                      type="number"
                      min={0}
                      step="0.5"
                      value={overtimeHours50}
                      onChange={(e) => setOvertimeHours50(e.target.value)}
                      className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor="he100Input"
                      className="text-xs font-semibold text-[#22301E] uppercase"
                    >
                      H. EXTRAS 100% (HORAS)
                    </Label>
                    <Input
                      id="he100Input"
                      type="number"
                      min={0}
                      step="0.5"
                      value={overtimeHours100}
                      onChange={(e) => setOvertimeHours100(e.target.value)}
                      className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                    />
                  </div>
                </div>

                {/* BLOCO: VALE TRANSPORTE (CLT MÁX 6% DO SALÁRIO BASE + OPERADORAS + FIXO / CONDIÇÃO DE INCLUSÃO) */}
                <div className="p-3.5 bg-white rounded-2xl border border-[#DCE8D6] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#EDF4E9]">
                    <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-1.5">
                      <Bus className="h-4 w-4 text-[#5B8C51]" />
                      VALE TRANSPORTE (CLT — MÁX 6% DO SALÁRIO BASE / FIXO)
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 cursor-pointer bg-[#EDF4E9] px-2.5 py-1 rounded-xl border border-[#DCE8D6]">
                        <input
                          type="checkbox"
                          checked={vtIncluded}
                          onChange={(e) => setVtIncluded(e.target.checked)}
                          className="h-4 w-4 rounded border-[#BCD4B4] text-[#5B8C51] focus:ring-[#5B8C51]"
                        />
                        <span className="text-xs font-bold text-[#22301E] uppercase">
                          INCLUIR VALE TRANSPORTE NESTE PAGAMENTO
                        </span>
                      </label>
                      <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full uppercase">
                        DESCONTO LEGAL CLT
                      </span>
                    </div>
                  </div>

                  {!vtIncluded && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs font-semibold uppercase flex items-center gap-2">
                      <span>
                        ⚠️ VALE TRANSPORTE DESATIVADO PARA ESTE FECHAMENTO (DESCONTO R$ 0,00). OS
                        VALORES CONFIGURADOS PERMANECEM SALVOS.
                      </span>
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 ${!vtIncluded ? 'opacity-60' : ''}`}
                  >
                    {/* VALOR FIXO DE VALE TRANSPORTE */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaVtFixedVal"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          VALOR FIXO DE VALE TRANSPORTE (R$)
                        </Label>
                        {Number(vtFixedVal) > 0 && (
                          <button
                            type="button"
                            onClick={() => setVtFixedVal(0)}
                            className="text-[10px] text-gray-500 hover:text-gray-800 underline uppercase"
                            title="ZERAR VALOR FIXO E USAR 6%"
                          >
                            ZERAR
                          </button>
                        )}
                      </div>
                      <Input
                        id="abaVtFixedVal"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={vtFixedVal}
                        onChange={(e) => setVtFixedVal(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold text-[#22301E]"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        QUANDO MAIOR QUE ZERO, SUBSTITUI O DESCONTO DE 6%.
                      </p>
                    </div>

                    {/* PERCENTUAL DE DESCONTO VT */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaVtPct"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          DESCONTO (%)
                        </Label>
                        <button
                          type="button"
                          onClick={() => {
                            setVtDiscountPct(6)
                            setAutoCalcVt(true)
                          }}
                          className="text-[10px] text-[#3F6B37] font-semibold hover:underline uppercase"
                          title="APLICAR 6% PADRÃO CLT"
                        >
                          6% CLT
                        </button>
                      </div>
                      <Input
                        id="abaVtPct"
                        type="number"
                        step="0.1"
                        min={0}
                        max={6}
                        placeholder="6.0"
                        disabled={Number(vtFixedVal) > 0}
                        value={vtDiscountPct}
                        onChange={(e) => {
                          setVtDiscountPct(e.target.value)
                          setAutoCalcVt(true)
                        }}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        LIMITE MÁXIMO LEGAL DE 6% DO SALÁRIO BASE.
                      </p>
                    </div>

                    {/* VALOR R$ DE DESCONTO VT */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaVtVal"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          VALOR DESCONTO (R$)
                        </Label>
                        <button
                          type="button"
                          onClick={() => setAutoCalcVt(!autoCalcVt)}
                          className="text-[10px] text-gray-500 hover:text-gray-800 underline uppercase"
                        >
                          {autoCalcVt ? 'MANUAL' : 'AUTO (6%)'}
                        </button>
                      </div>
                      <Input
                        id="abaVtVal"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={Number(vtFixedVal) > 0 ? vtFixedVal : vtDiscountVal}
                        disabled={autoCalcVt || Number(vtFixedVal) > 0}
                        onChange={(e) => {
                          setVtDiscountVal(e.target.value)
                          setAutoCalcVt(false)
                        }}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold text-[#22301E]"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        RUBRICA DE DESCONTO VT NO HOLERITE.
                      </p>
                    </div>

                    {/* OPERADORA VT (EXEMPLOS: JAÉ, MOBI, FETRANSPOR) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaVtOperator"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          OPERADORA / CARTÃO VT
                        </Label>
                        <div className="flex items-center gap-1 text-[10px] text-[#6E7A68]">
                          <button
                            type="button"
                            onClick={() => {
                              const curr = vtOperator ? vtOperator + ' + JAÉ' : 'JAÉ'
                              setVtOperator(curr)
                            }}
                            className="font-bold text-[#3F6B37] hover:underline uppercase"
                          >
                            +JAÉ
                          </button>
                          <span>/</span>
                          <button
                            type="button"
                            onClick={() => {
                              const curr = vtOperator ? vtOperator + ' + MOBI' : 'MOBI'
                              setVtOperator(curr)
                            }}
                            className="font-bold text-[#3F6B37] hover:underline uppercase"
                          >
                            +MOBI
                          </button>
                          <span>/</span>
                          <button
                            type="button"
                            onClick={() => {
                              const curr = vtOperator ? vtOperator + ' + FETRANSPOR' : 'FETRANSPOR'
                              setVtOperator(curr)
                            }}
                            className="font-bold text-[#3F6B37] hover:underline uppercase"
                          >
                            +FETRANSPOR
                          </button>
                        </div>
                      </div>
                      <Input
                        id="abaVtOperator"
                        type="text"
                        placeholder="EX: JAÉ + MOBI + FETRANSPOR"
                        value={vtOperator}
                        onChange={(e) => setVtOperator(e.target.value.toUpperCase())}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase font-medium"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        CONCESSIONÁRIAS OU CARTÕES DE TRANSPORTE UTILIZADOS.
                      </p>
                    </div>
                  </div>
                </div>

                {/* BLOCO: 13º SALÁRIO (ADIANTAMENTO 50% ISENTO DE INSS E 2ª PARCELA/INTEGRAL COM DATA DE PAGAMENTO) */}
                <div className="p-3.5 bg-white rounded-2xl border border-[#DCE8D6] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-[#EDF4E9]">
                    <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-1.5">
                      <Gift className="h-4 w-4 text-[#5B8C51]" />
                      13º SALÁRIO — ADIANTAMENTO (1ª PARCELA 50%) & 2ª PARCELA / INTEGRAL
                    </span>
                    <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full uppercase">
                      CLT — LEI 4.749/1965
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* ADIANTAMENTO 13º (50% 1ª PARCELA) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="aba13Adiantamento"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          ADIANTAMENTO 13º (R$)
                        </Label>
                        <button
                          type="button"
                          onClick={() => {
                            const sal = Number(agreedSalary) || 0
                            const half = Math.round((sal / 2) * 100) / 100
                            setThirteenthFirstHalf(half)
                          }}
                          className="text-[10px] text-[#3F6B37] font-semibold hover:underline uppercase"
                          title="CALCULAR 50% DO SALÁRIO"
                        >
                          50% SALÁRIO
                        </button>
                      </div>
                      <Input
                        id="aba13Adiantamento"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={thirteenthFirstHalf}
                        onChange={(e) => setThirteenthFirstHalf(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold text-[#2D5A27]"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        1ª PARCELA (ATÉ 30/NOV) — ISENTA DE INSS.
                      </p>
                    </div>

                    {/* DATA DE PAGAMENTO DO ADIANTAMENTO 13º */}
                    <div className="space-y-1">
                      <Label
                        htmlFor="aba13AdiantamentoData"
                        className="text-xs font-bold text-[#22301E] uppercase"
                      >
                        DATA PAGTO ADIANTAMENTO 13º
                      </Label>
                      <Input
                        id="aba13AdiantamentoData"
                        type="date"
                        value={thirteenthAdvanceDate}
                        onChange={(e) => setThirteenthAdvanceDate(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        DATA EFETIVA DO DEPÓSITO DA 1ª PARCELA.
                      </p>
                    </div>

                    {/* 13º SALÁRIO (2ª PARCELA / INTEGRAL) */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="aba13Final"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          13º SALÁRIO (R$)
                        </Label>
                        <button
                          type="button"
                          onClick={() => {
                            const sal = Number(agreedSalary) || 0
                            setThirteenthFinalPay(sal)
                          }}
                          className="text-[10px] text-[#3F6B37] font-semibold hover:underline uppercase"
                          title="CALCULAR SALÁRIO INTEGRAL"
                        >
                          100% SALÁRIO
                        </button>
                      </div>
                      <Input
                        id="aba13Final"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={thirteenthFinalPay}
                        onChange={(e) => setThirteenthFinalPay(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold text-[#2D5A27]"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        2ª PARCELA OU VALOR INTEGRAL (ATÉ 20/DEZ).
                      </p>
                    </div>

                    {/* DATA DE PAGAMENTO DO 13º SALÁRIO */}
                    <div className="space-y-1">
                      <Label
                        htmlFor="aba13FinalData"
                        className="text-xs font-bold text-[#22301E] uppercase"
                      >
                        DATA PAGAMENTO 13º SALÁRIO
                      </Label>
                      <Input
                        id="aba13FinalData"
                        type="date"
                        value={thirteenthFinalDate}
                        onChange={(e) => setThirteenthFinalDate(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        DATA EFETIVA DO DEPÓSITO DO 13º SALÁRIO.
                      </p>
                    </div>
                  </div>
                </div>

                {/* BLOCO: VALE (ADIANTAMENTO SALARIAL) E FÉRIAS / FÉRIAS COLETIVAS (+1/3 CONSTITUCIONAL) */}
                <div className="p-3.5 bg-white rounded-2xl border border-[#DCE8D6] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-[#EDF4E9]">
                    <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-1.5">
                      <DollarSign className="h-4 w-4 text-[#5B8C51]" />
                      VALE (ADIANTAMENTO QUINZENAL) & FÉRIAS INDIVIDUAIS / COLETIVAS (CLT)
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#2D5A27] cursor-pointer uppercase">
                        <input
                          type="checkbox"
                          checked={vacationIsCollective}
                          onChange={(e) => setVacationIsCollective(e.target.checked)}
                          className="rounded border-[#BCD4B4] text-[#5B8C51] focus:ring-[#5B8C51]"
                        />
                        <span>FÉRIAS COLETIVAS CLT</span>
                      </label>
                      <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full uppercase">
                        INTEGRAÇÃO CLT DIRETA
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* VALE / ADIANTAMENTO SALARIAL */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaAdvanceSalary"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          VALE (ADIANTAMENTO R$)
                        </Label>
                        <button
                          type="button"
                          onClick={() => {
                            const sal = Number(agreedSalary) || 0
                            // Sugestão padrão CLT: 40% do salário
                            const stdAdvance = Math.round(sal * 0.4 * 100) / 100
                            setAdvanceSalaryDiscount(stdAdvance)
                          }}
                          className="text-[10px] text-[#3F6B37] font-semibold hover:underline uppercase"
                          title="CALCULAR 40% PADRÃO CLT"
                        >
                          40% DO SALÁRIO
                        </button>
                      </div>
                      <Input
                        id="abaAdvanceSalary"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={advanceSalaryDiscount}
                        onChange={(e) => setAdvanceSalaryDiscount(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        DESCONTO DE ADIANTAMENTO QUINZENAL NO HOLERITE.
                      </p>
                    </div>

                    {/* FÉRIAS: DIAS DE GOZO */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaVacationDays"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          DIAS DE FÉRIAS {vacationIsCollective ? '(COLETIVAS)' : ''}
                        </Label>
                        <div className="flex items-center gap-1 text-[10px] text-[#6E7A68]">
                          <button
                            type="button"
                            onClick={() => {
                              setVacationDays(30)
                            }}
                            className="font-bold text-[#3F6B37] hover:underline uppercase"
                          >
                            30D
                          </button>
                          <span>/</span>
                          <button
                            type="button"
                            onClick={() => {
                              setVacationDays(20)
                            }}
                            className="font-bold text-[#3F6B37] hover:underline uppercase"
                          >
                            20D
                          </button>
                          <span>/</span>
                          <button
                            type="button"
                            onClick={() => {
                              setVacationDays(15)
                            }}
                            className="font-bold text-[#3F6B37] hover:underline uppercase"
                          >
                            15D
                          </button>
                          <span>/</span>
                          <button
                            type="button"
                            onClick={() => {
                              setVacationDays(0)
                              setVacationPay(0)
                              setVacationOneThird(0)
                              setVacationAbonoPecuniario(0)
                            }}
                            className="font-bold text-gray-500 hover:underline uppercase"
                          >
                            0D
                          </button>
                        </div>
                      </div>
                      <Input
                        id="abaVacationDays"
                        type="number"
                        min={0}
                        max={30}
                        value={vacationDays}
                        onChange={(e) => setVacationDays(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        {vacationIsCollective
                          ? 'DIAS DE GOZO COLETIVO CONFORME ART. 139 DA CLT (MÍNIMO 10 DIAS).'
                          : 'QUANTIDADE DE DIAS DE GOZO NA COMPETÊNCIA.'}
                      </p>
                    </div>

                    {/* DATA DAS FÉRIAS (INÍCIO) */}
                    <div className="space-y-1">
                      <Label
                        htmlFor="abaVacationStart"
                        className="text-xs font-bold text-[#22301E] uppercase"
                      >
                        DATA INÍCIO DAS FÉRIAS
                      </Label>
                      <Input
                        id="abaVacationStart"
                        type="date"
                        value={vacationStartDate}
                        onChange={(e) => {
                          const start = e.target.value
                          setVacationStartDate(start)
                          const days = Number(vacationDays) || 0
                          if (start && days > 0) {
                            try {
                              const d = new Date(start)
                              d.setDate(d.getDate() + (days - 1))
                              setVacationEndDate(d.toISOString().substring(0, 10))
                            } catch {
                              /* ignore */
                            }
                          }
                        }}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        DATA DE INÍCIO DO PERÍODO DE FÉRIAS.
                      </p>
                    </div>

                    {/* DATA DAS FÉRIAS (TÉRMINO) */}
                    <div className="space-y-1">
                      <Label
                        htmlFor="abaVacationEnd"
                        className="text-xs font-bold text-[#22301E] uppercase"
                      >
                        DATA TÉRMINO DAS FÉRIAS
                      </Label>
                      <Input
                        id="abaVacationEnd"
                        type="date"
                        value={vacationEndDate}
                        onChange={(e) => setVacationEndDate(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        RETORNO AO TRABALHO APÓS ESSA DATA.
                      </p>
                    </div>
                  </div>

                  {/* CAMPOS COMPLEMENTARES DE FÉRIAS COLETIVAS (CLT: PERÍODO AQUISITIVO, CONCESSIVO E ABONO) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="space-y-1">
                      <Label
                        htmlFor="abaVacationAquisitivo"
                        className="text-xs font-bold text-[#22301E] uppercase"
                      >
                        PERÍODO AQUISITIVO (CLT)
                      </Label>
                      <Input
                        id="abaVacationAquisitivo"
                        type="text"
                        placeholder="EX: 01/2024 A 12/2024"
                        value={vacationAcquisitivePeriod}
                        onChange={(e) => setVacationAcquisitivePeriod(e.target.value.toUpperCase())}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        PERÍODO DE 12 MESES TRABALHADOS.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <Label
                        htmlFor="abaVacationConcessivo"
                        className="text-xs font-bold text-[#22301E] uppercase"
                      >
                        PERÍODO CONCESSIVO (CLT)
                      </Label>
                      <Input
                        id="abaVacationConcessivo"
                        type="text"
                        placeholder="EX: ATÉ 12/2025"
                        value={vacationConcessivePeriod}
                        onChange={(e) => setVacationConcessivePeriod(e.target.value.toUpperCase())}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        PRAZO MÁXIMO LEGAL PARA CONCESSÃO.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label
                          htmlFor="abaVacationAbono"
                          className="text-xs font-bold text-[#22301E] uppercase"
                        >
                          ABONO PECUNIÁRIO (VENDA 1/3 R$)
                        </Label>
                        <button
                          type="button"
                          onClick={() => {
                            const sal = Number(agreedSalary) || 0
                            // 10 dias de salário (1/3)
                            const abonoVal = Math.round((sal / 30) * 10 * 100) / 100
                            setVacationAbonoPecuniario(abonoVal)
                          }}
                          className="text-[10px] text-[#3F6B37] font-semibold hover:underline uppercase"
                          title="CALCULAR 10 DIAS (1/3 CLT)"
                        >
                          10 DIAS (1/3)
                        </button>
                      </div>
                      <Input
                        id="abaVacationAbono"
                        type="number"
                        step="0.01"
                        min={0}
                        placeholder="0.00"
                        value={vacationAbonoPecuniario}
                        onChange={(e) => setVacationAbonoPecuniario(e.target.value)}
                        className="h-9 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs font-bold"
                      />
                      <p className="text-[10px] text-[#6E7A68] uppercase">
                        CONVERSÃO DE ATÉ 1/3 DO PERÍODO EM PECÚNIA (ART. 143 CLT).
                      </p>
                    </div>
                  </div>

                  {/* PROVENTOS CALCULADOS DE FÉRIAS (+1/3 CONSTITUCIONAL E ABONO) */}
                  {Number(vacationDays) > 0 && (
                    <div className="p-3 bg-[#F7FAF5] rounded-xl border border-[#BCD4B4] grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold text-gray-500 uppercase block">
                          FÉRIAS PROPORCIONAIS ({vacationDays} DIAS)
                        </span>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            step="0.01"
                            value={vacationPay}
                            disabled={autoCalcVacation}
                            onChange={(e) => setVacationPay(e.target.value)}
                            className="h-8 rounded-lg border-[#DCE8D6] bg-white font-mono text-xs font-bold text-[#22301E]"
                          />
                        </div>
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold text-gray-500 uppercase block">
                          1/3 CONSTITUCIONAL DE FÉRIAS
                        </span>
                        <Input
                          type="number"
                          step="0.01"
                          value={vacationOneThird}
                          disabled={autoCalcVacation}
                          onChange={(e) => setVacationOneThird(e.target.value)}
                          className="h-8 rounded-lg border-[#DCE8D6] bg-white font-mono text-xs font-bold text-[#2D5A27]"
                        />
                      </div>

                      <div className="space-y-0.5 flex flex-col justify-center">
                        <span className="text-[10px] font-bold text-[#2D5A27] uppercase block">
                          TOTAL BRUTO DE FÉRIAS (+1/3 + ABONO)
                        </span>
                        <span className="text-sm font-mono font-bold text-[#22301E]">
                          {formatCurrencyBRL(
                            (Number(vacationPay) || 0) +
                              (Number(vacationOneThird) || 0) +
                              (Number(vacationAbonoPecuniario) || 0),
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAutoCalcVacation(!autoCalcVacation)}
                          className="text-[10px] text-gray-500 hover:text-gray-800 text-left underline uppercase"
                        >
                          {autoCalcVacation
                            ? 'EDITAR VALORES MANUALMENTE'
                            : 'ATIVAR CÁLCULO AUTOMÁTICO'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Botão de Fechar e Salvar Holerite no Histórico */}
                {editingCollaborator && (
                  <div className="flex items-center justify-end pt-2">
                    <Button
                      type="button"
                      disabled={savingPayroll}
                      onClick={handleSavePayrollToDb}
                      className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 uppercase"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span style={{ color: '#FFFFFF' }}>
                        {savingPayroll
                          ? 'GRAVANDO FECHAMENTO...'
                          : 'GRAVAR HOLERITE DESTA COMPETÊNCIA'}
                      </span>
                    </Button>
                  </div>
                )}
              </div>

              {/* Renderização do Holerite Visual Completo pronto para Impressão */}
              {calculatedPayroll && (
                <div className="pt-2">
                  <HoleriteVisual
                    collaborator={
                      editingCollaborator ||
                      ({
                        name: name || 'Colaborador Exemplo',
                        role: role || 'Função',
                        cpf: cpf || '000.000.000-00',
                        ctps_number: ctpsNumber,
                        admission_date: admissionDate,
                        category_name: categoryName,
                        weekly_hours: Number(weeklyHours),
                        monthly_hours: Number(monthlyHours),
                      } as any)
                    }
                    calculation={calculatedPayroll}
                    competence={holeriteCompetence}
                    insalubridadeGrau={insalubridadeGrau}
                  />
                </div>
              )}
            </TabsContent>
            {/* =================================================================== */}
            {/* ABA: DOCUMENTOS (ADMISSÃO E ARQUIVO MENSAL POR COMPETÊNCIA)        */}
            {/* =================================================================== */}
            <TabsContent value="documentos" className="space-y-4 py-3">
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE8D6]">
                  <div>
                    <h3 className="text-sm font-bold text-[#22301E] flex items-center gap-1.5 uppercase">
                      <FolderOpen className="h-4 w-4 text-[#5B8C51]" />
                      DOCUMENTOS DO COLABORADOR
                    </h3>
                    <p className="text-[11px] text-[#6E7A68] uppercase">
                      ORGANIZADOS EM DUAS SEÇÕES: ADMISSÃO (DOCUMENTOS FIXOS/CONTRATUAIS) E ARQUIVO
                      MENSAL (ORGANIZADO POR COMPETÊNCIA).
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingDocs || !editingCollaborator}
                      onClick={() =>
                        editingCollaborator && loadCollaboratorDocs(editingCollaborator.id)
                      }
                      className="h-9 px-3 rounded-xl border-[#DCE8D6] text-xs font-bold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center gap-1.5 uppercase"
                      title="ATUALIZAR LISTA DE DOCUMENTOS"
                    >
                      <RotateCw className={`h-3.5 w-3.5 ${loadingDocs ? 'animate-spin' : ''}`} />
                      <span>ATUALIZAR</span>
                    </Button>
                  </div>
                </div>

                {!editingCollaborator ? (
                  <div className="p-6 bg-white rounded-2xl border border-dashed border-[#BCD4B4] text-center space-y-2">
                    <FolderOpen className="h-8 w-8 text-[#5B8C51] mx-auto" />
                    <p className="text-xs font-bold text-[#22301E] uppercase">
                      SALVE A FICHA ANTES DE ANEXAR DOCUMENTOS
                    </p>
                    <p className="text-[11px] text-[#6E7A68] uppercase">
                      CADASTRE NOME E CPF NA PRIMEIRA ABA E CLIQUE EM SALVAR PARA HABILITAR O
                      ARQUIVO DIGITAL.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* SELETOR DE SUB-SEÇÃO: ADMISSÃO vs ARQUIVO MENSAL */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex p-1 bg-white rounded-2xl border border-[#DCE8D6] shadow-2xs">
                        <button
                          type="button"
                          onClick={() => {
                            setDocCategoryTab('admissao')
                            setUploadDocCategory('admissao')
                            setUploadDocType('Contrato de Trabalho')
                          }}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase transition-all ${
                            docCategoryTab === 'admissao'
                              ? 'bg-[#3F6B37] text-white shadow-xs'
                              : 'text-[#4A5545] hover:text-[#22301E]'
                          }`}
                          style={docCategoryTab === 'admissao' ? { color: '#FFFFFF' } : undefined}
                        >
                          DOCUMENTOS DE ADMISSÃO
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDocCategoryTab('mensal')
                            setUploadDocCategory('mensal')
                            setUploadDocType('Holerite Assinado')
                          }}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase transition-all ${
                            docCategoryTab === 'mensal'
                              ? 'bg-[#3F6B37] text-white shadow-xs'
                              : 'text-[#4A5545] hover:text-[#22301E]'
                          }`}
                          style={docCategoryTab === 'mensal' ? { color: '#FFFFFF' } : undefined}
                        >
                          ARQUIVO MENSAL (COMPETÊNCIA)
                        </button>
                      </div>

                      {docCategoryTab === 'mensal' && (
                        <div className="flex items-center gap-2">
                          <Label
                            htmlFor="docFilterComp"
                            className="text-xs font-bold text-[#22301E] uppercase shrink-0"
                          >
                            FILTRAR COMPETÊNCIA:
                          </Label>
                          <Input
                            id="docFilterComp"
                            type="month"
                            value={docFilterCompetence}
                            onChange={(e) => setDocFilterCompetence(e.target.value)}
                            className="h-8 w-36 rounded-xl border-[#DCE8D6] bg-white text-xs font-bold"
                          />
                          {docFilterCompetence && (
                            <button
                              type="button"
                              onClick={() => setDocFilterCompetence('')}
                              className="text-[10.5px] text-[#3F6B37] font-semibold hover:underline uppercase"
                            >
                              VER TODAS
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* FORMULÁRIO DE UPLOAD DO DOCUMENTO */}
                    <form
                      onSubmit={handleUploadCollaboratorDocument}
                      className="p-4 bg-white rounded-2xl border border-[#DCE8D6] space-y-3"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                        <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-1.5">
                          <Upload className="h-4 w-4 text-[#5B8C51]" />
                          ANEXAR NOVO DOCUMENTO — SEÇÃO{' '}
                          {docCategoryTab === 'admissao' ? 'ADMISSÃO' : 'ARQUIVO MENSAL'}
                        </span>
                        <span className="text-[10px] text-gray-500 uppercase">
                          PDF, DOCX, XLSX, PNG OU JPG (MÁX 15MB)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-bold text-[#22301E] uppercase">
                            TIPO DE DOCUMENTO *
                          </Label>
                          <Select
                            value={uploadDocType}
                            onValueChange={(val) => {
                              setUploadDocType(val)
                              if (!uploadDocTitle) setUploadDocTitle(val.toUpperCase())
                            }}
                          >
                            <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-xl border-[#DCE8D6]">
                              {docCategoryTab === 'admissao' ? (
                                <>
                                  <SelectItem value="Contrato de Trabalho">
                                    CONTRATO DE TRABALHO
                                  </SelectItem>
                                  <SelectItem value="Ficha de Registro">
                                    FICHA DE REGISTRO
                                  </SelectItem>
                                  <SelectItem value="RG / CPF / CNH">RG / CPF / CNH</SelectItem>
                                  <SelectItem value="CTPS Digital">CTPS DIGITAL</SelectItem>
                                  <SelectItem value="Comprovante de Endereço">
                                    COMPROVANTE DE ENDEREÇO
                                  </SelectItem>
                                  <SelectItem value="Exame Admissional (ASO)">
                                    EXAME ADMISSIOAL (ASO)
                                  </SelectItem>
                                  <SelectItem value="Termo de Confidencialidade">
                                    TERMO DE CONFIDENCIALIDADE
                                  </SelectItem>
                                  <SelectItem value="Outro (Admissão)">
                                    OUTRO DOCUMENTO ADMISSÃO
                                  </SelectItem>
                                </>
                              ) : (
                                <>
                                  <SelectItem value="Holerite Assinado">
                                    HOLERITE ASSINADO
                                  </SelectItem>
                                  <SelectItem value="Recibo de Férias">RECIBO DE FÉRIAS</SelectItem>
                                  <SelectItem value="Comprovante de Vale">
                                    COMPROVANTE DE VALE
                                  </SelectItem>
                                  <SelectItem value="Espelho de Ponto Assinado">
                                    ESPELHO DE PONTO ASSINADO
                                  </SelectItem>
                                  <SelectItem value="Atestado Médico">ATESTADO MÉDICO</SelectItem>
                                  <SelectItem value="Recibo de Comissão">
                                    RECIBO DE COMISSÃO
                                  </SelectItem>
                                  <SelectItem value="Comprovante de Pagamento">
                                    COMPROVANTE DE PAGAMENTO
                                  </SelectItem>
                                  <SelectItem value="Outro (Mensal)">
                                    OUTRO DOCUMENTO MENSAL
                                  </SelectItem>
                                </>
                              )}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <Label
                            htmlFor="abaUploadTitle"
                            className="text-xs font-bold text-[#22301E] uppercase"
                          >
                            TÍTULO / DESCRIÇÃO DO ARQUIVO
                          </Label>
                          <Input
                            id="abaUploadTitle"
                            type="text"
                            placeholder="EX: CONTRATO DE EXPERIÊNCIA ASSINADO"
                            value={uploadDocTitle}
                            onChange={(e) => setUploadDocTitle(e.target.value)}
                            className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs uppercase"
                          />
                        </div>

                        {docCategoryTab === 'mensal' ? (
                          <div className="space-y-1">
                            <Label
                              htmlFor="abaUploadComp"
                              className="text-xs font-bold text-[#22301E] uppercase"
                            >
                              COMPETÊNCIA *
                            </Label>
                            <Input
                              id="abaUploadComp"
                              type="month"
                              value={uploadDocCompetence}
                              onChange={(e) => setUploadDocCompetence(e.target.value)}
                              className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs font-bold"
                            />
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <Label
                              htmlFor="abaUploadDate"
                              className="text-xs font-bold text-[#22301E] uppercase"
                            >
                              DATA DO DOCUMENTO
                            </Label>
                            <Input
                              id="abaUploadDate"
                              type="date"
                              value={uploadDocDate}
                              onChange={(e) => setUploadDocDate(e.target.value)}
                              className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs"
                            />
                          </div>
                        )}

                        <div className="space-y-1 sm:col-span-3 lg:col-span-1">
                          <Label
                            htmlFor="abaUploadFileInput"
                            className="text-xs font-bold text-[#22301E] uppercase"
                          >
                            SELECIONAR ARQUIVO *
                          </Label>
                          <Input
                            id="abaUploadFileInput"
                            type="file"
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null
                              setUploadDocFile(file)
                              if (file && !uploadDocTitle) {
                                setUploadDocTitle(file.name.replace(/\.[^/.]+$/, '').toUpperCase())
                              }
                            }}
                            className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-[10px] file:font-bold file:bg-[#EDF4E9] file:text-[#2D5A27]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
                        <Input
                          type="text"
                          placeholder="OBSERVAÇÕES ADICIONAIS SOBRE O DOCUMENTO (OPCIONAL)"
                          value={uploadDocNotes}
                          onChange={(e) => setUploadDocNotes(e.target.value)}
                          className="h-8 rounded-xl border-[#DCE8D6] bg-[#F7FAF5] text-xs uppercase sm:max-w-md"
                        />

                        <Button
                          type="submit"
                          disabled={uploadingDoc || !uploadDocFile}
                          className="h-9 px-4 rounded-xl bg-[#2D5A27] hover:bg-[#22301E] text-white text-xs font-bold uppercase flex items-center justify-center gap-1.5 shadow-xs shrink-0"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span style={{ color: '#FFFFFF' }}>
                            {uploadingDoc ? 'ENVIANDO...' : 'ENVIAR DOCUMENTO'}
                          </span>
                        </Button>
                      </div>
                    </form>

                    {/* LISTAGEM DOS DOCUMENTOS ANEXADOS */}
                    <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden bg-white">
                      <div className="p-3 bg-[#F7FAF5] border-b border-[#DCE8D6] flex items-center justify-between">
                        <span className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-1.5">
                          <FileText className="h-4 w-4 text-[#5B8C51]" />
                          DOCUMENTOS SALVOS (
                          {
                            collaboratorDocuments.filter(
                              (d) =>
                                d.category === docCategoryTab &&
                                (docCategoryTab !== 'mensal' ||
                                  !docFilterCompetence ||
                                  d.competence === docFilterCompetence),
                            ).length
                          }
                          )
                        </span>
                        <span className="text-[11px] text-[#6E7A68] uppercase">
                          DOWNLOAD E EXCLUSÃO PERMITIDOS
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase font-bold text-gray-700">
                              <th className="py-2 px-3">TÍTULO / ARQUIVO</th>
                              <th className="py-2 px-3">TIPO</th>
                              {docCategoryTab === 'mensal' ? (
                                <th className="py-2 px-3">COMPETÊNCIA</th>
                              ) : (
                                <th className="py-2 px-3">DATA</th>
                              )}
                              <th className="py-2 px-3">OBSERVAÇÕES</th>
                              <th className="py-2 px-3 text-center w-28">AÇÕES</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 text-[11px]">
                            {(() => {
                              const filtered = collaboratorDocuments.filter(
                                (d) =>
                                  d.category === docCategoryTab &&
                                  (docCategoryTab !== 'mensal' ||
                                    !docFilterCompetence ||
                                    d.competence === docFilterCompetence),
                              )

                              if (filtered.length === 0) {
                                return (
                                  <tr>
                                    <td
                                      colSpan={5}
                                      className="py-8 text-center text-gray-400 uppercase italic"
                                    >
                                      NENHUM DOCUMENTO ENCONTRADO NESTA SEÇÃO
                                      {docFilterCompetence
                                        ? ` PARA A COMPETÊNCIA ${docFilterCompetence}`
                                        : ''}
                                      .
                                    </td>
                                  </tr>
                                )
                              }

                              return filtered.map((doc) => {
                                const downloadUrl = getCollaboratorDocumentUrl(doc)
                                return (
                                  <tr key={doc.id} className="hover:bg-gray-50">
                                    <td className="py-2 px-3 font-semibold text-gray-900 uppercase">
                                      <div className="flex items-center gap-2">
                                        <FileText className="h-4 w-4 text-[#3F6B37] shrink-0" />
                                        <span className="truncate max-w-[240px] sm:max-w-xs">
                                          {doc.title}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3 text-gray-700 uppercase">
                                      <span className="inline-block px-2 py-0.5 bg-[#EDF4E9] text-[#2D5A27] rounded-md text-[10px] font-bold">
                                        {doc.document_type || 'DOCUMENTO'}
                                      </span>
                                    </td>
                                    {docCategoryTab === 'mensal' ? (
                                      <td className="py-2 px-3 font-mono font-bold text-gray-900 uppercase">
                                        {doc.competence || '-'}
                                      </td>
                                    ) : (
                                      <td className="py-2 px-3 font-mono text-gray-700 uppercase">
                                        {doc.document_date
                                          ? doc.document_date.substring(0, 10)
                                          : '-'}
                                      </td>
                                    )}
                                    <td className="py-2 px-3 text-gray-500 uppercase truncate max-w-[180px]">
                                      {doc.notes || '-'}
                                    </td>
                                    <td className="py-2 px-3 text-center">
                                      <div className="flex items-center justify-center gap-1.5">
                                        {downloadUrl && (
                                          <a
                                            href={downloadUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            download
                                            className="p-1.5 rounded-lg border border-[#DCE8D6] bg-white text-[#2D5A27] hover:bg-[#EDF4E9] transition-colors"
                                            title="BAIXAR / VISUALIZAR ARQUIVO"
                                          >
                                            <Download className="h-3.5 w-3.5" />
                                          </a>
                                        )}
                                        <button
                                          type="button"
                                          disabled={deletingDocId === doc.id}
                                          onClick={() =>
                                            handleDeleteCollaboratorDoc(doc.id, doc.title)
                                          }
                                          className="p-1.5 rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 transition-colors"
                                          title="EXCLUIR DOCUMENTO"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                )
                              })
                            })()}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </TabsContent>
            {/* =================================================================== */}
            {/* ABA 5: CONTROLE DE ACESSO E HORÁRIO (Com Grade Semanal Completa)    */}
            {/* =================================================================== */}
            <TabsContent value="horarios" className="space-y-4 py-3">
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#EDF4E9] border border-[#DCE8D6] flex items-center justify-center">
                      <Clock className="h-4 w-4 text-[#3F6B37]" />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-[#22301E] block">
                        Grade de Horários & Controle de Acesso Semanal
                      </span>
                      <span className="text-[11px] text-[#6E7A68]">
                        Defina entrada, saída e almoço para cada dia da semana.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap sm:justify-end">
                    {(isAdmin || isFinance) && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleOpenCopyScheduleModal}
                        className="h-8 px-2.5 sm:px-3 rounded-xl bg-[#3F6B37] hover:bg-[#2D5A27] text-white text-xs font-bold uppercase flex items-center gap-1.5 shadow-xs shrink-0"
                        title="COPIAR HORÁRIOS DESTE COLABORADOR PARA OUTROS"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span
                          className="truncate max-w-[200px] sm:max-w-none"
                          style={{ color: '#FFFFFF' }}
                        >
                          COPIAR PARA OUTROS
                        </span>
                      </Button>
                    )}
                    <span className="text-[10.5px] font-bold text-[#2D5A27] bg-[#EDF4E9] px-2 py-0.5 rounded-full border border-[#DCE8D6] uppercase shrink-0">
                      TOTAL: {totalWeeklyHoursFromSchedule}H
                    </span>
                    {(() => {
                      const diff =
                        Number(totalWeeklyHoursFromSchedule) - CONVENCAO_CARGA_HORARIA_SEMANAL
                      const isExact = Math.abs(diff) < 0.05
                      const isOver = diff > 0.05
                      return (
                        <span
                          className={`text-[10px] sm:text-[10.5px] font-bold px-2 py-0.5 rounded-full border uppercase shrink-0 ${
                            isExact
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : isOver
                                ? 'bg-amber-50 text-amber-900 border-amber-300'
                                : 'bg-blue-50 text-blue-900 border-blue-300'
                          }`}
                        >
                          CONVENÇÃO {CONVENCAO_CARGA_HORARIA_SEMANAL}H (
                          {isExact
                            ? 'CONFORME'
                            : isOver
                              ? `SALDO +${diff.toFixed(1)}H`
                              : `FALTA ${Math.abs(diff).toFixed(1)}H`}
                          )
                        </span>
                      )
                    })()}
                    <span className="text-[9.5px] uppercase font-bold text-[#2D5A27] bg-white px-2 py-0.5 rounded-full border border-[#DCE8D6] shrink-0">
                      SEGURANÇA MRT
                    </span>
                  </div>
                </div>

                {/* Barra de Aplicação Rápida de Horário a Todos os Dias */}
                <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-[#22301E] uppercase">
                      HORÁRIO PADRÃO:
                    </span>
                    <div className="flex items-center gap-1.5 bg-[#F7FAF5] px-2 py-1 rounded-lg border border-[#DCE8D6]">
                      <span className="text-[10px] font-semibold text-[#4A5545] uppercase">
                        JORNADA:
                      </span>
                      <Input
                        type="time"
                        value={bulkScheduleStart}
                        onChange={(e) => setBulkScheduleStart(e.target.value)}
                        className="h-7 w-20 text-xs font-mono bg-white border-gray-300 p-1 text-center"
                      />
                      <span className="text-[10px] text-gray-500 font-semibold">ÀS</span>
                      <Input
                        type="time"
                        value={bulkScheduleEnd}
                        onChange={(e) => setBulkScheduleEnd(e.target.value)}
                        className="h-7 w-20 text-xs font-mono bg-white border-gray-300 p-1 text-center"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 bg-amber-50/60 px-2 py-1 rounded-lg border border-amber-200">
                      <Coffee className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      <span className="text-[10px] font-semibold text-amber-900 uppercase">
                        ALMOÇO:
                      </span>
                      <Input
                        type="time"
                        value={bulkLunchStart}
                        onChange={(e) => setBulkLunchStart(e.target.value)}
                        className="h-7 w-20 text-xs font-mono bg-white border-amber-300 p-1 text-center"
                      />
                      <span className="text-[10px] text-amber-700 font-semibold">ÀS</span>
                      <Input
                        type="time"
                        value={bulkLunchEnd}
                        onChange={(e) => setBulkLunchEnd(e.target.value)}
                        className="h-7 w-20 text-xs font-mono bg-white border-amber-300 p-1 text-center"
                      />
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setScheduleByDay((prev) => {
                          const next: WeekScheduleByDay = { ...prev }
                          for (let d = 0; d <= 6; d++) {
                            const key = String(d)
                            const current = next[key]
                            if (current?.active) {
                              next[key] = {
                                ...current,
                                start: bulkScheduleStart || '07:00',
                                end: bulkScheduleEnd || '16:24',
                                lunch_start: bulkLunchStart || '12:00',
                                lunch_end: bulkLunchEnd || '13:00',
                              }
                            }
                          }
                          return next
                        })
                        setAllowedStart(bulkScheduleStart || '07:00')
                        setAllowedEnd(bulkScheduleEnd || '16:24')
                        setLunchStart(bulkLunchStart || '12:00')
                        setLunchEnd(bulkLunchEnd || '13:00')
                        toast({
                          title: 'HORÁRIO APLICADO',
                          description: `JORNADA (${bulkScheduleStart}–${bulkScheduleEnd}) E ALMOÇO (${bulkLunchStart}–${bulkLunchEnd}) APLICADOS A TODOS OS DIAS DE TRABALHO.`,
                        })
                      }}
                      className="h-8 px-3 rounded-xl bg-[#3F6B37] hover:bg-[#2D5A27] text-white text-xs font-bold uppercase flex items-center gap-1.5 shadow-xs"
                      title="CARREGA ESTES HORÁRIOS EM TODOS OS DIAS MARCADOS COMO TRABALHO"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span style={{ color: '#FFFFFF' }}>APLICAR A TODOS OS DIAS</span>
                    </Button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setScheduleByDay({
                        '0': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                        '1': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                        '2': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                        '3': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                        '4': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                        '5': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                        '6': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' },
                      })
                      setAllowedDays([])
                      setAllowedStart('')
                      setAllowedEnd('')
                      setInactivityTimeoutMin('')
                    }}
                    className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white hover:bg-red-50 border border-red-200 text-red-600 ml-auto uppercase"
                    title="LIMPA HORÁRIOS E LIBERA ACESSO 24H SEM RESTRIÇÃO"
                  >
                    ACESSO LIVRE (SEM RESTRIÇÕES)
                  </button>
                </div>

                {/* GRADE SEMANAL VISÍVEL E ÓBVIA */}
                <div className="bg-white rounded-xl border border-[#DCE8D6] overflow-hidden shadow-xs">
                  <div className="bg-[#EDF4E9]/70 px-3.5 py-2.5 border-b border-[#DCE8D6] flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#22301E] block">
                        Horários de Trabalho e Almoço por Dia da Semana
                      </span>
                      <span className="text-[10.5px] text-[#55634F]">
                        Preencha individualmente. Use o botão de cópia na linha para replicar para
                        os outros dias de trabalho.
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-gray-100">
                    {WEEK_DAYS.map((d) => {
                      const dayCfg = scheduleByDay[String(d.val)] || {
                        active: d.val >= 1 && d.val <= 5,
                        start: d.val >= 1 && d.val <= 5 ? '07:00' : '',
                        end: d.val >= 1 && d.val <= 5 ? '17:00' : '',
                        lunch_start: d.val >= 1 && d.val <= 5 ? '12:00' : '',
                        lunch_end: d.val >= 1 && d.val <= 5 ? '13:00' : '',
                      }
                      const workedHoursLabel = formatDailyWorkHours(dayCfg)

                      return (
                        <div
                          key={d.val}
                          className={`p-3 transition-colors ${
                            dayCfg.active
                              ? 'bg-white hover:bg-[#F9FCF8]'
                              : 'bg-gray-50/70 text-gray-400'
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            {/* Dia e Checkbox de Trabalho */}
                            <div className="flex items-center gap-2.5 min-w-[140px]">
                              <input
                                type="checkbox"
                                id={`day-check-${d.val}`}
                                checked={dayCfg.active}
                                onChange={(e) => {
                                  const active = e.target.checked
                                  setScheduleByDay((prev) => ({
                                    ...prev,
                                    [String(d.val)]: {
                                      ...dayCfg,
                                      active,
                                      start: active ? dayCfg.start || '07:00' : '',
                                      end: active ? dayCfg.end || '17:00' : '',
                                      lunch_start: active ? dayCfg.lunch_start || '12:00' : '',
                                      lunch_end: active ? dayCfg.lunch_end || '13:00' : '',
                                    },
                                  }))
                                }}
                                className="h-4 w-4 rounded border-gray-300 text-[#3F6B37] focus:ring-[#3F6B37] cursor-pointer"
                              />
                              <label
                                htmlFor={`day-check-${d.val}`}
                                className={`text-xs font-bold cursor-pointer select-none ${
                                  dayCfg.active ? 'text-[#22301E]' : 'line-through text-gray-400'
                                }`}
                              >
                                {d.label}
                              </label>
                              {!dayCfg.active && (
                                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  Folga
                                </span>
                              )}
                            </div>

                            {/* Campos de Horário de Trabalho e Almoço */}
                            {dayCfg.active ? (
                              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                                {/* Jornada: Entrada e Saída */}
                                <div className="flex items-center gap-1 sm:gap-1.5 bg-[#F7FAF5] px-2 sm:px-2.5 py-1.5 rounded-lg border border-[#DCE8D6] flex-wrap">
                                  <span className="text-[10px] sm:text-[10.5px] font-semibold text-[#4A5545]">
                                    Entrada:
                                  </span>
                                  <Input
                                    type="time"
                                    value={dayCfg.start || '07:00'}
                                    onChange={(e) => {
                                      const val = e.target.value
                                      setScheduleByDay((prev) => ({
                                        ...prev,
                                        [String(d.val)]: { ...dayCfg, start: val },
                                      }))
                                    }}
                                    className="h-7 w-20 sm:w-22 text-xs font-mono bg-white border-gray-300 p-1 text-center"
                                  />
                                  <span className="text-[10px] sm:text-[10.5px] font-semibold text-[#4A5545] ml-0.5 sm:ml-1">
                                    Saída:
                                  </span>
                                  <Input
                                    type="time"
                                    value={dayCfg.end || '17:00'}
                                    onChange={(e) => {
                                      const val = e.target.value
                                      setScheduleByDay((prev) => ({
                                        ...prev,
                                        [String(d.val)]: { ...dayCfg, end: val },
                                      }))
                                    }}
                                    className="h-7 w-20 sm:w-22 text-xs font-mono bg-white border-gray-300 p-1 text-center"
                                  />
                                </div>

                                {/* Intervalo de Almoço */}
                                <div className="flex items-center gap-1 sm:gap-1.5 bg-amber-50/50 px-2 sm:px-2.5 py-1.5 rounded-lg border border-amber-200/70 flex-wrap">
                                  <Coffee className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                  <span className="text-[10px] sm:text-[10.5px] font-semibold text-amber-900">
                                    Almoço:
                                  </span>
                                  <Input
                                    type="time"
                                    value={dayCfg.lunch_start || '12:00'}
                                    placeholder="12:00"
                                    onChange={(e) => {
                                      const val = e.target.value
                                      setScheduleByDay((prev) => ({
                                        ...prev,
                                        [String(d.val)]: { ...dayCfg, lunch_start: val },
                                      }))
                                    }}
                                    className="h-7 w-20 sm:w-22 text-xs font-mono bg-white border-amber-300 p-1 text-center"
                                    title="Início do intervalo de almoço"
                                  />
                                  <span className="text-[10px] sm:text-[10.5px] text-amber-700">
                                    até
                                  </span>
                                  <Input
                                    type="time"
                                    value={dayCfg.lunch_end || '13:00'}
                                    placeholder="13:00"
                                    onChange={(e) => {
                                      const val = e.target.value
                                      setScheduleByDay((prev) => ({
                                        ...prev,
                                        [String(d.val)]: { ...dayCfg, lunch_end: val },
                                      }))
                                    }}
                                    className="h-7 w-20 sm:w-22 text-xs font-mono bg-white border-amber-300 p-1 text-center"
                                    title="Retorno do intervalo de almoço"
                                  />
                                </div>

                                {/* Total de horas calculadas */}
                                <div className="flex items-center gap-1 px-2 py-1 rounded bg-gray-50 border border-gray-200 shrink-0">
                                  <span className="text-[9.5px] uppercase font-semibold text-gray-500">
                                    Líq:
                                  </span>
                                  <span className="text-xs font-bold text-[#2D5A27] font-mono">
                                    {workedHoursLabel}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex-1 py-1 text-xs text-gray-400 italic">
                                Dia configurado como folga (acesso bloqueado neste dia).
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Tempo de Inatividade para Bloqueio de Tela */}
                <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="abaInactivity"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      TEMPO DE INATIVIDADE PARA BLOQUEIO DE TELA (MINUTOS)
                    </Label>
                    <span className="text-[10.5px] text-[#6E7A68] uppercase font-semibold">
                      PADRÃO DE SEGURANÇA: 15 A 90 MINUTOS
                    </span>
                  </div>
                  <Input
                    id="abaInactivity"
                    type="number"
                    min={1}
                    max={1440}
                    placeholder="PADRÃO GERAL (90 MINUTOS)"
                    value={inactivityTimeoutMin}
                    onChange={(e) => {
                      const v = e.target.value
                      setInactivityTimeoutMin(v === '' ? '' : Math.max(1, Number(v)))
                    }}
                    className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold"
                  />
                  <p className="text-[10.5px] text-[#6E7A68] uppercase">
                    SE O COLABORADOR PASSAR ESTE TEMPO SEM MOVIMENTAR O MOUSE OU TECLADO, O SISTEMA
                    BLOQUEARÁ A TELA E EXIGIRÁ A SENHA PESSOAL DELE PARA CONTINUAR. (O MODO QUIOSQUE
                    / PONTO DA PRODUÇÃO FICA SEMPRE ABERTO E NUNCA BLOQUEIA).
                  </p>
                </div>

                {/* Indicação de Ponto por PIN / Quiosque da Produção */}
                <div className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-emerald-950 uppercase block">
                      MARCAÇÃO DE PONTO POR PIN (COMPUTADOR DA PRODUÇÃO)
                    </span>
                    <span className="text-[10.5px] text-emerald-800 uppercase block">
                      {editingCollaborator?.pin_ponto
                        ? 'COLABORADOR COM PIN CADASTRADO. APTO A MARCAR NO COMPUTADOR COMPARTILHADO DA PRODUÇÃO.'
                        : 'COLABORADOR SEM PIN CADASTRADO. O PIN DEVE SER DEFINIDO EM "CREDENCIAIS DE COLABORADORES".'}
                    </span>
                  </div>
                  {editingCollaborator?.pin_ponto ? (
                    <span
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold text-[10.5px] uppercase shrink-0"
                      style={{ color: '#FFFFFF' }}
                    >
                      PIN ATIVO
                    </span>
                  ) : (
                    <span
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold text-[10.5px] uppercase shrink-0"
                      style={{ color: '#FFFFFF' }}
                    >
                      SEM PIN
                    </span>
                  )}
                </div>
              </div>
            </TabsContent>
            {/* =================================================================== */}
            {/* ABA 5: CARTÃO DE PONTO (Entradas/Saídas, Almoço, Hora Extra, Relat) */}
            {/* =================================================================== */}
            <TabsContent value="ponto" className="space-y-4 py-3">
              {/* Painel de Controle de Ponto (apenas na tela — print:hidden) */}
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3 print:hidden">
                <div
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border"
                  style={{
                    background: 'linear-gradient(90deg, #2070A0 0%, #1B5E86 50%, #154C6D 100%)',
                    borderColor: 'rgba(32, 112, 160, 0.4)',
                  }}
                >
                  <div>
                    <h3 className="text-xs font-bold uppercase" style={{ color: '#FFFFFF' }}>
                      CARTÃO DE PONTO ELETRÔNICO & GESTÃO DE FREQUÊNCIA
                    </h3>
                    <p className="text-[11px] uppercase" style={{ color: '#FFFFFF' }}>
                      CONTROLE DAS BATIDAS DE PONTO, PAUSAS DE ALMOÇO E BANCO DE HORAS.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs font-semibold uppercase" style={{ color: '#FFFFFF' }}>
                      MÊS:
                    </Label>
                    <Input
                      type="month"
                      value={pontoMonth}
                      onChange={(e) => setPontoMonth(e.target.value)}
                      className="h-9 w-36 rounded-xl border-[#DCE8D6] bg-white text-xs font-bold"
                      style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                    />
                  </div>
                </div>

                {/* Painel de Solicitações de Hora Extra (Liberadas pelo Financeiro/Admin) */}
                {overtimeRequestsList.length > 0 && (
                  <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2 print:hidden">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5 uppercase">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        SOLICITAÇÕES DE HORA EXTRA (MÁXIMO 60 MINUTOS)
                      </span>
                      <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full uppercase">
                        AUTORIZAÇÃO FINANCEIRO / GESTOR
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {overtimeRequestsList.map((req) => (
                        <div
                          key={req.id}
                          className="p-2 rounded-lg bg-amber-50/50 border border-amber-200/60 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-gray-900 uppercase">
                              DATA: {req.requested_date.substring(0, 10)}
                            </span>
                            <span className="text-gray-600 ml-2 uppercase">
                              PEDIDO: <strong>{req.requested_minutes} MIN</strong> ({req.reason})
                            </span>
                            {req.status !== 'pendente' && (
                              <span
                                className={`ml-2 px-1.5 py-0.2 rounded text-[10px] font-bold uppercase ${
                                  req.status === 'aprovada'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {req.status === 'aprovada'
                                  ? `APROVADA (${req.authorized_minutes}M)`
                                  : 'REJEITADA'}{' '}
                                POR {req.approved_by_name?.toUpperCase()}
                              </span>
                            )}
                          </div>

                          {(isAdmin || isFinance) && req.status === 'pendente' && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                  handleAuthorizeOvertime(
                                    req.id,
                                    'aprovada',
                                    Math.min(60, req.requested_minutes),
                                  )
                                }
                                className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] uppercase font-bold"
                              >
                                LIBERAR {req.requested_minutes}M
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleAuthorizeOvertime(req.id, 'rejeitada')}
                                className="h-7 px-2 rounded-lg border-red-300 text-red-600 text-[11px] uppercase font-bold"
                              >
                                NEGAR
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Formulário para o Financeiro / Gestor Lançar ou Ajustar Batida de Ponto */}
                {(isAdmin || isFinance) && (
                  <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] space-y-2 print:hidden">
                    <span className="text-xs font-bold text-[#22301E] block">
                      Lançamento / Ajuste de Ponto Manual (Financeiro & DP)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-[10px] font-semibold" style={{ color: '#0f172a' }}>
                          Data *
                        </Label>
                        <Input
                          type="date"
                          value={newPontoDate}
                          onChange={(e) => setNewPontoDate(e.target.value)}
                          className="h-8 text-xs rounded-lg"
                          style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-semibold" style={{ color: '#0f172a' }}>
                          Entr. 1
                        </Label>
                        <Input
                          type="time"
                          value={newPontoE1}
                          onChange={(e) => setNewPontoE1(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                          style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-semibold" style={{ color: '#0f172a' }}>
                          Saída Alm.
                        </Label>
                        <Input
                          type="time"
                          value={newPontoS1}
                          onChange={(e) => setNewPontoS1(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                          style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-semibold" style={{ color: '#0f172a' }}>
                          Retorno Alm.
                        </Label>
                        <Input
                          type="time"
                          value={newPontoE2}
                          onChange={(e) => setNewPontoE2(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                          style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] font-semibold" style={{ color: '#0f172a' }}>
                          Saída Final
                        </Label>
                        <Input
                          type="time"
                          value={newPontoS2}
                          onChange={(e) => setNewPontoS2(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                          style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Input
                        type="text"
                        placeholder="Observações do dia (opcional)"
                        value={newPontoNotes}
                        onChange={(e) => setNewPontoNotes(e.target.value)}
                        className="h-8 text-xs rounded-lg flex-1"
                        style={{ backgroundColor: '#FFFFFF', color: '#0f172a' }}
                      />
                      <Button
                        type="button"
                        disabled={savingPontoEntry}
                        onClick={handleAddPontoEntry}
                        className="h-8 px-3 rounded-lg text-white text-xs font-semibold shrink-0"
                        style={{ backgroundColor: '#2070A0', color: '#FFFFFF' }}
                      >
                        {savingPontoEntry ? 'Salvando...' : 'Gravar Ponto'}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Tabela de Lançamentos do Mês */}
                {loadingPonto ? (
                  <div className="py-6 text-center text-xs text-gray-500">
                    Carregando batidas do ponto...
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="overflow-x-auto border border-gray-200 rounded-xl bg-white print:hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr
                            className="text-[10px] uppercase font-bold border-b"
                            style={{
                              backgroundColor: '#2070A0',
                              color: '#FFFFFF',
                              borderColor: '#2070A0',
                            }}
                          >
                            <th className="py-2 px-2" style={{ color: '#FFFFFF' }}>
                              Data
                            </th>
                            <th className="py-2 px-2 text-center" style={{ color: '#FFFFFF' }}>
                              Entr. 1
                            </th>
                            <th className="py-2 px-2 text-center" style={{ color: '#FFFFFF' }}>
                              Saída Alm.
                            </th>
                            <th className="py-2 px-2 text-center" style={{ color: '#FFFFFF' }}>
                              Retorno Alm.
                            </th>
                            <th className="py-2 px-2 text-center" style={{ color: '#FFFFFF' }}>
                              Saída 2
                            </th>
                            <th className="py-2 px-2 text-right" style={{ color: '#FFFFFF' }}>
                              Total Trabalhado
                            </th>
                            <th className="py-2 px-2" style={{ color: '#FFFFFF' }}>
                              Obs.
                            </th>
                            {(isAdmin || isFinance) && (
                              <th
                                className="py-2 px-2 text-center w-10"
                                style={{ color: '#FFFFFF' }}
                              >
                                Ação
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-[11px]">
                          {pontoEntries.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-4 text-center text-gray-400 italic">
                                Nenhum apontamento no mês de {pontoMonth}.
                              </td>
                            </tr>
                          ) : (
                            pontoEntries.map((p) => {
                              const d = p.date.substring(0, 10).split('-')
                              return (
                                <tr key={p.id} className="hover:bg-gray-50">
                                  <td className="py-1.5 px-2 font-mono font-medium">
                                    {d[2]}/{d[1]}
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-mono">
                                    {p.entry_1 || '-'}
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-mono">
                                    {p.exit_1 || '-'}
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-mono">
                                    {p.entry_2 || '-'}
                                  </td>
                                  <td className="py-1.5 px-2 text-center font-mono">
                                    {p.exit_2 || '-'}
                                  </td>
                                  <td className="py-1.5 px-2 text-right font-mono font-bold text-[#2E4B25]">
                                    {minutesToDisplay(p.total_worked_minutes)}
                                  </td>
                                  <td className="py-1.5 px-2 text-[10px] text-gray-500 truncate max-w-[120px]">
                                    {p.notes || '-'}
                                  </td>
                                  {(isAdmin || isFinance) && (
                                    <td className="py-1.5 px-2 text-center">
                                      <button
                                        type="button"
                                        onClick={() => handleDeletePonto(p.id)}
                                        className="p-1 text-red-500 hover:text-red-700"
                                        title="Excluir batida"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </td>
                                  )}
                                </tr>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Espelho de Ponto Individual Pronto para Impressão — FORA do bloco print:hidden */}
              {editingCollaborator && (
                <div className="pt-2">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#DCE8D6] print:hidden">
                    <div>
                      <span className="text-xs font-bold text-[#2D5A27] uppercase block">
                        ESPELHO DE PONTO INDIVIDUAL (MÊS {pontoMonth})
                      </span>
                      <span className="text-[11px] text-[#6E7A68] uppercase block">
                        PRONTO PARA IMPRESSÃO / ARQUIVO DIGITAL
                      </span>
                    </div>
                    <Button
                      type="button"
                      onClick={() => setModalEspelhoPontoOpen(true)}
                      size="sm"
                      className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-xs"
                      title="IMPRIMIR ESPELHO DE PONTO"
                    >
                      <Printer className="h-4 w-4" />
                      <span style={{ color: '#FFFFFF' }}>IMPRIMIR ESPELHO DE PONTO</span>
                    </Button>{' '}
                  </div>
                  <RelatorioPontoConsolidado
                    collaborator={editingCollaborator}
                    entries={pontoEntries}
                    monthStr={pontoMonth}
                    showTopBar={false}
                  />
                </div>
              )}
            </TabsContent>{' '}
          </Tabs>

          <DialogFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 mt-4 pt-3 border-t border-[#EDF4E9] print:hidden">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(false)}
              className="rounded-xl border-[#DCE8D6] text-xs font-bold text-[#4A5545] hover:bg-[#EDF4E9] flex items-center justify-center gap-1.5 uppercase"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>VOLTAR À LISTA</span>
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSaveCollaborator}
              className="rounded-xl bg-[#2070A0] hover:bg-[#185880] text-white text-xs font-bold flex items-center justify-center gap-1.5 uppercase shadow-xs"
            >
              <Save className="h-4 w-4" />
              <span style={{ color: '#FFFFFF' }}>
                {saving
                  ? 'GRAVANDO...'
                  : editingCollaborator
                    ? 'SALVAR FICHA'
                    : 'CADASTRAR COLABORADOR'}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO DE COMISSÕES (SINTÉTICO, ANALÍTICO E GRÁFICOS)           */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioComissaoOpen} onOpenChange={setModalRelatorioComissaoOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
          <DialogHeader className="print:hidden">
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2 uppercase">
              <TrendingUp className="h-5 w-5 text-[#3F6B37]" />
              RELATÓRIO DE COMISSÕES, ATRASOS E RECEBÍVEIS
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              DEMONSTRATIVO CONSOLIDADO E DETALHADO POR CLIENTE DAS VENDAS DA COMPETÊNCIA{' '}
              {commissionCompetence}.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 print:p-0 print:m-0">
            {commissionSummary && <RelatorioComissoesConsolidado summary={commissionSummary} />}
          </div>

          <DialogFooter className="print:hidden">
            <Button
              variant="outline"
              onClick={() => setModalRelatorioComissaoOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO CONSOLIDADO DE FOLHA DE PAGAMENTO (TODOS)                */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioFolhaOpen} onOpenChange={setModalRelatorioFolhaOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
          <DialogHeader className="print:hidden">
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
              FOLHA DE PAGAMENTO CONSOLIDADA — MRT BUSMAR
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              RESUMO CONTÁBIL E DE ENCARGOS DE TODOS OS COLABORADORES PARA O DEPARTAMENTO
              FINANCEIRO.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 print:p-0 print:m-0">
            <RelatorioFolhaConsolidada
              collaborators={collaborators.filter(
                (c) => !c.termination_date || !c.termination_date.trim(),
              )}
              competence={relatorioCompetence}
            />
          </div>

          <DialogFooter className="print:hidden">
            <Button
              variant="outline"
              onClick={() => setModalRelatorioFolhaOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO GERAL DE BANCO DE HORAS E FREQUÊNCIA (TODOS)             */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioPontoGeralOpen} onOpenChange={setModalRelatorioPontoGeralOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
          <DialogHeader className="print:hidden">
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
              RELATÓRIO CONSOLIDADO DE BANCO DE HORAS
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase">
              VISÃO GERAL DE HORAS TRABALHADAS E SALDOS ACUMULADOS DE TODA A EQUIPE MRT BUSMAR.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 print:p-0 print:m-0">
            <RelatorioGeralBancoHoras
              collaborators={collaborators.filter(
                (c) => !c.termination_date || !c.termination_date.trim(),
              )}
              monthStr={relatorioCompetence}
            />
          </div>

          <DialogFooter className="print:hidden">
            <Button
              variant="outline"
              onClick={() => setModalRelatorioPontoGeralOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Bloqueio / Desbloqueio Individual */}
      <Dialog open={blockModalOpen} onOpenChange={setBlockModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-lg max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <div
              className={`h-11 w-11 rounded-2xl flex items-center justify-center mb-2 ${
                blockActionType === 'block'
                  ? 'bg-red-100 text-red-600 border border-red-200'
                  : 'bg-emerald-100 text-emerald-600 border border-emerald-200'
              }`}
            >
              {blockActionType === 'block' ? (
                <UserX className="h-5 w-5" />
              ) : (
                <UserCheck2 className="h-5 w-5" />
              )}
            </div>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              {blockActionType === 'block'
                ? `Bloquear Acesso de ${collaboratorToBlock?.name}`
                : `Desbloquear Acesso de ${collaboratorToBlock?.name}`}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs">
              <p className="font-semibold text-[#22301E]">{collaboratorToBlock?.name}</p>
              <p className="text-[11px] text-[#6E7A68] font-mono">
                {collaboratorToBlock?.email || 'Sem e-mail'}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E]">Motivo (Opcional)</Label>
              <Textarea
                rows={2}
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="rounded-2xl border-[#DCE8D6] text-xs"
                placeholder="Ex.: Suspensão temporária para revisão..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={processingBlock}
              onClick={handleConfirmBlockAction}
              className={`font-semibold text-white ${
                blockActionType === 'block' ? 'bg-[#C76A5A]' : 'bg-[#5B8C51]'
              }`}
            >
              {processingBlock ? 'Processando...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-md max-h-[92vh] overflow-y-auto p-4 sm:p-6">
          {deleteStep === 'confirm' ? (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  EXCLUIR COLABORADOR?
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] pt-2 uppercase">
                  TEM CERTEZA QUE DESEJA REMOVER O COLABORADOR{' '}
                  <strong>"{collaboratorToDelete?.name}"</strong>?
                </DialogDescription>
              </DialogHeader>
              {scanError && (
                <p className="mt-2 text-xs text-red-600 uppercase font-semibold">{scanError}</p>
              )}
              <DialogFooter className="mt-4">
                <Button
                  variant="outline"
                  onClick={() => setDeleteModalOpen(false)}
                  className="uppercase"
                  disabled={scanningReferences || deleting}
                >
                  CANCELAR
                </Button>
                <Button
                  variant="destructive"
                  disabled={scanningReferences || deleting}
                  onClick={handleDelete}
                  className="bg-[#C76A5A] uppercase font-bold"
                >
                  {scanningReferences
                    ? 'VERIFICANDO VÍNCULOS...'
                    : deleting
                      ? 'EXCLUINDO...'
                      : 'SIM, EXCLUIR'}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  MIGRAR VÍNCULOS
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] pt-2 uppercase">
                  <strong>"{collaboratorToDelete?.name}"</strong> POSSUI REGISTROS VINCULADOS.
                  ESCOLHA PARA QUEM ELES SERÃO MIGRADOS ANTES DA EXCLUSÃO.
                </DialogDescription>
              </DialogHeader>

              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-[11px] font-bold uppercase text-[#22301E] mb-1.5">
                    O que está vinculado:
                  </p>
                  <ul className="space-y-1">
                    {deleteReferences.map((ref) => (
                      <li
                        key={`${ref.collection}.${ref.field}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#EDF4E9] bg-[#F7FBF5] px-3 py-1.5 text-xs"
                      >
                        <span className="uppercase text-[#3B4A38]">{ref.label}</span>
                        <span className="font-bold text-[#3F6B37] shrink-0">
                          {ref.count} {ref.count === 1 ? 'registro' : 'registros'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <Label
                    htmlFor="migration-target"
                    className="text-[11px] font-bold uppercase text-[#22301E]"
                  >
                    Migrar para:
                  </Label>
                  <Select
                    value={migrationTargetId}
                    onValueChange={setMigrationTargetId}
                    disabled={deleting}
                  >
                    <SelectTrigger id="migration-target" className="mt-1.5 w-full">
                      <SelectValue placeholder="SELECIONE O COLABORADOR DESTINO" />
                    </SelectTrigger>
                    <SelectContent>
                      {otherCollaboratorsForDelete.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {otherCollaboratorsForDelete.length === 0 && (
                    <p className="mt-2 text-xs text-red-600 font-semibold uppercase">
                      NÃO HÁ OUTRO COLABORADOR CADASTRADO. CADASTRE OUTRO COLABORADOR ANTES DE
                      EXCLUIR ESTE.
                    </p>
                  )}
                </div>

                {scanError && (
                  <p className="text-xs text-red-600 font-semibold uppercase">{scanError}</p>
                )}
              </div>

              <DialogFooter className="mt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setDeleteStep('confirm')
                    setMigrationTargetId('')
                  }}
                  className="uppercase"
                  disabled={deleting}
                >
                  CANCELAR
                </Button>
                <Button
                  variant="destructive"
                  disabled={
                    deleting || !migrationTargetId || otherCollaboratorsForDelete.length === 0
                  }
                  onClick={() => performDelete(deleteReferences)}
                  className="bg-[#C76A5A] uppercase font-bold"
                >
                  {deleting ? deleteProgressMsg || 'EXCLUINDO...' : 'MIGRAR E EXCLUIR'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO / IMPRESSÃO DE LISTA DE COLABORADORES                    */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioListaOpen} onOpenChange={setModalRelatorioListaOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
          <DialogHeader className="print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  RELAÇÃO GERAL DE COLABORADORES
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  QUADRO DE COLABORADORES, CONTATOS, STATUS E MASSA SALARIAL
                </DialogDescription>
              </div>
              <Button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-[0_4px_14px_rgba(91,140,81,0.25)] shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span style={{ color: '#FFFFFF' }}>IMPRIMIR RELATÓRIO</span>
              </Button>
            </div>
          </DialogHeader>

          <div className="py-2 print:p-0 print:m-0">
            <RelatorioColaboradoresLista
              collaborators={collaborators.filter(
                (c) => !c.termination_date || !c.termination_date.trim(),
              )}
            />
          </div>

          <DialogFooter className="print:hidden">
            <Button
              variant="outline"
              onClick={() => setModalRelatorioListaOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              FECHAR
            </Button>
            <Button
              onClick={() => window.print()}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" />
              <span style={{ color: '#FFFFFF' }}>IMPRIMIR AGORA</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: MIGRAR CLIENTES PARA VENDEDOR                                      */}
      {/* ========================================================================= */}
      <Dialog open={migrateClientsModalOpen} onOpenChange={setMigrateClientsModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="pb-3 border-b border-[#EDF4E9]">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#EDF4E9] border border-[#DCE8D6] flex items-center justify-center shrink-0">
                <ArrowRightLeft className="h-5 w-5 text-[#3F6B37]" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E] uppercase">
                  MIGRAR CLIENTES PARA VENDEDOR
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  ORIGEM:{' '}
                  <strong className="text-[#22301E]">
                    {editingCollaborator?.name?.toUpperCase() || 'VENDEDOR ATUAL'}
                  </strong>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Escolha do Vendedor Destino */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] uppercase">
                VENDEDOR DESTINO *
              </Label>
              <Select value={migrationTargetSellerId} onValueChange={setMigrationTargetSellerId}>
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold uppercase">
                  <SelectValue placeholder="SELECIONE O NOVO VENDEDOR..." />
                </SelectTrigger>
                <SelectContent>
                  {filterMigrationEligibleTargets(collaborators)
                    .filter((c) => c.id !== editingCollaborator?.id)
                    .map((s) => (
                      <SelectItem key={s.id} value={s.id} className="text-xs uppercase font-medium">
                        {s.name.toUpperCase()} {s.role ? `— ${s.role.toUpperCase()}` : ''}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {/* Motivo da migração */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-[#22301E] uppercase">
                MOTIVO DA MIGRAÇÃO (HISTÓRICO)
              </Label>
              <Textarea
                rows={2}
                value={migrationReason}
                onChange={(e) => setMigrationReason(e.target.value.toUpperCase())}
                className="rounded-xl border-[#DCE8D6] text-xs uppercase"
                placeholder="EX.: REORGANIZAÇÃO DE CARTEIRA REGIONAL..."
              />
            </div>

            {/* BLOCO DE AUTORIZAÇÃO POR SENHA DE GERÊNCIA OU ADMINISTRADOR */}
            <div className="p-3.5 rounded-2xl bg-[#FFFBEB] border border-[#FCD34D] space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[#92400E] uppercase">
                <UserCheck2 className="h-4 w-4 text-[#D97706]" />
                <span>AUTORIZAÇÃO OBRIGATÓRIA (GERÊNCIA OU ADMINISTRADOR)</span>
              </div>
              <p className="text-[11px] text-[#78350F] uppercase">
                A EFETIVAÇÃO DESTA MIGRAÇÃO EM LOTE EXIGE AUTORIZAÇÃO E CONFIRMAÇÃO POR SENHA DE UM
                USUÁRIO COM CARGO DE GERÊNCIA OU ADMINISTRADOR.
              </p>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-[#22301E] uppercase">
                  USUÁRIO DA GERÊNCIA / ADMINISTRADOR *
                </Label>
                <Select
                  value={batchAuthorizerEmail}
                  onValueChange={(val) => {
                    setBatchAuthorizerEmail(val)
                    setBatchAuthError(null)
                  }}
                >
                  <SelectTrigger className="h-9 rounded-xl border-[#FCD34D] bg-white text-xs font-semibold uppercase">
                    <SelectValue placeholder="SELECIONE QUEM ESTÁ AUTORIZANDO..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {batchAuthorizersList.map((auth) => (
                      <SelectItem
                        key={auth.id}
                        value={auth.email}
                        className="text-xs uppercase font-medium"
                      >
                        {auth.name.toUpperCase()} — {auth.roleTitle.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-[#22301E] uppercase">
                  SENHA DO AUTORIZADOR (GERÊNCIA / ADMINISTRADOR) *
                </Label>
                <Input
                  type="password"
                  value={batchAuthorizerPassword}
                  onChange={(e) => {
                    setBatchAuthorizerPassword(e.target.value)
                    setBatchAuthError(null)
                  }}
                  placeholder="DIGITE A SENHA DE GERÊNCIA OU ADMINISTRADOR..."
                  className="h-9 rounded-xl border-[#FCD34D] bg-white text-xs uppercase"
                />
              </div>

              {batchAuthError && (
                <div className="p-2 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-[11px] font-extrabold text-[#991B1B] uppercase flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
                  <span>{batchAuthError}</span>
                </div>
              )}
            </div>

            {/* Modo de Seleção: Todos ou Selecionados */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#22301E] uppercase">
                  CLIENTES A MIGRAR ({sellerClientsList.length} VINCULADOS)
                </span>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-[#22301E] uppercase">
                    <input
                      type="radio"
                      name="migMode"
                      checked={migrationSelectionMode === 'all'}
                      onChange={() => {
                        setMigrationSelectionMode('all')
                        setSelectedClientIdsForMigration(sellerClientsList.map((c) => c.id))
                      }}
                      className="text-[#3F6B37]"
                    />
                    TODOS
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer text-[#22301E] uppercase">
                    <input
                      type="radio"
                      name="migMode"
                      checked={migrationSelectionMode === 'selected'}
                      onChange={() => setMigrationSelectionMode('selected')}
                      className="text-[#3F6B37]"
                    />
                    SELECIONADOS
                  </label>
                </div>
              </div>

              {migrationSelectionMode === 'selected' && (
                <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#EDF4E9]">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setSelectedClientIdsForMigration(sellerClientsList.map((c) => c.id))
                    }
                    className="h-6 px-2 text-[10.5px] font-bold text-[#3F6B37] border-[#DCE8D6] uppercase"
                  >
                    TODOS
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedClientIdsForMigration([])}
                    className="h-6 px-2 text-[10.5px] font-bold text-gray-600 border-gray-300 uppercase"
                  >
                    NENHUM
                  </Button>
                </div>
              )}

              {/* Lista dos clientes */}
              <div className="border border-[#DCE8D6] rounded-xl divide-y divide-gray-100 max-h-56 overflow-y-auto bg-white p-1">
                {loadingSellerClients ? (
                  <div className="p-4 text-center text-xs text-[#6E7A68] uppercase">
                    CARREGANDO CLIENTES...
                  </div>
                ) : sellerClientsList.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#6E7A68] uppercase">
                    NENHUM CLIENTE VINCULADO A ESTE VENDEDOR.
                  </div>
                ) : (
                  sellerClientsList.map((cli) => {
                    const isSelected =
                      migrationSelectionMode === 'all' ||
                      selectedClientIdsForMigration.includes(cli.id)

                    return (
                      <div
                        key={cli.id}
                        onClick={() => {
                          if (migrationSelectionMode !== 'selected') return
                          setSelectedClientIdsForMigration((prev) =>
                            prev.includes(cli.id)
                              ? prev.filter((id) => id !== cli.id)
                              : [...prev, cli.id],
                          )
                        }}
                        className={`p-2 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                          migrationSelectionMode === 'selected' ? 'cursor-pointer' : ''
                        } ${isSelected ? 'bg-[#F2F7F0]' : 'hover:bg-[#FAFBF9]'}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {migrationSelectionMode === 'selected' && (
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(chk) => {
                                setSelectedClientIdsForMigration((prev) =>
                                  chk ? [...prev, cli.id] : prev.filter((id) => id !== cli.id),
                                )
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          )}
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#22301E] uppercase block truncate">
                              {cli.name || cli.razao_social || 'CLIENTE SEM NOME'}
                            </span>
                            <span className="text-[10px] text-[#6E7A68] uppercase block truncate">
                              {cli.city ? `${cli.city} - ${cli.state || ''}` : cli.cpf_cnpj || ''}
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-[#EDF4E9]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMigrateClientsModalOpen(false)}
              className="rounded-xl border-[#DCE8D6] text-xs font-bold text-[#4A5545] uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={
                migratingClients ||
                !migrationTargetSellerId ||
                (migrationSelectionMode === 'selected' &&
                  selectedClientIdsForMigration.length === 0) ||
                sellerClientsList.length === 0
              }
              onClick={handleConfirmMigrateClients}
              className="rounded-xl bg-[#3F6B37] hover:bg-[#2D5A27] text-white text-xs font-bold uppercase flex items-center justify-center gap-1.5 shadow-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span style={{ color: '#FFFFFF' }}>
                {migratingClients
                  ? 'MIGRANDO...'
                  : `CONFIRMAR MIGRAÇÃO (${
                      migrationSelectionMode === 'all'
                        ? sellerClientsList.length
                        : selectedClientIdsForMigration.length
                    })`}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: COPIAR HORÁRIOS PARA OUTROS COLABORADORES                          */}
      {/* ========================================================================= */}
      <Dialog open={copyScheduleModalOpen} onOpenChange={setCopyScheduleModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="pb-3 border-b border-[#EDF4E9]">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#EDF4E9] border border-[#DCE8D6] flex items-center justify-center shrink-0">
                <Copy className="h-5 w-5 text-[#3F6B37]" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E] uppercase">
                  COPIAR HORÁRIOS PARA OUTROS COLABORADORES
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  ORIGEM:{' '}
                  <strong className="text-[#22301E]">
                    {editingCollaborator?.name
                      ? editingCollaborator.name.toUpperCase()
                      : 'COLABORADOR ATUAL'}
                  </strong>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Opções do que copiar */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-2.5">
              <span className="text-xs font-bold text-[#22301E] uppercase block">
                O QUE DESEJA COPIAR:
              </span>
              <div className="space-y-2">
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <Checkbox
                    checked={copyIncludeSchedule}
                    onCheckedChange={(checked) => setCopyIncludeSchedule(Boolean(checked))}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#22301E] uppercase block">
                      SOMENTE DIAS DE TRABALHO E HORÁRIOS
                    </span>
                    <span className="text-[11px] text-[#6E7A68] uppercase block">
                      GRADE SEMANAL COMPLETA (ENTRADA, SAÍDA E ALMOÇO DE CADA DIA DA SEMANA)
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <Checkbox
                    checked={copyIncludeInactivity}
                    onCheckedChange={(checked) => setCopyIncludeInactivity(Boolean(checked))}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-[#22301E] uppercase block">
                      TAMBÉM TEMPO DE INATIVIDADE
                    </span>
                    <span className="text-[11px] text-[#6E7A68] uppercase block">
                      {inactivityTimeoutMin && Number(inactivityTimeoutMin) > 0
                        ? `TEMPO DE BLOQUEIO DE TELA DE ${inactivityTimeoutMin} MINUTOS`
                        : 'TEMPO PADRÃO DE BLOQUEIO DE TELA (90 MINUTOS)'}
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {/* Cabeçalho da Lista de Colaboradores e Atalhos de Seleção */}
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#22301E] uppercase">
                  SELECIONE OS COLABORADORES DESTINO ({copyTargetCollabIds.length}/
                  {otherCollaboratorsForCopy.length}):
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleSelectAllTargets(true)}
                    className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-[#3F6B37] border-[#DCE8D6] hover:bg-[#EDF4E9] uppercase"
                  >
                    TODOS
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleSelectAllTargets(false)}
                    className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-gray-600 border-gray-300 hover:bg-gray-100 uppercase"
                  >
                    NENHUM
                  </Button>
                </div>
              </div>

              {/* Lista dos demais colaboradores */}
              <div className="border border-[#DCE8D6] rounded-2xl divide-y divide-gray-100 max-h-64 overflow-y-auto bg-white p-1">
                {otherCollaboratorsForCopy.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#6E7A68] uppercase">
                    NENHUM OUTRO COLABORADOR CADASTRADO NO SISTEMA.
                  </div>
                ) : (
                  otherCollaboratorsForCopy.map((target) => {
                    const isSelected = copyTargetCollabIds.includes(target.id)
                    const status = getContractStatus(target.admission_date, target.termination_date)
                    const displayName = formatFirstAndLastName(target.name)

                    return (
                      <div
                        key={target.id}
                        onClick={() => handleToggleTargetCollab(target.id)}
                        className={`p-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#F2F7F0]' : 'hover:bg-[#FAFBF9]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => handleToggleTargetCollab(target.id)}
                            onClick={(e) => e.stopPropagation()}
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#22301E] uppercase block truncate">
                              {displayName}
                            </span>
                            {target.role && (
                              <span className="text-[10px] text-[#6E7A68] uppercase block truncate">
                                {target.role}
                              </span>
                            )}
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg font-semibold text-[10px] border shrink-0 uppercase tracking-wide ${status.className}`}
                          title="STATUS CONTRATUAL"
                        >
                          {status.label}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-[#EDF4E9]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCopyScheduleModalOpen(false)}
              className="rounded-xl border-[#DCE8D6] text-xs font-bold text-[#4A5545] hover:bg-[#EDF4E9] uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={
                copyingSchedule ||
                copyTargetCollabIds.length === 0 ||
                (!copyIncludeSchedule && !copyIncludeInactivity)
              }
              onClick={handleExecuteCopySchedule}
              className="rounded-xl bg-[#3F6B37] hover:bg-[#2D5A27] text-white text-xs font-bold uppercase flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Copy className="h-4 w-4" />
              <span style={{ color: '#FFFFFF' }}>
                {copyingSchedule ? 'COPIANDO...' : `COPIAR (${copyTargetCollabIds.length})`}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: IMPRESSÃO DA FICHA COMPLETA DO COLABORADOR                        */}
      {/* ========================================================================= */}
      <Dialog open={modalFichaImpressaoOpen} onOpenChange={setModalFichaImpressaoOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
          <DialogHeader className="print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  IMPRESSÃO DA FICHA DO COLABORADOR
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  RELATÓRIO COMPLETO COM DADOS CADASTRAIS, REMUNERAÇÃO, CLT, GRADE E PONTO
                </DialogDescription>
              </div>
              <Button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-[0_4px_14px_rgba(91,140,81,0.25)] shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span style={{ color: '#FFFFFF' }}>IMPRIMIR FICHA</span>
              </Button>
            </div>
          </DialogHeader>

          <div className="py-2">
            {editingCollaborator && (
              <FichaColaboradorImpressao
                collaborator={editingCollaborator}
                payrollCalculation={calculatedPayroll}
                commissionSummary={commissionSummary}
                pontoEntries={pontoEntries}
                documents={collaboratorDocuments}
              />
            )}
          </div>

          <DialogFooter className="print:hidden">
            <Button
              variant="outline"
              onClick={() => setModalFichaImpressaoOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              FECHAR
            </Button>
            <Button
              onClick={() => window.print()}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" />
              <span style={{ color: '#FFFFFF' }}>IMPRIMIR AGORA</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: IMPRESSÃO DO ESPELHO DE PONTO INDIVIDUAL (A4 LIMPO)                 */}
      {/* ========================================================================= */}
      <Dialog open={modalEspelhoPontoOpen} onOpenChange={setModalEspelhoPontoOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
          <DialogHeader className="print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
                  ESPELHO DE PONTO INDIVIDUAL (MÊS {pontoMonth})
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  FOLHA DE FREQUÊNCIA INDIVIDUAL (CLT) — {editingCollaborator?.name?.toUpperCase()}
                </DialogDescription>
              </div>
              <Button
                type="button"
                onClick={() => window.print()}
                className="h-10 px-4 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-[0_4px_14px_rgba(91,140,81,0.25)] shrink-0"
              >
                <Printer className="h-4 w-4" />
                <span style={{ color: '#FFFFFF' }}>IMPRIMIR AGORA</span>
              </Button>
            </div>
          </DialogHeader>

          <div className="py-2 print:p-0 print:m-0">
            {editingCollaborator && (
              <RelatorioPontoConsolidado
                collaborator={editingCollaborator}
                entries={pontoEntries}
                monthStr={pontoMonth}
                showTopBar={false}
              />
            )}
          </div>

          <DialogFooter className="print:hidden">
            <Button
              variant="outline"
              onClick={() => setModalEspelhoPontoOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase"
            >
              FECHAR
            </Button>
            <Button
              onClick={() => window.print()}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-bold uppercase flex items-center gap-1.5"
            >
              <Printer className="h-4 w-4" />
              <span>IMPRIMIR AGORA</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
