import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  resolveUserPermissions,
  isUserAdmin,
  type ResolvedPermissions,
} from '@/services/menuPermissions'

export interface ModulePermissionCheck {
  canView: boolean
  canAdd: boolean
  canUpdate: boolean
  canDelete: boolean
  canConfigure: boolean
  visibleInSidebar: boolean
  isAdmin: boolean
  isLoading: boolean
}

/**
 * Hook que resolve as permissões do usuário logado para um módulo específico ou retorna todas as permissões.
 */
export function useModulePermission(moduleKey?: string): ModulePermissionCheck & {
  permissions: ResolvedPermissions | null
  refetch: () => Promise<void>
} {
  const { user } = useAuth()
  const [permissions, setPermissions] = useState<ResolvedPermissions | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const fetchPerms = async () => {
    setIsLoading(true)
    try {
      const res = await resolveUserPermissions(user)
      setPermissions(res)
    } catch (e) {
      console.warn('Erro ao carregar permissões do usuário:', e)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchPerms()
  }, [user?.id, user?.email])

  const isAdmin = isUserAdmin(user)

  if (isAdmin) {
    return {
      canView: true,
      canAdd: true,
      canUpdate: true,
      canDelete: true,
      canConfigure: true,
      visibleInSidebar: true,
      isAdmin: true,
      isLoading: false,
      permissions,
      refetch: fetchPerms,
    }
  }

  const mod = moduleKey && permissions?.modules ? permissions.modules[moduleKey] : null

  return {
    canView: mod ? Boolean(mod.can_view) : true,
    canAdd: mod ? Boolean(mod.can_add) : true,
    canUpdate: mod ? Boolean(mod.can_update) : true,
    canDelete: mod ? Boolean(mod.can_delete) : false,
    canConfigure: mod ? Boolean(mod.can_configure) : false,
    visibleInSidebar: mod ? Boolean(mod.visible_in_sidebar) : true,
    isAdmin: false,
    isLoading,
    permissions,
    refetch: fetchPerms,
  }
}
