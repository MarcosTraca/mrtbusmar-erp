import React from 'react'
import { ShieldAlert, Loader2 } from 'lucide-react'
import { useAgentConfigPermissionState } from '@/hooks/use-messaging-permission'

interface AgentConfigGateProps {
  children: React.ReactNode
}

/**
 * PORTÃO EXCLUSIVO DA ROTA /config-agentes (regra ESTRITA da 0.0.660).
 *
 * NÃO é o MessagingPermissionGate (que é a permissão por item de envio —
 * propriedade do hub /envios e dos botões ENVIAR da proposta/OS). Aqui vale
 * apenas o filtro de departamento: COMERCIAL, FINANCEIRO, GERÊNCIA e
 * ADMINISTRADOR passam; todos os outros veem ACESSO NÃO AUTORIZADO.
 *
 * Ao contrário do MessagingPermissionGate, NÃO há timeout que "desiste" da
 * verificação: a rota só decide entre liberar e bloquear quando a consulta
 * do departamento termina (resolved), evitando o falso bloqueio de
 * Gerência/Administrador introduzido na 0.0.664.
 */
export function AgentConfigGate({ children }: AgentConfigGateProps) {
  const { allowed, resolved } = useAgentConfigPermissionState()

  if (!resolved) {
    return (
      <div className="p-12 flex items-center justify-center gap-2 text-xs font-mono text-[#6E7A68] uppercase">
        <Loader2 className="h-4 w-4 animate-spin" />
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
          <strong className="text-red-700">CONFIG. AGENTE</strong>.
        </p>
        <p className="text-[11px] text-[#6E7A68] uppercase text-center max-w-md">
          ESTA TELA É RESTRITA EXCLUSIVAMENTE AOS DEPARTAMENTOS COMERCIAL, FINANCEIRO, GERÊNCIA E
          ADMINISTRADOR.
        </p>
      </div>
    )
  }

  return <>{children}</>
}
