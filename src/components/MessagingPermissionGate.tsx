import React, { useEffect, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { useAgentConfigPermission, useMessagingPermission } from '@/hooks/use-messaging-permission'

interface MessagingPermissionGateProps {
  moduleName: string
  children: React.ReactNode
  /**
   * Gate ESTRITO (apenas COMERCIAL, FINANCEIRO, GERÊNCIA e ADMINISTRADOR).
   * Usado APENAS na rota /config-agentes. Sem ele, vale o gate largo de sempre
   * do hub /envios (inclui Vendas, Faturamento, Cobrança e Contabilidade).
   */
  restricted?: boolean
}

/**
 * Portão de acesso baseado na MESMA regra do useMessagingPermission:
 * apenas Comercial, Financeiro, Gerência e Administrador passam.
 * Usado na rota /envios (complementa o RoleRouteGuard por cargo).
 * Com `restricted`, usa o gate estrito do CONFIG. AGENTE.
 */
export function MessagingPermissionGate({
  moduleName,
  children,
  restricted = false,
}: MessagingPermissionGateProps) {
  const [isChecking, setIsChecking] = useState(true)
  const canSendMessages = useMessagingPermission(!restricted)
  const agentConfigAllowed = useAgentConfigPermission(restricted)

  const allowed = restricted ? agentConfigAllowed : canSendMessages

  // Dá um ciclo de render para o hook resolver a permissão assíncrona
  useEffect(() => {
    if (allowed) {
      setIsChecking(false)
      return
    }
    const timer = setTimeout(() => setIsChecking(false), 1200)
    return () => clearTimeout(timer)
  }, [allowed])

  if (isChecking) {
    return (
      <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
        VERIFICANDO PERMISSÃO DE ACESSO...
      </div>
    )
  }

  if (!allowed) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 border border-red-200">
          <ShieldAlert className="h-10 w-10" />
        </div>
        <h2 className="text-xl font-serif italic font-bold text-red-700 uppercase text-center">
          ACESSO NÃO AUTORIZADO
        </h2>
        <p className="text-xs font-semibold text-[#22301E] dark:text-white uppercase text-center max-w-md">
          O SEU PERFIL NÃO POSSUI PERMISSÃO PARA ACESSAR O MÓDULO{' '}
          <strong className="text-red-700">{moduleName.toUpperCase()}</strong>.
        </p>
        <p className="text-[11px] text-[#6E7A68] uppercase text-center max-w-md">
          {restricted
            ? 'ESTA TELA É RESTRITA EXCLUSIVAMENTE AOS DEPARTAMENTOS COMERCIAL, FINANCEIRO, GERÊNCIA E ADMINISTRADOR.'
            : 'O HUB DE ENVIOS É RESTRITO AOS DEPARTAMENTOS COMERCIAL, FINANCEIRO, GERÊNCIA E ADMINISTRADOR.'}
        </p>
      </div>
    )
  }

  return <>{children}</>
}
