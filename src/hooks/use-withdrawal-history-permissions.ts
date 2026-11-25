import { useState, useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import {
  getUserCanonicalRole,
  getRoleDetailedPermissionsMap,
  type RoleModulePermissionRules,
} from '@/services/rolePermissions'

const PERMISSION_HOOK_TIMEOUT_MS = 8000

/** Resolve sempre: se a consulta não responder em 8s, devolve o fallback
 * (mesmo padrão do use-module-permission 0.0.829 — decisão nunca fica pendurada). */
function withPermissionTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), PERMISSION_HOOK_TIMEOUT_MS)
    promise
      .then((value) => resolve(value))
      .catch(() => resolve(fallback))
      .finally(() => clearTimeout(timer))
  })
}

export interface WithdrawalHistoryPermissions {
  /** HISTÓRICO DE RETIRADAS visível (card 10 e folha de impressão) */
  canView: boolean
  /** INCLUIR retirada (botão REGISTRAR RETIRADA dos itens) */
  canAdd: boolean
  /** EDITAR registros do histórico */
  canEdit: boolean
  /** IMPRIMIR o histórico de retiradas */
  canPrint: boolean
  isAdmin: boolean
  isLoading: boolean
}

/**
 * [0.0.972] Permissões do HISTÓRICO DE RETIRADA (OS) lidas da matriz
 * "PERMISSÕES DE ACESSO" (role_permissions, módulo os_historico_retirada).
 *
 - Administrador: sempre tudo (fora da matriz, nunca bloqueado).
 - Cargo configurado: usa as AÇÕES ESPECÍFICAS marcadas na tela de permissões
   (ADICIONAR / EDITAR / IMPRIMIR; VISUALIZAR é o interruptor-mestre do módulo).
 - Sem registro gravado ou matriz indisponível: fallback = regras fixas
   do 0.0.965 (Financeiro edita; Comercial/Administrativo incluem e imprimem
   — Comercial não edita; Produção só visualiza).
 */
export function useWithdrawalHistoryPermissions(): WithdrawalHistoryPermissions {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)

  const [isLoading, setIsLoading] = useState(!isAdmin)
  const [roleRules, setRoleRules] = useState<RoleModulePermissionRules | null>(null)
  const [fallbackPerms, setFallbackPerms] = useState<WithdrawalHistoryPermissions>({
    canView: true,
    canAdd: true,
    canEdit: false,
    canPrint: false,
    isAdmin,
    isLoading: true,
  })

  useEffect(() => {
    if (isAdmin) return
    let cancelled = false

    const resolve = async () => {
      setIsLoading(true)
      const role = await withPermissionTimeout(getUserCanonicalRole(user), 'ADMINISTRATIVO')
      const fallback = WITHDRAWAL_FALLBACK_BY_ROLE[role] || {
        canView: true,
        canAdd: false,
        canEdit: false,
        canPrint: false,
      }
      if (cancelled) return
      setFallbackPerms((prev) => ({ ...prev, ...fallback, isAdmin, isLoading: false }))

      try {
        const rulesMap = await withPermissionTimeout(
          getRoleDetailedPermissionsMap(role),
          {} as Record<string, RoleModulePermissionRules>,
        )
        const whRules = rulesMap['os_historico_retirada'] || null
        if (!cancelled) {
          setRoleRules(whRules)
          setIsLoading(false)
        }
      } catch (e) {
        console.warn('Erro ao carregar permissões do histórico de retirada:', e)
        if (!cancelled) {
          setRoleRules(null)
          setIsLoading(false)
        }
      }
    }

    resolve()
    return () => {
      cancelled = true
    }
  }, [user?.id, user?.email, isAdmin])

  if (isAdmin) {
    return {
      canView: true,
      canAdd: true,
      canEdit: true,
      canPrint: true,
      isAdmin: true,
      isLoading: false,
    }
  }

  // Sem registro gravado na matriz para este módulo → comportamento fixo 0.0.965.
  if (!roleRules) {
    return { ...fallbackPerms, isAdmin: false, isLoading }
  }

  // Módulo configurado na matriz: o cargo mandou (incluído o VISUALIZAR=false ⇒ sem histórico).
  return {
    canView: Boolean(roleRules.can_view),
    canAdd: Boolean(roleRules.can_view) && Boolean(roleRules.can_add),
    canEdit: Boolean(roleRules.can_view) && Boolean(roleRules.can_edit),
    canPrint: Boolean(roleRules.can_view) && Boolean(roleRules.can_print),
    isAdmin: false,
    isLoading,
  }
}

/** Fallback por cargo quando a matriz não tem registro gravado (mesma regra do 0.0.965). */
const WITHDRAWAL_FALLBACK_BY_ROLE: Record<
  string,
  { canView: boolean; canAdd: boolean; canEdit: boolean; canPrint: boolean }
> = {
  PRODUÇÃO: { canView: true, canAdd: false, canEdit: false, canPrint: false },
  FINANCEIRO: { canView: true, canAdd: false, canEdit: true, canPrint: true },
  ADMINISTRATIVO: { canView: true, canAdd: true, canEdit: false, canPrint: false },
  COMERCIAL: { canView: true, canAdd: true, canEdit: false, canPrint: true },
}
