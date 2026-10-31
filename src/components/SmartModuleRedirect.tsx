import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import {
  resolveFirstAllowedSubroute,
  type ModuleWithSubroutes,
} from '@/services/smartModuleRedirect'

interface SmartModuleRedirectProps {
  module: ModuleWithSubroutes
}

/**
 * Componente que verifica as permissões do usuário logado para o módulo informado
 * e redireciona para a PRIMEIRA sub-rota liberada daquele módulo.
 * Se nenhuma sub-rota estiver liberada, redireciona para /painel.
 * Administrador sempre vai para a sub-rota padrão.
 */
export function SmartModuleRedirect({ module }: SmartModuleRedirectProps) {
  const { user, isLoading } = useAuth()
  const [targetPath, setTargetPath] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function check() {
      if (!user) {
        if (active) setTargetPath('/painel')
        return
      }

      const path = await resolveFirstAllowedSubroute(user, module)
      if (active) {
        setTargetPath(path)
      }
    }

    if (!isLoading) {
      check()
    }

    return () => {
      active = false
    }
  }, [user, isLoading, module])

  if (isLoading || targetPath === null) {
    return (
      <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
        REDIRECIONANDO...
      </div>
    )
  }

  return <Navigate to={targetPath} replace />
}
