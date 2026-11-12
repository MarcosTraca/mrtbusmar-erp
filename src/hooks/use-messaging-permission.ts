import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'
import { isUserAdmin } from '@/services/menuPermissions'

/**
 * Departamentos autorizados a enviar mensagens pelo sistema
 * (dados bancários/PIX em /bancos e compartilhamento de localização em /producao/unidades):
 * COMERCIAL, FINANCEIRO, GERÊNCIA e ADMINISTRADOR.
 * Administrador tem bypass sempre. Outros departamentos não veem os botões (sem toast).
 */
const ALLOWED_MESSAGE_TOKENS = [
  'comerc', // Comercial
  'vend', // Vendas/Comercial
  'financ', // Financeiro
  'fatur', // Faturamento (Financeiro)
  'cobran', // Cobrança (Financeiro)
  'contab', // Contabilidade (Financeiro)
  'geren', // Gerência / Gerente
  'admin', // Administrador / Administrativo
]

function matchesAllowedDepartment(deptName: string, role: string): boolean {
  const hay = `${deptName} ${role}`.toLowerCase()
  return ALLOWED_MESSAGE_TOKENS.some((token) => hay.includes(token))
}

/**
 * Tokens ESTRITOS do CONFIG. AGENTE: SOMENTE os departamentos COMERCIAL, FINANCEIRO,
 * GERÊNCIA e ADMINISTRADOR. Vendas, Faturamento, Cobrança e Contabilidade NÃO entram
 * (regra do usuário — diferente do gate largo do hub /envios).
 */
const AGENT_CONFIG_DEPARTMENT_TOKENS = [
  'comerc', // Comercial
  'financ', // Financeiro
  'geren', // Gerência / Gerente
  'admin', // Administrador / Administrativo
]

function matchesAgentConfigDepartment(deptName: string, role: string): boolean {
  const hay = `${deptName} ${role}`.toLowerCase()
  return AGENT_CONFIG_DEPARTMENT_TOKENS.some((token) => hay.includes(token))
}

/**
 * Hook que verifica se o usuário logado pode usar as funções de envio de mensagem.
 * Fonte do departamento: colaborador vinculado (coleção sellers) — mesma fonte usada
 * pelo RoleRouteGuard e pelos avisos do sino.
 */
function useDepartmentPermission(
  matches: (deptName: string, role: string) => boolean,
  enabled = true,
): boolean {
  const { user } = useAuth()
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    let active = true

    if (!enabled) return

    if (!user) {
      setAllowed(false)
      return
    }

    // Administrador tem bypass sempre
    if (isUserAdmin(user)) {
      setAllowed(true)
      return
    }

    const email = String(user?.email || '')
      .trim()
      .toLowerCase()

    pb.collection('sellers')
      .getFirstListItem(`email = "${email}" || user_account = "${user.id}"`, {
        requestKey: null,
        expand: 'department',
      })
      .then((rec: any) => {
        if (!active) return
        const deptName = String(rec?.expand?.department?.name || '')
        const role = String(rec?.role || '')
        setAllowed(matches(deptName, role))
      })
      .catch(() => {
        // Sem colaborador vinculado ou sem departamento permitido: não aparece
        if (active) setAllowed(false)
      })

    return () => {
      active = false
    }
  }, [user?.id, user?.email, enabled])

  return allowed
}

/**
 * Gate LARGO do hub /envios: Comercial, Financeiro, Gerência e Administrador,
 * MAIS os subdepartamentos de financeiro (Vendas, Faturamento, Cobrança, Contabilidade).
 * Não usar no CONFIG. AGENTE — lá vale o gate ESTRITO abaixo.
 */
export function useMessagingPermission(enabled = true): boolean {
  return useDepartmentPermission(matchesAllowedDepartment, enabled)
}

/**
 * Gate ESTRITO do CONFIG. AGENTE (/config-agentes): SOMENTE os departamentos
 * COMERCIAL, FINANCEIRO, GERÊNCIA e ADMINISTRADOR (bypass para Administrador por cargo).
 * Vendas, Faturamento, Cobrança e Contabilidade NÃO passam aqui.
 */
export function useAgentConfigPermission(enabled = true): boolean {
  return useDepartmentPermission(matchesAgentConfigDepartment, enabled)
}
