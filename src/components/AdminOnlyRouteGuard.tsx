import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { useMessagingPermissionState } from '@/hooks/use-messaging-permission'
import { isUserAdmin } from '@/services/menuPermissions'

interface AdminOnlyRouteGuardProps {
  moduleName: string
  children: React.ReactNode
  /**
   * Quando true, usuários com permissão de ENVIO (Comercial, Financeiro, Gerência)
   * também entram na rota. A tela continua controlando edição/exclusão/desativação.
   */
  allowSenders?: boolean
}

/**
 * Guarda de rota EXCLUSIVA para administrador (0.0.804):
 * usada nas 4 pastas finais do menu (Comercial, Senhas, Financeiro > Configurações
 * e Sistema) — bloqueia também a navegação direta por rota para não-admins.
 * Diferente do RoleRouteGuard, NÃO consulta a matriz de permissões: é admin-only,
 * salvo `allowSenders` (acesso de envio para DADOS BANCÁRIOS).
 */
export function AdminOnlyRouteGuard({
  moduleName,
  children,
  allowSenders = false,
}: AdminOnlyRouteGuardProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const isAdmin = Boolean(user && isUserAdmin(user))
  const senders = useMessagingPermissionState(Boolean(allowSenders && !isAdmin))

  // Evita flash/redireção indevida enquanto a sessão ainda está carregando
  if (isLoading || (isAdmin === false && !user)) {
    return null
  }

  if (!isAdmin) {
    // Aguarda a decisão de envio antes de montar a tela (ou redirecionar)
    if (allowSenders && !senders.resolved) {
      return null
    }
    if (!(allowSenders && senders.allowed)) {
      // Usuário autenticado sem permissão: volta para o Painel Geral
      return <Navigate to="/painel" replace state={{ from: location.pathname }} />
    }
  }

  return <>{children}</>
}
