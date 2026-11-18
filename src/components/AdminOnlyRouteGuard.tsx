import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'

interface AdminOnlyRouteGuardProps {
  moduleName: string
  children: React.ReactNode
}

/**
 * Guarda de rota EXCLUSIVA para administrador (0.0.804):
 * usada nas 4 pastas finais do menu (Comercial, Senhas, Financeiro > Configurações
 * e Sistema) — bloqueia também a navegação direta por rota para não-admins.
 * Diferente do RoleRouteGuard, NÃO consulta a matriz de permissões: é admin-only.
 */
export function AdminOnlyRouteGuard({ moduleName, children }: AdminOnlyRouteGuardProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const isAdmin = Boolean(user && isUserAdmin(user))

  // Evita flash/redireção indevida enquanto a sessão ainda está carregando
  if (isLoading || (isAdmin === false && !user)) {
    return null
  }

  if (!isAdmin) {
    // Usuário autenticado sem cargo de administrador: volta para o Painel Geral
    return <Navigate to="/painel" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}
