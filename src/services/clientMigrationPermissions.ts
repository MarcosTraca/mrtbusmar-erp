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
  if (collaborator.is_blocked) return false

  const role = (collaborator.role || '').trim().toLowerCase()
  const dept = (collaborator.expand?.department?.name || collaborator.department || '')
    .trim()
    .toLowerCase()
  const category = (collaborator.category_name || '').trim().toLowerCase()
  const notes = (collaborator.notes || '').trim().toLowerCase()

  // Bloqueio explícito de setores/cargos proibidos: financeiro, faturista, produção, filial, expedição, etc.
  const hasForbiddenDept =
    dept.includes('financ') ||
    dept.includes('produç') ||
    dept.includes('produc') ||
    dept.includes('fatur') ||
    dept.includes('filial') ||
    dept.includes('expediç') ||
    dept.includes('expedic') ||
    dept.includes('corte') ||
    dept.includes('costura') ||
    dept.includes('metalúrg') ||
    dept.includes('metalurg')

  const hasForbiddenRole =
    role.includes('financ') ||
    role.includes('receber') ||
    role.includes('pagar') ||
    role.includes('produç') ||
    role.includes('produc') ||
    role.includes('faturist') ||
    role.includes('faturam') ||
    role.includes('operador') ||
    role.includes('motorista') ||
    role.includes('mecânic') ||
    role.includes('mecanic') ||
    role.includes('técnic') ||
    role.includes('tecnic')

  if (hasForbiddenDept || hasForbiddenRole) {
    return false
  }

  // Setor Comercial e cargos estritamente comerciais
  const isComercial =
    dept.includes('comercial') ||
    dept.includes('vendas') ||
    role.includes('vendedor') ||
    role.includes('vendedora') ||
    role.includes('vendas') ||
    role.includes('comercial') ||
    category.includes('comercial') ||
    category.includes('vendas') ||
    notes.includes('vendas interna') ||
    notes.includes('vendedor interno')

  // Setor Administrativo e cargos administrativos
  // O usuário solicitou: "somente os cadastrados como COMERCIAL e ADMINISTRATIVO"
  // Não incluir cargos genéricos de produção, operacional ou financeiro
  const isAdministrativo =
    dept.includes('administrativ') ||
    role.includes('administrativ') ||
    role.includes('auxiliar administrativo') ||
    role.includes('assistente administrativo') ||
    role.includes('analista administrativo') ||
    role === 'administrativo'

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

/**
 * Opção de usuário com cargo de GERÊNCIA ou ADMINISTRADOR para autorização de migração
 */
export interface MigrationAuthorizerOption {
  id: string
  name: string
  email: string
  roleTitle: string
}

/**
 * Busca a lista canônica de usuários habilitados para AUTORIZAR migração (GERÊNCIA e ADMINISTRADOR)
 */
export async function getMigrationAuthorizersList(): Promise<MigrationAuthorizerOption[]> {
  const result: MigrationAuthorizerOption[] = []
  const seenEmails = new Set<string>()

  // 1. Marcos Traça (Administrador)
  result.push({
    id: 'admin_marcos_traca',
    name: 'MARCOS TRAÇA',
    email: 'marcostraca@icloud.com',
    roleTitle: 'ADMINISTRADOR',
  })
  seenEmails.add('marcostraca@icloud.com')

  // 2. Marcos (Gerência / Administrador)
  result.push({
    id: 'gerente_marcos',
    name: 'MARCOS',
    email: 'marcos@mrtbusmar.com.br',
    roleTitle: 'GERÊNCIA / ADMINISTRADOR',
  })
  seenEmails.add('marcos@mrtbusmar.com.br')

  // 3. Usuários cadastrados no PocketBase com papel admin ou gerência
  try {
    const users = await pb.collection('users').getFullList({
      sort: 'name,email',
      requestKey: null,
    })

    for (const u of users) {
      const email = (u.email || '').trim().toLowerCase()
      if (!email || seenEmails.has(email)) continue

      const role = ((u as any).role || '').toLowerCase()
      const isAdmin =
        role === 'admin' ||
        role === 'administrador' ||
        (u as any).is_admin === true ||
        email.includes('admin')

      const isGerente =
        role === 'gerente' ||
        role === 'manager' ||
        role.includes('gerenc') ||
        email.includes('gerente')

      if (isAdmin || isGerente) {
        const title = isAdmin ? 'ADMINISTRADOR' : 'GERÊNCIA'
        result.push({
          id: u.id,
          name: ((u as any).name || title).toUpperCase(),
          email,
          roleTitle: title,
        })
        seenEmails.add(email)
      }
    }
  } catch (err) {
    console.warn('Erro ao consultar users para autorizadores:', err)
  }

  // 4. Colaboradores em sellers cadastrados como Administrador ou Gerência
  try {
    const sellers = await pb.collection('sellers').getFullList<SellerModel>({
      filter:
        "role ~ 'gerente' || role ~ 'Gerente' || role ~ 'Administrador' || role ~ 'ADMINISTRADOR' || role ~ 'Diretor'",
      requestKey: null,
    })
    for (const s of sellers) {
      const email = (s.email || '').trim().toLowerCase()
      if (!email || seenEmails.has(email)) continue
      result.push({
        id: s.id,
        name: s.name.toUpperCase(),
        email,
        roleTitle: (s.role || 'GERÊNCIA').toUpperCase(),
      })
      seenEmails.add(email)
    }
  } catch (err) {
    console.warn('Erro ao consultar sellers para autorizadores:', err)
  }

  return result
}

