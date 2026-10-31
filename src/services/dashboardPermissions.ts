import pb from '@/lib/pocketbase/client'
import type { User } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { getUserCanonicalRole, type CanonicalRole } from '@/services/rolePermissions'

/**
 * Definição dos cartões/indicadores que compõem o Painel Geral (/painel)
 */
export interface DashboardCardDefinition {
  key: string
  name: string
  description: string
  category: 'RESUMO' | 'CRM' | 'PRODUÇÃO' | 'FINANCEIRO' | 'COMERCIAL' | 'CLIENTES'
}

/**
 * Lista canônica dos cartões reais do Painel Geral
 */
export const DASHBOARD_CARDS: DashboardCardDefinition[] = [
  {
    key: 'widget_aniversariantes_dia',
    name: 'ANIVERSARIANTES DO DIA',
    description: 'CONTATOS DE CLIENTES E COLABORADORES QUE CELEBRAM ANIVERSÁRIO HOJE',
    category: 'RESUMO',
  },
  {
    key: 'widget_crm_resumo',
    name: 'CRM · FUNIL DE LEADS E ATIVIDADES',
    description: 'TOTAL DE LEADS, NOVOS, EM CONTATO, PROPOSTAS ENVIADAS, GANHOS E PERDIDOS',
    category: 'CRM',
  },
  {
    key: 'widget_producao_resumo',
    name: 'PRODUÇÃO · DISTRIBUIÇÃO OPERACIONAL',
    description: 'ALOCAÇÕES POR STATUS, ESCOPO MATRIZ, FILIAL E UNIDADES FABRIS',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_clientes',
    name: 'TOTAL DE CLIENTES',
    description: 'QUANTIDADE TOTAL DE CLIENTES E INDÚSTRIAS CADASTRADAS',
    category: 'RESUMO',
  },
  {
    key: 'widget_produtos',
    name: 'PRODUTOS E SERVIÇOS',
    description: 'QUANTIDADE TOTAL DE CHAPAS, TUBOS, PRODUTOS E SERVIÇOS',
    category: 'RESUMO',
  },
  {
    key: 'widget_falta_estoque',
    name: 'ITENS EM FALTA',
    description: 'PRODUTOS COM ESTOQUE ZERADO OU NEGATIVO QUE EXIGEM REPOSIÇÃO',
    category: 'RESUMO',
  },
  {
    key: 'widget_mov_hoje',
    name: 'MOVIMENTAÇÕES HOJE',
    description: 'TOTAL DE ENTRADAS, SAÍDAS E ATENDIMENTOS REGISTRADOS NO DIA',
    category: 'RESUMO',
  },
  {
    key: 'widget_fin_receber',
    name: 'FINANCEIRO · A RECEBER',
    description: 'VALOR TOTAL FATURADO E QUANTIDADE DE TÍTULOS EM ABERTO',
    category: 'FINANCEIRO',
  },
  {
    key: 'widget_fin_vencidos',
    name: 'TÍTULOS VENCIDOS EM ATRASO',
    description: 'ALERTA DE INADIMPLÊNCIA COM VALORES DE RECEBIMENTO VENCIDOS',
    category: 'FINANCEIRO',
  },
  {
    key: 'widget_ordens_abertas',
    name: 'ORDENS DE SERVIÇO EM PRODUÇÃO',
    description: 'TOTAL DE ORDENS DE SERVIÇO ENVIADAS À PRODUÇÃO OU NA LINHA CNC',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_atencao_estoque',
    name: 'TABELA: ATENÇÃO AO ESTOQUE',
    description: 'RELAÇÃO DETALHADA DE ITENS COM SALDO ESGOTADO OU NEGATIVO',
    category: 'RESUMO',
  },
  {
    key: 'widget_ultimas_mov',
    name: 'TABELA: ÚLTIMAS MOVIMENTAÇÕES',
    description: 'EXTRATO DAS ÚLTIMAS ENTRADAS, SAÍDAS E ATENDIMENTOS',
    category: 'RESUMO',
  },
  {
    key: 'widget_propostas_rejeitadas',
    name: 'PROPOSTAS NÃO APROVADAS',
    description: 'RELAÇÃO DAS ÚLTIMAS PROPOSTAS COMERCIAIS COM STATUS NÃO APROVADA',
    category: 'COMERCIAL',
  },
  {
    key: 'widget_os_entrega',
    name: 'SITUAÇÃO DE ENTREGA (PRONTA / ENTREGUE)',
    description: 'ORDENS DE SERVIÇO FINALIZADAS PRONTAS OU EXPEDIDAS',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_clientes_destaque',
    name: 'CLIENTES EM DESTAQUE',
    description: 'CARTÕES DE EMPRESAS PARCEIRAS E CONTATOS RÁPIDOS',
    category: 'CLIENTES',
  },
]

