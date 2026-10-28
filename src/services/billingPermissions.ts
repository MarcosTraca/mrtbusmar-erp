import type { User } from '@/hooks/use-auth'
import pb from '@/lib/pocketbase/client'

export interface BillingPermissionResult {
  canRelease: boolean
  reason?: string
  isAdmin: boolean
  isFinanceRole: boolean
  isSellerRole: boolean
}

/**
 * Verifica se o usuário autenticado tem permissão para:
 * 1. Alterar "Liberado para faturamento (Sim/Não)"
 * 2. Definir Condição de Pagamento e Crédito Aprovado
 *
 * Permitido apenas para:
 * (a) Administrador (ex.: marcostraca@icloud.com ou role admin)
 * (b) Colaboradores vinculados ao departamento Financeiro ou com cargo/função financeiro.
 */
export async function checkBillingPermission(user: User | null): Promise<BillingPermissionResult> {
  if (!user) {
    return {
      canRelease: false,
      isAdmin: false,
      isFinanceRole: false,
      reason: 'Usuário não autenticado.',
    }
  }

  // Verifica administrador conhecido pelo email ou flag
  const email = (user.email || '').trim().toLowerCase()
  const isAdmin = email === 'marcostraca@icloud.com' || (user as any).is_admin === true

  if (isAdmin) {
    return {
      canRelease: true,
      isAdmin: true,
      isFinanceRole: true,
      isSellerRole: false,
    }
  }

  // Verifica vínculo com departamento Financeiro ou Comercial na coleção sellers (colaboradores)
  try {
    const sellers = await pb.collection('sellers').getFullList({
      filter: `email = '${email}'`,
      expand: 'department',
    })

    let isSeller = false
    if (sellers.length > 0) {
      for (const seller of sellers) {
        const deptName = (seller.expand?.department?.name || '').toLowerCase()
        const role = (seller.role || '').toLowerCase()
        if (
          deptName.includes('financ') ||
          role.includes('financ') ||
          role.includes('crédito') ||
          role.includes('credito') ||
          role.includes('fatur')
        ) {
          return {
            canRelease: true,
            isAdmin: false,
            isFinanceRole: true,
            isSellerRole: false,
          }
        }
        if (
          deptName.includes('comerc') ||
          deptName.includes('vend') ||
          role.includes('vend') ||
          role.includes('comerc') ||
          Boolean((seller as any).is_seller)
        ) {
          isSeller = true
        }
      }
    }

    if (isSeller) {
      return {
        canRelease: false,
        isAdmin: false,
        isFinanceRole: false,
        isSellerRole: true,
        reason: 'Vendedores enviam cadastros para análise do financeiro.',
      }
    }
  } catch (err) {
    console.error('Erro ao verificar permissão do colaborador:', err)
  }

  return {
    canRelease: false,
    isAdmin: false,
    isFinanceRole: false,
    isSellerRole: true, // Fallback: operador não-financeiro é tratado como vendedor/comercial
    reason: 'A liberação pode ser feita apenas pelo responsável do Financeiro ou administrador.',
  }
}
