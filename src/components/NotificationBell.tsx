import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import {
  createNotificationQueryGate,
  type NotificationQueryGateHandle,
} from '@/lib/notificationQueryGate'
import {
  Bell,
  Check,
  ExternalLink,
  MessageCircle,
  Mail,
  Eye,
  Star,
  CheckCheck,
  Loader2,
  CheckCircle,
  XCircle,
  CreditCard,
  Clock,
  ShieldAlert,
  Wrench,
  Volume2,
  VolumeX,
  Lightbulb,
  Timer,
  Trash2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { getUserCanonicalRole, getRolePermissionsMap } from '@/services/rolePermissions'
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  deleteAllNotifications,
  type NotificationModel,
} from '@/services/notifications'
import { getUserPreference, setUserPreference } from '@/services/userPreferences'
import { isUserAdmin } from '@/services/menuPermissions'
import pb from '@/lib/pocketbase/client'
import {
  canUserReleaseOvertime,
  decideOvertimeFromBell,
  dismissHoraRequestNotification,
} from '@/services/horaRequest'

function playNotificationAudio(type: string) {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const ctx = new AudioContextClass()
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => null)
    }

    const now = ctx.currentTime

    // 1) credit_approved: tom ascendente 587→880Hz / 120ms
    if (type === 'credit_approved') {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(587, now)
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12)

      gain.gain.setValueAtTime(0.001, now)
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.12)
      setTimeout(() => ctx.close().catch(() => null), 250)
      return
    }

    // 2) credit_rejected: duplo descendente 440→330Hz / 140ms
    if (type === 'credit_rejected') {
      // Primeiro tom: 0 até 0.06s
      const osc1 = ctx.createOscillator()
      const gain1 = ctx.createGain()
      osc1.type = 'sawtooth'
      osc1.frequency.setValueAtTime(440, now)
      osc1.frequency.exponentialRampToValueAtTime(330, now + 0.06)
      gain1.gain.setValueAtTime(0.001, now)
      gain1.gain.exponentialRampToValueAtTime(0.18, now + 0.01)
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.06)
      osc1.connect(gain1)
      gain1.connect(ctx.destination)
      osc1.start(now)
      osc1.stop(now + 0.06)

      // Segundo tom: 0.07s até 0.14s
      const osc2 = ctx.createOscillator()
      const gain2 = ctx.createGain()
      osc2.type = 'sawtooth'
      osc2.frequency.setValueAtTime(440, now + 0.07)
      osc2.frequency.exponentialRampToValueAtTime(330, now + 0.14)
      gain2.gain.setValueAtTime(0.001, now + 0.07)
      gain2.gain.exponentialRampToValueAtTime(0.18, now + 0.08)
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.14)
      osc2.connect(gain2)
      gain2.connect(ctx.destination)
      osc2.start(now + 0.07)
      osc2.stop(now + 0.14)

      setTimeout(() => ctx.close().catch(() => null), 300)
      return
    }

    // 3) credit_request (ou credit_analysis_requested/credit_release_requested): clique 660Hz / 80ms
    if (
      type === 'credit_request' ||
      type === 'credit_analysis_requested' ||
      type === 'credit_release_requested'
    ) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(660, now)
      gain.gain.setValueAtTime(0.001, now)
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.08)
      setTimeout(() => ctx.close().catch(() => null), 200)
      return
    }
  } catch (err) {
    console.warn('Erro ao emitir áudio de notificação:', err)
  }
}

// Chave da preferência por usuário para silenciar o SOM de aprovação de proposta
// (apenas GERENTE e ADMINISTRADOR podem silenciar; o vendedor responsável sempre ouve)
const APPROVAL_SOUND_MUTE_KEY = 'proposal_approval_sound_muted'

/**
 * SOM de sino para APROVAÇÃO DE PROPOSTA pelo cliente (Web Audio API, sem arquivos externos).
 * Dois toques ascendentes de sino (ding-ding), distintos dos beeps de crédito.
 */
// [0.0.797] Mapeia o tipo da notificação para a chave de módulo da matriz de permissões
// (usada pela regra: PRODUÇÃO só vê notificações destinadas a ele ou do módulo permitido)
function getNotificationModuleKey(type: string): string {
  switch (type) {
    case 'proposal_viewed':
    case 'proposal_rated':
    case 'proposal_approved':
    case 'proposal_rejected':
    case 'proposal_sent_whatsapp':
    case 'proposal_sent_email':
      return 'propostas'
    case 'order_sent_whatsapp':
    case 'order_sent_email':
    case 'order_viewed':
      return 'ordens_servico'
    case 'credit_request':
    case 'credit_approved':
    case 'credit_rejected':
    case 'credit_analysis_requested':
    case 'credit_analysis_completed':
    case 'credit_release_requested':
      return 'analise_credito'
    case 'maintenance_request':
      return 'manutencao'
    case 'suggestion':
      return 'sugestoes_ideias'
    case 'pos_venda_pendencia':
      return 'crm_pos_venda'
    default:
      return ''
  }
}

function playApprovalAudio() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const ctx = new AudioContextClass()
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => null)
    }

    const now = ctx.currentTime
    const tones: Array<{ f1: number; f2: number; t: number }> = [
      { f1: 880, f2: 1174.7, t: 0 },
      { f1: 1174.7, f2: 1568, t: 0.16 },
    ]

    for (const tone of tones) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(tone.f1, now + tone.t)
      osc.frequency.exponentialRampToValueAtTime(tone.f2, now + tone.t + 0.12)

      gain.gain.setValueAtTime(0.001, now + tone.t)
      gain.gain.exponentialRampToValueAtTime(0.25, now + tone.t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + tone.t + 0.25)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + tone.t)
      osc.stop(now + tone.t + 0.26)
    }

    setTimeout(() => ctx.close().catch(() => null), 800)
  } catch (err) {
    console.warn('Erro ao emitir som de aprovação de proposta:', err)
  }
}