export const ALL_DASHBOARD_CARDS_MAP = DASHBOARD_CARDS.reduce<
  Record<string, DashboardCardDefinition>
>((acc, c) => {
  acc[c.key] = c
  return acc
}, {})

export interface DashboardPermissionRecord {
  id: string
  target_type: 'role' | 'user'
  role?: string
  user_id?: string
  collaborator_id?: string
  collaborator_name?: string
  widget_key: string
  widget_name: string
  can_view: boolean
  created?: string
  updated?: string
}

/**
 * Padrão padrão inicial para novos cargos caso não haja registro:
 * Todos os cartões liberados por padrão para não quebrar quem já usa.
 */
export function getDefaultRoleDashboardPermissions(): Record<string, boolean> {
  const result: Record<string, boolean> = {}
  DASHBOARD_CARDS.forEach((card) => {
    result[card.key] = true
  })
  return result
}

/**
 * Busca todas as permissões de cartões de um cargo
 */
export async function getRoleDashboardPermissions(role: string): Promise<Record<string, boolean>> {
  const normRole = role.toUpperCase()
  // Se for ADMINISTRADOR, sempre vê tudo
  if (normRole === 'ADMINISTRADOR') {
    return getDefaultRoleDashboardPermissions()
  }

  const result: Record<string, boolean> = getDefaultRoleDashboardPermissions()

  try {
    const list = await pb
      .collection('dashboard_permissions')
      .getFullList<DashboardPermissionRecord>({
        filter: `target_type = 'role' && role = '${normRole}'`,
      })

    if (list.length > 0) {
      list.forEach((rec) => {
        result[rec.widget_key] = Boolean(rec.can_view)
      })
    }
  } catch (err) {
    console.warn(`Erro ao buscar permissões do painel para o cargo ${role}:`, err)
  }

  return result
}

/**
 * Busca todas as permissões configuradas por usuário (sobreposição)
 * Retorna null se o usuário não possuir configuração própria (indicando herança do cargo).
 */
export async function getUserDashboardPermissions(
  userId: string,
  collaboratorId?: string,
): Promise<{ hasCustomConfig: boolean; permissions: Record<string, boolean> }> {
  try {
    let filter = `target_type = 'user' && user_id = '${userId}'`
    if (collaboratorId) {
      filter = `target_type = 'user' && (user_id = '${userId}' || collaborator_id = '${collaboratorId}')`
    }

    const list = await pb
      .collection('dashboard_permissions')
      .getFullList<DashboardPermissionRecord>({
        filter,
      })

    if (list.length > 0) {
      const perms: Record<string, boolean> = getDefaultRoleDashboardPermissions()
      list.forEach((rec) => {
        perms[rec.widget_key] = Boolean(rec.can_view)
      })
      return { hasCustomConfig: true, permissions: perms }
    }
  } catch (err) {
    console.warn('Erro ao buscar permissões personalizadas de usuário:', err)
  }

  return { hasCustomConfig: false, permissions: getDefaultRoleDashboardPermissions() }
}

/**
 * Salva ou atualiza uma permissão de cartão para um cargo
 */
export async function saveRoleDashboardPermission(
  role: string,
  widgetKey: string,
  canView: boolean,
): Promise<void> {
  const normRole = role.toUpperCase()
  const widgetDef = ALL_DASHBOARD_CARDS_MAP[widgetKey]
  const widgetName = widgetDef ? widgetDef.name : widgetKey.toUpperCase()

  const existing = await pb
    .collection('dashboard_permissions')
    .getFullList<DashboardPermissionRecord>({
      filter: `target_type = 'role' && role = '${normRole}' && widget_key = '${widgetKey}'`,
      limit: 1,
    })

  if (existing.length > 0) {
    await pb.collection('dashboard_permissions').update(existing[0].id, {
      can_view: canView,
      widget_name: widgetName,
    })
  } else {
    await pb.collection('dashboard_permissions').create({
      target_type: 'role',
      role: normRole,
      widget_key: widgetKey,
      widget_name: widgetName,
      can_view: canView,
    })
  }
}

/**
 * Salva um lote de permissões para um cargo
 */
export async function saveBulkRoleDashboardPermissions(
  role: string,
  permissions: Record<string, boolean>,
): Promise<void> {
  for (const [widgetKey, canView] of Object.entries(permissions)) {
    await saveRoleDashboardPermission(role, widgetKey, canView)
  }
}

/**
 * Salva ou atualiza uma permissão de cartão para um usuário/colaborador específico
 */
