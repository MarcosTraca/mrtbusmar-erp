import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { RecordModel } from 'pocketbase'
import pb from '@/lib/pocketbase/client'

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

export interface AuthContextType {
  user: User | null
  token: string | null
  isLoading: boolean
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

  useEffect(() => {
    // Escuta mudanças de autenticação
    const unsubscribe = pb.authStore.onChange((newToken, newModel) => {
      setToken(newToken || null)
      setUser(normalizeUserRecord(newModel))
    })

    // Checa se o token atual é válido
    if (pb.authStore.isValid && pb.authStore.record) {
      setUser(normalizeUserRecord(pb.authStore.record))
      setToken(pb.authStore.token)
    } else {
      setUser(null)
      setToken(null)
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
      const created = await pb.collection('users').create({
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
    pb.authStore.clear()
    setUser(null)
    setToken(null)
  }

  // Controle de acesso por colaborador: checagem periódica (a cada minuto) e inatividade configurável
  // Administrador é sempre isento de restrições de horário, dias e inatividade customizada.
  useEffect(() => {
    if (!user) return

    const userEmail = (user.email || '').trim().toLowerCase()
    const isAdmin =
      user.role === 'admin' ||
      user.role === 'administrador' ||
      userEmail === 'admin@busmar.com.br' ||
      userEmail === 'marcos@mrtbusmar.com.br' ||
      userEmail === 'marcostraca@icloud.com' ||
      (user as any).is_admin === true

    let collaboratorConfig: {
      allowedDays: number[]
      allowedStart: string
      allowedEnd: string
      inactivityTimeoutMin: number
      scheduleByDay?: string
    } = {
      allowedDays: [],
      allowedStart: '',
      allowedEnd: '',
      inactivityTimeoutMin: 90,
      scheduleByDay: '',
    }

    let isMounted = true

    // Carrega dados de controle de acesso do colaborador a partir do email
    const fetchCollaboratorRules = async () => {
      if (isAdmin) return
      try {
        const records = await pb.collection('sellers').getFullList({
          filter: `email = "${userEmail}"`,
        })
        if (!isMounted || records.length === 0) return
        const collab = records[0]

        let parsedDays: number[] = []
        if (collab.allowed_days) {
          try {
            const arr = JSON.parse(collab.allowed_days)
            if (Array.isArray(arr)) parsedDays = arr.map(Number)
          } catch {
            parsedDays = []
          }
        }

        const timeout =
          collab.inactivity_timeout_min && Number(collab.inactivity_timeout_min) > 0
            ? Number(collab.inactivity_timeout_min)
            : 90

        collaboratorConfig = {
          allowedDays: parsedDays,
          allowedStart: collab.allowed_start || '',
          allowedEnd: collab.allowed_end || '',
          inactivityTimeoutMin: timeout,
          scheduleByDay: collab.schedule_by_day || '',
        }

        // Verifica imediatamente com as regras recém-carregadas
        checkScheduleAccess()
      } catch (e) {
        console.warn('Falha ao carregar regras de acesso do colaborador:', e)
      }
    }

    // 1. Verificação de dias da semana e horários permitidos (a cada minuto)
    const checkScheduleAccess = () => {
      if (isAdmin) return

      const now = new Date()
      const currentDay = now.getDay() // 0 = Domingo, 1 = Segunda, ..., 6 = Sábado

      // Checa dia da semana permitido (se configurado)
      if (
        collaboratorConfig.allowedDays.length > 0 &&
        !collaboratorConfig.allowedDays.includes(currentDay)
      ) {
        console.warn('Acesso fora do dia permitido para o colaborador.')
        signOut()
        window.location.href = '/login?reason=schedule_day'
        return
      }

      // Checa horário permitido (se configurado)
      const currentHours = String(now.getHours()).padStart(2, '0')
      const currentMinutes = String(now.getMinutes()).padStart(2, '0')
      const currentTimeStr = `${currentHours}:${currentMinutes}`

      // Checa horário específico por dia da semana (se configurado)
      if ((collaboratorConfig as any).scheduleByDay) {
        try {
          const map = JSON.parse((collaboratorConfig as any).scheduleByDay)
          const dayCfg = map[String(currentDay)]
          if (dayCfg) {
            if (dayCfg.active === false) {
              console.warn('Hoje é dia de folga para o colaborador.')
              signOut()
              window.location.href = '/login?reason=schedule_day'
              return
            }
            if (dayCfg.start && currentTimeStr < dayCfg.start) {
              console.warn('Acesso antes do horário diário individual permitido.')
              signOut()
              window.location.href = '/login?reason=schedule_time'
              return
            }
            if (dayCfg.end && currentTimeStr > dayCfg.end) {
              console.warn('Acesso após o horário diário individual permitido.')
              signOut()
              window.location.href = '/login?reason=schedule_time'
              return
            }
            // Se o dia individual validou, passa
            return
          }
        } catch {
          // segue para a checagem padrão
        }
      }

      if (collaboratorConfig.allowedStart && currentTimeStr < collaboratorConfig.allowedStart) {
        console.warn('Acesso antes do horário inicial permitido.')
        signOut()
        window.location.href = '/login?reason=schedule_time'
        return
      }

      if (collaboratorConfig.allowedEnd && currentTimeStr > collaboratorConfig.allowedEnd) {
        console.warn('Acesso após o horário final permitido.')
        signOut()
        window.location.href = '/login?reason=schedule_time'
        return
      }
    }

    fetchCollaboratorRules()

    // Executa verificação a cada 60 segundos
    const scheduleInterval = setInterval(checkScheduleAccess, 60 * 1000)

    // 2. Timer de inatividade (derruba a sessão após tempo configurado) — administradores isentos
    let inactivityTimer: ReturnType<typeof setTimeout> | null = null

    const handleInactivityLogout = () => {
      if (isAdmin) return
      console.warn('Sessão encerrada por inatividade.')
      signOut()
      window.location.href = '/login?reason=inactivity'
    }

    const resetInactivityTimer = () => {
      if (isAdmin) return
      if (inactivityTimer) clearTimeout(inactivityTimer)
      const timeoutMs = (collaboratorConfig.inactivityTimeoutMin || 90) * 60 * 1000
      inactivityTimer = setTimeout(handleInactivityLogout, timeoutMs)
    }

    const activityEvents = [
      'mousedown',
      'mousemove',
      'keydown',
      'scroll',
      'touchstart',
      'click',
      'focus',
    ]

    if (!isAdmin) {
      activityEvents.forEach((evt) => {
        window.addEventListener(evt, resetInactivityTimer, { passive: true })
      })
    }

    resetInactivityTimer()

    return () => {
      isMounted = false
      clearInterval(scheduleInterval)
      if (inactivityTimer) clearTimeout(inactivityTimer)
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, resetInactivityTimer)
      })
    }
  }, [user])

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
