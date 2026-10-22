import { useState, useEffect } from 'react'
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
  AlertTriangle,
  Briefcase,
  DollarSign,
  Coffee,
  CheckCircle2,
  TrendingUp,
  RotateCw,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
  type CollaboratorModel,
  type WeekScheduleByDay,
  type DayScheduleConfig,
} from '@/services/sellers'
import { getDepartments, type DepartmentModel } from '@/services/departments'
import {
  setCollaboratorPassword,
  generateRandomPassword,
  sendCollaboratorPasswordResetEmail,
  getCollaboratorAuthInfo,
  type CollaboratorAuthInfo,
} from '@/services/sellerAccounts'
import { buildPasswordResetWhatsAppUrl } from '@/services/authAttempts'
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
  type CollaboratorDocumentModel,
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
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0].toUpperCase()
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

  // ================= ABA 1: DADOS DO COLABORADOR =================
  const [name, setName] = useState('')
  const [department, setDepartment] = useState('')
  const [role, setRole] = useState('')
  const [cpf, setCpf] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [address, setAddress] = useState('')
  const [ctpsNumber, setCtpsNumber] = useState('')
  const [admissionDate, setAdmissionDate] = useState('')
  const [terminationDate, setTerminationDate] = useState('')
  const [categoryName, setCategoryName] = useState('')
  const [weeklyHours, setWeeklyHours] = useState<number | string>(44)
  const [monthlyHours, setMonthlyHours] = useState<number | string>(220)
  const [weeklyOffDays, setWeeklyOffDays] = useState<number[]>([0]) // [0] = domingo padrão
  const [notes, setNotes] = useState('')
  const [commissionRate, setCommissionRate] = useState<number | string>('')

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
  const [calculatedPayroll, setCalculatedPayroll] = useState<PayrollCalculationResult | null>(null)
  const [savingPayroll, setSavingPayroll] = useState(false)

  // ================= ABA 3: CREDENCIAIS E SENHA =================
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
  // Horário por dia da semana individual (Melhoria requerida pelo usuário)
  const [useIndividualSchedule, setUseIndividualSchedule] = useState(true)
  const [scheduleByDay, setScheduleByDay] = useState<WeekScheduleByDay>({
    '0': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' }, // Dom (folga padrão)
    '1': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' }, // Seg
    '2': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' }, // Ter
    '3': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' }, // Qua
    '4': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' }, // Qui
    '5': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' }, // Sex
    '6': { active: false, start: '', end: '', lunch_start: '', lunch_end: '' }, // Sáb
  })
  const [lunchStart, setLunchStart] = useState('12:00')
  const [lunchEnd, setLunchEnd] = useState('13:00')

  // ================= ABA 5: CARTÃO DE PONTO =================
  const [pontoMonth, setPontoMonth] = useState('2025-05')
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

  // Erros de validação
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modais de Relatórios Consolidados
  const [modalRelatorioFolhaOpen, setModalRelatorioFolhaOpen] = useState(false)
  const [modalRelatorioPontoGeralOpen, setModalRelatorioPontoGeralOpen] = useState(false)
  const [modalRelatorioListaOpen, setModalRelatorioListaOpen] = useState(false)
  const [modalFichaImpressaoOpen, setModalFichaImpressaoOpen] = useState(false)
  const [collaboratorDocuments, setCollaboratorDocuments] = useState<CollaboratorDocumentModel[]>(
    [],
  )
  const [relatorioCompetence, setRelatorioCompetence] = useState('2025-05')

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

  // Modal de Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [collaboratorToDelete, setCollaboratorToDelete] = useState<CollaboratorModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Modal de Bloqueio / Desbloqueio Individual
  const [blockModalOpen, setBlockModalOpen] = useState(false)
  const [collaboratorToBlock, setCollaboratorToBlock] = useState<CollaboratorModel | null>(null)
  const [blockActionType, setBlockActionType] = useState<'block' | 'unblock'>('block')
  const [blockReason, setBlockReason] = useState('')
  const [processingBlock, setProcessingBlock] = useState(false)
  const [collabAuditHistory, setCollabAuditHistory] = useState<CollaboratorLockHistoryModel[]>([])
  const [loadingAuditHistory, setLoadingAuditHistory] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const [collabsData, deptsData] = await Promise.all([
        getCollaborators(query),
        getDepartments(),
      ])
      setCollaborators(collabsData)
      setDepartments(deptsData)

      // Background auth
      const statusEntries: Record<string, CollaboratorAuthInfo> = {}
      for (const c of collabsData) {
        if (c.email) {
          try {
            const info = await getCollaboratorAuthInfo(c)
            statusEntries[c.id] = info
          } catch {
            /* ignore */
          }
        }
      }
      setAuthStatusMap(statusEntries)
    } catch {
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível buscar a lista de colaboradores ou departamentos.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  // Recalcula holerite automaticamente ao mudar parâmetros
  useEffect(() => {
    const calc = calculateFullPayroll({
      agreedSalary: Number(agreedSalary) || 0,
      weeklyHours: Number(weeklyHours) || 44,
      monthlyHours: Number(monthlyHours) || 220,
      absenceDays: Number(absenceDays) || 0,
      delayHours: Number(delayHours) || 0,
      overtimeHours50: Number(overtimeHours50) || 0,
      overtimeHours100: Number(overtimeHours100) || 0,
      insalubridadeGrau,
      otherEarnings: Number(otherEarnings) || 0,
      otherDiscounts: Number(otherDiscounts) || 0,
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
  ])

  // Carrega pontos e horas extras do colaborador ao selecionar competência ou abrir aba
  const loadPontoData = async (collabId: string, month: string) => {
    try {
      setLoadingPonto(true)
      const [entries, requests] = await Promise.all([
        getTimeTrackingEntries({
          sellerId: collabId,
          startDate: `${month}-01`,
          endDate: `${month}-31`,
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
  }, [editingCollaborator, pontoMonth, commissionCompetence, activeTab])

  // Manipulação de Categorias Profissionais: preenche horas semanais e mensais automaticamente
  const handleSelectCategory = (catIdOrName: string) => {
    const found = DEFAULT_PROFESSIONAL_CATEGORIES.find(
      (c) => c.id === catIdOrName || c.name === catIdOrName,
    )
    if (found) {
      setCategoryName(found.name)
      setWeeklyHours(found.weeklyHours)
      setMonthlyHours(found.monthlyHours)
      if (found.defaultInsalubridade && insalubridadeGrau === 'nenhum') {
        setInsalubridadeGrau(found.defaultInsalubridade)
      }
    } else {
      setCategoryName(catIdOrName)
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
    setAddress('')
    setCtpsNumber('')
    setAdmissionDate('')
    setTerminationDate('')
    setCategoryName('Metalúrgico (44h semanais / 220h mensais)')
    setWeeklyHours(44)
    setMonthlyHours(220)
    setWeeklyOffDays([0])
    setCommissionRate('')
    setCommissionPctInput('')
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
      '1': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' },
      '2': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' },
      '3': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' },
      '4': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' },
      '5': { active: true, start: '07:00', end: '17:00', lunch_start: '12:00', lunch_end: '13:00' },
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
    setAddress(collab.address || '')
    setCtpsNumber(collab.ctps_number || '')
    setAdmissionDate(collab.admission_date ? collab.admission_date.substring(0, 10) : '')
    setTerminationDate(collab.termination_date ? collab.termination_date.substring(0, 10) : '')
    setCategoryName(collab.category_name || 'Metalúrgico (44h semanais / 220h mensais)')
    setWeeklyHours(collab.weekly_hours ?? 44)
    setMonthlyHours(collab.monthly_hours ?? 220)
    let parsedOffDays = [0]
    if (collab.weekly_off_days) {
      try {
        const arr = JSON.parse(collab.weekly_off_days)
        if (Array.isArray(arr)) parsedOffDays = arr.map(Number)
      } catch {
        parsedOffDays = [0]
      }
    }
    setWeeklyOffDays(parsedOffDays)
    const effectiveCommission = collab.commission_pct ?? collab.commission_rate ?? ''
    setCommissionRate(effectiveCommission)
    setCommissionPctInput(effectiveCommission)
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
  const validateForm = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do colaborador é obrigatório.'
    }
    if (!role.trim()) {
      errs.role = 'Cargo / Função é obrigatório.'
    }
    if (!cpf.trim()) {
      errs.cpf = 'CPF é obrigatório.'
    }

    if (!editingCollaborator) {
      if (!email.trim()) {
        errs.email = 'E-mail é obrigatório para criar a conta de login do colaborador.'
      } else if (!/\S+@\S+\.\S+/.test(email.trim())) {
        errs.email = 'Formato de e-mail inválido.'
      }

      if (!initialPassword || initialPassword.length < 8) {
        errs.initialPassword = 'A senha de login deve ter no mínimo 8 caracteres.'
      }
    } else if (email.trim() && !/\S+@\S+\.\S+/.test(email.trim())) {
      errs.email = 'Formato de e-mail inválido.'
    }

    setFormErrors(errs)
    return Object.keys(errs).length === 0
  }

  // Salva ficha completa do colaborador
  const handleSaveCollaborator = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!validateForm()) {
      setActiveTab('dados')
      toast({
        title: 'Campos obrigatórios pendentes',
        description: 'Por favor preencha Nome, Cargo/Função e CPF na aba Dados do Colaborador.',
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
      address: address.trim(),
      ctps_number: ctpsNumber.trim(),
      admission_date: admissionDate || undefined,
      termination_date: terminationDate || undefined,
      category_name: categoryName.trim(),
      weekly_hours: Number(weeklyHours) || 44,
      monthly_hours: Number(monthlyHours) || 220,
      weekly_off_days: JSON.stringify(offDaysFromSchedule),
      commission_rate: commissionRate === '' ? 0 : Number(commissionRate),
      commission_pct: commissionRate === '' ? 0 : Number(commissionRate),
      email: email.trim(),
      notes: notes.trim(),

      // Salário e holerite
      agreed_salary: agreedSalary === '' ? 0 : Number(agreedSalary),
      insalubridade_grau: insalubridadeGrau,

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
      if (editingCollaborator) {
        await updateCollaborator(editingCollaborator.id, payload)
        toast({
          title: 'Ficha do colaborador salva',
          description: `Os tópicos de ${payload.name} foram atualizados com sucesso.`,
        })
      } else {
        const created = await createCollaborator(payload)
        if (payload.email && initialPassword) {
          try {
            await setCollaboratorPassword({
              sellerId: created.id,
              email: payload.email,
              name: payload.name,
              newPassword: initialPassword,
            })
            toast({
              title: 'Colaborador cadastrado com login!',
              description: `${payload.name} foi criado com acesso pelo e-mail ${payload.email}.`,
            })
          } catch (pwdErr: any) {
            console.warn('Erro ao criar credencial:', pwdErr)
          }
        }
      }
      setSheetOpen(false)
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
        calculation_details: calculatedPayroll,
      })

      toast({
        title: 'Holerite gravado com sucesso!',
        description: `Competência ${holeriteCompetence} fechada e registrada para ${editingCollaborator.name}.`,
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
      await setCollaboratorPassword({
        sellerId: editingCollaborator.id,
        email: targetEmail,
        name: editingCollaborator.name,
        newPassword: credNewPassword,
      })
      toast({
        title: 'Senha atualizada!',
        description: `Nova senha definida para ${editingCollaborator.name}.`,
      })
      setCredNewPassword('')
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao definir senha',
        description: err?.message || 'Falha ao atualizar senha.',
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
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!collaboratorToDelete) return
    setDeleting(true)
    try {
      await deleteCollaborator(collaboratorToDelete.id)
      toast({
        title: 'Colaborador excluído',
        description: `${collaboratorToDelete.name} foi removido com sucesso.`,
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
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Barra de Ações Superior do Módulo de Colaboradores & RH */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {/* Botão de Impressão da Relação Geral de Colaboradores */}
          <Button
            variant="outline"
            onClick={() => setModalRelatorioListaOpen(true)}
            className="h-10 sm:h-11 px-3.5 rounded-xl border-[#BCD4B4] bg-[#EDF4E9] text-[#2D5A27] hover:bg-[#DCE8D6] text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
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
                className="h-10 sm:h-11 px-3.5 rounded-xl border-[#BCD4B4] bg-[#EDF4E9] text-[#2D5A27] hover:bg-[#DCE8D6] text-xs font-bold flex items-center gap-1.5 uppercase"
                title="APURAÇÃO E RELATÓRIO DE COMISSÕES DE VENDAS"
              >
                <TrendingUp className="h-4 w-4" />
                <span>COMISSÕES</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setModalRelatorioFolhaOpen(true)}
                className="h-10 sm:h-11 px-3.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold flex items-center gap-1.5 uppercase"
                title="RELATÓRIO CONSOLIDADO DE FOLHA DE PAGAMENTO"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>FOLHA GERAL</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setModalRelatorioPontoGeralOpen(true)}
                className="h-10 sm:h-11 px-3.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold flex items-center gap-1.5 uppercase"
                title="RELATÓRIO CONSOLIDADO DE BANCO DE HORAS DE TODA A EQUIPE"
              >
                <Clock className="h-4 w-4" />
                <span>BANCO DE HORAS GERAL</span>
              </Button>
            </>
          )}
        </div>

        {canAdd && (
          <Button
            onClick={openCreateModal}
            className="h-10 sm:h-11 px-5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 uppercase ml-auto"
          >
            <Plus className="h-4 w-4" />
            NOVO COLABORADOR
          </Button>
        )}
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar colaborador por nome, cargo, departamento, CPF, CTPS ou e-mail..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-none shadow-none focus-visible:ring-0 text-xs sm:text-sm h-9 p-0 bg-transparent"
        />
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSearch('')}
            className="text-xs text-[#6E7A68] hover:text-[#22301E] h-7 px-2"
          >
            Limpar
          </Button>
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
              className="h-10 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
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
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EDF4E9]">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-serif italic font-bold text-lg border border-[#8FB887]/40 shrink-0">
                        {collab.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-[#22301E] truncate uppercase">
                          {formatFirstAndLastName(collab.name)}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#3F6B37] font-semibold text-[10px] border border-[#8FB887]/30 uppercase">
                            <Building2 className="h-2.5 w-2.5" />
                            {deptName}
                          </span>
                          {collab.role && (
                            <span className="text-[11px] text-[#6E7A68] truncate font-medium uppercase">
                              · {collab.role}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                      {(() => {
                        const status = getContractStatus(
                          collab.admission_date,
                          collab.termination_date,
                        )
                        return (
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-lg font-semibold text-[11px] border shrink-0 uppercase tracking-wide ${status.className}`}
                            title="STATUS CONTRATUAL"
                          >
                            {status.label}
                          </span>
                        )
                      })()}

                      {collab.agreed_salary !== undefined &&
                        collab.agreed_salary !== null &&
                        collab.agreed_salary > 0 && (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F2F7F0] text-[#3F6B37] font-semibold text-[11px] border border-[#8FB887]/30 shrink-0 font-mono"
                            title="SALÁRIO ACORDADO"
                          >
                            {formatCurrencyBRL(collab.agreed_salary)}
                          </span>
                        )}
                    </div>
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
                    <div className="flex items-center justify-between text-[#22301E]">
                      <span className="text-[#6E7A68] uppercase font-semibold">CATEGORIA:</span>
                      <strong className="truncate max-w-[180px] uppercase">
                        {collab.category_name || 'METALÚRGICO CLT'}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between text-[#22301E]">
                      <span className="text-[#6E7A68] uppercase font-semibold">JORNADA:</span>
                      <span className="font-mono uppercase">
                        {collab.weekly_hours || 44}H/SEM · {collab.monthly_hours || 220}H/MÊS
                      </span>
                    </div>
                    {collab.insalubridade_grau && collab.insalubridade_grau !== 'nenhum' && (
                      <div className="flex items-center justify-between text-[#22301E]">
                        <span className="text-[#6E7A68] uppercase font-semibold">
                          INSALUBRIDADE:
                        </span>
                        <span className="font-semibold text-amber-700 uppercase">
                          {INSALUBRIDADE_LABELS[collab.insalubridade_grau]?.split('—')[1] ||
                            collab.insalubridade_grau}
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
                        openEditModal(collab, 'credenciais')
                      }}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100"
                      title="CREDENCIAIS E SENHA DE ACESSO"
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
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-4xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="pb-3 border-b border-[#EDF4E9]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="min-w-0">
                <DialogTitle className="font-serif italic text-xl sm:text-2xl text-[#22301E] truncate uppercase">
                  {editingCollaborator ? editingCollaborator.name : 'NOVO COLABORADOR'}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  {editingCollaborator?.role || 'FICHA DO COLABORADOR · RECURSOS HUMANOS & DP'}
                </DialogDescription>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {editingCollaborator && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setModalFichaImpressaoOpen(true)}
                    className="h-9 px-3 rounded-xl border-[#BCD4B4] bg-[#EDF4E9] text-[#2D5A27] hover:bg-[#DCE8D6] text-xs font-bold flex items-center gap-1.5 uppercase shadow-xs"
                    title="IMPRIMIR FICHA COMPLETA DO COLABORADOR"
                  >
                    <Printer className="h-4 w-4" />
                    <span>IMPRIMIR FICHA</span>
                  </Button>
                )}
                {editingCollaborator &&
                  (() => {
                    const status = getContractStatus(
                      editingCollaborator.admission_date,
                      editingCollaborator.termination_date,
                    )
                    return (
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border uppercase tracking-wide ${status.className}`}
                        title="STATUS CONTRATUAL"
                      >
                        {status.label}
                      </span>
                    )
                  })()}
                {editingCollaborator && (
                  <span className="hidden sm:inline-block px-3 py-1 bg-[#EDF4E9] text-[#3F6B37] rounded-full text-xs font-semibold uppercase">
                    {editingCollaborator.role || 'COLABORADOR'}
                  </span>
                )}
              </div>
            </div>
          </DialogHeader>

          {/* Abas Clicáveis dentro da Ficha do Colaborador com suporte a scroll horizontal e sem truncamento */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full mt-3">
            <div className="overflow-x-auto pb-1 scrollbar-thin">
              <TabsList className="inline-flex min-w-full sm:grid sm:grid-cols-6 h-auto p-1 bg-[#F2F6F0] rounded-2xl gap-1">
                <TabsTrigger
                  value="dados"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-white data-[state=active]:text-[#22301E] data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3"
                >
                  1. DADOS
                </TabsTrigger>
                <TabsTrigger
                  value="comissao"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-[#3F6B37] data-[state=active]:text-white data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3"
                >
                  <TrendingUp className="h-3.5 w-3.5 mr-1 inline" />
                  2. COMISSÃO
                </TabsTrigger>
                <TabsTrigger
                  value="holerite"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-white data-[state=active]:text-[#22301E] data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3"
                >
                  3. HOLERITE
                </TabsTrigger>
                <TabsTrigger
                  value="credenciais"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-white data-[state=active]:text-[#22301E] data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3"
                >
                  4. CREDENCIAIS
                </TabsTrigger>
                <TabsTrigger
                  value="horarios"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-white data-[state=active]:text-[#22301E] data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3"
                >
                  5. HORÁRIOS
                </TabsTrigger>
                <TabsTrigger
                  value="ponto"
                  className="rounded-xl text-xs py-2 data-[state=active]:bg-white data-[state=active]:text-[#22301E] data-[state=active]:shadow-xs font-bold uppercase whitespace-nowrap px-3"
                >
                  6. CARTÃO PONTO
                </TabsTrigger>
              </TabsList>
            </div>

            {/* =================================================================== */}
            {/* ABA 1: DADOS DO COLABORADOR (Nome, Cargo, CPF obrigatórios e outros) */}
            {/* =================================================================== */}
            <TabsContent value="dados" className="space-y-4 py-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="abaCollabName" className="text-xs font-semibold text-[#22301E]">
                    Nome Completo *
                  </Label>
                  <Input
                    id="abaCollabName"
                    type="text"
                    placeholder="Ex.: Carlos Eduardo Silveira"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={`h-10 rounded-xl border-[#DCE8D6] ${
                      formErrors.name ? 'border-red-500' : ''
                    }`}
                  />
                  {formErrors.name && <p className="text-[11px] text-red-600">{formErrors.name}</p>}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="abaCollabRole" className="text-xs font-semibold text-[#22301E]">
                    Cargo / Função *
                  </Label>
                  <Input
                    id="abaCollabRole"
                    type="text"
                    placeholder="Ex.: Operador de Dobradeira CNC / Vendedor Industrial"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className={`h-10 rounded-xl border-[#DCE8D6] ${
                      formErrors.role ? 'border-red-500' : ''
                    }`}
                  />
                  {formErrors.role && <p className="text-[11px] text-red-600">{formErrors.role}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="abaCollabDept" className="text-xs font-semibold text-[#22301E]">
                    Departamento
                  </Label>
                  <Select value={department} onValueChange={setDepartment}>
                    <SelectTrigger id="abaCollabDept" className="h-10 rounded-xl border-[#DCE8D6]">
                      <SelectValue placeholder="Selecione o Depto..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      {departments.map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="abaCollabCpf" className="text-xs font-semibold text-[#22301E]">
                    CPF *
                  </Label>
                  <Input
                    id="abaCollabCpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={(e) => setCpf(formatCpf(e.target.value))}
                    className={`h-10 rounded-xl border-[#DCE8D6] ${
                      formErrors.cpf ? 'border-red-500' : ''
                    }`}
                  />
                  {formErrors.cpf && <p className="text-[11px] text-red-600">{formErrors.cpf}</p>}
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabBirthDate"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Data Aniversário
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
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Tel / WhatsApp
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
                  <Label htmlFor="abaCollabPhone" className="text-xs font-semibold text-[#22301E]">
                    Telefone Fixo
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

              <div className="space-y-1">
                <Label htmlFor="abaCollabAddress" className="text-xs font-semibold text-[#22301E]">
                  Endereço Residencial Completo
                </Label>
                <Input
                  id="abaCollabAddress"
                  type="text"
                  placeholder="Rua, número, complemento, bairro, cidade - UF, CEP"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="abaCollabCtps" className="text-xs font-semibold text-[#22301E]">
                    Nº Carteira de Trabalho (CTPS)
                  </Label>
                  <Input
                    id="abaCollabCtps"
                    type="text"
                    placeholder="Nº / Série / eSocial"
                    value={ctpsNumber}
                    onChange={(e) => setCtpsNumber(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="abaCollabAdmission"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Data Admissão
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
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    Data Desligamento (Opcional)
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
                  <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-[#5B8C51]" />
                    Categoria Profissional & Carga Horária
                  </span>
                  <span className="text-[10px] text-[#5B8C51] font-semibold bg-[#EDF4E9] px-2 py-0.5 rounded-full">
                    Deriva Horas Automático
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1 sm:col-span-1">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Selecionar Categoria
                    </Label>
                    <Select value={categoryName} onValueChange={handleSelectCategory}>
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white">
                        <SelectValue placeholder="Escolha a categoria..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                        {DEFAULT_PROFESSIONAL_CATEGORIES.map((cat) => (
                          <SelectItem key={cat.id} value={cat.name}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaWeeklyHours"
                      className="text-xs font-semibold text-[#22301E]"
                    >
                      Horas Semanais (da Categoria)
                    </Label>
                    <Input
                      id="abaWeeklyHours"
                      type="number"
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaMonthlyHours"
                      className="text-xs font-semibold text-[#22301E]"
                    >
                      Horas Mensais (da Categoria)
                    </Label>
                    <Input
                      id="abaMonthlyHours"
                      type="number"
                      value={monthlyHours}
                      onChange={(e) => setMonthlyHours(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-3">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="abaCommissionRateQuick"
                        className="text-xs font-semibold text-[#22301E]"
                      >
                        % de Comissão Padrão sobre Vendas
                      </Label>
                      <button
                        type="button"
                        onClick={() => setActiveTab('comissao')}
                        className="text-[11px] font-semibold text-[#3F6B37] hover:underline flex items-center gap-1"
                      >
                        <TrendingUp className="h-3 w-3" />
                        Ver Apuração Completa na aba "Comissão"
                      </button>
                    </div>
                    <div className="relative max-w-xs">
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
                </div>

                {/* Folgas semanais sincronizadas com a grade semanal */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Dias de Trabalho & Folgas da Semana
                    </Label>
                    <button
                      type="button"
                      onClick={() => setActiveTab('horarios')}
                      className="text-[11px] font-semibold text-[#3F6B37] hover:underline flex items-center gap-1"
                    >
                      <Clock className="h-3 w-3" />
                      Editar Grade Completa na aba "Horários"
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
                        >
                          {d.label} {isActive ? '(Trabalho)' : '(Folga)'}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[10.5px] text-[#6E7A68]">
                    Clique em qualquer dia para alternar entre Trabalho e Folga. Os horários
                    detalhados de cada dia ficam na aba "Horários".
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="abaCollabNotes" className="text-xs font-semibold text-[#22301E]">
                  Observações / Ramal
                </Label>
                <Textarea
                  id="abaCollabNotes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-xl border-[#DCE8D6]"
                  placeholder="Anotações internas sobre o colaborador..."
                />
              </div>
            </TabsContent>

            {/* =================================================================== */}
            {/* ABA 2: COMISSÃO (Percentual, Apuração sobre vendas, Atrasos, etc)  */}
            {/* =================================================================== */}
            <TabsContent value="comissao" className="space-y-4 py-3">
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE8D6]">
                  <div>
                    <h3 className="text-sm font-bold text-[#22301E] flex items-center gap-1.5">
                      <TrendingUp className="h-4 w-4 text-[#5B8C51]" />
                      Apuração de Comissões sobre Vendas & Recebimentos
                    </h3>
                    <p className="text-[11px] text-[#6E7A68]">
                      A comissão incide sobre as vendas do mês. Se houver débito em atraso no Contas
                      a Receber, a comissão é descontada preventivamente e retorna automaticamente
                      assim que o cliente quitar.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={sweepingCommissions}
                      onClick={handleSweepAndRelease}
                      className="h-9 px-3 rounded-xl border-[#DCE8D6] text-xs font-semibold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center gap-1.5"
                      title="Fazer varredura no Contas a Receber e liberar comissões de clientes que já pagaram"
                    >
                      <RotateCw
                        className={`h-3.5 w-3.5 ${sweepingCommissions ? 'animate-spin' : ''}`}
                      />
                      <span>{sweepingCommissions ? 'Verificando...' : 'Varredura de Atrasos'}</span>
                    </Button>

                    {commissionSummary && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setModalRelatorioComissaoOpen(true)}
                        className="h-9 px-3.5 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span>Relatório & Gráficos</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Parâmetros de Configuração da Comissão */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label
                      htmlFor="abaCommissionPctInput"
                      className="text-xs font-semibold text-[#22301E]"
                    >
                      Percentual de Comissão (%) *
                    </Label>
                    <div className="relative">
                      <Input
                        id="abaCommissionPctInput"
                        type="number"
                        step="0.01"
                        min={0}
                        max={100}
                        placeholder="Ex: 2.5"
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
                    <p className="text-[10.5px] text-[#6E7A68]">
                      Percentual aplicado automaticamente sobre as vendas do colaborador.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="abaCommissionCompInput"
                      className="text-xs font-semibold text-[#22301E]"
                    >
                      Competência de Apuração
                    </Label>
                    <Input
                      id="abaCommissionCompInput"
                      type="month"
                      value={commissionCompetence}
                      onChange={(e) => setCommissionCompetence(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-semibold"
                    />
                    <p className="text-[10.5px] text-[#6E7A68]">
                      Mês de referência das Ordens de Serviço faturadas.
                    </p>
                  </div>

                  <div className="flex items-end">
                    <Button
                      type="button"
                      disabled={loadingCommission}
                      onClick={() => handleCalculateCommissions()}
                      className="w-full h-10 rounded-xl bg-[#2D5A27] hover:bg-[#22301E] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs"
                    >
                      <RotateCw
                        className={`h-3.5 w-3.5 ${loadingCommission ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {loadingCommission ? 'Apurando Vendas...' : 'Calcular Comissão do Mês'}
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
                        <span>{savingCommissionRecord ? 'Salvando...' : 'Gravar Fechamento'}</span>
                      </Button>
                    </div>

                    {/* Tabela de Vendas / Clientes da Competência */}
                    <div className="border border-[#DCE8D6] rounded-2xl overflow-hidden bg-white">
                      <div className="p-3 bg-[#F7FAF5] border-b border-[#DCE8D6] flex items-center justify-between">
                        <span className="text-xs font-bold text-[#22301E]">
                          Vendas Apuradas da Competência ({commissionSummary.items.length})
                        </span>
                        <span className="text-[11px] text-[#6E7A68]">
                          Varredura automática de inadimplência ativa
                        </span>
                      </div>

                      <div className="overflow-x-auto max-h-64">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-gray-200 bg-gray-50 text-[10px] uppercase font-bold text-gray-700">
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
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-[#22301E]">
                      Parâmetros Salariais & Competência
                    </h3>
                    <p className="text-[11px] text-[#6E7A68]">
                      Cálculos em conformidade com o sistema governamental brasileiro (INSS
                      progressivo 2025, IRRF e FGTS 8%).
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor="compInput"
                      className="text-xs font-semibold text-[#22301E] shrink-0"
                    >
                      Competência:
                    </Label>
                    <Input
                      id="compInput"
                      type="month"
                      value={holeriteCompetence}
                      onChange={(e) => setHoleriteCompetence(e.target.value)}
                      className="h-9 w-36 rounded-xl border-[#DCE8D6] bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="agreedSal" className="text-xs font-semibold text-[#22301E]">
                      Salário Acordado (R$)
                    </Label>
                    <Input
                      id="agreedSal"
                      type="number"
                      step="0.01"
                      placeholder="Ex: 3000.00"
                      value={agreedSalary}
                      onChange={(e) => setAgreedSalary(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono font-semibold"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Adicional de Insalubridade
                    </Label>
                    <Select
                      value={insalubridadeGrau}
                      onValueChange={(v) => setInsalubridadeGrau(v as InsalubridadeGrau)}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                        <SelectItem value="nenhum">Nenhum adicional (0%)</SelectItem>
                        <SelectItem value="minimo">Grau Mínimo — 10% (R$ 151,80)</SelectItem>
                        <SelectItem value="medio">Grau Médio — 20% (R$ 303,60)</SelectItem>
                        <SelectItem value="maximo">Grau Máximo — 40% (R$ 607,20)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-[#22301E]">
                        Carga Horária Derivada
                      </Label>
                      <button
                        type="button"
                        onClick={() => setActiveTab('horarios')}
                        className="text-[10.5px] font-semibold text-[#3F6B37] hover:underline flex items-center gap-1"
                      >
                        <Clock className="h-3 w-3" />
                        Ver Grade Semanal
                      </button>
                    </div>
                    <div className="h-10 rounded-xl border border-[#DCE8D6] bg-white px-3 flex items-center justify-between text-xs font-mono text-[#22301E]">
                      <span>
                        {weeklyHours}h semanais / {monthlyHours}h mês
                      </span>
                      <span className="text-[10px] text-gray-500 font-sans">
                        (Grade: {totalWeeklyHoursFromSchedule}h/sem)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Campos adicionais: Faltas, Atrasos e Horas Extras */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label htmlFor="faltasInput" className="text-xs font-semibold text-[#22301E]">
                      Faltas (Dias)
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
                    <Label htmlFor="atrasosInput" className="text-xs font-semibold text-[#22301E]">
                      Atrasos (Horas)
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
                    <Label htmlFor="he50Input" className="text-xs font-semibold text-[#22301E]">
                      H. Extras 50% (Horas)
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
                    <Label htmlFor="he100Input" className="text-xs font-semibold text-[#22301E]">
                      H. Extras 100% (Horas)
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

                {/* Botão de Fechar e Salvar Holerite no Histórico */}
                {editingCollaborator && (
                  <div className="flex items-center justify-end pt-2">
                    <Button
                      type="button"
                      disabled={savingPayroll}
                      onClick={handleSavePayrollToDb}
                      className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        {savingPayroll
                          ? 'Gravando Fechamento...'
                          : 'Gravar Holerite desta Competência'}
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
            {/* ABA 3: CREDENCIAIS E SENHA DO SISTEMA                               */}
            {/* =================================================================== */}
            <TabsContent value="credenciais" className="space-y-4 py-3">
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#5B8C51]" />
                    <span className="text-xs font-bold text-[#22301E]">
                      Credenciais de Acesso Individual
                    </span>
                  </div>
                  <span className="text-[10px] uppercase font-bold text-[#5B8C51] bg-[#EDF4E9] px-2 py-0.5 rounded-full">
                    Acesso Seguro
                  </span>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="abaEmail" className="text-xs font-semibold text-[#22301E]">
                    E-mail de Login {!editingCollaborator && '*'}
                  </Label>
                  <Input
                    id="abaEmail"
                    type="email"
                    placeholder="colaborador@mrtbusmar.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs"
                  />
                  <p className="text-[10.5px] text-[#6E7A68]">
                    Este endereço é o identificador único para entrada no MRT Busmar.
                  </p>
                </div>

                {!editingCollaborator ? (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="abaInitPwd" className="text-xs font-semibold text-[#22301E]">
                        Senha Inicial *
                      </Label>
                      <button
                        type="button"
                        onClick={() => setInitialPassword(generateRandomPassword(8))}
                        className="text-[11px] font-semibold text-[#5B8C51] hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="h-3 w-3" />
                        Gerar Senha
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="abaInitPwd"
                        type={showInitialPassword ? 'text' : 'password'}
                        value={initialPassword}
                        onChange={(e) => setInitialPassword(e.target.value)}
                        className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono pr-10 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowInitialPassword(!showInitialPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                      >
                        {showInitialPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-[#DCE8D6] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#22301E]">
                        Definir / Redefinir Senha do Colaborador
                      </span>
                      <div className="flex items-center gap-1 bg-[#F0F5EE] p-0.5 rounded-lg border border-[#DCE8D6]">
                        <button
                          type="button"
                          onClick={() => setCredPasswordMode('manual')}
                          className={`px-2 py-1 text-[10.5px] rounded font-semibold ${
                            credPasswordMode === 'manual' ? 'bg-white shadow-xs' : 'text-gray-600'
                          }`}
                        >
                          Manual
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCredPasswordMode('auto')
                            setCredNewPassword(generateRandomPassword(8))
                          }}
                          className={`px-2 py-1 text-[10.5px] rounded font-semibold ${
                            credPasswordMode === 'auto' ? 'bg-white shadow-xs' : 'text-gray-600'
                          }`}
                        >
                          Automática
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <Input
                        type={showCredPassword ? 'text' : 'password'}
                        placeholder="Digite a nova senha (mínimo 6 caracteres)"
                        value={credNewPassword}
                        onChange={(e) => setCredNewPassword(e.target.value)}
                        className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs pr-16"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCredPassword(!showCredPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                      >
                        {showCredPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        disabled={
                          savingCredPassword || !credNewPassword || credNewPassword.length < 6
                        }
                        onClick={handleSaveCredPassword}
                        className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
                      >
                        {savingCredPassword ? 'Gravando Senha...' : 'Salvar Nova Senha'}
                      </Button>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={sendingResetEmail}
                          onClick={handleSendResetEmailAba}
                          className="h-9 px-3 rounded-xl border-[#DCE8D6] text-xs font-semibold text-[#3F6B37]"
                          title="Enviar link de redefinição por e-mail"
                        >
                          <Mail className="h-3.5 w-3.5 mr-1" />
                          <span>Por E-mail</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleSendResetWhatsAppAba}
                          className="h-9 px-3 rounded-xl border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                          title="Enviar link por WhatsApp"
                        >
                          <MessageSquare className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                          <span>WhatsApp</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* =================================================================== */}
            {/* ABA 4: CONTROLE DE ACESSO E HORÁRIO (Com Grade Semanal Completa)    */}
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
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-[#2D5A27] bg-[#EDF4E9] px-2.5 py-1 rounded-full border border-[#DCE8D6]">
                      Total Semanal: {totalWeeklyHoursFromSchedule}h
                    </span>
                    <span className="text-[10px] uppercase font-bold text-[#2D5A27] bg-white px-2.5 py-1 rounded-full border border-[#DCE8D6]">
                      Segurança MRT
                    </span>
                  </div>
                </div>

                {/* Barra de Ações Rápidas / Atalhos */}
                <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#4A5545] mr-1">
                      Atalhos Rápidos:
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleApplyMondayToFriday('07:00', '17:00', '12:00', '13:00')}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-[#EDF4E9] hover:bg-[#DCE8D6] text-[#2D5A27] border-[#DCE8D6]"
                      title="Marca Seg–Sex das 07:00 às 17:00 (almoço 12:00–13:00) e Sáb/Dom como folga"
                    >
                      <Copy className="h-3.5 w-3.5 mr-1 text-[#3F6B37]" />
                      Aplicar Seg–Sex (07h–17h)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleApplyMondayToFriday('08:00', '18:00', '12:00', '13:00')}
                      className="h-8 px-2.5 rounded-lg text-xs font-medium hover:bg-gray-50 border-[#DCE8D6] text-gray-700"
                    >
                      Aplicar Seg–Sex (08h–18h)
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        // Marca todos os dias (Dom a Sáb) como dias de trabalho 07h–17h
                        setScheduleByDay({
                          '0': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                          '1': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                          '2': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                          '3': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                          '4': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                          '5': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                          '6': {
                            active: true,
                            start: '07:00',
                            end: '17:00',
                            lunch_start: '12:00',
                            lunch_end: '13:00',
                          },
                        })
                        setAllowedDays([0, 1, 2, 3, 4, 5, 6])
                        setWeeklyOffDays([])
                      }}
                      className="h-8 px-2.5 rounded-lg text-xs font-medium hover:bg-gray-50 border-[#DCE8D6] text-gray-700"
                    >
                      Todos os Dias (07h–17h)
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
                    className="px-2 py-1 rounded-lg text-[10.5px] font-medium bg-white hover:bg-red-50 border border-red-200 text-red-600 ml-auto"
                    title="Limpa horários e libera acesso 24h sem restrição"
                  >
                    Acesso Livre (Sem restrições)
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
                              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                                {/* Jornada: Entrada e Saída */}
                                <div className="flex items-center gap-1.5 bg-[#F7FAF5] px-2.5 py-1.5 rounded-lg border border-[#DCE8D6]">
                                  <span className="text-[10.5px] font-semibold text-[#4A5545]">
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
                                    className="h-7 w-22 text-xs font-mono bg-white border-gray-300"
                                  />
                                  <span className="text-[10.5px] font-semibold text-[#4A5545] ml-1">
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
                                    className="h-7 w-22 text-xs font-mono bg-white border-gray-300"
                                  />
                                </div>

                                {/* Intervalo de Almoço */}
                                <div className="flex items-center gap-1.5 bg-amber-50/50 px-2.5 py-1.5 rounded-lg border border-amber-200/70">
                                  <Coffee className="h-3.5 w-3.5 text-amber-600" />
                                  <span className="text-[10.5px] font-semibold text-amber-900">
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
                                    className="h-7 w-22 text-xs font-mono bg-white border-amber-300"
                                    title="Início do intervalo de almoço"
                                  />
                                  <span className="text-[10.5px] text-amber-700">até</span>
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
                                    className="h-7 w-22 text-xs font-mono bg-white border-amber-300"
                                    title="Retorno do intervalo de almoço"
                                  />
                                </div>

                                {/* Total de horas calculadas */}
                                <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-gray-50 border border-gray-200">
                                  <span className="text-[10px] uppercase font-semibold text-gray-500">
                                    Líquido:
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

                            {/* Botão Copiar para outros dias */}
                            {dayCfg.active && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleCopyDayToWorkingDays(d.val)}
                                className="h-7 px-2.5 rounded-lg text-[11px] font-semibold text-[#3F6B37] border-[#DCE8D6] hover:bg-[#EDF4E9] shrink-0"
                                title={`Copiar horário e almoço de ${d.label} para todos os outros dias marcados como trabalho`}
                              >
                                <Copy className="h-3 w-3 mr-1" />
                                <span>Copiar p/ outros dias</span>
                              </Button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Tempo de Inatividade para Logout */}
                <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="abaInactivity" className="text-xs font-semibold text-[#22301E]">
                      Tempo de Inatividade para Logout Automático (Minutos)
                    </Label>
                    <span className="text-[10.5px] text-[#6E7A68]">
                      Padrão de segurança: 30 a 90 minutos
                    </span>
                  </div>
                  <Input
                    id="abaInactivity"
                    type="number"
                    min={1}
                    max={1440}
                    placeholder="Padrão geral (90 minutos)"
                    value={inactivityTimeoutMin}
                    onChange={(e) => {
                      const v = e.target.value
                      setInactivityTimeoutMin(v === '' ? '' : Math.max(1, Number(v)))
                    }}
                    className="h-9 rounded-xl border-[#DCE8D6] bg-white text-xs"
                  />
                  <p className="text-[10.5px] text-[#6E7A68]">
                    Se o colaborador passar este tempo sem movimentar o mouse ou teclado, o sistema
                    bloqueará a tela e exigirá senha.
                  </p>
                </div>
              </div>
            </TabsContent>

            {/* =================================================================== */}
            {/* ABA 5: CARTÃO DE PONTO (Entradas/Saídas, Almoço, Hora Extra, Relat) */}
            {/* =================================================================== */}
            <TabsContent value="ponto" className="space-y-4 py-3">
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#22301E]">
                      Cartão de Ponto Eletrônico & Gestão de Frequência
                    </h3>
                    <p className="text-[11px] text-[#6E7A68]">
                      Controle das batidas de ponto, pausas de almoço e banco de horas.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs font-semibold text-[#22301E]">Mês:</Label>
                    <Input
                      type="month"
                      value={pontoMonth}
                      onChange={(e) => setPontoMonth(e.target.value)}
                      className="h-9 w-36 rounded-xl border-[#DCE8D6] bg-white text-xs"
                    />
                  </div>
                </div>

                {/* Painel de Solicitações de Hora Extra (Liberadas pelo Financeiro/Admin) */}
                {overtimeRequestsList.length > 0 && (
                  <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        Solicitações de Hora Extra (Máximo 60 minutos)
                      </span>
                      <span className="text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                        Autorização Financeiro / Gestor
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {overtimeRequestsList.map((req) => (
                        <div
                          key={req.id}
                          className="p-2 rounded-lg bg-amber-50/50 border border-amber-200/60 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-gray-900">
                              Data: {req.requested_date.substring(0, 10)}
                            </span>
                            <span className="text-gray-600 ml-2">
                              Pedido: <strong>{req.requested_minutes} min</strong> ({req.reason})
                            </span>
                            {req.status !== 'pendente' && (
                              <span
                                className={`ml-2 px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                  req.status === 'aprovada'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {req.status === 'aprovada'
                                  ? `Aprovada (${req.authorized_minutes}m)`
                                  : 'Rejeitada'}{' '}
                                por {req.approved_by_name}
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
                                className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px]"
                              >
                                Liberar {req.requested_minutes}m
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleAuthorizeOvertime(req.id, 'rejeitada')}
                                className="h-7 px-2 rounded-lg border-red-300 text-red-600 text-[11px]"
                              >
                                Negar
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
                  <div className="p-3 bg-white rounded-xl border border-[#DCE8D6] space-y-2">
                    <span className="text-xs font-bold text-[#22301E] block">
                      Lançamento / Ajuste de Ponto Manual (Financeiro & DP)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-[10px] text-gray-500">Data *</Label>
                        <Input
                          type="date"
                          value={newPontoDate}
                          onChange={(e) => setNewPontoDate(e.target.value)}
                          className="h-8 text-xs rounded-lg"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-gray-500">Entr. 1</Label>
                        <Input
                          type="time"
                          value={newPontoE1}
                          onChange={(e) => setNewPontoE1(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-gray-500">Saída Alm.</Label>
                        <Input
                          type="time"
                          value={newPontoS1}
                          onChange={(e) => setNewPontoS1(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-gray-500">Retorno Alm.</Label>
                        <Input
                          type="time"
                          value={newPontoE2}
                          onChange={(e) => setNewPontoE2(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px] text-gray-500">Saída Final</Label>
                        <Input
                          type="time"
                          value={newPontoS2}
                          onChange={(e) => setNewPontoS2(e.target.value)}
                          className="h-8 text-xs font-mono rounded-lg"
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
                      />
                      <Button
                        type="button"
                        disabled={savingPontoEntry}
                        onClick={handleAddPontoEntry}
                        className="h-8 px-3 rounded-lg bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shrink-0"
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
                    <div className="overflow-x-auto border border-gray-200 rounded-xl bg-white">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-gray-50 text-[10px] uppercase font-bold text-gray-700 border-b">
                            <th className="py-2 px-2">Data</th>
                            <th className="py-2 px-2 text-center">Entr. 1</th>
                            <th className="py-2 px-2 text-center">Saída Alm.</th>
                            <th className="py-2 px-2 text-center">Retorno Alm.</th>
                            <th className="py-2 px-2 text-center">Saída 2</th>
                            <th className="py-2 px-2 text-right">Total Trabalhado</th>
                            <th className="py-2 px-2">Obs.</th>
                            {(isAdmin || isFinance) && (
                              <th className="py-2 px-2 text-center w-10">Ação</th>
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

                    {/* Espelho de Ponto Individual Pronto para Impressão */}
                    {editingCollaborator && (
                      <RelatorioPontoConsolidado
                        collaborator={editingCollaborator}
                        entries={pontoEntries}
                        monthStr={pontoMonth}
                      />
                    )}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="gap-2 sm:gap-0 mt-4 pt-3 border-t border-[#EDF4E9]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSaveCollaborator}
              className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
            >
              {saving
                ? 'Gravando...'
                : editingCollaborator
                  ? 'Salvar Ficha do Colaborador'
                  : 'Cadastrar Colaborador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO DE COMISSÕES (SINTÉTICO, ANALÍTICO E GRÁFICOS)           */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioComissaoOpen} onOpenChange={setModalRelatorioComissaoOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-5xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#3F6B37]" />
              Relatório de Comissões, Atrasos e Recebíveis
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Demonstrativo consolidado e detalhado por cliente das vendas da competência{' '}
              {commissionCompetence}.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            {commissionSummary && <RelatorioComissoesConsolidado summary={commissionSummary} />}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalRelatorioComissaoOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO CONSOLIDADO DE FOLHA DE PAGAMENTO (TODOS)                */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioFolhaOpen} onOpenChange={setModalRelatorioFolhaOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Folha de Pagamento Consolidada — MRT Busmar
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Resumo contábil e de encargos de todos os colaboradores para o departamento
              Financeiro.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <RelatorioFolhaConsolidada
              collaborators={collaborators}
              competence={relatorioCompetence}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalRelatorioFolhaOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO GERAL DE BANCO DE HORAS E FREQUÊNCIA (TODOS)             */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioPontoGeralOpen} onOpenChange={setModalRelatorioPontoGeralOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Relatório Consolidado de Banco de Horas
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Visão geral de horas trabalhadas e saldos acumulados de toda a equipe MRT Busmar.
            </DialogDescription>
          </DialogHeader>

          <div className="py-2">
            <RelatorioGeralBancoHoras
              collaborators={collaborators}
              monthStr={relatorioCompetence}
            />
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalRelatorioPontoGeralOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Bloqueio / Desbloqueio Individual */}
      <Dialog open={blockModalOpen} onOpenChange={setBlockModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg max-h-[90vh] overflow-y-auto">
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
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase">
              EXCLUIR COLABORADOR?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2 uppercase">
              TEM CERTEZA QUE DESEJA REMOVER O COLABORADOR{' '}
              <strong>"{collaboratorToDelete?.name}"</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="uppercase"
            >
              CANCELAR
            </Button>
            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="bg-[#C76A5A] uppercase font-bold"
            >
              {deleting ? 'EXCLUINDO...' : 'SIM, EXCLUIR'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: RELATÓRIO / IMPRESSÃO DE LISTA DE COLABORADORES                    */}
      {/* ========================================================================= */}
      <Dialog open={modalRelatorioListaOpen} onOpenChange={setModalRelatorioListaOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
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
                <span>IMPRIMIR RELATÓRIO</span>
              </Button>
            </div>
          </DialogHeader>

          <div className="py-2">
            <RelatorioColaboradoresLista collaborators={collaborators} />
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
              <span>IMPRIMIR AGORA</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: IMPRESSÃO DA FICHA COMPLETA DO COLABORADOR                        */}
      {/* ========================================================================= */}
      <Dialog open={modalFichaImpressaoOpen} onOpenChange={setModalFichaImpressaoOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-5xl max-h-[92vh] overflow-y-auto p-4 sm:p-6 print:p-0 print:border-none print:shadow-none print:max-w-none print:max-h-none">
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
                <span>IMPRIMIR FICHA</span>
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
              <span>IMPRIMIR AGORA</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
