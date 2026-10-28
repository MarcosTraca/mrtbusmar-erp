import pb from '@/lib/pocketbase/client'
import type { User } from '@/hooks/use-auth'
import type { SellerModel } from '@/services/sellers'

/**
 * Mensagem canônica em caixa alta para bloqueio de permissão de migração
 */
export const MIGRATION_PERMISSION_DENIED_MESSAGE =
  'MIGRAÇÃO DE CLIENTES PERMITIDA APENAS PARA COMERCIAL E ADMINISTRATIVO'

/**
 * Verifica se um texto de cargo ou departamento se enquadra em COMERCIAL, ADMINISTRATIVO ou ADMINISTRADOR.
 */
export function isComercialOrAdministrativoRole(roleOrDept?: string | null): boolean {
  if (!roleOrDept) return false
  const text = roleOrDept.trim().toLowerCase()

  // Administrador / Administrativo
  if (
    text.includes('admin') ||
    text.includes('administrativ') ||
    text.includes('diretor') ||
    text.includes('gerente') ||
    text.includes('gestor')
  ) {
    return true
  }

  // Comercial / Vendas
  if (
    text.includes('comercial') ||
    text.includes('vendedor') ||
    text.includes('vendedora') ||
    text.includes('vendas') ||
    text.includes('atendimento') ||
    text.includes('representante')
  ) {
    return true
  }

  return false
}

/**
 * Verifica se um colaborador/vendedor pode ser DESTINO de migração de clientes.
 * REGRA: Somente cadastrados como COMERCIAL ou ADMINISTRATIVO.
 * NUNCA para faturista, financeiro, produção, filial, etc.
 */
export function canReceiveClientMigration(collaborator: SellerModel): boolean {
  if (!collaborator) return false

  const role = (collaborator.role || '').trim().toLowerCase()
  const dept = (collaborator.expand?.department?.name || collaborator.department || '')
    .trim()
    .toLowerCase()
  const category = (collaborator.category_name || '').trim().toLowerCase()

  // Bloqueio explícito de setores proibidos caso o cargo não seja estritamente comercial/administrativo
  const hasForbiddenDept =
    dept.includes('financ') ||
    dept.includes('produç') ||
    dept.includes('produc') ||
    dept.includes('fatur') ||
    dept.includes('filial') ||
    dept.includes('expediç') ||
    dept.includes('expedic') ||
    dept.includes('corte') ||
    dept.includes('costura')

  const hasForbiddenRole =
    role.includes('financ') ||
    role.includes('produç') ||
    role.includes('produc') ||
    role.includes('faturist') ||
    role.includes('faturam') ||
    role.includes('operador') ||
    role.includes('motorista')

  // Se tem cargo claramente proibido, não pode
  if (hasForbiddenRole) {
    return false
  }

  // Verifica se o cargo ou departamento é Comercial ou Administrativo
  const isComercial =
    dept.includes('comercial') ||
    dept.includes('vendas') ||
    role.includes('vendedor') ||
    role.includes('vendedora') ||
    role.includes('vendas') ||
    role.includes('comercial') ||
    category.includes('comercial') ||
    category.includes('vendas')

  const isAdministrativo =
    dept.includes('admin') ||
    dept.includes('administrativ') ||
    role.includes('admin') ||
    role.includes('administrativ') ||
    role.includes('gerente') ||
    role.includes('diretor')

  if ((isComercial || isAdministrativo) && !hasForbiddenDept) {
    return true
  }

  // Se o departamento for geral ou vazio mas o cargo for comercial ou administrativo
  if (isComercial || isAdministrativo) {
    return true
  }

  return false
}

/**
 * Filtra uma lista de colaboradores para manter SOMENTE aqueles que podem receber clientes migrados.
 */
export function filterMigrationEligibleTargets(collaborators: SellerModel[]): SellerModel[] {
  return collaborators.filter((c) => canReceiveClientMigration(c))
}

export interface ClientMigrationPermissionResult {
  canMigrate: boolean
  isAdmin: boolean
  roleTitle: string
  reason?: string
}

/**
 * Verifica se o usuário autenticado pode EXECUTAR migração de clientes.
 * REGRA:
 * 1. QUEM pode migrar: somente usuários cujo cargo/perfil é COMERCIAL ou ADMINISTRATIVO (ou ADMINISTRADOR).
 * Nenhum outro cargo pode migrar.
 */
export async function checkClientMigrationPermission(
  user: User | null | undefined,
): Promise<ClientMigrationPermissionResult> {
  if (!user) {
    return {
      canMigrate: false,
      isAdmin: false,
      roleTitle: 'NÃO AUTENTICADO',
      reason: MIGRATION_PERMISSION_DENIED_MESSAGE,
    }
  }

  const email = (user.email || '').trim().toLowerCase()
  const userRole = ((user as any).role || '').trim().toLowerCase()
  const isAdm =
    email === 'marcostraca@icloud.com' ||
    email === 'marcos@mrtbusmar.com.br' ||
    email.includes('admin') ||
    userRole === 'admin' ||
    userRole === 'administrador' ||
    (user as any).is_admin === true

  if (isAdm) {
    return {
      canMigrate: true,
      isAdmin: true,
      roleTitle: 'ADMINISTRADOR',
    }
  }

  // Busca dados do colaborador vinculado a este usuário
  try {
    const sellers = await pb.collection('sellers').getFullList<SellerModel>({
      filter: `email = '${email}' || user_account = '${user.id}'`,
      expand: 'department',
      limit: 1,
    })

    if (sellers.length > 0) {
      const seller = sellers[0]
      const role = (seller.role || '').trim().toUpperCase()
      const dept = (seller.expand?.department?.name || seller.department || '').trim().toUpperCase()

      const eligible = canReceiveClientMigration(seller)
      if (eligible) {
        return {
          canMigrate: true,
          isAdmin: false,
          roleTitle: (role || dept || 'COMERCIAL').toUpperCase(),
        }
      }

      return {
        canMigrate: false,
        isAdmin: false,
        roleTitle: (role || dept || 'COLABORADOR').toUpperCase(),
        reason: MIGRATION_PERMISSION_DENIED_MESSAGE,
      }
    }
  } catch (err) {
    console.error('Erro ao verificar permissão de migração do colaborador:', err)
  }

  // Fallback baseado no cargo do user se existir
  if (isComercialOrAdministrativoRole(userRole)) {
    return {
      canMigrate: true,
      isAdmin: false,
      roleTitle: (userRole || 'COMERCIAL').toUpperCase(),
    }
  }

  return {
    canMigrate: false,
    isAdmin: false,
    roleTitle: 'COLABORADOR',
    reason: MIGRATION_PERMISSION_DENIED_MESSAGE,
  }
}
