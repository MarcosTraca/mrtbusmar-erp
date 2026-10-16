import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react'
import {
  getSystemLockState,
  getSystemLockHistory,
  lockSystem as apiLockSystem,
  unlockSystem as apiUnlockSystem,
  verifyAdminPassword,
  type SystemLockModel,
  type SystemLockHistoryModel,
} from '@/services/systemLock'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'

export interface SystemLockContextType {
  isLocked: boolean
  lockData: SystemLockModel | null
  isLoading: boolean
  history: SystemLockHistoryModel[]
  refreshLockState: () => Promise<void>
  refreshHistory: () => Promise<void>
  lock: (adminPassword: string, reason?: string) => Promise<{ success: boolean; error?: string }>
  unlock: (
    adminEmail: string,
    adminPassword: string,
    reason?: string,
  ) => Promise<{ success: boolean; error?: string }>
  verifyAdminCredentials: (
    email: string,
    password: string,
  ) => Promise<{ valid: boolean; error?: string; adminName?: string }>
}

const SystemLockContext = createContext<SystemLockContextType | undefined>(undefined)

export function SystemLockProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [lockData, setLockData] = useState<SystemLockModel | null>(null)
  const [history, setHistory] = useState<SystemLockHistoryModel[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const refreshLockState = useCallback(async () => {
    try {
      const state = await getSystemLockState()
      setLockData(state)
    } catch (err) {
      console.warn('Erro ao carregar estado de system_lock:', err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const refreshHistory = useCallback(async () => {
    try {
      const items = await getSystemLockHistory(30)
      setHistory(items)
    } catch (err) {
      console.warn('Erro ao carregar histórico de bloqueio:', err)
    }
  }, [])

  // Carga inicial
  useEffect(() => {
    refreshLockState()
    refreshHistory()
  }, [refreshLockState, refreshHistory])

  // Realtime para refletir imediatamente quando qualquer administrador bloquear ou destravar
  useRealtime<SystemLockModel>(
    'system_lock',
    (event) => {
      if (event.record) {
        setLockData(event.record)
      } else {
        refreshLockState()
      }
      refreshHistory()
    },
    true,
  )

  useRealtime<SystemLockHistoryModel>(
    'system_lock_history',
    () => {
      refreshHistory()
    },
    true,
  )

  // Bloqueio Total acionado por administrador logado
  const lock = async (
    adminPassword: string,
    reason?: string,
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user || !user.email) {
      return { success: false, error: 'Usuário não autenticado.' }
    }

    if (!isUserAdmin(user)) {
      return {
        success: false,
        error: 'Apenas administradores podem acionar o bloqueio total do sistema.',
      }
    }

    // 1. Exige digitar a própria senha do administrador para confirmar (não basta um clique)
    const verification = await verifyAdminPassword(user.email, adminPassword)
    if (!verification.valid) {
      return { success: false, error: verification.error || 'Senha de administrador incorreta.' }
    }

    const adminName = verification.adminName || user.name || user.email

    try {
      const updated = await apiLockSystem({
        adminEmail: user.email,
        adminName,
        reason,
      })
      setLockData(updated)
      await refreshHistory()
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Falha ao efetuar o bloqueio do sistema.' }
    }
  }

  // Desbloqueio acionado pela tela cheia de bloqueio ou pelo painel do admin
  const unlock = async (
    adminEmail: string,
    adminPassword: string,
    reason?: string,
  ): Promise<{ success: boolean; error?: string }> => {
    const targetEmail = (adminEmail || user?.email || '').trim().toLowerCase()
    if (!targetEmail) {
      return { success: false, error: 'Informe o e-mail de um administrador.' }
    }

    // Valida credenciais do administrador antes de liberar
    const verification = await verifyAdminPassword(targetEmail, adminPassword)
    if (!verification.valid) {
      return {
        success: false,
        error: verification.error || 'Credenciais de administrador inválidas.',
      }
    }

    const adminName = verification.adminName || targetEmail

    try {
      const updated = await apiUnlockSystem({
        adminEmail: targetEmail,
        adminName,
        reason,
      })
      setLockData(updated)
      await refreshHistory()
      return { success: true }
    } catch (err: any) {
      return { success: false, error: err?.message || 'Falha ao desbloquear o sistema.' }
    }
  }

  return (
    <SystemLockContext.Provider
      value={{
        isLocked: Boolean(lockData?.locked),
        lockData,
        isLoading,
        history,
        refreshLockState,
        refreshHistory,
        lock,
        unlock,
        verifyAdminCredentials: verifyAdminPassword,
      }}
    >
      {children}
    </SystemLockContext.Provider>
  )
}

export function useSystemLock() {
  const context = useContext(SystemLockContext)
  if (!context) {
    throw new Error('useSystemLock deve ser usado dentro de um SystemLockProvider')
  }
  return context
}