// [0.0.1081] Estado da decisão de hora extra por notificação (sino)
interface HoraDecisionState {
  deciding: boolean
  done: boolean
}

export function NotificationBell() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<NotificationModel[]>([])
  const [userRole, setUserRole] = useState<string>('ADMINISTRADOR')
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  // SOM DE APROVAÇÃO: identificação do vendedor responsável e do perfil gerente/admin
  const sellerNameRef = useRef<string>('')
  const sellerIdRef = useRef<string>('')
  const isManagerOrAdminRef = useRef(false)
  // [0.0.819] COMERCIAL também ouve o som de aprovação de PS (igual ao administrador)
  const isComercialRef = useRef(false)
  // [0.0.797] Módulos com permissão do cargo PRODUÇÃO (filtro de notificações do sino)
  const [productionAllowedModules, setProductionAllowedModules] = useState<Set<string>>(new Set())
  const [isManagerOrAdminUser, setIsManagerOrAdminUser] = useState(false)
  const [approvalSoundMuted, setApprovalSoundMuted] = useState(false)
  const approvalSoundMutedRef = useRef(false)

  // [0.0.1081] FLUXO DE HORA EXTRA: decisão direto no sino
  const { toast } = useToast()
  const [horaDecisionStates, setHoraDecisionStates] = useState<Record<string, HoraDecisionState>>(
    {},
  )
  const canReleaseOvertimeRef = useRef<boolean | null>(null)
  const [canReleaseOvertime, setCanReleaseOvertime] = useState<boolean | null>(null)

  // Carrega a permissão granular LIBERAR HORA (admin/diretor sempre podem)
  useEffect(() => {
    let active = true
    if (!user) {
      canReleaseOvertimeRef.current = null
      setCanReleaseOvertime(null)
      return
    }
    canUserReleaseOvertime(user)
      .then((allowed) => {
        if (active) {
          canReleaseOvertimeRef.current = allowed
          setCanReleaseOvertime(allowed)
        }
      })
      .catch(() => null)
    return () => {
      active = false
    }
  }, [user])

  // Carrega: (1) nome do colaborador/vendedor vinculado ao usuário logado,
  // (2) se o usuário é GERENTE/ADMINISTRADOR, (3) preferência de silenciar o som
  useEffect(() => {
    let active = true
    if (!user) {
      sellerNameRef.current = ''
      isManagerOrAdminRef.current = false
      setIsManagerOrAdminUser(false)
      return
    }

    const email = String(user?.email || '')
      .trim()
      .toLowerCase()
    const roleStr = String((user as unknown as { role?: string })?.role || '')
      .trim()
      .toLowerCase()

    const admin =
      roleStr === 'admin' ||
      (user as unknown as { is_admin?: boolean })?.is_admin === true ||
      email.includes('admin') ||
      email === 'marcostraca@icloud.com'

    const gerente =
      roleStr === 'gerente' ||
      roleStr === 'manager' ||
      email.includes('gerente') ||
      email.includes('financeiro') ||
      email === 'marcos@mrtbusmar.com.br'

    const managerOrAdmin = admin || gerente
    isManagerOrAdminRef.current = managerOrAdmin
    setIsManagerOrAdminUser(managerOrAdmin)

    if (email) {
      // Nome do vendedor/colaborador vinculado (para casar com metadata.responsibleName)
      pb.collection('sellers')
        .getFirstListItem(`email = "${email}"`, { requestKey: null })
        .then((rec) => {
          if (active) {
            sellerNameRef.current = String(rec?.name || '')
              .trim()
              .toUpperCase()
            sellerIdRef.current = String(rec?.id || '')
          }
        })
        .catch(() => {
          if (active) {
            sellerNameRef.current = ''
            sellerIdRef.current = ''
          }
        })
    }

    if (managerOrAdmin) {
      getUserPreference<boolean>(APPROVAL_SOUND_MUTE_KEY, false)
        .then((muted) => {
          if (active) {
            const safeMuted = muted === true
            setApprovalSoundMuted(safeMuted)
            approvalSoundMutedRef.current = safeMuted
          }
        })
        .catch(() => null)
    }

    return () => {
      active = false
    }
  }, [user])

  const toggleApprovalSound = useCallback(() => {
    const next = !approvalSoundMutedRef.current
    approvalSoundMutedRef.current = next
    setApprovalSoundMuted(next)
    setUserPreference<boolean>(APPROVAL_SOUND_MUTE_KEY, next).catch(() => null)
  }, [])

  // Identifica o cargo do usuário para aplicação das regras de entrega de notificações comerciais
  useEffect(() => {
    let active = true
    if (user) {
      getUserCanonicalRole(user)
        .then((r) => {
          if (active) {
            setUserRole(r)
            isComercialRef.current = r === 'COMERCIAL'
          }
          // [0.0.797] Cargo PRODUÇÃO: carrega os módulos com permissão para o filtro do sino
          if (active && r === 'PRODUÇÃO') {
            getRolePermissionsMap('PRODUÇÃO')
              .then((map) => {
                if (active) {
                  const allowed = new Set<string>()
                  Object.entries(map || {}).forEach(([k, v]) => {
                    if (v === true) allowed.add(k)
                  })
                  setProductionAllowedModules(allowed)
                }
              })
              .catch(() => null)
          }
        })
        .catch(() => {
          if (active) {
            setUserRole('ADMINISTRATIVO')
            isComercialRef.current = false
          }
        })
    }
    return () => {
      active = false
    }
  }, [user])

  const isProductionRole = userRole === 'PRODUÇÃO'
  const isFilialUnit = (user?.unidade || '').toUpperCase() === 'FILIAL'

  // [0.0.1081] Decisão de hora extra direto no sino (LIBERAR / NÃO LIBERAR)
  const handleHoraDecision = async (notif: NotificationModel, approved: boolean) => {
    const requestId = String(notif.metadata?.overtime_request_id || '')
    if (!requestId) {
      toast({
        title: 'REGISTRO DA SOLICITAÇÃO NÃO LOCALIZADO',
        description: 'NÃO FOI POSSÍVEL VINCULAR ESTA NOTIFICAÇÃO À SOLICITAÇÃO DE HORA EXTRA.',
        variant: 'destructive',
      })
      return
    }
    setHoraDecisionStates((prev) => ({
      ...prev,
      [notif.id]: { deciding: true, done: false },
    }))
    try {
      let allowed = canReleaseOvertimeRef.current === true
      if (allowed === false) {
        // Revalida na hora da decisão (a permissão pode ter mudado de sessão)
        allowed = await canUserReleaseOvertime(user)
      }
      if (!allowed) {
        setHoraDecisionStates((prev) => ({
          ...prev,
          [notif.id]: { deciding: false, done: false },
        }))
        toast({
          title: 'SEM PERMISSÃO PARA LIBERAR HORA',
          description:
            'VOCÊ NÃO TEM PERMISSÃO PARA LIBERAR HORA EXTRA. SOLICITE AO ADMINISTRADOR O ACESSO EM PERMISSÕES > LIBERAR HORA.',
          variant: 'destructive',
        })
        return
      }

      const approverName =
        String(user?.name || '').trim() || String(user?.email || '').split('@')[0] || 'RESPONSÁVEL'
      await decideOvertimeFromBell({
        requestId,
        approved,
        approverUserId: String(user?.id || ''),
        approverName,
      })
      await dismissHoraRequestNotification(notif.id)

      setHoraDecisionStates((prev) => ({
        ...prev,
        [notif.id]: { deciding: false, done: true },
      }))
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)))
      toast({
        title: approved ? 'HORA EXTRA LIBERADA!' : 'HORA EXTRA NÃO LIBERADA.',
        description: approved
          ? `AUTORIZADOS ${String(notif.metadata?.minutes || '')} MINUTOS PARA ${String(
              notif.metadata?.seller_name || '',
            ).toUpperCase()}. O SOLICITANTE FOI AVISADO NO SINO.`
          : `SOLICITAÇÃO DE ${String(notif.metadata?.seller_name || '').toUpperCase()} RECUSADA. O SOLICITANTE FOI AVISADO NO SINO.`,
      })
    } catch (err: unknown) {
      setHoraDecisionStates((prev) => ({
        ...prev,
        [notif.id]: { deciding: false, done: false },
      }))
      toast({
        title: 'ERRO AO REGISTRAR DECISÃO',
        description: String(
          (err as Error)?.message || 'FALHA AO REGISTRAR A DECISÃO.',
        ).toUpperCase(),
        variant: 'destructive',
      })
    }
  }

  const fetchNotifs = useCallback(
    async (isRealtimeEvent = false) => {
      if (!user) return
      try {
        const rawList = await getNotifications({
          userId: user.id,
          limit: 60,
        })

        // Filtro de permissões por perfil:
        // 1. Cargo PRODUÇÃO não recebe notificações de aprovação comercial
        // 2. FILIAL só recebe se a proposta/evento for dela
        const filteredList = rawList.filter((notif) => {
          const isApprovalNotif =
            notif.type === 'proposal_approved' || notif.type === 'proposal_rejected'

          if (isApprovalNotif) {
            // Regra 3: Cargo PRODUÇÃO não recebe notificações de aprovação (não é do fluxo comercial)
            if (isProductionRole) {
              return false
            }

            // Regra 3: Filial só recebe se a proposta for dela (localExecucao === 'Filial')
            if (isFilialUnit) {
              const metaLocal = (notif.metadata?.localExecucao || '')
                .toString()
                .trim()
                .toUpperCase()
              if (metaLocal !== 'FILIAL' && metaLocal !== 'MATRIZ E FILIAL') {
                return false
              }
            }
          }

          // [0.0.797] REGRA PEDIDA: usuário de PRODUÇÃO só vê notificações DESTINADAS a ele
          // (target_user / target_collaborador) ou do módulo ao qual tem permissão.
          if (isProductionRole) {
            const isDirectlyAddressed =
              notif.target_user === user.id ||
              (Boolean(sellerIdRef.current) && notif.target_collaborator === sellerIdRef.current)

            if (!isDirectlyAddressed) {
              const notifModuleKey = getNotificationModuleKey(notif.type)
              if (!notifModuleKey || !productionAllowedModules.has(notifModuleKey)) {
                return false
              }
            }
          }

          return true
        })

        // [0.0.1121] limite de exibição do sino aplicado após os filtros de perfil
        const list = filteredList.slice(0, 30)

        if (isRealtimeEvent) {
          // Identifica novidade não lida e toca beep para notificações de crédito
          setNotifications((prevList) => {
            const prevIds = new Set(prevList.map((p) => p.id))
            const incomingUnread = list.filter((n) => !n.read && !prevIds.has(n.id))
            for (const item of incomingUnread) {
              if (
                item.type === 'credit_approved' ||
                item.type === 'credit_rejected' ||
                item.type === 'credit_request' ||
                item.type === 'credit_analysis_requested' ||
                item.type === 'credit_release_requested'
              ) {
                playNotificationAudio(item.type)
                break
              }

              // SOM DE APROVAÇÃO DE PROPOSTA PELO CLIENTE:
              // - Vendedor responsável: sempre toca;
              // - Gerente/Administrador: toca somente se não silenciou na preferência própria.
              if (item.type === 'proposal_approved') {
                const responsible = String(item.metadata?.responsibleName || '')
                  .trim()
                  .toUpperCase()
                const sellerName = sellerNameRef.current
                const isResponsibleSeller =
                  responsible.length > 0 && sellerName.length > 0 && responsible === sellerName
                const loggedName = String(user?.name || '')
                  .trim()
                  .toUpperCase()
                const loggedEmail = String(user?.email || '')
                  .trim()
                  .toLowerCase()
                const isResponsibleLogged =
                  responsible.length > 0 &&
                  (responsible === loggedName || responsible === loggedEmail)

                if (isResponsibleSeller || isResponsibleLogged) {
                  playApprovalAudio()
                } else if (
                  (isManagerOrAdminRef.current && !approvalSoundMutedRef.current) ||
                  isComercialRef.current
                ) {
                  // [0.0.819] COMERCIAL ouve o som de aprovação de PS como o administrador
                  playApprovalAudio()
                }
                break
              }

              // [0.0.1081] RESULTADO DA HORA EXTRA: som SOMENTE para o solicitante
              // (vendedor/colaborador); gerente/admin permanecem silenciados (0.0.492/0.0.631)
              if (item.type === 'hora_request_result' && !isManagerOrAdminRef.current) {
                playApprovalAudio()
                break
              }

              // [0.0.1081] PEDIDO DE HORA EXTRA: chega ao responsável ESCOLHIDO.
              // Gerente/Admin não têm som (padrão 0.0.617/maintenance), decisão silenciosa.
              if (item.type === 'hora_request') {
                break
              }
            }
            return list
          })
        } else {
          setNotifications(list)
        }
      } catch (err) {
        console.warn('Erro ao carregar notificações:', err)
      }
    },
    [user],
  )

  // [0.0.1177] Gate de consultas de notificações: intervalo mínimo de 5s entre
  // consultas, pausa quando a aba do navegador está oculta (visibilitychange) e
  // limpeza (timers + listener) no unmount — elimina as rajadas que faziam o
  // servidor responder 429 Too Many Requests (GET /api/collections/notifications
  // respondendo 429 em sequência).
  const notifGateRef = useRef<NotificationQueryGateHandle | null>(null)
  useEffect(() => {
    const gate = createNotificationQueryGate()
    notifGateRef.current = gate
    return () => {
      gate.cancel()
      notifGateRef.current = null
    }
  }, [])

  useEffect(() => {
    notifGateRef.current?.request(() => void fetchNotifs())
  }, [fetchNotifs])

  // PocketBase realtime na coleção de notificações
  useRealtime(
    'notifications',
    () => notifGateRef.current?.request(() => void fetchNotifs(true)),
    Boolean(user),
  )

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length
  }, [notifications])

  const handleOpenChange = async (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen && unreadCount > 0) {
      // Ao abrir o dropdown, atualiza contagem após visualizar ou permite marcar individual
    }
  }

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id)
    if (unreadIds.length === 0) return

    setLoading(true)
    await markAllNotificationsAsRead(unreadIds)
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    setLoading(false)
  }

  const handleItemClick = async (notif: NotificationModel) => {
    if (!notif.read) {
      markNotificationAsRead(notif.id)
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)))
    }
  }

  // [0.0.819] ADMIN: apagar a notificação SELECIONADA e APAGAR TODAS as mensagens do sino
  const isAdminBell = useMemo(() => isUserAdmin(user), [user])

  const handleDeleteNotification = async (notif: NotificationModel) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notif.id))
    await deleteNotification(notif.id)
  }

  const handleDeleteAllNotifications = async () => {
    if (notifications.length === 0) return
    if (!window.confirm('APAGAR TODAS as mensagens do sino? Esta ação não pode ser desfeita.')) {
      return
    }
    setLoading(true)
    const ids = notifications.map((n) => n.id)
    setNotifications([])
    await deleteAllNotifications(ids)
    setLoading(false)
  }

  const getIcon = (type: string) => {
    switch (type) {
      case 'credit_request':
        return <Clock className="h-4 w-4 text-[#B45309] shrink-0" />
      case 'credit_approved':
        return <Check className="h-4 w-4 text-[#16A34A] stroke-[3] shrink-0" />
      case 'credit_rejected':
        return <ShieldAlert className="h-4 w-4 text-[#EF4444] shrink-0" />
      case 'proposal_approved':
        return <CheckCircle className="h-4 w-4 text-[#16A34A] stroke-[2.5] shrink-0" />
      case 'proposal_rejected':
        return <XCircle className="h-4 w-4 text-[#DC2626] stroke-[2.5] shrink-0" />
      case 'proposal_viewed':
        return <Eye className="h-4 w-4 text-[var(--mrt-theme-primary)] shrink-0" />
      // OS visualizada pelo cliente pelo link público (0.0.803)
      case 'order_viewed':
        return <Eye className="h-4 w-4 text-[#2070A0] shrink-0" />
      // NOVO CHAMADO EM CONTROLE DE MANUTENÇÃO (visual, sem som)
      case 'maintenance_request':
        return <Wrench className="h-4 w-4 text-[#2070A0] shrink-0" />
      // NOVA SUGESTÃO EM SUGESTÕES E IDEIAS (visual)
      case 'suggestion':
        return <Lightbulb className="h-4 w-4 text-[#F59E0B] shrink-0" />
      case 'credit_analysis_requested':
      case 'credit_release_requested':
        return <CreditCard className="h-4 w-4 text-[#2070A0] shrink-0" />
      case 'proposal_rated':
        return <Star className="h-4 w-4 text-[#F59E0B] fill-[#F59E0B] shrink-0" />
      case 'proposal_sent_whatsapp':
      case 'order_sent_whatsapp':
        return <MessageCircle className="h-4 w-4 text-[#25D366] shrink-0" />
      case 'proposal_sent_email':
      case 'order_sent_email':
        return <Mail className="h-4 w-4 text-[#3B82F6] shrink-0" />
      case 'credit_analysis_completed':
        return <Check className="h-4 w-4 text-[#16A34A] stroke-[3] shrink-0" />
      // [0.0.1081] FLUXO DE HORA EXTRA no sino
      case 'hora_request':
        return <Timer className="h-4 w-4 text-[#B45309] shrink-0" />
      case 'hora_request_result':
        return <CheckCircle className="h-4 w-4 text-[#16A34A] stroke-[2.5] shrink-0" />
      default:
        return <Bell className="h-4 w-4 text-[var(--mrt-theme-primary)] shrink-0" />
    }
  }

  const getCreditCardStyle = (type: string) => {
    if (
      type === 'credit_request' ||
      type === 'credit_analysis_requested' ||
      type === 'credit_release_requested'
    ) {
      return {
        cardStyle: { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' },
        iconStyle: { backgroundColor: '#FEF9C3', borderColor: '#F59E0B' },
        dotColor: '#F59E0B',
      }
    }
    if (type === 'credit_approved') {
      return {
        cardStyle: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
        iconStyle: { backgroundColor: '#F0FDF4', borderColor: '#16A34A' },
        dotColor: '#16A34A',
      }
    }
    if (type === 'credit_rejected') {
      return {
        cardStyle: { backgroundColor: '#FEE2E2', borderColor: '#EF4444' },
        iconStyle: { backgroundColor: '#FEF2F2', borderColor: '#EF4444' },
        dotColor: '#EF4444',
      }
    }
    if (type === 'proposal_approved') {
      return {
        cardStyle: { backgroundColor: '#F0FDF4', borderColor: '#16A34A' },
        iconStyle: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
        dotColor: '#16A34A',
      }
    }
    if (type === 'proposal_rejected') {
      return {
        cardStyle: { backgroundColor: '#FEF2F2', borderColor: '#DC2626' },
        iconStyle: { backgroundColor: '#FEE2E2', borderColor: '#DC2626' },
        dotColor: '#DC2626',
      }
    }
    // [0.0.1081] HORA EXTRA: âmbar para o pedido, verde/vermelho para o resultado
    if (type === 'hora_request') {
      return {
        cardStyle: { backgroundColor: '#FEF3C7', borderColor: '#D97706' },
        iconStyle: { backgroundColor: '#FEF9C3', borderColor: '#D97706' },
        dotColor: '#D97706',
      }
    }
    if (type === 'hora_request_result') {
      return {
        cardStyle: { backgroundColor: '#DCFCE7', borderColor: '#16A34A' },
        iconStyle: { backgroundColor: '#F0FDF4', borderColor: '#16A34A' },
        dotColor: '#16A34A',
      }
    }
    return null
  }

  const formatRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMin = Math.floor(diffMs / 60000)
      if (diffMin < 1) return 'Agora mesmo'
      if (diffMin < 60) return `Há ${diffMin} min`
      const diffHours = Math.floor(diffMin / 60)
      if (diffHours < 24) return `Há ${diffHours}h`
      const diffDays = Math.floor(diffHours / 24)
      if (diffDays === 1) return 'Ontem'
      if (diffDays < 7) return `Há ${diffDays} dias`
      return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    } catch {
      return ''
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title="NOTIFICAÇÕES DO SISTEMA"
          aria-label="NOTIFICAÇÕES DO SISTEMA"
          className="relative p-2 rounded-xl bg-white dark:bg-[#1A2218] text-[#22301E] dark:text-[#E2ECE0] hover:bg-[#F4F8F2] dark:hover:bg-[#242D21] border border-[#DCE8D6] dark:border-[#2C3629] shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-[var(--mrt-theme-primary)]/40"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C76A5A] px-1 text-[10px] font-bold text-white shadow-sm animate-pulse">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 sm:w-96 p-0 rounded-2xl border border-[var(--mrt-theme-border)] shadow-xl bg-white dark:bg-[#182017] z-50 overflow-hidden"
      >
        <div className="p-3.5 border-b border-[var(--mrt-theme-border)] flex items-center justify-between bg-[var(--mrt-theme-soft)]">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--mrt-theme-primary)]" />
            <h3 className="font-serif italic font-bold text-sm text-[#22301E] dark:text-[#E2ECE0]">
              Notificações
            </h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C76A5A] text-white">
                {unreadCount} nova{unreadCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {isAdminBell && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDeleteAllNotifications}
                disabled={loading || notifications.length === 0}
                className="h-7 w-7 p-0 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
                title="APAGAR TODAS AS MENSAGENS DO SINO"
                aria-label="APAGAR TODAS AS MENSAGENS DO SINO"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMarkAllRead}
              disabled={loading || unreadCount === 0}
              className="h-7 w-7 p-0 rounded-lg text-[var(--mrt-theme-primary)] hover:bg-white dark:hover:bg-[#20291F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
              title="MARCAR TODAS AS NOTIFICAÇÕES COMO LIDAS"
              aria-label="MARCAR TODAS AS NOTIFICAÇÕES COMO LIDAS"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>

        <div className="max-h-[380px] overflow-y-auto divide-y divide-[var(--mrt-theme-border)]/40">
          {notifications.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-30 text-[var(--mrt-theme-primary)]" />
              <p className="font-medium">Nenhuma notificação recente</p>
              <p className="text-[11px] mt-1 text-[#6E7A68]/80">
                Você será avisado quando o cliente visualizar propostas, enviar avaliações ou quando
                houver envios.
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const creditStyle = getCreditCardStyle(notif.type)

              const content = (
                <div
                  className={`w-full p-3 text-left transition-colors flex items-start gap-3 cursor-pointer ${
                    creditStyle
                      ? 'border-l-4'
                      : !notif.read
                        ? 'bg-[var(--mrt-theme-soft)]/60 hover:bg-[var(--mrt-theme-soft)]'
                        : 'hover:bg-[#F8FAF7] dark:hover:bg-[#1E261D]'
                  }`}
                  style={
                    creditStyle
                      ? {
                          backgroundColor: creditStyle.cardStyle.backgroundColor,
                          borderLeftColor: creditStyle.cardStyle.borderColor,
                        }
                      : undefined
                  }
                  onClick={() => handleItemClick(notif)}
                >
                  <div
                    className="mt-0.5 p-2 rounded-xl bg-white dark:bg-[#222B20] border border-[var(--mrt-theme-border)]/60 shadow-2xs"
                    style={creditStyle ? creditStyle.iconStyle : undefined}
                  >
                    {getIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-xs uppercase truncate ${
                          !notif.read
                            ? 'font-bold text-[#22301E] dark:text-[#E2ECE0]'
                            : 'font-semibold text-[#445240] dark:text-[#B2C2AF]'
                        }`}
                      >
                        {notif.title.toUpperCase()}
                      </p>
                      <span className="text-[10px] text-[#6E7A68] dark:text-[#8D9E89] shrink-0">
                        {formatRelativeTime(notif.created)}
                      </span>
                    </div>

                    {/* Exibição em destaque específico para aprovação de proposta */}
                    {notif.type === 'proposal_approved' && (
                      <div className="mt-1.5 p-2 rounded-lg bg-[#EAF7EE] dark:bg-[#1C2C1E] border border-[#BDE8C7] dark:border-[#2A4D30] space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9px] font-bold text-[#16A34A] tracking-wider uppercase">
                            APROVADA PELO CLIENTE
                          </span>
                          {notif.metadata?.orderNumber && (
                            <span className="text-[9px] font-mono font-bold text-[#2070A0] bg-white dark:bg-[#131D14] px-1.5 py-0.2 rounded border border-[#A7CCE1] uppercase">
                              OS {String(notif.metadata.orderNumber).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-bold text-[#1B5E20] dark:text-[#A7E2AF] uppercase leading-tight line-clamp-2">
                          {String(notif.metadata?.clientName || notif.title).toUpperCase()}
                        </p>
                        <div className="flex items-center justify-between pt-0.5 text-[10px] font-mono text-[#2E7D32] dark:text-[#81C784]">
                          <span className="font-semibold uppercase">
                            PROP. {String(notif.metadata?.proposalNumber || '').toUpperCase()}
                          </span>
                          {!isProductionRole && notif.metadata?.formattedTotal && (
                            <span className="font-bold text-[#166534] dark:text-[#86EFAC]">
                              {String(notif.metadata.formattedTotal).toUpperCase()}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Exibição em destaque para proposta não aprovada */}
                    {notif.type === 'proposal_rejected' && (
                      <div className="mt-1.5 p-2 rounded-lg bg-[#FEF2F2] dark:bg-[#2C1818] border border-[#FECACA] dark:border-[#5C2424] space-y-1">
                        <span className="text-[9px] font-bold text-[#DC2626] tracking-wider uppercase">
                          PROPOSTA NÃO APROVADA
                        </span>
                        <p className="text-[11px] font-bold text-[#991B1B] dark:text-[#FCA5A5] uppercase leading-tight line-clamp-2">
                          {String(notif.metadata?.clientName || notif.title).toUpperCase()}
                        </p>
                        {notif.metadata?.rejectionReason && (
                          <p className="text-[10px] text-[#B91C1C] dark:text-[#F87171] uppercase italic line-clamp-2">
                            MOTIVO: {String(notif.metadata.rejectionReason).toUpperCase()}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-0.5 text-[10px] font-mono text-[#991B1B] dark:text-[#FCA5A5]">
                          <span className="font-semibold uppercase">
                            PROP. {String(notif.metadata?.proposalNumber || '').toUpperCase()}
                          </span>
                        </div>
                      </div>
                    )}

                    {notif.type === 'suggestion' &&
                      String(notif.metadata?.kind || 'suggestion') === 'suggestion_answered' && (
                        <div className="mt-1.5 p-2 rounded-lg bg-[#E5EFF6] dark:bg-[#14293A] border border-[#A7CCE1] dark:border-[#2A4A63] space-y-1">
                          <span className="text-[9px] font-bold text-[#1B5E86] tracking-wider uppercase">
                            RESPOSTA DA ADMINISTRAÇÃO À SUA SUGESTÃO
                          </span>
                          <p className="text-[11px] font-bold text-[#1B5E86] dark:text-[#7FB6D8] uppercase leading-tight line-clamp-2">
                            {String(notif.metadata?.title || notif.title).toUpperCase()}
                          </p>
                          {notif.metadata?.status && (
                            <span className="text-[10px] font-semibold text-[#2070A0] uppercase">
                              STATUS: {String(notif.metadata.status).toUpperCase()}
                            </span>
                          )}
                          {notif.metadata?.notes && (
                            <p className="text-[10px] italic text-[#4A5D6E] dark:text-[#A3B8C8] line-clamp-2">
                              “{String(notif.metadata.notes)}”
                            </p>
                          )}
                        </div>
                      )}

                    {notif.type === 'suggestion' &&
                      String(notif.metadata?.kind || 'suggestion') ===
                        'suggestion_confirmation' && (
                        <div className="mt-1.5 p-2 rounded-lg bg-[#EAF7EE] dark:bg-[#1C2C1E] border border-[#BDE8C7] dark:border-[#2A4D30] space-y-1">
                          <span className="text-[9px] font-bold text-[#16A34A] tracking-wider uppercase">
                            SUGESTÃO RECEBIDA — ESTAREMOS ANALISANDO
                          </span>
                          <p className="text-[11px] font-bold text-[#1B5E20] dark:text-[#A7E2AF] uppercase leading-tight line-clamp-2">
                            {String(notif.metadata?.title || notif.title).toUpperCase()}
                          </p>
                        </div>
                      )}

                    {notif.type === 'suggestion' &&
                      (String(notif.metadata?.kind || 'suggestion') === 'suggestion' ||
                        !notif.metadata?.kind) && (
                        <div className="mt-1.5 p-2 rounded-lg bg-[#FFF8E7] dark:bg-[#2A2313] border border-[#F0D9A0] dark:border-[#4A3E1E] space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[9px] font-bold text-[#A66C06] tracking-wider uppercase">
                              NOVA SUGESTÃO & IDEIA
                            </span>
                            {notif.metadata?.category && (
                              <span className="text-[9px] font-semibold text-[#8A5A05] bg-white dark:bg-[#131D14] px-1.5 py-0.5 rounded border border-[#E3C88A] uppercase truncate max-w-[140px]">
                                {String(notif.metadata.category).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-bold text-[#7A4E05] dark:text-[#E8C268] uppercase leading-tight line-clamp-2">
                            {String(notif.metadata?.title || notif.title).toUpperCase()}
                          </p>
                          {notif.metadata?.author_name && (
                            <span className="text-[10px] text-[#A66C06] uppercase">
                              ENVIADA POR {String(notif.metadata.author_name).toUpperCase()}
                            </span>
                          )}
                        </div>
                      )}

                    {/* [0.0.1081] HORA EXTRA: pedido dirigido ao responsável escolhido */}
                    {notif.type === 'hora_request' && (
                      <div className="mt-1.5 p-2 rounded-lg bg-[#FFF8E7] dark:bg-[#2A2313] border border-[#F0D9A0] dark:border-[#4A3E1E] space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9px] font-bold text-[#A66C06] tracking-wider uppercase">
                            SOLICITAÇÃO DE HORA EXTRA
                          </span>
                          <span className="text-[9px] font-mono font-bold text-[#A66C06] bg-white dark:bg-[#131D14] px-1.5 py-0.5 rounded border border-[#E3C88A] uppercase">
                            {String(notif.metadata?.minutes || '')} MIN
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-[#7A4E05] dark:text-[#E8C268] uppercase leading-tight">
                          {String(notif.metadata?.seller_name || notif.title).toUpperCase()}
                        </p>
                        <p className="text-[10px] text-[#A66C06] uppercase">
                          DATA:{' '}
                          {String(notif.metadata?.requested_date || '')
                            .split('-')
                            .reverse()
                            .join('/')}{' '}
                          | MOTIVO: {String(notif.metadata?.reason || '—').toUpperCase()}
                        </p>

                        {horaDecisionStates[notif.id]?.done ? (
                          <p className="text-[10px] font-bold text-[#16A34A] uppercase">
                            DECISÃO REGISTRADA — O COLABORADOR FOI AVISADO NO SINO.
                          </p>
                        ) : canReleaseOvertime === true ||
                          horaDecisionStates[notif.id]?.deciding ? (
                          <div className="flex gap-2 pt-0.5">
                            <Button
                              size="sm"
                              disabled={horaDecisionStates[notif.id]?.deciding}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleHoraDecision(notif, true)
                              }}
                              className="h-7 flex-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[10px] font-bold uppercase"
                            >
                              {horaDecisionStates[notif.id]?.deciding ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                'LIBERAR'
                              )}
                            </Button>
                            <Button
                              size="sm"
                              disabled={horaDecisionStates[notif.id]?.deciding}
                              onClick={(e) => {
                                e.stopPropagation()
                                handleHoraDecision(notif, false)
                              }}
                              className="h-7 flex-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[10px] font-bold uppercase"
                            >
                              NÃO LIBERAR
                            </Button>
                          </div>
                        ) : (
                          <p className="text-[10px] italic text-[#7A4E05] uppercase">
                            VOCÊ NÃO TEM PERMISSÃO PARA LIBERAR HORA — AVISE UM ADMINISTRADOR.
                          </p>
                        )}
                      </div>
                    )}

                    {/* [0.0.1081] HORA EXTRA: resultado para o colaborador solicitante */}
                    {notif.type === 'hora_request_result' && (
                      <div
                        className={`mt-1.5 p-2 rounded-lg border space-y-1 ${
                          notif.metadata?.approved === true
                            ? 'bg-[#EAF7EE] dark:bg-[#1C2C1E] border-[#BDE8C7] dark:border-[#2A4D30]'
                            : 'bg-[#FEF2F2] dark:bg-[#2C1818] border-[#FECACA] dark:border-[#5C2424]'
                        }`}
                      >
                        <span
                          className={`text-[9px] font-bold tracking-wider uppercase ${
                            notif.metadata?.approved === true ? 'text-[#16A34A]' : 'text-[#DC2626]'
                          }`}
                        >
                          {notif.metadata?.approved === true
                            ? 'SOLICITAÇÃO LIBERADA — PONTO AUTORIZADO'
                            : 'SOLICITAÇÃO NÃO LIBERADA'}
                        </span>
                        <p className="text-[11px] font-bold text-[#7A4E05] dark:text-[#E8C268] uppercase leading-tight">
                          {notif.metadata?.approved === true
                            ? `${String(notif.metadata?.minutes || '')} MINUTOS AUTORIZADOS PARA ${String(notif.metadata?.seller_name || '').toUpperCase()}`
                            : `PEDIDO DE ${String(notif.metadata?.minutes || '')} MINUTOS NÃO AUTORIZADO`}
                        </p>
                        {notif.metadata?.approver_name && (
                          <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] uppercase">
                            DECISÃO: {String(notif.metadata.approver_name).toUpperCase()}
                          </p>
                        )}
                      </div>
                    )}

                    {notif.type !== 'proposal_approved' &&
                      notif.type !== 'proposal_rejected' &&
                      notif.type !== 'suggestion' &&
                      notif.type !== 'hora_request' &&
                      notif.type !== 'hora_request_result' && (
                        <p className="text-[11px] text-[#556350] dark:text-[#9FB19B] mt-0.5 line-clamp-2 leading-relaxed uppercase">
                          {notif.message.toUpperCase()}
                        </p>
                      )}

                    {notif.link && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--mrt-theme-primary)] mt-1.5 hover:underline">
                        VISUALIZAR DETALHES
                        <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  {!notif.read && (
                    <span
                      className="h-2 w-2 rounded-full shrink-0 mt-2"
                      style={{
                        backgroundColor: creditStyle
                          ? creditStyle.dotColor
                          : 'var(--mrt-theme-primary)',
                      }}
                    />
                  )}

                  {isAdminBell && (
                    <button
                      type="button"
                      title="APAGAR ESTA NOTIFICAÇÃO"
                      aria-label="APAGAR ESTA NOTIFICAÇÃO"
                      className="shrink-0 mt-1 p-1.5 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleDeleteNotification(notif)
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )

              if (notif.link) {
                let viewLink = notif.link
                // [0.0.886] O Administrador NUNCA abre em somente-leitura: o ?view=1
                // do sino travava o admin na Proposta/OS como "apenas visualização".
                if (
                  !isAdminBell &&
                  ((viewLink.startsWith('/propostas/') &&
                    !viewLink.includes('nova') &&
                    !viewLink.includes('novo')) ||
                    (viewLink.startsWith('/ordens-servico/') && !viewLink.includes('novo')))
                ) {
                  if (!viewLink.includes('view=1') && !viewLink.includes('readonly=1')) {
                    const sep = viewLink.includes('?') ? '&' : '?'
                    viewLink = `${viewLink}${sep}view=1`
                  }
                }
                return (
                  <DropdownMenuItem
                    key={notif.id}
                    asChild
                    className="p-0 focus:bg-transparent rounded-none"
                  >
                    <Link to={viewLink} onClick={() => setOpen(false)}>
                      {content}
                    </Link>
                  </DropdownMenuItem>
                )
              }

              return (
                <div key={notif.id} onClick={() => handleItemClick(notif)}>
                  {content}
                </div>
              )
            })
          )}
        </div>

        <DropdownMenuSeparator className="m-0 bg-[var(--mrt-theme-border)]" />
        <div className="p-2 text-center bg-[var(--mrt-theme-soft)]/50">
          {isManagerOrAdminUser && (
            <button
              type="button"
              onClick={toggleApprovalSound}
              title={
                approvalSoundMuted
                  ? 'SOM DE APROVAÇÃO SILENCIADO — CLIQUE PARA ATIVAR'
                  : 'SOM DE APROVAÇÃO ATIVO — CLIQUE PARA SILENCIAR'
              }
              style={
                approvalSoundMuted
                  ? { backgroundColor: '#6E7A68', color: '#FFFFFF', borderColor: '#6E7A68' }
                  : { backgroundColor: '#2070A0', color: '#FFFFFF', borderColor: '#2070A0' }
              }
              className="mb-1.5 mx-auto flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wide transition-all hover:opacity-90"
            >
              {approvalSoundMuted ? (
                <VolumeX className="h-3 w-3" />
              ) : (
                <Volume2 className="h-3 w-3" />
              )}
              <span style={{ color: '#FFFFFF' }}>
                SOM APROVAÇÃO: {approvalSoundMuted ? 'SILENCIADO' : 'ATIVO'}
              </span>
            </button>
          )}
          <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
            MRT Busmar · Notificações do Vendedor & Pedidos
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
