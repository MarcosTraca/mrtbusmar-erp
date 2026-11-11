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
 * Hook que verifica se o usuário logado pode usar as funções de envio de mensagem.
 * Fonte do departamento: colaborador vinculado (coleção sellers) — mesma fonte usada
 * pelo RoleRouteGuard e pelos avisos do sino.
 */
export function useMessagingPermission(): boolean {
  const { user } = useAuth()
  const [canSendMessages, setCanSendMessages] = useState(false)

  useEffect(() => {
    let active = true

    if (!user) {
      setCanSendMessages(false)
      return
    }

    // Administrador tem bypass sempre
    if (isUserAdmin(user)) {
      setCanSendMessages(true)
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
        setCanSendMessages(matchesAllowedDepartment(deptName, role))
      })
      .catch(() => {
        // Sem colaborador vinculado ou sem departamento permitido: botão não aparece
        if (active) setCanSendMessages(false)
      })

    return () => {
      active = false
    }
  }, [user?.id, user?.email])

  return canSendMessages
}