/**
 * Valida a senha de GERÊNCIA ou ADMINISTRADOR para efetivar a migração de clientes.
 * Realiza autenticação segura temporária no PocketBase sem expor a senha e restaurando a sessão original.
 */
export async function verifyMigrationManagerOrAdminPassword(
  email: string,
  password: string,
): Promise<{
  valid: boolean
  error?: string
  authorizedBy?: string
  authorizedEmail?: string
  roleTitle?: string
}> {
  const cleanEmail = (email || '').trim().toLowerCase()
  const cleanPass = (password || '').trim()

  if (!cleanEmail) {
    return {
      valid: false,
      error: 'SELECIONE O USUÁRIO RESPONSÁVEL PELA AUTORIZAÇÃO (GERÊNCIA OU ADMINISTRADOR).',
    }
  }

  if (!cleanPass) {
    return {
      valid: false,
      error: 'SENHA DE GERÊNCIA OU ADMINISTRADOR É OBRIGATÓRIA.',
    }
  }

  const originalToken = pb.authStore.token
  const originalModel = pb.authStore.record

  try {
    const authData = await pb.collection('users').authWithPassword(cleanEmail, cleanPass)
    const record = authData.record

    const recEmail = (record.email || '').trim().toLowerCase()
    const recRole = ((record as any).role || '').toLowerCase()
    const isAdmin =
      recEmail === 'marcostraca@icloud.com' ||
      recEmail === 'marcos@mrtbusmar.com.br' ||
      recEmail.includes('admin') ||
      recRole === 'admin' ||
      recRole === 'administrador' ||
      (record as any).is_admin === true

    let isGerente =
      recEmail === 'marcos@mrtbusmar.com.br' ||
      recRole === 'gerente' ||
      recRole === 'manager' ||
      recRole.includes('gerenc')

    if (!isAdmin && !isGerente) {
      try {
        const sellerList = await pb.collection('sellers').getFullList<SellerModel>({
          filter: `email = '${recEmail}'`,
          limit: 1,
          requestKey: null,
        })
        if (sellerList.length > 0) {
          const sRole = (sellerList[0].role || '').toLowerCase()
          if (
            sRole.includes('gerente') ||
            sRole.includes('diretor') ||
            sRole.includes('admin') ||
            sRole.includes('gerenc')
          ) {
            isGerente = true
          }
        }
      } catch (sellerErr) {
        console.warn('Erro ao checar papel de gerente em sellers:', sellerErr)
      }
    }

    if (!isAdmin && !isGerente) {
      return {
        valid: false,
        error: 'BLOQUEIO: USUÁRIO NÃO POSSUI CARGO DE GERÊNCIA OU ADMINISTRADOR.',
      }
    }

    const authorizedName =
      (record as any).name ||
      (recEmail === 'marcostraca@icloud.com'
        ? 'MARCOS TRAÇA'
        : recEmail === 'marcos@mrtbusmar.com.br'
          ? 'MARCOS'
          : recEmail.toUpperCase())

    return {
      valid: true,
      authorizedBy: authorizedName.toUpperCase(),
      authorizedEmail: recEmail,
      roleTitle: isAdmin ? 'ADMINISTRADOR' : 'GERÊNCIA',
    }
  } catch (err: any) {
    return {
      valid: false,
      error: 'BLOQUEIO: SENHA INVÁLIDA OU INCORRETA DE GERÊNCIA/ADMINISTRADOR.',
    }
  } finally {
    if (originalToken && originalModel) {
      pb.authStore.save(originalToken, originalModel)
    }
  }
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
