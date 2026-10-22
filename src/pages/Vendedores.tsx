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
  Edit2,
  BadgeCheck,
  Building2,
  KeyRound,
  RefreshCw,
  Send,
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
  ShieldAlert,
  History,
  Cake,
  Clock,
  CalendarCheck,
  Timer,
  CheckCircle2,
} from 'lucide-react'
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
import {
  getCollaborators,
  createCollaborator,
  updateCollaborator,
  deleteCollaborator,
  type CollaboratorModel,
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
import { SystemLockButton } from '@/components/SystemLockButton'
import {
  blockCollaborator,
  unblockCollaborator,
  getCollaboratorLockHistory,
  type CollaboratorLockHistoryModel,
} from '@/services/collaboratorLock'

export default function Vendedores() {
  const { toast } = useToast()
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const { canAdd, canUpdate, canDelete } = useModulePermission('colaboradores')
  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [authStatusMap, setAuthStatusMap] = useState<Record<string, CollaboratorAuthInfo>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de criação / edição de dados cadastrais
  const [formOpen, setFormOpen] = useState(false)
  const [editingCollaborator, setEditingCollaborator] = useState<CollaboratorModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [department, setDepartment] = useState('')
  const [role, setRole] = useState('')
  const [cpf, setCpf] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [commissionRate, setCommissionRate] = useState<number | string>('')
  const [email, setEmail] = useState('')
  const [initialPassword, setInitialPassword] = useState('')
  const [showInitialPassword, setShowInitialPassword] = useState(false)
  const [notes, setNotes] = useState('')
  // Controle de acesso: dias da semana (0 = Domingo, 1 = Segunda, ..., 6 = Sábado), horário permitido e inatividade
  const [allowedDays, setAllowedDays] = useState<number[]>([]) // vazio = sem restrição
  const [allowedStart, setAllowedStart] = useState('') // "" = sem restrição (ex: "07:00")
  const [allowedEnd, setAllowedEnd] = useState('') // "" = sem restrição (ex: "18:00")
  const [inactivityTimeoutMin, setInactivityTimeoutMin] = useState<number | ''>('') // vazio = sem restrição
  const [formErrors, setFormErrors] = useState<{ [key: string]: string }>({})

  // Modal de gerenciamento de senha / credencial do colaborador
  const [passwordModalOpen, setPasswordModalOpen] = useState(false)
  const [targetCollaborator, setTargetCollaborator] = useState<CollaboratorModel | null>(null)
  const [targetAuthInfo, setTargetAuthInfo] = useState<CollaboratorAuthInfo | null>(null)
  const [passwordMode, setPasswordMode] = useState<'manual' | 'auto'>('manual')
  const [newPassword, setNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [copied, setCopied] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [sendingResetEmail, setSendingResetEmail] = useState(false)

  // Modal de exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [collaboratorToDelete, setCollaboratorToDelete] = useState<CollaboratorModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Modal de Bloqueio / Desbloqueio Individual de Colaborador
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

      // Carrega em background o status de autenticação dos colaboradores
      const statusEntries: Record<string, CollaboratorAuthInfo> = {}
      for (const c of collabsData) {
        if (c.email) {
          try {
            const info = await getCollaboratorAuthInfo(c)
            statusEntries[c.id] = info
          } catch {
            /* intentionally ignored */
          }
        }
      }
      setAuthStatusMap(statusEntries)
    } catch (err: any) {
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

  const openCreateModal = () => {
    setEditingCollaborator(null)
    setName('')
    setDepartment(departments[0]?.id || '')
    setRole('')
    setCpf('')
    setBirthDate('')
    setPhone('')
    setWhatsapp('')
    setCommissionRate('')
    setEmail('')
    setInitialPassword(generateRandomPassword(8))
    setShowInitialPassword(false)
    setNotes('')
    setAllowedDays([])
    setAllowedStart('')
    setAllowedEnd('')
    setInactivityTimeoutMin('')
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (collab: CollaboratorModel) => {
    setEditingCollaborator(collab)
    setName(collab.name || '')
    setDepartment(collab.department || '')
    setRole(collab.role || '')
    setCpf(collab.cpf ? formatCpf(collab.cpf) : '')
    setBirthDate(collab.birth_date ? collab.birth_date.substring(0, 10) : '')
    setPhone(collab.phone ? formatPhone(collab.phone) : '')
    setWhatsapp(collab.whatsapp ? formatPhone(collab.whatsapp) : '')
    setCommissionRate(collab.commission_rate ?? '')
    setEmail(collab.email || '')
    setInitialPassword('')
    setShowInitialPassword(false)
    setNotes(collab.notes || '')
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
    setFormErrors({})
    setFormOpen(true)
  }

  const openPasswordModal = async (collab: CollaboratorModel) => {
    setTargetCollaborator(collab)
    setPasswordMode('manual')
    setNewPassword('')
    setPasswordError('')
    setShowNewPassword(false)
    setCopied(false)
    setPasswordModalOpen(true)

    try {
      const info = await getCollaboratorAuthInfo(collab)
      setTargetAuthInfo(info)
    } catch {
      setTargetAuthInfo(null)
    }
  }

  const handleCpfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCpf(formatCpf(e.target.value))
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value))
  }

  const handleWhatsappChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWhatsapp(formatPhone(e.target.value))
  }

  const validate = () => {
    const errs: { [key: string]: string } = {}
    if (!name.trim()) {
      errs.name = 'Nome do colaborador é obrigatório.'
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setSaving(true)
    const payload = {
      name: name.trim(),
      department: department || undefined,
      role: role.trim(),
      cpf: cpf.trim(),
      birth_date: birthDate || undefined,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      commission_rate: commissionRate === '' ? 0 : Number(commissionRate),
      email: email.trim(),
      notes: notes.trim(),
      allowed_days: allowedDays.length > 0 ? JSON.stringify(allowedDays) : '',
      allowed_start: allowedStart || '',
      allowed_end: allowedEnd || '',
      inactivity_timeout_min:
        inactivityTimeoutMin !== '' && Number(inactivityTimeoutMin) > 0
          ? Number(inactivityTimeoutMin)
          : 0,
    }

    try {
      if (editingCollaborator) {
        await updateCollaborator(editingCollaborator.id, payload)
        toast({
          title: 'Colaborador atualizado',
          description: `Os dados de ${payload.name} foram salvos com sucesso.`,
        })
      } else {
        // Criação de novo colaborador + criação automática de credencial de login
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
              description: `${payload.name} foi criado com acesso pelo e-mail ${payload.email}. Senha: ${initialPassword}`,
            })
          } catch (pwdErr: any) {
            console.error('Falha ao criar credencial do colaborador:', pwdErr)
            toast({
              title: 'Colaborador salvo com alerta',
              description: `Dados salvos, mas a senha precisará ser redefinida: ${pwdErr.message}`,
              variant: 'destructive',
            })
          }
        } else {
          toast({
            title: 'Colaborador cadastrado',
            description: `${payload.name} foi adicionado à equipe.`,
          })
        }
      }
      setFormOpen(false)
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

  const handleSavePassword = async () => {
    if (!targetCollaborator) return
    const targetEmail = (targetCollaborator.email || '').trim().toLowerCase()

    if (!targetEmail) {
      toast({
        title: 'E-mail não informado',
        description:
          'Cadastre um e-mail para este colaborador antes de definir ou alterar a senha de acesso.',
        variant: 'destructive',
      })
      return
    }

    if (!newPassword || newPassword.trim().length < 6) {
      setPasswordError('A senha deve ter no mínimo 6 caracteres.')
      toast({
        title: 'Senha muito curta',
        description: 'A senha de acesso deve ter pelo menos 6 caracteres.',
        variant: 'destructive',
      })
      return
    }

    setSavingPassword(true)
    try {
      await setCollaboratorPassword({
        sellerId: targetCollaborator.id,
        email: targetEmail,
        name: targetCollaborator.name,
        newPassword: newPassword,
      })

      toast({
        title: 'Senha atualizada com sucesso!',
        description: `Nova senha definida para ${targetCollaborator.name} (${targetEmail}).`,
      })

      // Atualiza o cache local
      const updatedInfo = await getCollaboratorAuthInfo(targetCollaborator)
      setTargetAuthInfo(updatedInfo)
      setAuthStatusMap((prev) => ({
        ...prev,
        [targetCollaborator.id]: updatedInfo,
      }))

      setPasswordModalOpen(false)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao definir senha',
        description: err?.message || 'Não foi possível atualizar a senha de acesso do colaborador.',
        variant: 'destructive',
      })
    } finally {
      setSavingPassword(false)
    }
  }

  const handleSendResetEmail = async () => {
    if (!targetCollaborator) return
    const targetEmail = (targetCollaborator.email || '').trim().toLowerCase()

    if (!targetEmail) {
      toast({
        title: 'E-mail não informado',
        description: 'Este colaborador não possui e-mail cadastrado para receber instruções.',
        variant: 'destructive',
      })
      return
    }

    setSendingResetEmail(true)
    try {
      const res = await sendCollaboratorPasswordResetEmail(targetEmail)
      toast({
        title: 'Recuperação enviada!',
        description: res.message,
      })
    } catch (err: any) {
      toast({
        title: 'Envio de recuperação indisponível',
        description:
          err?.message ||
          'O servidor de e-mail pode não estar configurado. Você pode enviar por WhatsApp ou definir a senha diretamente.',
        variant: 'destructive',
      })
    } finally {
      setSendingResetEmail(false)
    }
  }

  const handleSendResetWhatsApp = () => {
    if (!targetCollaborator) return
    const targetEmail = (targetCollaborator.email || '').trim().toLowerCase()
    const targetPhone = targetCollaborator.whatsapp || targetCollaborator.phone

    if (!targetPhone) {
      toast({
        title: 'WhatsApp não cadastrado',
        description:
          'Este colaborador não possui número de WhatsApp ou celular cadastrado. Use o envio por E-mail ou defina a senha acima.',
        variant: 'destructive',
      })
      return
    }

    const { url, phoneFormatted } = buildPasswordResetWhatsAppUrl({
      phoneOrWa: targetPhone,
      name: targetCollaborator.name,
      email: targetEmail,
      source: 'admin_collaborator',
    })

    toast({
      title: 'Abrindo WhatsApp...',
      description: `Iniciando contato para ${phoneFormatted || targetPhone}.`,
    })

    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
    toast({
      title: 'Copiado para a área de transferência',
      description: text,
    })
  }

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
          title: 'Colaborador bloqueado com sucesso',
          description: `${collaboratorToBlock.name} teve seu acesso suspenso no sistema.`,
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
          description: `O acesso de ${collaboratorToBlock.name} foi restabelecido normalmente.`,
        })
      }
      setBlockModalOpen(false)
      setCollaboratorToBlock(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao processar',
        description: err?.message || 'Falha ao alterar status de bloqueio.',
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
      {/* Top Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5B8C51]">
            <BadgeCheck className="h-4 w-4" />
            Equipe & Quadro de Pessoal MRT Busmar
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Cadastro de Colaboradores & Acessos
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Gerencie os colaboradores da MRT Busmar, departamentos, dados de contato e as{' '}
            <strong>senhas de login de cada colaborador</strong> para acesso individual ao sistema.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {isAdmin && <SystemLockButton />}
          {canAdd && (
            <Button
              onClick={openCreateModal}
              className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Novo Colaborador
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtro / Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex items-center gap-3">
        <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
        <Input
          type="text"
          placeholder="Buscar colaborador por nome, departamento, CPF, telefone ou e-mail..."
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

      {/* Listagem */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Carregando colaboradores...</p>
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
              : 'Cadastre os colaboradores da empresa informando o e-mail e senha de login individual.'}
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
                className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EDF4E9]">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-serif italic font-bold text-lg border border-[#8FB887]/40 shrink-0">
                        {collab.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-[#22301E] truncate">
                          {collab.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#3F6B37] font-semibold text-[10px] border border-[#8FB887]/30">
                            <Building2 className="h-2.5 w-2.5" />
                            {deptName}
                          </span>
                          {collab.role && (
                            <span className="text-[11px] text-[#6E7A68] truncate">
                              · {collab.role}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {collab.commission_rate !== undefined &&
                      collab.commission_rate !== null &&
                      collab.commission_rate > 0 && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F2F7F0] text-[#3F6B37] font-semibold text-[11px] border border-[#8FB887]/30 shrink-0"
                          title="Comissão de vendas"
                        >
                          <Percent className="h-3 w-3" />
                          {collab.commission_rate}%
                        </span>
                      )}
                  </div>

                  {/* Banner de Colaborador Bloqueado se estiver ativo */}
                  {collab.is_blocked && (
                    <div className="mt-3 p-2.5 rounded-2xl bg-red-50 border border-red-300 text-red-900 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-wider">
                          <UserX className="h-3 w-3" />
                          Acesso Bloqueado
                        </span>
                        {collab.blocked_by_name && (
                          <span className="text-[10px] text-red-600">
                            Por: {collab.blocked_by_name}
                          </span>
                        )}
                      </div>
                      {collab.block_reason && (
                        <p className="text-[11px] text-red-800 italic">"{collab.block_reason}"</p>
                      )}
                    </div>
                  )}

                  {/* Status do Acesso e Credencial de Login */}
                  <div className="mt-3 p-2.5 rounded-2xl bg-[#F8FAF7] border border-[#E4ECE1] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`h-7 w-7 rounded-xl flex items-center justify-center shrink-0 ${
                          collab.is_blocked
                            ? 'bg-red-100 text-red-600'
                            : hasAuthAccount
                              ? 'bg-[#E3EFE0] text-[#3F6B37]'
                              : 'bg-[#FDF2F0] text-[#C76A5A]'
                        }`}
                      >
                        {collab.is_blocked ? (
                          <UserX className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#22301E] flex items-center gap-1.5 truncate">
                          <span>Login no Sistema:</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              collab.is_blocked
                                ? 'bg-red-100 text-red-700'
                                : hasAuthAccount
                                  ? 'bg-[#5B8C51]/10 text-[#3F6B37]'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {collab.is_blocked
                              ? 'Bloqueado'
                              : hasAuthAccount
                                ? 'Conta Ativa'
                                : 'Sem Senha'}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#6E7A68] truncate">
                          {collab.email ? `E-mail: ${collab.email}` : 'E-mail não cadastrado'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {(isAdmin || canUpdate) && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openPasswordModal(collab)}
                          className="h-7 px-2 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[11px] font-semibold flex items-center gap-1 shadow-2xs"
                          title="Gerenciar senha e credencial de login"
                        >
                          <KeyRound className="h-3 w-3" />
                          <span>{hasAuthAccount ? 'Senha' : 'Definir'}</span>
                        </Button>
                      )}

                      {/* Botão de Bloqueio/Desbloqueio Individual para Administradores */}
                      {isAdmin && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            openBlockModal(collab, collab.is_blocked ? 'unblock' : 'block')
                          }
                          className={`h-7 px-2 rounded-xl text-[11px] font-semibold flex items-center gap-1 transition-all ${
                            collab.is_blocked
                              ? 'border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                              : 'border-red-200 text-red-600 bg-red-50 hover:bg-red-100'
                          }`}
                          title={
                            collab.is_blocked
                              ? 'Desbloquear acesso deste colaborador'
                              : 'Bloquear acesso deste colaborador'
                          }
                        >
                          {collab.is_blocked ? (
                            <>
                              <UserCheck2 className="h-3 w-3 text-emerald-600" />
                              <span className="hidden sm:inline">Liberar</span>
                            </>
                          ) : (
                            <>
                              <UserX className="h-3 w-3 text-red-600" />
                              <span className="hidden sm:inline">Bloquear</span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Resumo do Horário & Controle de Acesso */}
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
                            <span>Horários de Acesso:</span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                              summary.hasRestriction
                                ? 'bg-[#3F6B37] text-white'
                                : 'bg-[#E8EEE6] text-[#556350]'
                            }`}
                          >
                            {summary.badgeText}
                          </span>
                        </div>
                        <div className="text-[10.5px] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {summary.hasRestriction ? (
                            <>
                              <span className="inline-flex items-center gap-1 font-medium text-[#2E4B25]">
                                <CalendarCheck className="h-3 w-3" />
                                {summary.daysLabel}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-[#2E4B25]">
                                <Clock className="h-3 w-3" />
                                {summary.hoursLabel}
                              </span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-[#556350]">
                                <Timer className="h-3 w-3" />
                                Inat. {summary.inactivityLabel}
                              </span>
                            </>
                          ) : (
                            <span className="text-[#6E7A68] italic">
                              Sem restrição de dias/horários · Inatividade 90 min (padrão)
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })()}

                  <div className="py-3 space-y-2 text-xs text-[#4A5545]">
                    {collab.cpf && (
                      <p className="text-[11px] text-[#6E7A68] font-mono">
                        CPF: {formatCpf(collab.cpf)}
                      </p>
                    )}
                    {collab.birth_date && (
                      <p className="text-[11px] text-[#5B8C51] flex items-center gap-1.5 font-medium">
                        <Cake className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                        <span>
                          Aniversário:{' '}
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
                        <span className="truncate">WhatsApp: {collab.whatsapp}</span>
                      </div>
                    )}
                    {collab.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                        <span className="truncate">Tel: {collab.phone}</span>
                      </div>
                    )}
                    {collab.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#6E7A68] shrink-0" />
                        <span className="truncate font-mono text-[11px]">{collab.email}</span>
                      </div>
                    )}
                    {collab.notes && (
                      <div className="pt-2 text-[11px] text-[#6E7A68] line-clamp-2 italic">
                        "{collab.notes}"
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EDF4E9] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openPasswordModal(collab)}
                    className="text-[11px] text-[#5B8C51] hover:text-[#3F6B37] font-semibold flex items-center gap-1 shrink-0"
                  >
                    <KeyRound className="h-3 w-3 shrink-0" />
                    <span>Gerenciar Acesso</span>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          openBlockModal(collab, collab.is_blocked ? 'unblock' : 'block')
                        }
                        className={`h-8 px-2 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 ${
                          collab.is_blocked
                            ? 'text-emerald-700 hover:bg-emerald-50'
                            : 'text-red-600 hover:bg-red-50'
                        }`}
                        title={
                          collab.is_blocked
                            ? 'Desbloquear colaborador'
                            : 'Bloquear acesso do colaborador'
                        }
                      >
                        {collab.is_blocked ? (
                          <>
                            <UserCheck2 className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Desbloquear</span>
                          </>
                        ) : (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Bloquear</span>
                          </>
                        )}
                      </Button>
                    )}
                    {canUpdate && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(collab)}
                        className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1 shrink-0"
                        title="Editar colaborador"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        <span className="hidden xs:inline sm:inline">Editar</span>
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => confirmDelete(collab)}
                        className="h-8 w-8 p-0 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] flex items-center justify-center shrink-0"
                        title="Excluir colaborador"
                        aria-label="Excluir colaborador"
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

      {/* Modal de Formulário (Criar / Editar) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                {editingCollaborator ? 'Editar Colaborador' : 'Cadastrar Novo Colaborador'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Informe o nome, departamento, dados de contato e credenciais de acesso para a equipe
                MRT Busmar.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <Label htmlFor="collabName" className="text-xs font-semibold text-[#22301E]">
                  Nome Completo *
                </Label>
                <Input
                  id="collabName"
                  type="text"
                  placeholder="Ex.: Carlos Eduardo Silveira"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`h-11 rounded-xl border-[#DCE8D6] ${
                    formErrors.name ? 'border-[#C76A5A]' : ''
                  }`}
                />
                {formErrors.name && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{formErrors.name}</p>
                )}
              </div>

              {/* Menu suspenso Depto. e Cargo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="collabDept" className="text-xs font-semibold text-[#22301E]">
                    Depto. (Departamento)
                  </Label>
                  <Select value={department} onValueChange={setDepartment}>
                    <SelectTrigger id="collabDept" className="h-11 rounded-xl border-[#DCE8D6]">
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

                <div className="space-y-1.5">
                  <Label htmlFor="collabRole" className="text-xs font-semibold text-[#22301E]">
                    Cargo / Função (Opcional)
                  </Label>
                  <Input
                    id="collabRole"
                    type="text"
                    placeholder="Ex.: Vendedor Industrial, Faturista..."
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              {/* Bloco de Login & Senha de acesso */}
              <div className="p-4 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#5B8C51]" />
                    <span className="text-xs font-bold text-[#22301E]">
                      Credenciais de Acesso ao Sistema
                    </span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#5B8C51] bg-[#EAF2E8] px-2 py-0.5 rounded-full">
                    Login Individual
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="collabEmail" className="text-xs font-semibold text-[#22301E]">
                    E-mail (Utilizado como Login) {!editingCollaborator && '*'}
                  </Label>
                  <Input
                    id="collabEmail"
                    type="email"
                    placeholder="colaborador@mrtbusmar.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`h-11 rounded-xl border-[#DCE8D6] bg-white ${
                      formErrors.email ? 'border-[#C76A5A]' : ''
                    }`}
                  />
                  {formErrors.email && (
                    <p className="text-[11px] text-[#C76A5A] font-medium">{formErrors.email}</p>
                  )}
                  <p className="text-[11px] text-[#6E7A68]">
                    O colaborador usará este endereço de e-mail na tela de login.
                  </p>
                </div>

                {!editingCollaborator && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <Label
                        htmlFor="collabPassword"
                        className="text-xs font-semibold text-[#22301E]"
                      >
                        Senha Inicial de Acesso *
                      </Label>
                      <button
                        type="button"
                        onClick={() => setInitialPassword(generateRandomPassword(8))}
                        className="text-[11px] font-semibold text-[#5B8C51] hover:text-[#3F6B37] flex items-center gap-1"
                      >
                        <Sparkles className="h-3 w-3" />
                        Gerar Senha
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="collabPassword"
                        type={showInitialPassword ? 'text' : 'password'}
                        placeholder="Mínimo 8 caracteres"
                        value={initialPassword}
                        onChange={(e) => setInitialPassword(e.target.value)}
                        className={`h-11 rounded-xl border-[#DCE8D6] bg-white pr-10 font-mono ${
                          formErrors.initialPassword ? 'border-[#C76A5A]' : ''
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowInitialPassword(!showInitialPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E7A68] hover:text-[#22301E]"
                      >
                        {showInitialPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {formErrors.initialPassword && (
                      <p className="text-[11px] text-[#C76A5A] font-medium">
                        {formErrors.initialPassword}
                      </p>
                    )}
                    <p className="text-[11px] text-[#6E7A68]">
                      A conta será criada automaticamente no backend PocketBase com esta senha.
                    </p>
                  </div>
                )}
              </div>

              {/* BLOCO SEMPRE VISÍVEL: Controle de Acesso, Dias e Horários Permitidos */}
              {/* Posicionado em destaque logo após os dados de identificação e login */}
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border-2 border-[#DCE8D6] space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#5B8C51]" />
                    <span className="text-xs font-bold text-[#22301E]">
                      Controle de Acesso & Horários Permitidos
                    </span>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-[#2D5A27] bg-[#EDF4E9] px-2.5 py-0.5 rounded-full border border-[#DCE8D6]">
                    Segurança Ativa
                  </span>
                </div>
                <p className="text-[11px] text-[#6E7A68]">
                  Defina os dias da semana e horários em que este colaborador pode acessar o
                  sistema. Fora do período ou por inatividade, a sessão será encerrada
                  automaticamente (administradores são sempre isentos).
                </p>

                {/* Botões de Predefinições Rápidas de Horário */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5 pb-1">
                  <span className="text-[10.5px] font-semibold text-[#4A5545] mr-1">
                    Predefinições:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAllowedDays([1, 2, 3, 4, 5])
                      setAllowedStart('07:00')
                      setAllowedEnd('18:00')
                      setInactivityTimeoutMin(30)
                    }}
                    className="px-2 py-1 rounded-lg text-[10.5px] font-medium bg-white hover:bg-[#EDF4E9] border border-[#DCE8D6] text-[#2D5A27] transition-colors"
                  >
                    Seg–Sex 07h–18h (30m)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllowedDays([1, 2, 3, 4, 5, 6])
                      setAllowedStart('07:00')
                      setAllowedEnd('18:00')
                      setInactivityTimeoutMin(30)
                    }}
                    className="px-2 py-1 rounded-lg text-[10.5px] font-medium bg-white hover:bg-[#EDF4E9] border border-[#DCE8D6] text-[#2D5A27] transition-colors"
                  >
                    Seg–Sáb 07h–18h (30m)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllowedDays([1, 2, 3, 4, 5])
                      setAllowedStart('08:00')
                      setAllowedEnd('17:00')
                      setInactivityTimeoutMin(60)
                    }}
                    className="px-2 py-1 rounded-lg text-[10.5px] font-medium bg-white hover:bg-[#EDF4E9] border border-[#DCE8D6] text-[#2D5A27] transition-colors"
                  >
                    Comercial 08h–17h
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAllowedDays([])
                      setAllowedStart('')
                      setAllowedEnd('')
                      setInactivityTimeoutMin('')
                    }}
                    className="px-2 py-1 rounded-lg text-[10.5px] font-medium bg-white hover:bg-red-50 border border-red-200 text-red-600 transition-colors ml-auto"
                  >
                    Limpar Restrições
                  </button>
                </div>

                {/* Dias da Semana Permitidos */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Dias da Semana Permitidos
                    </Label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAllowedDays([1, 2, 3, 4, 5])}
                        className="text-[10px] text-[#2D5A27] hover:underline font-medium"
                      >
                        (Seg–Sex)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllowedDays([0, 1, 2, 3, 4, 5, 6])}
                        className="text-[10px] text-[#2D5A27] hover:underline font-medium"
                      >
                        (Todos)
                      </button>
                      <button
                        type="button"
                        onClick={() => setAllowedDays([])}
                        className="text-[10px] text-gray-500 hover:underline"
                      >
                        (Nenhum)
                      </button>
                      <span className="text-[10px] text-gray-500 font-medium">
                        {allowedDays.length === 0
                          ? 'Sem restrição (livre)'
                          : `${allowedDays.length} dia(s)`}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                    {[
                      { val: 0, label: 'Dom', full: 'Domingo' },
                      { val: 1, label: 'Seg', full: 'Segunda-feira' },
                      { val: 2, label: 'Ter', full: 'Terça-feira' },
                      { val: 3, label: 'Qua', full: 'Quarta-feira' },
                      { val: 4, label: 'Qui', full: 'Quinta-feira' },
                      { val: 5, label: 'Sex', full: 'Sexta-feira' },
                      { val: 6, label: 'Sáb', full: 'Sábado' },
                    ].map((d) => {
                      const isChecked = allowedDays.includes(d.val)
                      return (
                        <button
                          key={d.val}
                          type="button"
                          onClick={() => {
                            setAllowedDays((prev) =>
                              prev.includes(d.val)
                                ? prev.filter((x) => x !== d.val)
                                : [...prev, d.val],
                            )
                          }}
                          className={`py-1.5 px-1 rounded-xl text-xs font-semibold border text-center transition-all ${
                            isChecked
                              ? 'bg-[#2D5A27] text-white border-[#2D5A27] shadow-xs ring-2 ring-[#2D5A27]/20'
                              : 'bg-white text-gray-600 border-[#DCE8D6] hover:bg-[#F4F8F2]'
                          }`}
                          title={d.full}
                        >
                          {d.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Horário Permitido (Início e Fim) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                  <div className="space-y-1">
                    <Label htmlFor="allowedStart" className="text-xs font-semibold text-[#22301E]">
                      Horário Inicial (Ex.: 07:00)
                    </Label>
                    <Input
                      id="allowedStart"
                      type="time"
                      value={allowedStart}
                      onChange={(e) => setAllowedStart(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="allowedEnd" className="text-xs font-semibold text-[#22301E]">
                      Horário Final (Ex.: 18:00)
                    </Label>
                    <Input
                      id="allowedEnd"
                      type="time"
                      value={allowedEnd}
                      onChange={(e) => setAllowedEnd(e.target.value)}
                      className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs"
                    />
                  </div>
                </div>

                {/* Tempo de Inatividade em Minutos */}
                <div className="space-y-1 pt-0.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="inactivityMin" className="text-xs font-semibold text-[#22301E]">
                      Tempo de Inatividade para Logout (Minutos)
                    </Label>
                    <span className="text-[10px] text-gray-500 font-medium">
                      {inactivityTimeoutMin
                        ? `${inactivityTimeoutMin} min`
                        : 'Padrão geral (90 min)'}
                    </span>
                  </div>
                  <Input
                    id="inactivityMin"
                    type="number"
                    min={1}
                    max={1440}
                    placeholder="Ex.: 30 (deixe em branco para o padrão de 90 min)"
                    value={inactivityTimeoutMin}
                    onChange={(e) => {
                      const v = e.target.value
                      setInactivityTimeoutMin(v === '' ? '' : Math.max(1, Number(v)))
                    }}
                    className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="collabCpf" className="text-xs font-semibold text-[#22301E]">
                    CPF
                  </Label>
                  <Input
                    id="collabCpf"
                    type="text"
                    placeholder="000.000.000-00"
                    value={cpf}
                    onChange={handleCpfChange}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="collabBirthDate" className="text-xs font-semibold text-[#22301E]">
                    Data de Aniversário
                  </Label>
                  <Input
                    id="collabBirthDate"
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="collabCommission"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    % de Comissão
                  </Label>
                  <div className="relative">
                    <Input
                      id="collabCommission"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      placeholder="0,0"
                      value={commissionRate}
                      onChange={(e) => setCommissionRate(e.target.value)}
                      className="h-11 rounded-xl border-[#DCE8D6] pr-8"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#6E7A68]">
                      %
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="collabWhatsapp" className="text-xs font-semibold text-[#22301E]">
                    Tel / WhatsApp
                  </Label>
                  <Input
                    id="collabWhatsapp"
                    type="text"
                    placeholder="(00) 00000-0000"
                    value={whatsapp}
                    onChange={handleWhatsappChange}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="collabPhone" className="text-xs font-semibold text-[#22301E]">
                    Telefone Fixo (Opcional)
                  </Label>
                  <Input
                    id="collabPhone"
                    type="text"
                    placeholder="(00) 0000-0000"
                    value={phone}
                    onChange={handlePhoneChange}
                    className="h-11 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="collabNotes" className="text-xs font-semibold text-[#22301E]">
                  Observações / Ramal / Área de Atuação
                </Label>
                <Textarea
                  id="collabNotes"
                  rows={3}
                  placeholder="Ex.: Ramal: 205. Responsável pelo atendimento a construtoras e corte a laser no Grande Rio."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="rounded-2xl border-[#DCE8D6]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white"
              >
                {saving ? 'Gravando...' : editingCollaborator ? 'Salvar Alterações' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de Gerenciamento / Redefinição de Senha do Colaborador */}
      <Dialog open={passwordModalOpen} onOpenChange={setPasswordModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center mb-2 border border-[#8FB887]/40">
              <KeyRound className="h-5 w-5" />
            </div>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Definir / Redefinir Senha de Acesso
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Gerencie a credencial de login de <strong>{targetCollaborator?.name}</strong>. O login
              é efetuado com o e-mail:
              <span className="block mt-1 font-mono font-semibold text-[#22301E]">
                {targetCollaborator?.email || 'Nenhum e-mail cadastrado'}
              </span>
            </DialogDescription>
          </DialogHeader>

          {!targetCollaborator?.email ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
              <p className="font-semibold">Colaborador sem e-mail cadastrado!</p>
              <p>
                Para habilitar o login deste colaborador, feche esta janela, edite o cadastro e
                adicione o e-mail corporativo.
              </p>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              {/* Seletor de Modo: Manual vs Automática */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E]">
                  Forma de definição de senha
                </Label>
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#F0F5EE] border border-[#DCE8D6] gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordMode('manual')
                      if (passwordError && newPassword && newPassword.trim().length >= 6) {
                        setPasswordError('')
                      }
                    }}
                    className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      passwordMode === 'manual'
                        ? 'bg-white text-[#22301E] shadow-sm font-bold border border-[#DCE8D6]/80'
                        : 'text-[#6E7A68] hover:text-[#22301E]'
                    }`}
                  >
                    <PenLine className="h-3.5 w-3.5 text-[#5B8C51]" />
                    <span>Digitar Manual</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPasswordMode('auto')
                      setPasswordError('')
                      if (!newPassword || newPassword.length < 6) {
                        setNewPassword(generateRandomPassword(8))
                      }
                    }}
                    className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      passwordMode === 'auto'
                        ? 'bg-white text-[#22301E] shadow-sm font-bold border border-[#DCE8D6]/80'
                        : 'text-[#6E7A68] hover:text-[#22301E]'
                    }`}
                  >
                    <Wand2 className="h-3.5 w-3.5 text-[#5B8C51]" />
                    <span>Gerar Automática</span>
                  </button>
                </div>
              </div>

              {/* Bloco de Ação / Instrução de acordo com o modo */}
              {passwordMode === 'auto' ? (
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] flex items-center justify-between gap-2">
                  <div className="text-xs text-[#556350]">
                    <span className="font-semibold text-[#22301E] block">
                      Gerador de senha forte
                    </span>
                    <span className="text-[11px] text-[#6E7A68]">
                      Cria uma combinação segura pronta para uso.
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const generated = generateRandomPassword(8)
                      setNewPassword(generated)
                      setPasswordError('')
                      copyToClipboard(generated)
                    }}
                    className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shrink-0 flex items-center gap-1.5 shadow-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Gerar e Copiar</span>
                  </Button>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs text-[#556350]">
                  <p className="font-semibold text-[#22301E]">
                    Definição manual pelo administrador
                  </p>
                  <p className="text-[11px] text-[#6E7A68] mt-0.5">
                    Digite a senha desejada abaixo (mínimo de 6 caracteres).
                  </p>
                </div>
              )}

              {/* Campo de Senha Nova (visível e editável em ambos os modos) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="adminNewPassword"
                    className="text-xs font-semibold text-[#22301E]"
                  >
                    {passwordMode === 'manual' ? 'Digite a Nova Senha *' : 'Senha Gerada *'}
                  </Label>
                  {passwordMode === 'auto' && (
                    <button
                      type="button"
                      onClick={() => {
                        const generated = generateRandomPassword(8)
                        setNewPassword(generated)
                        setPasswordError('')
                      }}
                      className="text-[11px] font-semibold text-[#5B8C51] hover:text-[#3F6B37] flex items-center gap-1"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Gerar Outra Senha
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Input
                    id="adminNewPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => {
                      const val = e.target.value
                      setNewPassword(val)
                      if (passwordError && val.trim().length >= 6) {
                        setPasswordError('')
                      }
                    }}
                    className={`h-11 rounded-xl border-[#DCE8D6] bg-white font-mono text-sm pr-20 ${
                      passwordError ? 'border-[#C76A5A]' : ''
                    }`}
                    placeholder={
                      passwordMode === 'manual'
                        ? 'Digite a senha (mínimo 6 caracteres)'
                        : 'Senha gerada automaticamente'
                    }
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!newPassword}
                      onClick={() => copyToClipboard(newPassword)}
                      className="p-1.5 text-[#6E7A68] hover:text-[#22301E] rounded-lg hover:bg-[#EDF4E9] disabled:opacity-40"
                      title="Copiar senha"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-[#5B8C51]" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={!newPassword}
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="p-1.5 text-[#6E7A68] hover:text-[#22301E] rounded-lg hover:bg-[#EDF4E9] disabled:opacity-40"
                      title={showNewPassword ? 'Ocultar' : 'Exibir'}
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {passwordError && (
                  <p className="text-[11px] text-[#C76A5A] font-medium">{passwordError}</p>
                )}

                <p className="text-[11px] text-[#6E7A68]">
                  Ao clicar em <strong>Salvar Senha</strong>, a credencial é gravada no sistema e o
                  colaborador poderá entrar imediatamente.
                </p>
              </div>

              {/* Seção de Escolha de Canal: E-mail ou WhatsApp */}
              <div className="pt-3 border-t border-[#EDF4E9] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#22301E]">
                    Enviar redefinição ao colaborador:
                  </span>
                  <span className="text-[10px] uppercase font-bold text-[#5B8C51] bg-[#EDF4E9] px-2 py-0.5 rounded-full">
                    Escolha o canal
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* Opção 1: Enviar por E-mail */}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={sendingResetEmail}
                    onClick={handleSendResetEmail}
                    className="h-10 rounded-xl border-[#DCE8D6] text-xs font-semibold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center justify-center gap-2"
                  >
                    {sendingResetEmail ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Mail className="h-3.5 w-3.5 text-[#5B8C51]" />
                    )}
                    <span>Por E-mail</span>
                  </Button>

                  {/* Opção 2: Enviar por WhatsApp */}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSendResetWhatsApp}
                    className="h-10 rounded-xl border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-900 flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Por WhatsApp</span>
                  </Button>
                </div>

                <p className="text-[10px] text-[#6E7A68]">
                  {targetCollaborator?.whatsapp || targetCollaborator?.phone ? (
                    <>
                      E-mail: <span className="font-mono">{targetCollaborator?.email}</span> ·
                      WhatsApp:{' '}
                      <span className="font-mono">
                        {targetCollaborator?.whatsapp || targetCollaborator?.phone}
                      </span>
                    </>
                  ) : (
                    <>
                      E-mail: <span className="font-mono">{targetCollaborator?.email}</span>{' '}
                      (WhatsApp não cadastrado na ficha do colaborador)
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPasswordModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Fechar
            </Button>
            {targetCollaborator?.email && (
              <Button
                type="button"
                disabled={savingPassword || !newPassword || newPassword.trim().length < 6}
                onClick={handleSavePassword}
                className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
              >
                {savingPassword ? 'Gravando...' : 'Salvar Senha'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Bloqueio / Desbloqueio Individual de Colaborador */}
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
            <DialogDescription className="text-xs text-[#6E7A68]">
              {blockActionType === 'block'
                ? 'O colaborador não conseguirá realizar login. Se estiver conectado no momento, sua sessão será interrompida e redirecionada para tela de bloqueio.'
                : 'O acesso do colaborador será restabelecido imediatamente, permitindo novos logins e uso pleno do sistema.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Dados do Colaborador */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs space-y-1">
              <p className="font-semibold text-[#22301E]">{collaboratorToBlock?.name}</p>
              <p className="text-[11px] text-[#6E7A68] font-mono">
                E-mail: {collaboratorToBlock?.email || 'Não informado'}
              </p>
              {collaboratorToBlock?.role && (
                <p className="text-[11px] text-[#6E7A68]">Cargo: {collaboratorToBlock.role}</p>
              )}
            </div>

            {/* Motivo do Bloqueio / Desbloqueio (Opcional) */}
            <div className="space-y-1.5">
              <Label htmlFor="blockReasonInput" className="text-xs font-semibold text-[#22301E]">
                Motivo {blockActionType === 'block' ? 'do Bloqueio' : 'do Desbloqueio'} (Opcional)
              </Label>
              <Textarea
                id="blockReasonInput"
                rows={3}
                placeholder={
                  blockActionType === 'block'
                    ? 'Ex.: Suspensão temporária para revisão de credenciais ou afastamento.'
                    : 'Ex.: Regularização de cadastro e reintegração.'
                }
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="rounded-2xl border-[#DCE8D6] text-xs"
              />
              <p className="text-[11px] text-[#6E7A68]">
                Este motivo será registrado no histórico de auditoria do sistema.
              </p>
            </div>

            {/* Histórico Recente de Auditoria deste Colaborador */}
            <div className="pt-2 border-t border-[#EDF4E9] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#22301E]">
                <History className="h-3.5 w-3.5 text-[#5B8C51]" />
                <span>Histórico de Auditoria do Colaborador</span>
              </div>

              {loadingAuditHistory ? (
                <p className="text-[11px] text-[#6E7A68]">Carregando histórico...</p>
              ) : collabAuditHistory.length === 0 ? (
                <p className="text-[11px] text-[#6E7A68] italic">
                  Nenhum registro anterior de bloqueio/desbloqueio para este colaborador.
                </p>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {collabAuditHistory.map((item) => (
                    <div
                      key={item.id}
                      className="p-2 rounded-xl bg-white border border-[#DCE8D6] text-[11px] flex items-start justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              item.action === 'block'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {item.action === 'block' ? 'Bloqueado' : 'Desbloqueado'}
                          </span>
                          <span className="font-semibold text-[#22301E]">
                            Por: {item.performed_by_name}
                          </span>
                        </div>
                        {item.reason && (
                          <p className="text-[10px] text-[#6E7A68] mt-0.5 italic">
                            "{item.reason}"
                          </p>
                        )}
                      </div>
                      <span className="text-[10px] text-[#8F9E8B] shrink-0 font-mono">
                        {item.timestamp
                          ? new Date(item.timestamp).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })
                          : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setBlockModalOpen(false)}
              className="rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={processingBlock}
              onClick={handleConfirmBlockAction}
              className={`rounded-xl font-semibold text-white ${
                blockActionType === 'block'
                  ? 'bg-[#C76A5A] hover:bg-[#A84F40]'
                  : 'bg-[#5B8C51] hover:bg-[#3F6B37]'
              }`}
            >
              {processingBlock ? (
                'Processando...'
              ) : blockActionType === 'block' ? (
                <>
                  <UserX className="h-4 w-4 mr-1.5" />
                  Confirmar Bloqueio
                </>
              ) : (
                <>
                  <UserCheck2 className="h-4 w-4 mr-1.5" />
                  Confirmar Desbloqueio
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E]">
              Excluir Colaborador?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2">
              Tem certeza que deseja remover o colaborador{' '}
              <strong>"{collaboratorToDelete?.name}"</strong>?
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
    </div>
  )
}
