import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { RecordModel } from 'pocketbase'
import pb from '@/lib/pocketbase/client'
import { clearTabClosedMark, shouldRestoreStoredSession } from '@/lib/sessionGrace'
import { registrarPontoLogin, registrarPontoLogout } from '@/services/timeTracking'
import { clearResolvedPermissionsCache } from '@/services/menuPermissions'
import {
  clearCanonicalRoleCache,
  clearRoleDetailedPermissionsCache as clearRoleDetailedCache,
} from '@/services/rolePermissions'
import {
  checkCollaboratorSchedule,
  resolveEffectiveSchedule,
  type CollaboratorAccessRules,
  WARNING_BEFORE_LOGOUT_MINUTES,
} from '@/services/accessControl'

export type UserUnidade = 'MATRIZ' | 'FILIAL'

export interface User extends RecordModel {
  name?: string
  email?: string
  avatar?: string
  theme_preference?: 'light' | 'dark'
  primary_color?: string
  color_source?: 'default' | 'logo' | 'palette' | 'custom'
  is_blocked?: boolean
  blocked_at?: string
  blocked_by_name?: string
  blocked_by_email?: string
  block_reason?: string
  bg_color?: string
  layout_style?: string
  unidade?: UserUnidade
}

export function formatDisplayName(user: User | null | undefined): string {
  if (!user) return 'Usuário'
  const email = (user.email || '').toLowerCase()
  if (email === 'marcostraca@icloud.com') {
    return 'Marcos Traça'
  }
  if (user.name && user.name.trim()) {
    const raw = user.name.trim()
    if (raw.toLowerCase() === 'marcostraca' || raw.toLowerCase() === 'marcos traca') {
      return 'Marcos Traça'
    }
    return raw
  }
  const emailPart = user.email?.split('@')[0]?.replace(/[._]/g, ' ') || 'Usuário'
  if (emailPart.toLowerCase() === 'marcostraca') {
    return 'Marcos Traça'
  }
  return emailPart
}

function normalizeUserRecord(record: any): User | null {
  if (!record) return null
  const u = { ...record } as User
  u.name = formatDisplayName(u)
  return u
}

export interface SessionWarningState {
  active: boolean
  reason?: 'schedule' | 'inactivity'
  message?: string
  deadlineMs?: number
}

