import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  resolveUserDashboardPermissions,
  getDefaultRoleDashboardPermissions,
  type DashboardCardDefinition,
  DASHBOARD_CARDS,
} from '@/services/dashboardPermissions'

export interface UserDashboardPermissionsHook {
  visibleCards: Record<string, boolean>
  isCardVisible: (cardKey: string) => boolean
  hasAnyCardVisible: boolean
  isCustomized: boolean
  role: string
  adminMode?: 'tudo' | 'modulos'
  isLoading: boolean
  refetch: () => Promise<void>
}

/**
 * Hook para consumo das permissões de cartões do Painel Geral pelo usuário autenticado.
 */
export function useDashboardPermissions(): UserDashboardPermissionsHook {
  const { user } = useAuth()
  const [visibleCards, setVisibleCards] = useState<Record<string, boolean>>(() =>
    getDefaultRoleDashboardPermissions(),
  )
  const [isCustomized, setIsCustomized] = useState<boolean>(false)
  const [role, setRole] = useState<string>('ADMINISTRADOR')
  const [adminMode, setAdminMode] = useState<'tudo' | 'modulos' | undefined>(undefined)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const loadPermissions = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await resolveUserDashboardPermissions(user)
      setVisibleCards(res.visibleCards)
      setIsCustomized(res.isCustomized)
      setRole(res.role)
      setAdminMode(res.adminMode)
    } catch (err) {
      console.warn('Erro ao carregar permissões do painel:', err)
      setVisibleCards(getDefaultRoleDashboardPermissions())
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadPermissions()
  }, [loadPermissions])

  const isCardVisible = useCallback(
    (cardKey: string): boolean => {
      // Se ainda carregando e for admin, true
      if (visibleCards[cardKey] === undefined) {
        return true
      }
      return Boolean(visibleCards[cardKey])
    },
    [visibleCards],
  )

  const hasAnyCardVisible = Object.values(visibleCards).some(Boolean)

  return {
    visibleCards,
    isCardVisible,
    hasAnyCardVisible,
    isCustomized,
    role,
    adminMode,
    isLoading,
    refetch: loadPermissions,
  }
}

export { DASHBOARD_CARDS, type DashboardCardDefinition }
