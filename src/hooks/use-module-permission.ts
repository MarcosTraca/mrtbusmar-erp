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
  canCancel: boolean
  canConfigure: boolean
  visibleInSidebar: boolean
  canViewValues: boolean
  canPrintWithValue: boolean
  canPrintWithoutValue: boolean
  canSettlePayable: boolean
  canSettleReceivable: boolean
  canViewPaymentTerms: boolean
  canViewFiles: boolean
  canDeleteFiles: boolean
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
      canCancel: true,
      canConfigure: true,
      visibleInSidebar: true,
      canViewValues: true,
      canPrintWithValue: true,
      canPrintWithoutValue: true,
      canSettlePayable: true,
      canSettleReceivable: true,
      canViewPaymentTerms: true,
      canViewFiles: true,
      canDeleteFiles: true,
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
    canCancel: mod
      ? mod.can_cancel !== undefined
        ? Boolean(mod.can_cancel)
        : Boolean(mod.can_update || mod.can_delete)
      : true,
    canConfigure: mod ? Boolean(mod.can_configure) : false,
    visibleInSidebar: mod ? Boolean(mod.visible_in_sidebar) : true,
    canViewValues: mod ? Boolean(mod.can_view_values) : (permissions?.canViewValues ?? true),
    canPrintWithValue: mod
      ? Boolean(mod.can_print_with_value)
      : (permissions?.canPrintWithValue ?? true),
    canPrintWithoutValue: mod
      ? Boolean(mod.can_print_without_value)
      : (permissions?.canPrintWithoutValue ?? true),
    canSettlePayable: mod
      ? Boolean(mod.can_settle_payable)
      : (permissions?.canSettlePayable ?? false),
    canSettleReceivable: mod
      ? Boolean(mod.can_settle_receivable)
      : (permissions?.canSettleReceivable ?? false),
    canViewPaymentTerms: mod
      ? Boolean(mod.can_view_payment_terms)
      : (permissions?.canViewPaymentTerms ?? true),
    canViewFiles: mod
      ? mod.can_view_files !== undefined
        ? Boolean(mod.can_view_files)
        : true
      : (permissions?.canViewFiles ?? true),
    canDeleteFiles: mod
      ? mod.can_delete_files !== undefined
        ? Boolean(mod.can_delete_files)
        : true
      : (permissions?.canDeleteFiles ?? true),
    isAdmin: false,
    isLoading,
    permissions,
    refetch: fetchPerms,
  }
}
