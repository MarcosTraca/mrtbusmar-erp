import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import {
  resolveUserPermissions,
  isUserAdmin,
  type ResolvedPermissions,
} from '@/services/menuPermissions'
import {
  getUserCanonicalRole,
  getRoleDetailedPermissionsMapWithInflight,
  type RoleModulePermissionRules,
} from '@/services/rolePermissions'

export interface ModulePermissionCheck {
  canView: boolean
  canAdd: boolean
  canUpdate: boolean
  canDelete: boolean
  canSave: boolean
  canEdit: boolean
  canPrint: boolean
  canExport: boolean
  canViewTotals: boolean
  onlyUser: boolean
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
  canSend: boolean
  canDeactivate: boolean
  isAdmin: boolean
  isProductionRole: boolean
  canonicalRole: string | null
  isLoading: boolean
}

/**
 * Hook que resolve as permissões do usuário logado para um módulo específico ou retorna todas as permissões.
 */
const PERMISSION_HOOK_TIMEOUT_MS = 8000

/** Resolva sempre: se a consulta não responder em 8s, devolve o fallback
 * (padrão 0.0.829 — decisão de permissão nunca fica pendurada). */
function withPermissionTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), PERMISSION_HOOK_TIMEOUT_MS)
    promise
      .then((value) => resolve(value))
      .catch(() => resolve(fallback))
      .finally(() => clearTimeout(timer))
  })
}

export function useModulePermission(moduleKey?: string): ModulePermissionCheck & {
  permissions: ResolvedPermissions | null
  roleRules: RoleModulePermissionRules | null
  refetch: () => Promise<void>
} {
  const { user } = useAuth()
  const [permissions, setPermissions] = useState<ResolvedPermissions | null>(null)
  const [roleRulesMap, setRoleRulesMap] = useState<Record<
    string,
    RoleModulePermissionRules
  > | null>(null)
  const [currentRole, setCurrentRole] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const fetchPerms = async () => {
    setIsLoading(true)
    try {
      const [res, role] = await Promise.all([
        withPermissionTimeout(resolveUserPermissions(user), null),
        withPermissionTimeout(getUserCanonicalRole(user), 'ADMINISTRATIVO'),
      ])
      setPermissions(res)
      setCurrentRole(role)
      if (role && role !== 'ADMINISTRADOR') {
        const rules = await withPermissionTimeout(
          // [0.0.1104] wrapper com deduplicação em voo (mesma rajada do guard/Layout)
          getRoleDetailedPermissionsMapWithInflight(role),
          {} as Record<string, RoleModulePermissionRules>,
        )
        setRoleRulesMap(rules)
      } else {
        setRoleRulesMap(null)
      }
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
      canSave: true,
      canEdit: true,
      canPrint: true,
      canExport: true,
      canViewTotals: true,
      onlyUser: false,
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
      canSend: true,
      canDeactivate: true,
      isAdmin: true,
      isProductionRole: false,
      canonicalRole: 'ADMINISTRADOR',
      isLoading: false,
      permissions,
      roleRules: null,
      refetch: fetchPerms,
    }
  }

  const isProductionRole = currentRole === 'PRODUÇÃO'

  const mod = moduleKey && permissions?.modules ? permissions.modules[moduleKey] : null
  const currentRoleRules = moduleKey && roleRulesMap ? roleRulesMap[moduleKey] : null

  // Prioriza regras detalhadas da matriz de cargo (role_permissions)
  const canView =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_view)
      : mod
        ? Boolean(mod.can_view)
        : true

  const canEdit =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_edit)
      : mod
        ? Boolean(mod.can_update)
        : true

  const canAdd =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_add)
      : mod
        ? Boolean(mod.can_add)
        : true

  const canDelete =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_delete)
      : mod
        ? Boolean(mod.can_delete)
        : false

  const canSave =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_save)
      : canEdit

  const canPrint =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_print)
      : mod
        ? Boolean(mod.can_print_with_value || mod.can_print_without_value)
        : true

  const canExport =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.can_export)
      : canView

  const canViewTotals =
    !isProductionRole &&
    (currentRoleRules !== undefined &&
    currentRoleRules !== null &&
    currentRoleRules.can_view_totals !== undefined
      ? Boolean(currentRoleRules.can_view_totals)
      : true)

  const onlyUser =
    currentRoleRules !== undefined && currentRoleRules !== null
      ? Boolean(currentRoleRules.only_user)
      : false

  return {
    canView,
    canAdd,
    canUpdate: canEdit,
    canDelete,
    canSave,
    canEdit,
    canPrint,
    canExport,
    canViewTotals,
    onlyUser,
    canCancel: mod
      ? mod.can_cancel !== undefined
        ? Boolean(mod.can_cancel)
        : Boolean(canEdit || canDelete)
      : true,
    canConfigure: mod ? Boolean(mod.can_configure) : false,
    visibleInSidebar: mod ? Boolean(mod.visible_in_sidebar) : canView,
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
    canSend:
      currentRoleRules !== undefined && currentRoleRules !== null
        ? Boolean(currentRoleRules.can_send)
        : true,
    canDeactivate:
      currentRoleRules !== undefined && currentRoleRules !== null
        ? Boolean(currentRoleRules.can_deactivate)
        : true,
    isAdmin: false,
    isProductionRole,
    canonicalRole: currentRole,
    isLoading,
    permissions,
    roleRules: currentRoleRules || null,
    refetch: fetchPerms,
  }
}
