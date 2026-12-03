import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { getUserCanonicalRole, getRolePermissionsMap } from '@/services/rolePermissions'
import { ShieldAlert, ArrowRight, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMessagingPermissionState } from '@/hooks/use-messaging-permission'

interface RouteGuardProps {
  moduleKey: string
  moduleName: string
  children: React.ReactNode
  /** Libera também quem tem permissão de ENVIO (ex.: Comercial em /producao/unidades). */
  allowSenders?: boolean
}

// Limite de espera para a checagem de permissão. [0.0.1115] Ao estourar (ou falhar),
// o guard NÃO libera a rota nem fica preso: mostra erro com botão RECARREGAR.
const PERMISSION_CHECK_TIMEOUT_MS = 8000

class PermissionTimeoutError extends Error {
  constructor() {
    super('PERMISSION_CHECK_TIMEOUT')
    this.name = 'PermissionTimeoutError'
  }
}

function withPermissionTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new PermissionTimeoutError()),
      PERMISSION_CHECK_TIMEOUT_MS,
    )
    promise
      .then((value) => resolve(value))
      .catch((err) => reject(err))
      .finally(() => clearTimeout(timer))
  })
}

export function RoleRouteGuard({
  moduleKey,
  moduleName,
  children,
  allowSenders = false,
}: RouteGuardProps) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const senders = useMessagingPermissionState(allowSenders)
  // SEGURANÇA (0.0.807): o conteúdo só pode ser MONTADO quando já existe decisão
  // explícita de permissão — o padrão "permitir por padrão" deixava, na troca de
  // rota, um instante do painel/página completa visível para cargos restritos
  // (ex.: PRODUÇÃO) antes do filtro aplicar. Estado inicial agora é INDETERMINADO.
  const [checking, setChecking] = useState(true)
  const [isAllowed, setIsAllowed] = useState<boolean | null>(null)
  const [userRoleName, setUserRoleName] = useState<string>('')
  // [0.0.1115] Verificação que não conclui (timeout ou erro) vira erro com "RECARREGAR".
  const [permissionError, setPermissionError] = useState(false)
  const [deadlineReached, setDeadlineReached] = useState(false)
  const [sendersDeadlineReached, setSendersDeadlineReached] = useState(false)
  // Prazo INCONDICIONAL contando da MONTAGEM do guard (não rearma por navegação).
  const [mountDeadlineReached, setMountDeadlineReached] = useState(false)
  const hasFirmDecision = !checking && isAllowed !== null
  useEffect(() => {
    // Uma decisão JÁ CONCLUÍDA nunca regride nem rearma o prazo.
    if (hasFirmDecision) return
    setMountDeadlineReached(false)
    const t = setTimeout(() => setMountDeadlineReached(true), PERMISSION_CHECK_TIMEOUT_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFirmDecision])

  // Prazo GLOBAL, reiniciado a cada troca de rota: cada navegação tem seu prazo.
  useEffect(() => {
    setDeadlineReached(false)
    const t = setTimeout(() => setDeadlineReached(true), PERMISSION_CHECK_TIMEOUT_MS + 2000)
    return () => clearTimeout(t)
  }, [location.pathname, location.search, moduleKey])

  // Prazo do gate de ENVIOS (allowSenders) — mesmo ciclo por rota.
  useEffect(() => {
    if (!allowSenders || senders.resolved) return
    setSendersDeadlineReached(false)
    const t = setTimeout(() => setSendersDeadlineReached(true), PERMISSION_CHECK_TIMEOUT_MS)
    return () => clearTimeout(t)
  }, [allowSenders, senders.resolved, location.pathname, location.search, moduleKey])

  useEffect(() => {
    let active = true

    async function checkPermission() {
      if (isLoading) {
        return
      }

      if (!user) {
        if (moduleKey === 'ponto_quiosque') {
          // Terminal físico de ponto opera sem usuário logado (modo quiosque compartilhado via PIN)
          if (active) {
            setIsAllowed(true)
            setChecking(false)
          }
          return
        }

        if (active) {
          setIsAllowed(false)
          setChecking(false)
        }
        return
      }

      try {
        // Administrador tem bypass total
        if (isUserAdmin(user)) {
          if (active) {
            setIsAllowed(true)
            setChecking(false)
          }
          return
        }

        const canonicalRole = await withPermissionTimeout(getUserCanonicalRole(user))
        if (!active) return
        setUserRoleName(canonicalRole || 'ADMINISTRATIVO')

        if (canonicalRole === 'ADMINISTRADOR') {
          setIsAllowed(true)
          setChecking(false)
          return
        }

        // Acesso ao Painel Geral (/painel) é aberto para todos os cargos autenticados;
        // o que o usuário visualiza dentro é controlado pelas permissões de seções do Painel Geral.
        if (moduleKey === 'painel') {
          setIsAllowed(true)
          setChecking(false)
          return
        }

        // Regra mandatória: PRODUÇÃO não acessa UNIDADES (/producao/unidades) nem FINANCEIRO (/financeiro e /relatorios/financeiro)
        if (canonicalRole === 'PRODUÇÃO') {
          if (
            moduleKey === 'producao_unidades' ||
            moduleKey === 'financeiro' ||
            moduleKey === 'analise_credito'
          ) {
            setIsAllowed(false)
            setChecking(false)
            return
          }
        }

        // PERMISSÕES é exclusivo para administrador
        if (moduleKey === 'permissoes') {
          setIsAllowed(false)
          setChecking(false)
          return
        }

        // [0.0.1104] getRolePermissionsMap tem deduplicação em voo.
        const map = await withPermissionTimeout(getRolePermissionsMap(canonicalRole))
        if (!active) return

        if (map[moduleKey] !== undefined) {
          setIsAllowed(Boolean(map[moduleKey]))
        } else if (moduleKey === 'ponto_quiosque') {
          // Padrão do ponto: liberado apenas para PRODUÇÃO e ADMINISTRADOR
          setIsAllowed(canonicalRole === 'PRODUÇÃO')
        } else {
          setIsAllowed(true)
        }
        setChecking(false)
      } catch (err) {
        console.warn('Erro ao verificar permissão da rota:', err)
        // [0.0.1115] Falha ou timeout: NÃO libera a rota às cegas — mostra erro com recarregar.
        if (active) {
          setPermissionError(true)
          setChecking(false)
        }
      }
    }

    if (!isLoading) {
      checkPermission().catch((err) => {
        console.warn('RoleRouteGuard: erro inesperado na decisão de permissão:', err)
        if (active) {
          setPermissionError(true)
          setChecking(false)
        }
      })
    }

    return () => {
      active = false
    }
  }, [user, isLoading, moduleKey, location.pathname])

  // Erro de verificação: prazo estourado sem decisão OU falha registrada.
  const unresolved = checking || isAllowed === null
  const timedOut = (mountDeadlineReached || deadlineReached) && unresolved
  const showPermissionError = (permissionError || timedOut) && isAllowed !== false

  if (showPermissionError) {
    return (
      <div
        role="alert"
        className="p-6 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-amber-200 shadow-xl space-y-5 text-center"
      >
        <div className="h-16 w-16 mx-auto rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
          <ShieldAlert className="h-9 w-9" />
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-serif italic font-bold text-[#22301E] uppercase">
            NÃO FOI POSSÍVEL VERIFICAR SUA PERMISSÃO DE ACESSO
          </h2>
          <p className="text-[11px] text-[#6E7A68] uppercase">
            A VERIFICAÇÃO DEMOROU MAIS DO QUE O ESPERADO OU FALHOU. RECARREGUE A PÁGINA PARA TENTAR
            NOVAMENTE.
          </p>
        </div>
        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            onClick={() => window.location.reload()}
            className="h-10 px-5 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            <span>RECARREGAR PÁGINA</span>
          </Button>
        </div>
      </div>
    )
  }

  // Enquanto o cargo/permissão não foi resolvido, NUNCA monta o conteúdo da página.
  const sendOk = Boolean(allowSenders && senders.allowed)
  const waitingSenders = Boolean(
    allowSenders && !senders.resolved && !sendersDeadlineReached && isAllowed !== true,
  )
  if (isLoading || checking || isAllowed === null || waitingSenders) {
    return (
      <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
        VERIFICANDO PERMISSÃO DE ACESSO...
      </div>
    )
  }

  /* Negação FIRME: isAllowed === false bloqueia. */
  if (isAllowed === false && !sendOk) {
    // Redireciona usuários da PRODUÇÃO para /producao/distribuicao, outros para /painel ou /login
    const fallbackPath = userRoleName === 'PRODUÇÃO' ? '/producao/distribuicao' : '/painel'

    return (
      <div className="p-6 max-w-xl mx-auto my-12 bg-white rounded-3xl border border-red-200 shadow-xl space-y-5 animate-in fade-in-50 text-center">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-red-50 text-red-600 flex items-center justify-center border border-red-200">
          <ShieldAlert className="h-9 w-9" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-serif italic font-bold text-red-700 uppercase">
            ACESSO NÃO AUTORIZADO
          </h2>
          <p className="text-xs font-semibold text-[#22301E] uppercase">
            O SEU CARGO ({userRoleName || 'COLABORADOR'}) NÃO POSSUI PERMISSÃO PARA ACESSAR O MÓDULO{' '}
            <strong className="text-red-700">{moduleName.toUpperCase()}</strong>.
          </p>
          <p className="text-[11px] text-[#6E7A68] uppercase">
            ESTA DIRETRIZ FOI DEFINIDA PELO ADMINISTRADOR DO SISTEMA NA MATRIZ DE PERMISSÕES.
          </p>
        </div>

        <div className="pt-2 flex justify-center">
          <Button
            type="button"
            onClick={() => {
              window.location.href = fallbackPath
            }}
            className="h-10 px-5 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-2 shadow-md"
          >
            <span>IR PARA A SUA ÁREA PRINCIPAL</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
