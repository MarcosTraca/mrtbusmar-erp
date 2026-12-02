import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { getUserCanonicalRole, getRolePermissionsMap } from '@/services/rolePermissions'
import { ShieldAlert, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMessagingPermissionState } from '@/hooks/use-messaging-permission'

interface RouteGuardProps {
  moduleKey: string
  moduleName: string
  children: React.ReactNode
  /** Libera também quem tem permissão de ENVIO (ex.: Comercial em /producao/unidades). */
  allowSenders?: boolean
}

// Limite de espera para a checagem de permissão: se a consulta não responder,
// a rota libera (mesmo comportamento do ramo de erro) em vez de ficar travada
// em "VERIFICANDO PERMISSÃO DE ACESSO..."
const PERMISSION_CHECK_TIMEOUT_MS = 8000

function withPermissionTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), PERMISSION_CHECK_TIMEOUT_MS)
    promise
      .then((value) => resolve(value))
      .catch(() => resolve(fallback))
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
  // REDE DE SEGURANÇA (0.0.829, reforçada 0.0.855): se QUALQUER passo da decisão de
  // permissão ficar pendente para sempre (rede parada, resposta perdida), o guard
  // decide sozinho depois do prazo — liberar a rota (mesmo comportamento do ramo de
  // erro) em vez de deixar o usuário eternamente em "VERIFICANDO PERMISSÃO DE ACESSO...".
  const [deadlineReached, setDeadlineReached] = useState(false)
  const [sendersDeadlineReached, setSendersDeadlineReached] = useState(false)
  // REDE FINAL (0.0.867): prazo INCONDICIONAL contando da MONTAGEM do guard.
  // [0.0.890] /financeiro voltou a ficar preso em "VERIFICANDO PERMISSÃO DE
  // ACESSO...": quando a rota troca (ex.: /painel → /financeiro), o guard REMONTA
  // com checking=true/isAllowed=null, mas a decisão síncrona do ADMIN (bypass em
  // checkPermission) resolve ANTES do efeito do prazo montar o timer — o efeito
  // roda depois e rearmou o prazo para +8s do zero. Na janela entre a remontagem
  // e o novo timer, o render roda com mountDeadlineReached=false sem NENHUM
  // prazo ativo: se o navegador pausar (aba em segundo plano, foco retornando,
  // update do build em background), o timer não dispara e a tela fica eternamente
  // presa. Fix: uma decisão JÁ CONCLUÍDA (checking=false com isAllowed !== null)
  // nunca volta a exibir "verificando" — o prazo de montagem só é rearmando
  // enquanto não existe decisão firme.
  // O prazo por rota (acima) rearma a cada troca de pathname/search — e a própria
  // página da OS muda a URL em vida do guard (navigate(replace) ao salvar, query
  // do layout), o que fazia /ordens-servico/:id nunca vencer o prazo e ficar
  // presa em "VERIFICANDO PERMISSÃO DE ACESSO...". Este timer NÃO rearma por
  // navegação: uma vez montado o guard, em 8s a rota libera se (e somente se)
  // não houver decisão FIRM de negação — bloqueio real (isAllowed === false)
  // continua valendo mesmo após o prazo.
  const [mountDeadlineReached, setMountDeadlineReached] = useState(false)
  const hasFirmDecision = !checking && isAllowed !== null
  useEffect(() => {
    // [0.0.890] Uma decisão JÁ CONCLUÍDA (checking=false com isAllowed !== null)
    // nunca regredir: sem rearmar o prazo e sem voltar a "VERIFICANDO PERMISSÃO
    // DE ACESSO...". Só rearma enquanto NÃO existe decisão firme.
    if (hasFirmDecision) return
    setMountDeadlineReached(false)
    const t = setTimeout(() => setMountDeadlineReached(true), PERMISSION_CHECK_TIMEOUT_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFirmDecision])
  // Efeito de segurança adicional: se qualquer espera ainda existir quando o
  // prazo de montagem vencer, força os dois Estados de espera a liberar.
  useEffect(() => {
    if (!mountDeadlineReached) return
    if (checking) setChecking(false)
    if (isAllowed === null) setIsAllowed(true)
    if (sendersDeadlineReached === false) setSendersDeadlineReached(true)
  }, [mountDeadlineReached, checking, isAllowed, sendersDeadlineReached])

  // Prazo GLOBAL, reiniciado a cada troca de rota (location.dependency): a rota
  // /ordens-servico/:id ficava presa porque o timer era criado UMA VEZ (dependia
  // só de [checking]) e, ao voltar a navigating, o vencimento antigo não rearmava.
  // Agora cada nova navegação/rota tem seu próprio prazo de 8s.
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

        const canonicalRole = await withPermissionTimeout(getUserCanonicalRole(user), '')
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

        // [0.0.1104] getRolePermissionsMap agora tem deduplicação em voo: se o guard
        // remonta em rajada (navegação rápida, remontagens), a MESMA promessa em
        // curso é reaproveitada — sem multiplicar requisições (era a rajada do 429).
        const map = await withPermissionTimeout(getRolePermissionsMap(canonicalRole), {})
        if (!active) return

        if (map[moduleKey] !== undefined) {
          setIsAllowed(Boolean(map[moduleKey]))
        } else if (moduleKey === 'ponto_quiosque') {
          // Padrão do ponto: liberado apenas para PRODUÇÃO e ADMINISTRADOR
          setIsAllowed(canonicalRole === 'PRODUÇÃO')
        } else {
          setIsAllowed(true)
        }
      } catch (err) {
        console.warn('Erro ao verificar permissão da rota:', err)
        if (active) setIsAllowed(true)
      } finally {
        if (active) setChecking(false)
      }
    }

    if (!isLoading) {
      checkPermission().catch((err) => {
        console.warn('RoleRouteGuard: erro inesperado na decisão de permissão:', err)
        if (active) {
          setIsAllowed(true)
          setChecking(false)
        }
      })
    }

    return () => {
      active = false
    }
  }, [user, isLoading, moduleKey, location.pathname])

  // Enquanto o cargo/permissão não foi resolvido, NUNCA monta o conteúdo da página.
  // Tela neutra (mesma assinatura visual anterior) — nada do módulo é renderizado.
  const sendOk = Boolean(allowSenders && senders.allowed)
  const waitingSenders = Boolean(
    allowSenders && !senders.resolved && !sendersDeadlineReached && isAllowed !== true,
  )
  // Prazo global estourado sem decisão → libera (nunca preso em carregando)
  const deadlineForceAllow = deadlineReached && (checking || isAllowed === null)
  // Prazo DE MONTAGEM estourado sem decisão FIRM de negação → libera também.
  // isAllowed === false só sobrescreve depois (acima), mantendo o bloqueio real.
  const mountForceAllow = mountDeadlineReached && (checking || isAllowed === null)
  if (
    !deadlineForceAllow &&
    !mountForceAllow &&
    (isLoading || checking || isAllowed === null || waitingSenders)
  ) {
    return (
      <div className="p-12 text-center text-xs font-mono text-[#6E7A68] uppercase">
        VERIFICANDO PERMISSÃO DE ACESSO...
      </div>
    )
  }

  /* [0.0.876] Negação FIRME: isAllowed === false bloqueia. null = ainda
     verificando — quando o prazo incondicional de 8s força a liberação
     (mountForceAllow), isAllowed segue null; tratar null como negação
     prendia /ordens-servico/:id em "ACESSO NÃO AUTORIZADO" com o conteúdo
     nunca montado. */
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