export async function saveUserDashboardPermission(
  userId: string,
  collaboratorId: string | undefined,
  collaboratorName: string,
  widgetKey: string,
  canView: boolean,
): Promise<void> {
  const widgetDef = ALL_DASHBOARD_CARDS_MAP[widgetKey]
  const widgetName = widgetDef ? widgetDef.name : widgetKey.toUpperCase()

  let filter = `target_type = 'user' && widget_key = '${widgetKey}' && user_id = '${userId}'`
  if (collaboratorId) {
    filter = `target_type = 'user' && widget_key = '${widgetKey}' && (user_id = '${userId}' || collaborator_id = '${collaboratorId}')`
  }

  const existing = await pb
    .collection('dashboard_permissions')
    .getFullList<DashboardPermissionRecord>({
      filter,
      limit: 1,
    })

  if (existing.length > 0) {
    await pb.collection('dashboard_permissions').update(existing[0].id, {
      can_view: canView,
      widget_name: widgetName,
      collaborator_name: collaboratorName,
      collaborator_id: collaboratorId || existing[0].collaborator_id || '',
    })
  } else {
    await pb.collection('dashboard_permissions').create({
      target_type: 'user',
      user_id: userId || null,
      collaborator_id: collaboratorId || '',
      collaborator_name: collaboratorName,
      widget_key: widgetKey,
      widget_name: widgetName,
      can_view: canView,
    })
  }
}

/**
 * Salva o conjunto completo de cartões para um colaborador específico
 */
export async function saveBulkUserDashboardPermissions(
  userId: string,
  collaboratorId: string | undefined,
  collaboratorName: string,
  permissions: Record<string, boolean>,
): Promise<void> {
  for (const [widgetKey, canView] of Object.entries(permissions)) {
    await saveUserDashboardPermission(userId, collaboratorId, collaboratorName, widgetKey, canView)
  }
}

/**
 * Remove a configuração personalizada de um colaborador (voltando a herdar do cargo dele)
 */
export async function removeUserCustomDashboardConfig(
  userId?: string,
  collaboratorId?: string,
): Promise<void> {
  if (!userId && !collaboratorId) return

  const filters: string[] = []
  if (userId) filters.push(`user_id = '${userId}'`)
  if (collaboratorId) filters.push(`collaborator_id = '${collaboratorId}'`)

  const filter = `target_type = 'user' && (${filters.join(' || ')})`
  const list = await pb.collection('dashboard_permissions').getFullList<DashboardPermissionRecord>({
    filter,
  })

  for (const item of list) {
    await pb.collection('dashboard_permissions').delete(item.id)
  }
}

/**
 * Lista quais colaboradores possuem configuração própria de painel
 * Retorna Set com IDs de colaboradores/usuários que possuem customização
 */
export async function listCollaboratorsWithCustomDashboardConfig(): Promise<{
  collaboratorIds: Set<string>
  userIds: Set<string>
}> {
  const collaboratorIds = new Set<string>()
  const userIds = new Set<string>()

  try {
    const list = await pb
      .collection('dashboard_permissions')
      .getFullList<DashboardPermissionRecord>({
        filter: "target_type = 'user'",
        fields: 'id,user_id,collaborator_id',
      })

    list.forEach((rec) => {
      if (rec.collaborator_id) collaboratorIds.add(rec.collaborator_id)
      if (rec.user_id) userIds.add(rec.user_id)
    })
  } catch (err) {
    console.warn('Erro ao listar customizações:', err)
  }

  return { collaboratorIds, userIds }
}

/**
 * Resolve as permissões finais do Painel Geral para o usuário logado:
 * Regra:
 * 1. ADMINISTRADOR sempre vê tudo (imutável)
 * 2. Se o usuário tem configuração individual (target_type = 'user'), sobrepõe totalmente
 * 3. Se não tem configuração individual, herda do cargo (target_type = 'role')
 * 4. Se o cargo não tem registros salvos, padrão = ver tudo (para não quebrar)
 */
export async function resolveUserDashboardPermissions(user: User | null | undefined): Promise<{
  visibleCards: Record<string, boolean>
  isCustomized: boolean
  role: string
}> {
  // 1. Administrador sempre vê tudo
  if (!user || isUserAdmin(user)) {
    return {
      visibleCards: getDefaultRoleDashboardPermissions(),
      isCustomized: false,
      role: 'ADMINISTRADOR',
    }
  }

  const role = await getUserCanonicalRole(user)

  // 2. Busca colaborador do usuário
  let collaboratorId: string | undefined
  try {
    const email = (user.email || '').trim().toLowerCase()
    const collabList = await pb.collection('sellers').getFullList({
      filter: `email = '${email}' || user_account = '${user.id}'`,
      limit: 1,
    })
    if (collabList.length > 0) {
      collaboratorId = collabList[0].id
    }
  } catch {
    /* intentionally ignored */
  }

  // 3. Verifica se tem configuração individual
  const userConfig = await getUserDashboardPermissions(user.id, collaboratorId)
  if (userConfig.hasCustomConfig) {
    return {
      visibleCards: userConfig.permissions,
      isCustomized: true,
      role,
    }
  }

  // 4. Herda do cargo
  const rolePermissions = await getRoleDashboardPermissions(role)
  return {
    visibleCards: rolePermissions,
    isCustomized: false,
    role,
  }
}
