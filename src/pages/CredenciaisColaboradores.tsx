/* Página de Gestão de Credenciais de Colaboradores - MRT Busmar */
import React, { useState, useEffect } from 'react'
import {
  KeyRound,
  Search,
  Eye,
  EyeOff,
  Sparkles,
  Mail,
  MessageSquare,
  AlertCircle,
  UserCheck2,
  UserX,
  ShieldCheck,
  Building2,
  Lock,
  RefreshCw,
  Link as LinkIcon,
  Copy,
  Check,
  UserCog,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from '@/hooks/use-toast'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { checkBillingPermission } from '@/services/billingPermissions'
import { getCollaborators, updateCollaborator, type CollaboratorModel } from '@/services/sellers'
import {
  getCollaboratorAuthInfo,
  setCollaboratorPassword,
  setCollaboratorPin,
  sendCollaboratorPasswordResetEmail,
  generateRandomPassword,
  updateCollaboratorUserUnidade,
  generateCollaboratorResetLink,
  type CollaboratorAuthInfo,
} from '@/services/sellerAccounts'
import {
  blockCollaborator,
  unblockCollaborator,
  getCollaboratorLockHistory,
  type CollaboratorLockHistoryModel,
} from '@/services/collaboratorLock'
import { buildPasswordResetWhatsAppUrl } from '@/services/authAttempts'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'

// Administrador de credenciais: cargo ou departamento ADMINISTRATIVO (mesmo critério do servidor: contém 'ADMIN')
function isAdministrativoCollaborator(collab: CollaboratorModel | null | undefined): boolean {
  if (!collab) return false
  const roleStr = (collab.role || '').trim().toUpperCase()
  const deptStr = (collab.expand?.department?.name || '').trim().toUpperCase()
  return roleStr.includes('ADMIN') || deptStr.includes('ADMIN')
}

export default function CredenciaisColaboradores() {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)

  const [canReleaseSystem, setCanReleaseSystem] = useState(false)
  const [isAdministrativo, setIsAdministrativo] = useState(false)

  useEffect(() => {
    checkBillingPermission(user).then((res) => {
      setCanReleaseSystem(res.canRelease || res.isAdmin)
    })

    if (user?.email) {
      const uEmail = user.email.trim().toLowerCase()
      // Verifica se o usuário atual é ADMINISTRATIVO (administrador de credenciais)
      getCollaborators()
        .then((collabs) => {
          const currentSeller = collabs.find(
            (c) => (c.email || '').trim().toLowerCase() === uEmail || c.user_account === user.id,
          )
          setIsAdministrativo(isAdministrativoCollaborator(currentSeller))
        })
        .catch(() => {})
    }
  }, [user])

  // Gerar, liberar e alterar senhas: somente ADMINISTRATIVO e ADMINISTRADOR (espelha o servidor)
  const canManagePasswords = isAdmin || isAdministrativo

  // Identifica se um determinado colaborador possui perfil/cargo de Administrador
  const isCollaboratorAdmin = (collab: CollaboratorModel | null | undefined): boolean => {
    if (!collab) return false
    const emailStr = (collab.email || '').trim().toLowerCase()
    const roleStr = (collab.role || '').trim().toLowerCase()
    const deptStr = (collab.expand?.department?.name || '').trim().toLowerCase()

    if (
      emailStr === 'marcostraca@icloud.com' ||
      emailStr === 'marcos@mrtbusmar.com.br' ||
      emailStr.includes('admin') ||
      roleStr.includes('admin') ||
      roleStr.includes('diretor') ||
      deptStr.includes('admin') ||
      deptStr.includes('diretoria')
    ) {
      return true
    }

    // Se o colaborador está vinculado a uma conta com email de admin
    const authInfo = authStatusMap[collab.id]
    if (authInfo?.email) {
      const uEmail = authInfo.email.trim().toLowerCase()
      if (
        uEmail === 'marcostraca@icloud.com' ||
        uEmail === 'marcos@mrtbusmar.com.br' ||
        uEmail.includes('admin')
      ) {
        return true
      }
    }

    return false
  }

  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [authStatusMap, setAuthStatusMap] = useState<Record<string, CollaboratorAuthInfo>>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Modal de edição de credenciais do colaborador selecionado
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedCollab, setSelectedCollab] = useState<CollaboratorModel | null>(null)

  // Estados de formulário de credenciais
  const [email, setEmail] = useState('')
  const [credPasswordMode, setCredPasswordMode] = useState<'manual' | 'auto'>('manual')
  const [credNewPassword, setCredNewPassword] = useState('')
  const [showCredPassword, setShowCredPassword] = useState(false)
  const [unidade, setUnidade] = useState<'MATRIZ' | 'FILIAL'>('MATRIZ')
  const [savingUnidade, setSavingUnidade] = useState(false)
  const [savingEmail, setSavingEmail] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [sendingResetEmail, setSendingResetEmail] = useState(false)
  const [generatingLink, setGeneratingLink] = useState(false)
  const [generatedLink, setGeneratedLink] = useState<string | null>(null)
  const [savingDelegation, setSavingDelegation] = useState(false)
  const [credPin, setCredPin] = useState('')
  const [showCredPin, setShowCredPin] = useState(false)
  const [savingPin, setSavingPin] = useState(false)
  const [pontoPorPin, setPontoPorPin] = useState(false)

  // Modal de bloqueio/desbloqueio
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
      const collabsData = await getCollaborators(query)
      setCollaborators(collabsData)

      // Carrega status das contas de auth em segundo plano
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
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL BUSCAR A LISTA DE COLABORADORES.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData(search)
  }, [search])

  const openCredentialsModal = (collab: CollaboratorModel) => {
    setSelectedCollab(collab)
    setEmail(collab.email || '')
    setCredPasswordMode('manual')
    setCredNewPassword('')
    setShowCredPassword(false)
    setCredPin('')
    setShowCredPin(false)
    setPontoPorPin(Boolean(collab.ponto_por_pin))
    setGeneratedLink(null)
    const existingUnidade = authStatusMap[collab.id]?.unidade || collab.unidade || 'MATRIZ'
    setUnidade(existingUnidade)
    setModalOpen(true)
  }

  // Atualização de Unidade Operacional
  const handleSaveUnidade = async () => {
    if (!selectedCollab) return
    const targetEmail = (selectedCollab.email || email || '').trim().toLowerCase()
    if (!targetEmail) {
      toast({
        title: 'E-MAIL OBRIGATÓRIO',
        description: 'VINCULE UM E-MAIL AO COLABORADOR ANTES DE DEFINIR A UNIDADE.',
        variant: 'destructive',
      })
      return
    }

    setSavingUnidade(true)
    try {
      await updateCollaboratorUserUnidade(targetEmail, unidade)
      toast({
        title: 'UNIDADE ATUALIZADA',
        description: `UNIDADE DE ${selectedCollab.name.toUpperCase()} ALTERADA PARA ${unidade}.`,
      })
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO ATUALIZAR UNIDADE',
        description: err?.message || 'FALHA AO DEFINIR UNIDADE DO USUÁRIO.',
        variant: 'destructive',
      })
    } finally {
      setSavingUnidade(false)
    }
  }

  // Atualização de e-mail de login
  const handleSaveEmail = async () => {
    if (!selectedCollab) return
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      toast({
        title: 'E-MAIL OBRIGATÓRIO',
        description: 'INFORME UM ENDEREÇO DE E-MAIL VÁLIDO.',
        variant: 'destructive',
      })
      return
    }
    if (!/\S+@\S+\.\S+/.test(normalizedEmail)) {
      toast({
        title: 'FORMATO INVÁLIDO',
        description: 'DIGITE UM E-MAIL COM FORMATO VÁLIDO (EX.: NOME@MRTBUSMAR.COM.BR).',
        variant: 'destructive',
      })
      return
    }

    setSavingEmail(true)
    try {
      const updated = await updateCollaborator(selectedCollab.id, {
        email: normalizedEmail,
      })
      setSelectedCollab(updated)
      toast({
        title: 'E-MAIL ATUALIZADO',
        description: `E-MAIL DE LOGIN DE ${updated.name.toUpperCase()} ATUALIZADO COM SUCESSO.`,
      })
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR E-MAIL',
        description: err?.message || 'FALHA AO GRAVAR E-MAIL DE LOGIN.',
        variant: 'destructive',
      })
    } finally {
      setSavingEmail(false)
    }
  }

  // Atualização de senha de acesso
  const handleSavePassword = async () => {
    if (!selectedCollab) return
    const targetEmail = (selectedCollab.email || email || '').trim().toLowerCase()
    if (!targetEmail) {
      toast({
        title: 'E-MAIL NÃO INFORMADO',
        description: 'CADASTRE UM E-MAIL ANTES DE DEFINIR A SENHA.',
        variant: 'destructive',
      })
      return
    }

    if (!credNewPassword || credNewPassword.trim().length < 6) {
      toast({
        title: 'SENHA INVÁLIDA',
        description:
          'A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS, MINÚSCULAS, NÚMEROS E CARACTERES ESPECIAIS.',
        variant: 'destructive',
      })
      return
    }

    setSavingPassword(true)
    try {
      const res = await setCollaboratorPassword({
        sellerId: selectedCollab.id,
        email: targetEmail,
        name: selectedCollab.name,
        newPassword: credNewPassword,
        unidade,
      })
      toast({
        title: 'SENHA DEFINIDA COM SUCESSO',
        description: (
          res?.message || `NOVA SENHA DEFINIDA PARA ${selectedCollab.name}`
        ).toUpperCase(),
      })
      setCredNewPassword('')
      loadData(search)
    } catch (err: any) {
      const errDescription = (err?.message || 'FALHA AO ATUALIZAR SENHA.').toUpperCase()
      toast({
        title: 'ERRO AO DEFINIR SENHA',
        description: errDescription,
        variant: 'destructive',
      })
    } finally {
      setSavingPassword(false)
    }
  }

  // Salvar PIN DO PONTO do Colaborador (Exclusivo para Administrador / Gestor)
  const handleSavePin = async () => {
    if (!selectedCollab) return
    const pinClean = credPin.trim()
    if (pinClean && !/^\d{4,6}$/.test(pinClean)) {
      toast({
        title: 'PIN INVÁLIDO',
        description: 'O PIN DO PONTO DEVE CONTER ENTRE 4 E 6 DÍGITOS NUMÉRICOS.',
        variant: 'destructive',
      })
      return
    }

    setSavingPin(true)
    try {
      const res = await setCollaboratorPin({
        sellerId: selectedCollab.id,
        pin: pinClean || undefined,
        pontoPorPin,
        unidade,
      })
      toast({
        title: 'PIN DO PONTO ATUALIZADO',
        description: res.message,
      })
      setCredPin('')
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO ATUALIZAR PIN',
        description: (err?.message || 'FALHA AO DEFINIR PIN DO PONTO.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setSavingPin(false)
    }
  }

  // Toggle da flag can_reset_password (exclusivo para o Administrador)
  const handleToggleDelegation = async (collab: CollaboratorModel) => {
    if (!isAdmin) return
    const newValue = !collab.can_reset_password
    setSavingDelegation(true)
    try {
      const updated = await updateCollaborator(collab.id, {
        can_reset_password: newValue,
      })
      if (selectedCollab && selectedCollab.id === collab.id) {
        setSelectedCollab(updated)
      }
      toast({
        title: 'DELEGAÇÃO ATUALIZADA',
        description: newValue
          ? `PERMISSÃO DE REDEFINIR SENHAS DELEGADA A ${collab.name.toUpperCase()}.`
          : `PERMISSÃO DE REDEFINIR SENHAS REVOGADA DE ${collab.name.toUpperCase()}.`,
      })
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'ERRO AO ATUALIZAR PERMISSÃO',
        description: err?.message || 'NÃO FOI POSSÍVEL ATUALIZAR A DELEGAÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setSavingDelegation(false)
    }
  }

  // Gerar link seguro de redefinição de senha
  const handleGenerateResetLink = async () => {
    const targetEmail = (selectedCollab?.email || email || '').trim().toLowerCase()
    if (!targetEmail) {
      toast({
        title: 'E-MAIL OBRIGATÓRIO',
        description: 'VINCULE UM E-MAIL AO COLABORADOR ANTES DE GERAR O LINK.',
        variant: 'destructive',
      })
      return
    }

    setGeneratingLink(true)
    try {
      const res = await generateCollaboratorResetLink({
        sellerId: selectedCollab?.id,
        email: targetEmail,
      })
      setGeneratedLink(res.fullUrl)
      toast({
        title: 'LINK GERADO COM SUCESSO',
        description: 'O LINK DE REDEFINIÇÃO FOI GERADO. COPIE OU ENVIE PELOS BOTÕES ABAIXO.',
      })
    } catch (err: any) {
      toast({
        title: 'ERRO AO GERAR LINK',
        description: (err?.message || 'FALHA AO GERAR LINK DE REDEFINIÇÃO.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setGeneratingLink(false)
    }
  }

  const handleCopyGeneratedLink = async () => {
    if (!generatedLink) return
    try {
      await navigator.clipboard.writeText(generatedLink)
      toast({
        title: 'LINK COPIADO',
        description: 'LINK DE REDEFINIÇÃO COPIADO PARA A ÁREA DE TRANSFERÊNCIA COM SUCESSO!',
      })
    } catch {
      toast({
        title: 'ERRO AO COPIAR',
        description: 'SELECIONE O LINK MANUALMENTE PARA COPIAR.',
        variant: 'destructive',
      })
    }
  }

  const handleOpenResetLinkWhatsApp = () => {
    if (!generatedLink || !selectedCollab) return
    const rawPhone = selectedCollab.whatsapp || selectedCollab.phone || ''
    const cleanDigits = rawPhone.replace(/\D/g, '')

    if (!cleanDigits) {
      toast({
        title: 'TELEFONE NÃO CADASTRADO',
        description: 'TELEFONE NÃO CADASTRADO PARA ESTE COLABORADOR.',
        variant: 'destructive',
      })
      return
    }

    let phoneWithDdi = cleanDigits
    if (phoneWithDdi.length === 10 || phoneWithDdi.length === 11) {
      phoneWithDdi = `55${phoneWithDdi}`
    }

    let absoluteUrl = generatedLink
    if (absoluteUrl.startsWith('/')) {
      const origin = typeof window !== 'undefined' && window.location ? window.location.origin : ''
      absoluteUrl = `${origin}${absoluteUrl}`
    }

    const collabName = (selectedCollab.name || 'COLABORADOR').trim().toUpperCase()
    const message = `OLÁ, ${collabName}! SEGUE SEU LINK DE REDEFINIÇÃO DE SENHA NO SISTEMA MRT BUSMAR: ${absoluteUrl}`
    const waUrl = `https://wa.me/${phoneWithDdi}?text=${encodeURIComponent(message)}`

    window.open(waUrl, '_blank', 'noopener,noreferrer')
  }

  const handleSendResetEmail = async () => {
    const targetEmail = (selectedCollab?.email || email || '').trim().toLowerCase()
    if (!targetEmail) return
    setSendingResetEmail(true)
    try {
      const res = await sendCollaboratorPasswordResetEmail(targetEmail)
      toast({ title: 'RECUPERAÇÃO ENVIADA', description: res.message.toUpperCase() })
    } catch (err: any) {
      toast({
        title: 'ENVIO INDISPONÍVEL',
        description: err?.message?.toUpperCase() || 'SERVIDOR DE E-MAIL NÃO DISPONÍVEL NO MOMENTO.',
        variant: 'destructive',
      })
    } finally {
      setSendingResetEmail(false)
    }
  }

  const handleSendResetWhatsApp = () => {
    const targetEmail = (selectedCollab?.email || email || '').trim().toLowerCase()
    const targetPhone = selectedCollab?.whatsapp || selectedCollab?.phone
    if (!targetPhone) {
      toast({
        title: 'WHATSAPP NÃO CADASTRADO',
        description: 'O COLABORADOR NÃO POSSUI NÚMERO DE CONTATO CADASTRADO.',
        variant: 'destructive',
      })
      return
    }

    const { url, phoneFormatted } = buildPasswordResetWhatsAppUrl({
      phoneOrWa: targetPhone,
      name: selectedCollab?.name || '',
      email: targetEmail,
      source: 'admin_collaborator',
    })
    toast({
      title: 'ABRINDO WHATSAPP...',
      description: `INICIANDO CONTATO COM ${phoneFormatted || targetPhone}.`,
    })
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }

  // Modais de Bloqueio/Desbloqueio
  const openBlockModal = async (collab: CollaboratorModel, action: 'block' | 'unblock') => {
    if (isCollaboratorAdmin(collab)) {
      toast({
        title: 'AÇÃO NÃO PERMITIDA',
        description: 'USUÁRIOS ADMINISTRADORES NÃO PODEM SER BLOQUEADOS NO SISTEMA.',
        variant: 'destructive',
      })
      return
    }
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
          title: 'COLABORADOR BLOQUEADO',
          description: `${collaboratorToBlock.name.toUpperCase()} TEVE SEU ACESSO SUSPENSO.`,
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
          title: 'COLABORADOR DESBLOQUEADO',
          description: `ACESSO RESTABELECIDO PARA ${collaboratorToBlock.name.toUpperCase()}.`,
        })
      }
      setBlockModalOpen(false)
      loadData(search)
      if (selectedCollab && selectedCollab.id === collaboratorToBlock.id) {
        setSelectedCollab({
          ...selectedCollab,
          is_blocked: blockActionType === 'block',
        })
      }
    } catch (err: any) {
      toast({
        title: 'ERRO AO PROCESSAR',
        description: err?.message || 'FALHA AO ALTERAR STATUS DE ACESSO.',
        variant: 'destructive',
      })
    } finally {
      setProcessingBlock(false)
    }
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho do Módulo de Credenciais — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/15 text-white flex items-center justify-center border border-white/30 shadow-xs shrink-0">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
                Segurança & Acesso
              </span>
              <span className="text-[11px] text-white/80 font-semibold uppercase">
                {collaborators.length}{' '}
                {collaborators.length === 1 ? 'colaborador' : 'colaboradores'}
              </span>
            </div>
            <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase">
              CREDENCIAIS DE COLABORADORES
            </h1>
            <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl uppercase">
              GESTÃO DE ACESSO AO SISTEMA, E-MAILS DE LOGIN, REDEFINIÇÃO DE SENHAS E LIBERAÇÕES
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin ? (
            <span className="text-[11px] uppercase font-bold text-white bg-white/20 px-3 py-1.5 rounded-full border border-white/30 flex items-center gap-1.5 shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5 text-white" />
              ADMINISTRADOR — CONTROLE TOTAL
            </span>
          ) : isAdministrativo ? (
            <span className="text-[11px] uppercase font-bold text-white bg-white/20 px-3 py-1.5 rounded-full border border-white/30 flex items-center gap-1.5">
              <UserCog className="h-3.5 w-3.5 text-white" />
              ADMINISTRATIVO — GERA E ALTERA SENHAS
            </span>
          ) : canReleaseSystem ? (
            <span className="text-[11px] uppercase font-bold text-white bg-white/20 px-3 py-1.5 rounded-full border border-white/30 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-white" />
              AUTORIZADO PARA LIBERAÇÃO
            </span>
          ) : (
            <span className="text-[11px] uppercase font-bold text-white/80 bg-white/10 px-3 py-1.5 rounded-full border border-white/20">
              MODO SOMENTE LEITURA
            </span>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(search)}
            className="h-9 px-3 rounded-xl border-white/30 bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase flex items-center gap-1.5 shadow-2xs"
            title="ATUALIZAR DADOS"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">ATUALIZAR</span>
          </Button>
        </div>
      </div>

      {/* Barra de Busca — Padrão Azul MRT Busmar (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 flex items-center gap-3">
        <Search className="h-4 w-4 text-white/80 shrink-0" />
        <Input
          type="text"
          placeholder="BUSCAR COLABORADOR POR NOME, CARGO, DEPARTAMENTO, CPF OU E-MAIL..."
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

      {/* Listagem de Colaboradores para Gestão de Credenciais */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68] uppercase font-semibold">
            CARREGANDO CREDENCIAIS E DADOS DE ACESSO...
          </p>
        </div>
      ) : collaborators.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-[#DCE8D6]">
          <Lock className="h-12 w-12 text-[#8FB887] mx-auto mb-3" />
          <h3 className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
            NENHUM COLABORADOR ENCONTRADO
          </h3>
          <p className="text-xs text-[#6E7A68] mt-1 mb-4 max-w-md mx-auto uppercase">
            {search
              ? 'NÃO ENCONTRAMOS NENHUM COLABORADOR COM OS TERMOS PESQUISADOS.'
              : 'NENHUM COLABORADOR CADASTRADO NO SISTEMA.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {collaborators.map((collab) => {
            const authInfo = authStatusMap[collab.id]
            const hasAuthAccount = Boolean(
              collab.has_login || collab.user_account || authInfo?.hasUserAccount,
            )
            const deptName =
              collab.expand?.department?.name || (collab.department ? 'DEPARTAMENTO' : 'GERAL')

            return (
              <div
                key={collab.id}
                onClick={() => openCredentialsModal(collab)}
                className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_16px_rgba(91,140,81,0.04)] hover:shadow-[0_6px_22px_rgba(91,140,81,0.08)] transition-all flex flex-col justify-between cursor-pointer hover:border-[#5B8C51]/60"
              >
                <div>
                  <div className="space-y-2.5 pb-3 border-b border-[#EDF4E9]">
                    <div className="flex items-center gap-3 w-full min-w-0">
                      <div className="h-11 w-11 rounded-2xl bg-[#EDF4E9] text-[#3F6B37] flex items-center justify-center font-serif italic font-bold text-lg border border-[#8FB887]/40 shrink-0 select-none">
                        {(collab.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          className="font-bold text-sm sm:text-base text-[#22301E] uppercase whitespace-normal break-words leading-snug tracking-tight"
                          title={(collab.name || '').toUpperCase()}
                        >
                          {(collab.name || 'COLABORADOR').toUpperCase()}
                        </h3>
                        <p className="text-[11px] text-[#6E7A68] font-medium uppercase truncate">
                          {collab.role || 'CARGO NÃO INFORMADO'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap w-full min-w-0">
                      {collab.is_blocked ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg font-bold text-[10.5px] border border-red-300 bg-red-100 text-red-800 uppercase shrink-0">
                          <UserX className="h-3 w-3" />
                          BLOQUEADO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg font-bold text-[10.5px] border border-emerald-300 bg-emerald-50 text-emerald-800 uppercase shrink-0">
                          <UserCheck2 className="h-3 w-3" />
                          ACESSO LIBERADO
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#EDF4E9] text-[#3F6B37] font-semibold text-[10.5px] border border-[#8FB887]/30 uppercase shrink-0 max-w-full truncate">
                        <Building2 className="h-3 w-3 shrink-0" />
                        <span className="truncate">{deptName.toUpperCase()}</span>
                      </span>

                      {hasAuthAccount ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-semibold text-[10.5px] border border-blue-200 uppercase shrink-0">
                          <KeyRound className="h-3 w-3" />
                          LOGIN VINCULADO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 font-semibold text-[10.5px] border border-amber-200 uppercase shrink-0">
                          <AlertCircle className="h-3 w-3" />
                          SEM CONTA ATIVA
                        </span>
                      )}

                      {/* Badge de PIN do Ponto Cadastrado */}
                      {collab.pin_ponto ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 font-semibold text-[10.5px] border border-emerald-200 uppercase shrink-0">
                          <KeyRound className="h-3 w-3 text-emerald-600" />
                          PIN PONTO ATIVO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gray-100 text-gray-600 font-medium text-[10.5px] border border-gray-200 uppercase shrink-0">
                          SEM PIN PONTO
                        </span>
                      )}

                      {/* Badge da Unidade do Usuário */}
                      {isCollaboratorAdmin(collab) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold text-[10.5px] uppercase shrink-0 bg-[#2D5A27] text-white">
                          UNIDADE: AMBAS (ADMINISTRADOR)
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold text-[10.5px] uppercase shrink-0 ${
                            (authInfo?.unidade || 'MATRIZ') === 'MATRIZ'
                              ? 'bg-[#2D5A27] text-white'
                              : 'bg-[#B45309] text-white'
                          }`}
                        >
                          UNIDADE: {authInfo?.unidade || 'MATRIZ'}
                        </span>
                      )}

                      {/* Badge de Delegação de Senhas (não se aplica a quem é administrador) */}
                      {!isCollaboratorAdmin(collab) && collab.can_reset_password && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-bold text-[10.5px] uppercase shrink-0 bg-purple-100 text-purple-900 border border-purple-300">
                          <UserCog className="h-3 w-3 text-purple-700" />
                          PODE REDEFINIR SENHAS
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Informações de Login do Card */}
                  <div className="pt-3 space-y-1.5">
                    <div className="text-xs text-[#22301E]">
                      <span className="text-[10.5px] font-bold text-[#6E7A68] uppercase block">
                        E-MAIL DE LOGIN:
                      </span>
                      {collab.email ? (
                        <span className="font-mono text-xs normal-case text-[#22301E] font-medium break-all select-all">
                          {collab.email}
                        </span>
                      ) : (
                        <span className="text-[11px] text-amber-700 font-semibold uppercase">
                          NENHUM E-MAIL VINCULADO
                        </span>
                      )}
                    </div>

                    {collab.cpf && (
                      <div className="text-xs text-[#6E7A68]">
                        <span className="text-[10px] font-bold uppercase">CPF: </span>
                        <span className="font-mono text-xs text-[#22301E]">{collab.cpf}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Botões de Ação do Card */}
                <div className="pt-4 mt-3 border-t border-[#EDF4E9] flex items-center justify-between gap-2">
                  {!isCollaboratorAdmin(collab) && canManagePasswords && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        openBlockModal(collab, collab.is_blocked ? 'unblock' : 'block')
                      }}
                      className={`h-8 px-2.5 rounded-xl text-xs font-bold uppercase ${
                        collab.is_blocked
                          ? 'text-emerald-700 hover:bg-emerald-50'
                          : 'text-red-600 hover:bg-red-50'
                      }`}
                      title={collab.is_blocked ? 'LIBERAR SISTEMA' : 'BLOQUEAR ACESSO'}
                    >
                      {collab.is_blocked ? (
                        <>
                          <UserCheck2 className="h-3.5 w-3.5 mr-1" />
                          LIBERAR
                        </>
                      ) : (
                        <>
                          <UserX className="h-3.5 w-3.5 mr-1" />
                          BLOQUEAR
                        </>
                      )}
                    </Button>
                  )}

                  {/* Se o colaborador for ADMINISTRADOR e o usuário logado for FINANCEIRO (não admin), não permite edição */}
                  {isCollaboratorAdmin(collab) && !isAdmin ? (
                    <div className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-500 uppercase ml-auto py-1 px-2 rounded-lg bg-gray-100 border border-gray-200">
                      <Lock className="h-3.5 w-3.5 text-gray-400" />
                      <span>GERENCIAMENTO RESTRITO AO ADMINISTRADOR</span>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        openCredentialsModal(collab)
                      }}
                      className="h-8 px-3.5 rounded-xl border-[#BCD4B4] bg-[#EDF4E9] text-[#2D5A27] hover:bg-[#DCE8D6] text-xs font-bold uppercase flex items-center gap-1.5 ml-auto shadow-2xs"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>GERENCIAR</span>
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE GESTÃO DE CREDENCIAIS INDIVIDUAL                                  */}
      {/* ========================================================================= */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] w-[95vw] sm:max-w-2xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="pb-3 border-b border-[#EDF4E9]">
            <DialogTitle className="font-serif italic text-lg sm:text-xl text-[#22301E] uppercase font-bold flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-[#5B8C51]" />
              CREDENCIAIS — {(selectedCollab?.name || 'COLABORADOR').toUpperCase()}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] uppercase font-medium">
              GERENCIAMENTO DE CONTA DE LOGIN, E-MAIL DE ACESSO E REDEFINIÇÃO DE SENHA NO SISTEMA
            </DialogDescription>
          </DialogHeader>

          {selectedCollab && (
            <div className="space-y-4 py-2">
              {/* Status de Acesso e Permissão */}
              {isCollaboratorAdmin(selectedCollab) ? (
                <div className="p-3.5 rounded-2xl bg-[#EDF4E9] border border-[#BCD4B4] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-[#3F6B37] uppercase block">
                        PERFIL ADMINISTRATIVO:
                      </span>
                      <strong className="text-xs uppercase font-bold text-[#2D5A27] flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#3F6B37]" />
                        ADMINISTRADOR — ACESSO TOTAL PERMANENTE (NÃO BLOQUEÁVEL)
                      </strong>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-[#2D5A27] text-white text-[10.5px] font-bold uppercase shadow-2xs">
                      ACESSO IRRESTRITO
                    </span>
                  </div>
                  {!isAdmin && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs uppercase font-bold flex items-center gap-2">
                      <Lock className="h-4 w-4 text-amber-700 shrink-0" />
                      <span>
                        ESTA É A CREDENCIAL DO ADMINISTRADOR. USUÁRIOS DO FINANCEIRO NÃO TÊM
                        PERMISSÃO PARA MEXER NESTA CONTA.
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-[#F7FAF5] border border-[#DCE8D6] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-[#6E7A68] uppercase block">
                      STATUS DE ACESSO ATUAL:
                    </span>
                    <strong
                      className={`text-xs uppercase font-bold ${
                        selectedCollab.is_blocked ? 'text-red-600' : 'text-emerald-700'
                      }`}
                    >
                      {selectedCollab.is_blocked ? 'BLOQUEADO' : 'LIBERADO (ACESSO ATIVO)'}
                    </strong>
                  </div>

                  {canManagePasswords && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setModalOpen(false)
                        openBlockModal(
                          selectedCollab,
                          selectedCollab.is_blocked ? 'unblock' : 'block',
                        )
                      }}
                      className={`h-8 px-3 rounded-xl text-xs font-bold uppercase shadow-xs ${
                        selectedCollab.is_blocked
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      {selectedCollab.is_blocked ? (
                        <>
                          <UserCheck2 className="h-3.5 w-3.5 mr-1" />
                          FAZER LIBERAÇÃO DO SISTEMA
                        </>
                      ) : (
                        <>
                          <UserX className="h-3.5 w-3.5 mr-1" />
                          BLOQUEAR ACESSO
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}

              {/* Banner de Permissão */}
              {!isAdmin && !canManagePasswords && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-amber-900">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] leading-relaxed uppercase">
                    <span className="font-bold">ACESSO RESTRITO A CREDENCIAIS:</span> VINCULAÇÃO E
                    EDIÇÃO DE E-MAIL E SENHA DESTE COLABORADOR SÃO EXCLUSIVAS DO{' '}
                    <strong>ADMINISTRATIVO</strong> OU <strong>ADMINISTRADOR</strong>.
                  </div>
                </div>
              )}

              {/* TOGGLE EXCLUSIVO DO ADMINISTRADOR: DELEGAÇÃO DE REDEFINIÇÃO DE SENHAS (apenas para não-administradores) */}
              {isAdmin && !isCollaboratorAdmin(selectedCollab) && (
                <div className="p-4 rounded-2xl bg-[#F4F9F2] border border-[#BCD4B4] space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <Label
                        htmlFor={`toggle-delegation-${selectedCollab.id}`}
                        className="text-xs font-bold text-[#22301E] uppercase flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserCog className="h-4 w-4 text-[#3F6B37]" />
                        PODE REDEFINIR SENHAS (DELEGAÇÃO ADMINISTRATIVA)
                      </Label>
                      <p className="text-[10.5px] text-[#6E7A68] uppercase leading-relaxed">
                        QUANDO ATIVADO, PERMITE QUE ESTE COLABORADOR DEFINA SENHAS E GERE LINKS DE
                        REDEFINIÇÃO PARA COLEGAS.
                      </p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      disabled={savingDelegation}
                      onClick={() => handleToggleDelegation(selectedCollab)}
                      className={`h-8 px-3 rounded-xl text-xs font-bold uppercase transition-all shadow-2xs ${
                        selectedCollab.can_reset_password
                          ? 'bg-purple-700 hover:bg-purple-800 text-white'
                          : 'bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300'
                      }`}
                    >
                      {savingDelegation
                        ? 'GRAVANDO...'
                        : selectedCollab.can_reset_password
                          ? 'DELEGADO (ATIVO)'
                          : 'NÃO DELEGADO'}
                    </Button>
                  </div>
                </div>
              )}

              {/* CAMPO UNIDADE OPERACIONAL (MATRIZ / FILIAL / AMBAS ADMINISTRADOR) */}
              {isCollaboratorAdmin(selectedCollab) ? (
                <div className="p-4 rounded-2xl bg-[#F4F9F2] border border-[#BCD4B4] space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold text-[#22301E] uppercase">
                      UNIDADE OPERACIONAL (PRODUÇÃO)
                    </Label>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#2D5A27] text-white text-[10.5px] font-bold uppercase">
                      AMBAS (ADMINISTRADOR)
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#3F6B37] font-semibold uppercase leading-relaxed">
                    COMO ADMINISTRADOR, ESTE USUÁRIO TEM ACESSO TOTAL E VÊ AMBAS AS UNIDADES (MATRIZ
                    E FILIAIS) NA PRODUÇÃO.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white border border-[#DCE8D6] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="credUnidadeSelect"
                      className="text-xs font-bold text-[#22301E] uppercase"
                    >
                      UNIDADE OPERACIONAL (PRODUÇÃO)
                    </Label>
                    {isAdmin && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={savingUnidade || !email}
                        onClick={handleSaveUnidade}
                        className="h-7 px-3 rounded-lg bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[11px] font-bold uppercase"
                      >
                        {savingUnidade ? 'GRAVANDO...' : 'SALVAR UNIDADE'}
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold uppercase text-[#22301E]">
                      <input
                        type="radio"
                        name="collabUnidade"
                        value="MATRIZ"
                        disabled={!isAdmin}
                        checked={unidade === 'MATRIZ'}
                        onChange={() => setUnidade('MATRIZ')}
                        className="h-4 w-4 text-[#2D5A27] focus:ring-[#2D5A27]"
                      />
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#2D5A27] text-white text-[10.5px]">
                        MATRIZ (VÊ TUDO)
                      </span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold uppercase text-[#22301E]">
                      <input
                        type="radio"
                        name="collabUnidade"
                        value="FILIAL"
                        disabled={!isAdmin}
                        checked={unidade === 'FILIAL'}
                        onChange={() => setUnidade('FILIAL')}
                        className="h-4 w-4 text-[#B45309] focus:ring-[#B45309]"
                      />
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#B45309] text-white text-[10.5px]">
                        FILIAL (SOMENTE FILIAL)
                      </span>
                    </label>
                  </div>
                  <p className="text-[10.5px] text-[#6E7A68] uppercase">
                    DEFINE A VISIBILIDADE DO USUÁRIO NO MÓDULO PRODUÇÃO &gt; DISTRIBUIÇÃO.
                    {!isAdmin && ' (SOMENTE O ADMINISTRADOR PODE ALTERAR A UNIDADE)'}
                  </p>
                </div>
              )}

              {/* VINCULAÇÃO DE E-MAIL */}
              <div className="p-4 rounded-2xl bg-white border border-[#DCE8D6] space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="credEmailInput"
                    className="text-xs font-bold text-[#22301E] uppercase"
                  >
                    E-MAIL DE LOGIN
                  </Label>
                  {isAdmin && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        savingEmail ||
                        !email.trim() ||
                        email.trim().toLowerCase() === (selectedCollab.email || '').toLowerCase()
                      }
                      onClick={handleSaveEmail}
                      className="h-7 px-3 rounded-lg bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-[11px] font-bold uppercase"
                    >
                      {savingEmail ? 'GRAVANDO...' : 'SALVAR E-MAIL'}
                    </Button>
                  )}
                </div>
                <Input
                  id="credEmailInput"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-allow-lowercase="true"
                  placeholder="colaborador@mrtbusmar.com.br"
                  value={email}
                  disabled={!isAdmin}
                  onChange={(e) => setEmail(e.target.value.toLowerCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs normal-case disabled:bg-gray-100 disabled:text-gray-700 disabled:cursor-not-allowed"
                />
                <p className="text-[10.5px] text-[#6E7A68] uppercase">
                  ESTE ENDEREÇO É O IDENTIFICADOR ÚNICO PARA ENTRADA NO MRT BUSMAR.
                  {!isAdmin && ' (SOMENTE O ADMINISTRADOR PODE VINCULAR OU ALTERAR O E-MAIL)'}
                </p>
              </div>

              {/* BLOCO: PIN DO PONTO (MODO QUIOSQUE DA PRODUÇÃO) */}
              <div className="p-4 rounded-2xl bg-white border border-[#DCE8D6] space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-lg bg-[#EDF4E9] text-[#2D5A27] flex items-center justify-center font-bold text-xs">
                      PIN
                    </div>
                    <div>
                      <span className="text-xs font-bold text-[#22301E] uppercase block">
                        PIN DO PONTO (COMPUTADOR DA PRODUÇÃO)
                      </span>
                      <span className="text-[10px] text-[#6E7A68] uppercase">
                        MARCAÇÃO RÁPIDA DE 4 A 6 NÚMEROS NO COMPUTADOR COMPARTILHADO DA FÁBRICA
                      </span>
                    </div>
                  </div>

                  {selectedCollab.pin_ponto ? (
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10.5px] uppercase border border-emerald-300">
                      PIN CONFIGURADO
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold text-[10.5px] uppercase border border-amber-300">
                      SEM PIN DEFINIDO
                    </span>
                  )}
                </div>

                {isAdmin ? (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={showCredPin ? 'text' : 'password'}
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          placeholder={
                            selectedCollab.pin_ponto
                              ? 'DIGITE NOVO PIN DE 4 A 6 NÚMEROS...'
                              : 'DEFINIR PIN PESSOAL (4 A 6 NÚMEROS)...'
                          }
                          value={credPin}
                          onChange={(e) =>
                            setCredPin(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          className="h-10 pr-10 rounded-xl border-[#DCE8D6] font-mono text-xs uppercase"
                        />
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => setShowCredPin(!showCredPin)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
                        >
                          {showCredPin ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        disabled={savingPin || (!credPin && !selectedCollab.pin_ponto)}
                        onClick={handleSavePin}
                        className="h-10 px-4 rounded-xl bg-[#2D5A27] hover:bg-[#22441D] text-white text-xs font-bold uppercase shadow-2xs"
                      >
                        {savingPin ? 'SALVANDO...' : 'SALVAR PIN'}
                      </Button>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7FAF5] border border-[#DCE8D6]">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold uppercase text-[#22301E]">
                        <input
                          type="checkbox"
                          checked={pontoPorPin}
                          onChange={(e) => setPontoPorPin(e.target.checked)}
                          className="h-4 w-4 rounded text-[#2D5A27] focus:ring-[#2D5A27]"
                        />
                        <span>COLABORADOR DA PRODUÇÃO (MARCAÇÃO POR PIN NO QUIOSQUE)</span>
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={savingPin}
                        onClick={handleSavePin}
                        className="h-6 px-2 text-[10px] uppercase font-bold text-[#2D5A27] hover:bg-[#EDF4E9]"
                      >
                        APLICAR REGRA
                      </Button>
                    </div>

                    <p className="text-[10px] text-[#6E7A68] uppercase">
                      O PIN É ARMAZENADO DE FORMA SEGURA COM CRIPTOGRAFIA HASH NO BANCO E NUNCA É
                      EXIBIDO EM TEXTO PURO.
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-600 uppercase font-medium">
                    APENAS O ADMINISTRADOR PODE VISUALIZAR A SITUAÇÃO E DEFINIR O PIN DO PONTO DO
                    COLABORADOR.
                  </div>
                )}
              </div>

              {/* DEFINIÇÃO / REDEFINIÇÃO DE SENHA */}
              {isCollaboratorAdmin(selectedCollab) && !isAdmin ? (
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-xs text-gray-700 uppercase font-semibold flex items-center gap-2">
                  <Lock className="h-4 w-4 text-gray-500 shrink-0" />
                  <span>
                    A SENHA E DADOS DE ACESSO DO ADMINISTRADOR SÓ PODEM SER ALTERADOS PELO PRÓPRIO
                    ADMINISTRADOR.
                  </span>
                </div>
              ) : canManagePasswords ? (
                <div className="p-4 rounded-2xl bg-white border border-[#DCE8D6] space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold text-[#22301E] uppercase">
                      DEFINIR / REDEFINIR SENHA DE ACESSO
                    </span>
                    <div className="flex items-center gap-1 bg-[#F0F5EE] p-0.5 rounded-lg border border-[#DCE8D6]">
                      <button
                        type="button"
                        onClick={() => setCredPasswordMode('manual')}
                        className={`px-2 py-1 text-[10.5px] rounded font-semibold uppercase ${
                          credPasswordMode === 'manual' ? 'bg-white shadow-xs' : 'text-gray-600'
                        }`}
                      >
                        MANUAL
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCredPasswordMode('auto')
                          setCredNewPassword(generateRandomPassword(8))
                        }}
                        className={`px-2 py-1 text-[10.5px] rounded font-semibold uppercase ${
                          credPasswordMode === 'auto' ? 'bg-white shadow-xs' : 'text-gray-600'
                        }`}
                      >
                        AUTOMÁTICA
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="relative">
                      <Input
                        id="credNewPasswordInput"
                        type={showCredPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        autoCapitalize="none"
                        spellCheck={false}
                        data-allow-lowercase="true"
                        placeholder="DIGITE A NOVA SENHA (MÍNIMO 6 DÍGITOS)"
                        value={credNewPassword}
                        onChange={(e) => setCredNewPassword(e.target.value)}
                        className="h-10 rounded-xl border-[#DCE8D6] bg-white font-mono text-xs pr-16 normal-case"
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
                    <p className="text-[10px] text-[#6E7A68] uppercase font-medium">
                      A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS,
                      MINÚSCULAS, NÚMEROS E CARACTERES ESPECIAIS.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                    <Button
                      type="button"
                      disabled={savingPassword || !credNewPassword || credNewPassword.length < 6}
                      onClick={handleSavePassword}
                      className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase shadow-xs"
                    >
                      {savingPassword ? 'GRAVANDO SENHA...' : 'SALVAR NOVA SENHA'}
                    </Button>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={generatingLink || !email}
                        onClick={handleGenerateResetLink}
                        className="h-9 px-3 rounded-xl border-purple-300 bg-purple-50 text-xs font-bold text-purple-900 uppercase hover:bg-purple-100"
                        title="GERAR LINK PARA COPIAR E ENVIAR POR WHATSAPP OU E-MAIL"
                      >
                        <LinkIcon className="h-3.5 w-3.5 mr-1 text-purple-700" />
                        <span>{generatingLink ? 'GERANDO...' : 'REDEFINIR POR LINK'}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={sendingResetEmail || !email}
                        onClick={handleSendResetEmail}
                        className="h-9 px-3 rounded-xl border-[#DCE8D6] text-xs font-bold text-[#3F6B37] uppercase hover:bg-[#EDF4E9]"
                        title="ENVIAR LINK DE REDEFINIÇÃO POR E-MAIL"
                      >
                        <Mail className="h-3.5 w-3.5 mr-1" />
                        <span>POR E-MAIL</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleSendResetWhatsApp}
                        className="h-9 px-3 rounded-xl border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-900 hover:bg-emerald-100 uppercase"
                        title="ENVIAR LINK POR WHATSAPP"
                      >
                        <MessageSquare className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                        <span>WHATSAPP</span>
                      </Button>
                    </div>
                  </div>

                  {/* BLOCO DO LINK GERADO COM BOTÃO COPIAR E ABRIR NO WHATSAPP */}
                  {generatedLink && (
                    <div className="mt-3 p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="text-[11px] font-bold uppercase text-purple-900 flex items-center gap-1.5">
                          <LinkIcon className="h-3.5 w-3.5 text-purple-700" />
                          LINK DE REDEFINIÇÃO GERADO:
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleOpenResetLinkWhatsApp}
                            className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold uppercase flex items-center gap-1 shadow-2xs"
                            title="ABRIR WHATSAPP DO ADMINISTRADOR COM A MENSAGEM PRONTA"
                          >
                            <MessageSquare className="h-3 w-3" />
                            <span>ABRIR NO WHATSAPP</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleCopyGeneratedLink}
                            className="h-7 px-2.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-[10.5px] font-bold uppercase flex items-center gap-1 shadow-2xs"
                          >
                            <Copy className="h-3 w-3" />
                            <span>COPIAR LINK</span>
                          </Button>
                        </div>
                      </div>
                      <Input
                        readOnly
                        value={generatedLink}
                        onFocus={(e) => e.target.select()}
                        className="h-9 rounded-xl border-purple-200 bg-white font-mono text-[11px] normal-case text-purple-950"
                      />
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
                        <p className="text-[10.5px] font-bold uppercase leading-tight">
                          AVISO: O ENVIO AUTOMÁTICO DE MENSAGEM PELO WHATSAPP NÃO É POSSÍVEL NESTA
                          APLICAÇÃO. O BOTÃO ACIMA ABRE O WHATSAPP DO ADMINISTRADOR COM A MENSAGEM
                          PRONTA PARA VOCÊ ENVIAR AO COLABORADOR.
                        </p>
                      </div>
                      <p className="text-[10px] text-purple-800 uppercase font-medium">
                        COPIE ESTE LINK OU ABRA NO WHATSAPP PARA ENVIAR AO COLABORADOR. O LINK
                        PERMITE A CRIAÇÃO DE UMA NOVA SENHA.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-xs text-gray-600 uppercase">
                  A DEFINIÇÃO E REDEFINIÇÃO DE SENHA SÃO PERMITIDAS AO{' '}
                  <strong>ADMINISTRADOR</strong> OU A QUEM ELE DELEGAR.
                </div>
              )}
            </div>
          )}

          <DialogFooter className="pt-2 border-t border-[#EDF4E9]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="h-9 px-4 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase text-[#4A5545] hover:bg-[#EDF4E9]"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL DE CONFIRMAÇÃO DE BLOQUEIO / DESBLOQUEIO DE ACESSO                  */}
      {/* ========================================================================= */}
      <Dialog open={blockModalOpen} onOpenChange={setBlockModalOpen}>
        <DialogContent className="rounded-3xl border-[#DCE8D6] max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-lg uppercase flex items-center gap-2">
              {blockActionType === 'block' ? (
                <>
                  <UserX className="h-5 w-5 text-red-600" />
                  BLOQUEAR ACESSO AO SISTEMA
                </>
              ) : (
                <>
                  <UserCheck2 className="h-5 w-5 text-emerald-700" />
                  FAZER LIBERAÇÃO DO SISTEMA
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs uppercase">
              {blockActionType === 'block'
                ? `SUSPENDER IMEDIATAMENTE O ACESSO DE ${(collaboratorToBlock?.name || '').toUpperCase()} AO SISTEMA MRT BUSMAR.`
                : `RESTABELECER O ACESSO DE ${(collaboratorToBlock?.name || '').toUpperCase()} AO SISTEMA MRT BUSMAR.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E] uppercase">
                MOTIVO / JUSTIFICATIVA DA AÇÃO (OPCIONAL)
              </Label>
              <Textarea
                placeholder={
                  blockActionType === 'block'
                    ? 'INFORME O MOTIVO DO BLOQUEIO (EX.: FÉRIAS, AFASTAMENTO, ENCERRAMENTO DE CONTRATO)...'
                    : 'INFORME O MOTIVO DO DESBLOQUEIO (EX.: RETORNO DE FÉRIAS, LIBERAÇÃO AUTORIZADA)...'
                }
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="rounded-xl border-[#DCE8D6] text-xs uppercase"
                rows={3}
              />
            </div>

            {/* Histórico Recente de Auditoria de Bloqueios */}
            {loadingAuditHistory ? (
              <p className="text-[11px] text-gray-500 uppercase">CARREGANDO HISTÓRICO...</p>
            ) : collabAuditHistory.length > 0 ? (
              <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9]">
                <span className="text-[10.5px] font-bold text-[#6E7A68] uppercase block">
                  ÚLTIMAS ALTERAÇÕES REGISTRADAS:
                </span>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {collabAuditHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-2 rounded-lg bg-gray-50 border border-gray-200 text-[10.5px] text-gray-700 uppercase"
                    >
                      <div className="flex justify-between font-bold">
                        <span>{h.action === 'block' ? 'BLOQUEADO' : 'DESBLOQUEADO'}</span>
                        <span>{new Date(h.created).toLocaleDateString('pt-BR')}</span>
                      </div>
                      <p className="text-[10px] text-gray-500">
                        POR: {h.admin_name} {h.reason ? `— MOTIVO: ${h.reason}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={processingBlock}
              onClick={() => setBlockModalOpen(false)}
              className="rounded-xl text-xs uppercase font-bold"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={processingBlock}
              onClick={handleConfirmBlockAction}
              className={`rounded-xl text-xs uppercase font-bold text-white ${
                blockActionType === 'block'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {processingBlock
                ? 'PROCESSANDO...'
                : blockActionType === 'block'
                  ? 'CONFIRMAR BLOQUEIO'
                  : 'CONFIRMAR LIBERAÇÃO'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