export interface AuthContextType {
  user: User | null
  token: string | null
  isLoading: boolean
  sessionWarning: SessionWarningState
  isScreenLocked: boolean
  lockScreen: () => void
  unlockScreen: (password: string) => Promise<{ success: boolean; error?: string }>
  clearInactivityWarning: () => void
  signIn: (email: string, password: string) => Promise<{ error: any; user?: User }>
  signUp: (
    email: string,
    password: string,
    name?: string,
    unidade?: UserUnidade,
  ) => Promise<{ error: any; user?: User }>
  signOut: () => void
  requestPasswordReset: (email: string) => Promise<{ error: any }>
  confirmPasswordReset: (token: string, password: string) => Promise<{ error: any }>
  requestVerification: (email: string) => Promise<{ error: any }>
  confirmVerification: (token: string) => Promise<{ error: any }>
  requestEmailChange: (newEmail: string) => Promise<{ error: any }>
  confirmEmailChange: (token: string, password: string) => Promise<{ error: any }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(normalizeUserRecord(pb.authStore.record))
  const [token, setToken] = useState<string | null>(pb.authStore.token || null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [sessionWarning, setSessionWarning] = useState<SessionWarningState>({ active: false })
  const [isScreenLocked, setIsScreenLocked] = useState<boolean>(() => {
    // Preserva bloqueio se houver flag no sessionStorage para a sessão atual
    try {
      return sessionStorage.getItem('mrt_screen_locked') === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    // Escuta mudanças de autenticação
    const unsubscribe = pb.authStore.onChange((newToken, newModel) => {
      setToken(newToken || null)
      setUser(normalizeUserRecord(newModel))
      if (!newModel) {
        setIsScreenLocked(false)
        try {
          sessionStorage.removeItem('mrt_screen_locked')
        } catch {
          /* intentionally ignored */
        }
      }
    })

    // Checa se o token atual é válido.
    // Carência de 10 min ao fechar a aba (0.0.584 refinado): se a aba foi fechada há
    // mais de 10 minutos, a sessão armazenada é descartada ANTES da checagem (pede login);
    // dentro da carência (ou sem marca de fechamento, ex. F5), a sessão é restaurada.
    if (shouldRestoreStoredSession(pb) && pb.authStore.isValid && pb.authStore.record) {
      setUser(normalizeUserRecord(pb.authStore.record))
      setToken(pb.authStore.token)

      // PONTO AUTOMÁTICO NA RESTAURAÇÃO DE SESSÃO (0.0.823): com a carência de
      // 10 min (sessionGrace), o colaborador "entra e sai" várias vezes sem passar
      // pelo login por senha — que era o único gatilho do ponto automático. Ao
      // reabrir o app com sessão válida, o ponto é registrado com as MESMAS regras
      // do servidor (slot correta + debounce de 10 min no próprio hook recusa
      // duplicidade recente). Silencioso e sem bloquear a hidratação da sessão.
      void registrarPontoLogin()
    } else {
      setUser(null)
      setToken(null)
      setIsScreenLocked(false)
      try {
        sessionStorage.removeItem('mrt_screen_locked')
      } catch {
        /* intentionally ignored */
      }
    }
    setIsLoading(false)

    return () => {
      unsubscribe()
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    try {
      const authData = await pb.collection('users').authWithPassword(email, password)
      const rawRecord = authData.record as any

      // Checa se o colaborador/usuário está bloqueado individualmente pelo administrador
      if (rawRecord?.is_blocked) {
        pb.authStore.clear()
        setUser(null)
        setToken(null)
        const reason = rawRecord.block_reason || 'Acesso bloqueado pelo administrador.'
        return {
          error: {
            message: `Acesso bloqueado pelo administrador. Motivo: ${reason}`,
            isBlocked: true,
            reason,
          },
        }
      }

      // Checa também se na coleção sellers há bloqueio ativo para este e-mail
      try {
        const cleanEmail = (email || '').trim().toLowerCase()
        const sellers = await pb.collection('sellers').getList(1, 1, {
          filter: `email = '${cleanEmail}' && is_blocked = true`,
          requestKey: null,
        })
        if (sellers.items.length > 0) {
          pb.authStore.clear()
          setUser(null)
          setToken(null)
          const reason =
            (sellers.items[0] as any).block_reason || 'Acesso bloqueado pelo administrador.'
          return {
            error: {
              message: `Acesso bloqueado pelo administrador. Motivo: ${reason}`,
              isBlocked: true,
              reason,
            },
          }
        }
      } catch {
        /* se a verificação em sellers falhar não bloqueia */
      }

      const norm = normalizeUserRecord(authData.record)
      setUser(norm)
      setToken(authData.token)
      return { error: null, user: norm as User }
    } catch (error) {
      return { error }
    }
  }

  const signUp = async (
    email: string,
    password: string,
    name?: string,
    unidade: UserUnidade = 'MATRIZ',
  ) => {
    try {
      await pb.collection('users').create({
        email,
        password,
        passwordConfirm: password,
        name: name || '',
        unidade,
      })

      // Envia e-mail de verificação (best-effort)
      try {
        await pb.collection('users').requestVerification(email)
      } catch {
        // Falha no envio de e-mail não cancela o cadastro
      }

      // Login automático após signup
      const authData = await pb.collection('users').authWithPassword(email, password)
      setUser(authData.record as User)
      setToken(authData.token)
      return { error: null, user: authData.record as User }
    } catch (error) {
      return { error }
    }
  }

  const signOut = () => {
    // SAÍDA AUTOMÁTICA DO PONTO NO LOGOUT (0.0.824): dispara ANTES de limpar o
    // authStore, com fetch keepalive (sobrevive ao window.location.href dos 4
    // contextos de logout: manual, fim de expediente, bloqueio por admin e
    // bloqueio por inatividade). Fire-and-forget e silencioso.
    registrarPontoLogout()

    pb.authStore.clear()
    // [0.0.1076] limpa caches de permissão/cargo para o próximo login não herdar
    // a resolução do usuário anterior (TTL de 30s cobriria o caso).
    clearResolvedPermissionsCache()
    clearCanonicalRoleCache()
    clearRoleDetailedCache()
    setUser(null)
    setToken(null)
    setSessionWarning({ active: false })
    setIsScreenLocked(false)
    try {
      sessionStorage.removeItem('mrt_screen_locked')
      sessionStorage.removeItem('mrt_busmar_auth_session')
      localStorage.removeItem('pocketbase_auth')
      localStorage.removeItem('pb_auth')
      localStorage.removeItem('mrt_busmar_auth_session')
      // Sair nunca deve aproveitar a carência de 10 min: limpa a marca de fechamento
      clearTabClosedMark()
    } catch {
      /* intentionally ignored */
    }
  }

  const lockScreen = () => {
    setIsScreenLocked(true)
    setSessionWarning({ active: false })
    try {
      sessionStorage.setItem('mrt_screen_locked', 'true')
    } catch {
      /* intentionally ignored */
    }
  }

  const unlockScreen = async (password: string): Promise<{ success: boolean; error?: string }> => {
    if (!user || !user.email) {
      return { success: false, error: 'USUÁRIO NÃO ENCONTRADO NA SESSÃO.' }
    }
    const cleanEmail = user.email.trim().toLowerCase()
    const cleanPassword = (password || '').trim()

    if (!cleanPassword) {
      return { success: false, error: 'DIGITE SUA SENHA PARA DESBLOQUEAR.' }
    }

    try {
      // Reautentica contra a coleção users do PocketBase com as credenciais do próprio usuário logado
      const authData = await pb.collection('users').authWithPassword(cleanEmail, cleanPassword)
      const rawRecord = authData.record as any

      // Checa se o usuário foi bloqueado enquanto a tela estava travada
      if (rawRecord?.is_blocked) {
        signOut()
        return {
          success: false,
          error: 'ACESSO BLOQUEADO PELO ADMINISTRADOR.',
        }
      }

      // Atualiza usuário e destrava a tela mantendo a rota e dados
      const norm = normalizeUserRecord(authData.record)
      setUser(norm)
      setToken(authData.token)
      setIsScreenLocked(false)
      try {
        sessionStorage.removeItem('mrt_screen_locked')
      } catch {
        /* intentionally ignored */
      }

      // Dispara evento sintético para reiniciar os timers de inatividade
      window.dispatchEvent(new Event('mrt_inactivity_reset'))

      return { success: true }
    } catch (err: any) {
      const msg =
        err?.response?.message || err?.message || 'SENHA INCORRETA. VERIFIQUE E TENTE NOVAMENTE.'
      return {
        success: false,
        error:
          msg.toLowerCase().includes('failed to authenticate') ||
          msg.toLowerCase().includes('invalid') ||
          msg.toLowerCase().includes('incorret')
            ? 'SENHA INCORRETA. DIGITE SUA SENHA CORRETA PARA DESBLOQUEAR.'
            : msg.toUpperCase(),
      }
    }
  }

  // Função para limpar ou desmitir o aviso de sessão caso o usuário clique em "CONTINUAR SESSÃO"
  const clearInactivityWarning = () => {
    setSessionWarning({ active: false })
  }

  // =========================================================================
  // CONTROLE DE ACESSO E HORÁRIO POR COLABORADOR:
  // - Tolerância de ±4 min na entrada e na saída;
  // - Horário de almoço assimétrico: até +5 min na saída e retorno estrito aos 60 min;
  // - Aviso 5 minutos antes de derrubar (saída ou inatividade) em CAIXA ALTA;
  // - Administrador é 100% isento de todas as checagens e avisos.
  // =========================================================================
  useEffect(() => {
    if (!user) {
      setSessionWarning({ active: false })
      return
    }

    const userEmail = (user.email || '').trim().toLowerCase()
    const isAdmin =
      user.role === 'admin' ||
      user.role === 'administrador' ||
      userEmail === 'admin@busmar.com.br' ||
      userEmail === 'marcos@mrtbusmar.com.br' ||
      userEmail === 'marcostraca@icloud.com' ||
      (user as any).is_admin === true

    if (isAdmin) {
      setSessionWarning({ active: false })
      return
    }

    let collaboratorRules: CollaboratorAccessRules | null = null
    let inactivityTimeoutMinutes = 90
    let isMounted = true

    // Timers de inatividade e encerramento de horário
    let inactivityWarnTimer: ReturnType<typeof setTimeout> | null = null
    let inactivityLogoutTimer: ReturnType<typeof setTimeout> | null = null
    let scheduleLogoutTimer: ReturnType<typeof setTimeout> | null = null

    // Ao atingir o limite de inatividade: BLOQUEIA A TELA em vez de derrubar a sessão
    const handleInactivityLock = () => {
      if (!isMounted) return
      // Nunca bloqueia se estiver na tela do quiosque /ponto
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/ponto')) {
        return
      }
      console.warn('Inatividade expirada: bloqueando a tela do usuário.')
      lockScreen()
    }

    const handleScheduleLogout = () => {
      if (!isMounted) return
      // O quiosque /ponto opera continuamente sem derrubada por horário
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/ponto')) {
        return
      }
      console.warn('Sessão encerrada por término do expediente.')
      signOut()
      window.location.href = '/login?reason=schedule_time'
    }

    const handleInactivityWarn = () => {
      if (!isMounted) return
      // Nunca avisa se estiver no quiosque de ponto da produção
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/ponto')) {
        return
      }
      // Se a tela já estiver bloqueada, não precisa avisar
      if (isScreenLocked) return
      const deadline = Date.now() + WARNING_BEFORE_LOGOUT_MINUTES * 60 * 1000
      setSessionWarning({
        active: true,
        reason: 'inactivity',
        message: 'SUA TELA SERÁ BLOQUEADA EM 5 MINUTOS POR INATIVIDADE.',
        deadlineMs: deadline,
      })
    }

    const resetInactivityTimers = () => {
      // Se a tela já estiver bloqueada, interações de mouse/teclado no overlay não cancelam o bloqueio
      if (isScreenLocked) return

      if (inactivityWarnTimer) clearTimeout(inactivityWarnTimer)
      if (inactivityLogoutTimer) clearTimeout(inactivityLogoutTimer)

      // Se havia aviso de inatividade aberto, fecha-o pois houve interação real
      setSessionWarning((prev) => {
        if (prev.active && prev.reason === 'inactivity') {
          return { active: false }
        }
        return prev
      })

      const timeoutMin = inactivityTimeoutMinutes || 90
      const totalMs = timeoutMin * 60 * 1000
      const warnMin = Math.min(WARNING_BEFORE_LOGOUT_MINUTES, Math.max(1, timeoutMin - 1))
      const warnOffsetMs = (timeoutMin - warnMin) * 60 * 1000

      // Dispara o aviso 5 min antes (ou proporcional se timeout for muito curto)
      inactivityWarnTimer = setTimeout(handleInactivityWarn, warnOffsetMs)
      // Dispara o bloqueio de tela ao atingir o tempo limite
      inactivityLogoutTimer = setTimeout(handleInactivityLock, totalMs)
    }

    // Verificação periódica do horário e dia de acesso (a cada 30 segundos)
    const checkSchedulePeriodically = () => {
      if (!isMounted) return

      // O quiosque /ponto opera continuamente sem bloqueio por horário/dia
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/ponto')) {
        return
      }

      const now = new Date()
      const res = checkCollaboratorSchedule(collaboratorRules, userEmail, now)

      // Se não for permitido, derruba a sessão imediatamente
      if (!res.allowed) {
        if (scheduleLogoutTimer) {
          clearTimeout(scheduleLogoutTimer)
          scheduleLogoutTimer = null
        }
        signOut()
        if (res.isLunchBlock) {
          window.location.href = '/login?reason=lunch'
        } else {
          window.location.href = '/login?reason=schedule_time'
        }
        return
      }

      // Se estiver a 5 minutos ou menos de ser derrubado por fim de horário (com a tolerância de 4 min já embutida)
      if (res.shouldWarnExitSoon) {
        // Calcula o timestamp exato do fim do horário permitido com a tolerância de 4 min
        const effective = resolveEffectiveSchedule(collaboratorRules, now)
        let exactDeadlineMs =
          Date.now() + (res.minutesUntilExit ?? WARNING_BEFORE_LOGOUT_MINUTES) * 60 * 1000
        if (effective.effectiveExitMin !== undefined) {
          const exitH = Math.floor(effective.effectiveExitMin / 60)
          const exitM = effective.effectiveExitMin % 60
          const exitD = new Date(now)
          exitD.setHours(exitH, exitM, 0, 0)
          exactDeadlineMs = exitD.getTime()
        }

        const remainingMs = Math.max(0, exactDeadlineMs - Date.now())
        const remainingMins = Math.max(1, Math.ceil(remainingMs / (60 * 1000)))

        // Se o tempo restante até a saída com tolerância já for 0 ou negativo, derruba na hora
        if (remainingMs <= 500) {
          handleScheduleLogout()
          return
        }

        // Agenda timeout pontual para derrubar a sessão no momento exato em que a contagem zera
        if (scheduleLogoutTimer) clearTimeout(scheduleLogoutTimer)
        scheduleLogoutTimer = setTimeout(() => {
          handleScheduleLogout()
        }, remainingMs)

        setSessionWarning((prev) => {
          // Se já tem aviso ativo para o mesmo motivo e mesmo deadline próximo, não sobrescreve
          if (
            prev.active &&
            prev.reason === 'schedule' &&
            prev.deadlineMs &&
            Math.abs(prev.deadlineMs - exactDeadlineMs) < 2000
          ) {
            return prev
          }
          return {
            active: true,
            reason: 'schedule',
            message: `ATENÇÃO: SUA SESSÃO SERÁ ENCERRADA EM ${remainingMins} MINUTO${remainingMins > 1 ? 'S' : ''}.`,
            deadlineMs: exactDeadlineMs,
          }
        })
      } else {
        // Se saiu da janela de aviso de horário e não é inatividade, limpa timer e banner
        if (scheduleLogoutTimer) {
          clearTimeout(scheduleLogoutTimer)
          scheduleLogoutTimer = null
        }
        setSessionWarning((prev) => {
          if (prev.active && prev.reason === 'schedule') {
            return { active: false }
          }
          return prev
        })
      }
    }

    // Carrega dados do colaborador
    const fetchCollaboratorRules = async () => {
      try {
        const records = await pb.collection('sellers').getFullList<CollaboratorAccessRules>({
          filter: `email = "${userEmail}"`,
        })
        if (!isMounted || records.length === 0) return
        const collab = records[0]
        collaboratorRules = collab

        const timeout =
          collab.inactivity_timeout_min && Number(collab.inactivity_timeout_min) > 0
            ? Number(collab.inactivity_timeout_min)
            : 90
        inactivityTimeoutMinutes = timeout

        // Reinicia timers com o tempo correto configurado
        resetInactivityTimers()
        // Executa checagem imediata
        checkSchedulePeriodically()
      } catch (e) {
        console.warn('Falha ao carregar regras de acesso do colaborador:', e)
      }
    }

    fetchCollaboratorRules()

    // Checagem de horário a cada 30 segundos
    const scheduleInterval = setInterval(checkSchedulePeriodically, 30 * 1000)

    // Eventos de atividade real do usuário
    const activityEvents = [
      'mousedown',
      'mousemove',
      'keydown',
      'scroll',
      'touchstart',
      'click',
      'focus',
    ]

    activityEvents.forEach((evt) => {
      window.addEventListener(evt, resetInactivityTimers, { passive: true })
    })
    // Escuta evento customizado de desbloqueio para reset imediato
    window.addEventListener('mrt_inactivity_reset', resetInactivityTimers)

    resetInactivityTimers()

    return () => {
      isMounted = false
      clearInterval(scheduleInterval)
      if (inactivityWarnTimer) clearTimeout(inactivityWarnTimer)
      if (inactivityLogoutTimer) clearTimeout(inactivityLogoutTimer)
      if (scheduleLogoutTimer) clearTimeout(scheduleLogoutTimer)
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, resetInactivityTimers)
      })
      window.removeEventListener('mrt_inactivity_reset', resetInactivityTimers)
    }
  }, [user, isScreenLocked])

  const requestPasswordReset = async (email: string) => {
    try {
      await pb.collection('users').requestPasswordReset(email)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const confirmPasswordReset = async (resetToken: string, password: string) => {
    try {
      await pb.collection('users').confirmPasswordReset(resetToken, password, password)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const requestVerification = async (email: string) => {
    try {
      await pb.collection('users').requestVerification(email)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const confirmVerification = async (verifyToken: string) => {
    try {
      await pb.collection('users').confirmVerification(verifyToken)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const requestEmailChange = async (newEmail: string) => {
    try {
      await pb.collection('users').requestEmailChange(newEmail)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  const confirmEmailChange = async (changeToken: string, password: string) => {
    try {
      await pb.collection('users').confirmEmailChange(changeToken, password)
      pb.authStore.clear()
      setUser(null)
      setToken(null)
      return { error: null }
    } catch (error) {
      return { error }
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        sessionWarning,
        isScreenLocked,
        lockScreen,
        unlockScreen,
        clearInactivityWarning,
        signIn,
        signUp,
        signOut,
        requestPasswordReset,
        confirmPasswordReset,
        requestVerification,
        confirmVerification,
        requestEmailChange,
        confirmEmailChange,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider')
  }
  return context
}
