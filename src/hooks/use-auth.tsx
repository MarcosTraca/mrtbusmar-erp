import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { RecordModel } from 'pocketbase'
import pb from '@/lib/pocketbase/client'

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
  signUp: (email: string, password: string, name?: string) => Promise<{ error: any; user?: User }>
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

  const signUp = async (email: string, password: string, name?: string) => {
    try {
      const created = await pb.collection('users').create({
        email,
        password,
        passwordConfirm: password,
        name: name || '',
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

  // Logout automático por inatividade de 90 minutos
  useEffect(() => {
    if (!user) return

    const INACTIVITY_TIMEOUT_MS = 90 * 60 * 1000 // 90 minutos
    let timer: ReturnType<typeof setTimeout> | null = null

    const handleInactivityLogout = () => {
      console.warn('Sessão encerrada por inatividade de 90 minutos.')
      signOut()
      window.location.href = '/login?expired=1'
    }

    const resetTimer = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(handleInactivityLogout, INACTIVITY_TIMEOUT_MS)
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
    activityEvents.forEach((evt) => {
      window.addEventListener(evt, resetTimer, { passive: true })
    })

    // Inicia o timer
    resetTimer()

    return () => {
      if (timer) clearTimeout(timer)
      activityEvents.forEach((evt) => {
        window.removeEventListener(evt, resetTimer)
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
