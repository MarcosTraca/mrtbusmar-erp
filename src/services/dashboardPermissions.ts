import pb from '@/lib/pocketbase/client'
import type { User } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { getUserCanonicalRole } from '@/services/rolePermissions'

/**
 * Prazo máximo para resolver as permissões do Painel Geral.
 * Consultas penduradas (broken pipe) não podem deixar o /painel preso em carregando.
 */
const DASHBOARD_PERMISSIONS_TIMEOUT_MS = 8000

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('TIMEOUT_PERMISSOES_PAINEL')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

/**
 * Definição das seções reais que compõem o Painel Geral (/painel)
 */
export interface DashboardCardDefinition {
  key: string
  name: string
  description: string
  category: 'RESUMO' | 'CRM' | 'PRODUÇÃO' | 'FINANCEIRO' | 'COMERCIAL' | 'CLIENTES'
}

/**
 * Chave especial para indicar que o Administrador escolheu "VISUALIZAR TUDO" no Painel Geral
 */
export const ADMIN_VIEW_ALL_KEY = '__admin_view_all__'

/**
 * Lista canônica das seções reais da página /painel (incluindo as 8 citadas pelo usuário + demais reais)
 */
export const DASHBOARD_CARDS: DashboardCardDefinition[] = [
  {
    key: 'widget_aniversariantes_dia',
    name: 'ANIVERSARIANTES',
    description: 'ANIVERSARIANTES DO DIA ENTRE CLIENTES E COLABORADORES',
    category: 'RESUMO',
  },
  {
    key: 'widget_propostas_aprovadas',
    name: 'PROPOSTAS APROVADAS',
    description: 'PROPOSTAS COMERCIAIS FECHADAS E APROVADAS RECENTEMENTE',
    category: 'COMERCIAL',
  },
  {
    key: 'widget_propostas_rejeitadas',
    name: 'PROPOSTAS NÃO APROVADAS',
    description: 'PROPOSTAS COMERCIAIS COM STATUS NÃO APROVADA PARA FEEDBACK OU RENEGOCIAÇÃO',
    category: 'COMERCIAL',
  },
  {
    key: 'widget_os_entrega',
    name: 'SITUAÇÃO DE ENTREGA',
    description: 'ORDENS DE SERVIÇO EM SITUAÇÃO DE ENTREGA (PRONTA / ENTREGUE / RETIRADA)',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_clientes_destaque',
    name: 'CLIENTES EM DESTAQUE',
    description: 'RELAÇÃO DE CLIENTES EM DESTAQUE E EMPRESAS PARCEIRAS',
    category: 'CLIENTES',
  },
  {
    key: 'widget_transferencias',
    name: 'TRANSFERÊNCIAS',
    description: 'TRANSFERÊNCIAS DE MATERIAIS ENTRE UNIDADES (MATRIZ / FILIAL)',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_fin_vencidos',
    name: 'CLIENTES EM ATRASO',
    description: 'TÍTULOS VENCIDOS EM ATRASO E CONTROLE DE INADIMPLÊNCIA',
    category: 'FINANCEIRO',
  },
  {
    key: 'widget_analise_credito',
    name: 'CLIENTES ENVIADOS PARA ANÁLISE DE CRÉDITO E STATUS',
    description: 'STATUS DAS ANÁLISES DE CRÉDITO E SOLICITAÇÕES DE LIBERAÇÃO DE FATURAMENTO',
    category: 'FINANCEIRO',
  },
  {
    key: 'widget_crm_resumo',
    name: 'CRM',
    description: 'INDICADORES DE LEADS, PROSPECÇÕES, CONVERSÃO E TAREFAS PENDENTES',
    category: 'CRM',
  },
  {
    key: 'widget_producao_resumo',
    name: 'PRODUÇÃO',
    description: 'ALOCAÇÕES OPERACIONAIS POR STATUS, ESCOPO MATRIZ E FILIAL',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_clientes',
    name: 'TOTAL DE CLIENTES',
    description: 'TOTAL DE CLIENTES E EMPRESAS CADASTRADAS NO SISTEMA',
    category: 'RESUMO',
  },
  {
    key: 'widget_produtos',
    name: 'PRODUTOS E SERVIÇOS',
    description: 'TOTAL DE PRODUTOS, MATÉRIAS-PRIMAS, CHAPAS, TUBOS E SERVIÇOS',
    category: 'RESUMO',
  },
  {
    key: 'widget_falta_estoque',
    name: 'ITENS EM FALTA',
    description: 'INDICADOR RÁPIDO DE MATERIAIS COM SALDO ZERADO OU NEGATIVO',
    category: 'RESUMO',
  },
  {
    key: 'widget_mov_hoje',
    name: 'MOVIMENTAÇÕES HOJE',
    description: 'TOTAL DE ENTRADAS, SAÍDAS E ATENDIMENTOS DO DIA',
    category: 'RESUMO',
  },
  {
    key: 'widget_fin_receber',
    name: 'FINANCEIRO A RECEBER',
    description: 'FLUXO A RECEBER E TÍTULOS FATURADOS EM ABERTO',
    category: 'FINANCEIRO',
  },
  {
    key: 'widget_ordens_abertas',
    name: 'ORDENS EM PRODUÇÃO',
    description: 'TOTAL DE ORDENS DE SERVIÇO ENVIADAS À FÁBRICA OU NA LINHA CNC',
    category: 'PRODUÇÃO',
  },
  {
    key: 'widget_atencao_estoque',
    name: 'ATENÇÃO AO ESTOQUE',
    description: 'LISTA DETALHADA DE ITENS CRÍTICOS QUE NECESSITAM REPOSIÇÃO IMEDIATA',
    category: 'RESUMO',
  },
  {
    key: 'widget_ultimas_mov',
    name: 'ÚLTIMAS MOVIMENTAÇÕES',
    description: 'EXTRATO DAS ÚLTIMAS ENTRADAS, SAÍDAS E ATENDIMENTOS (SOMENTE LEITURA)',
    category: 'RESUMO',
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
 * Padrão inicial: todas as seções liberadas por padrão
 */
export function getDefaultRoleDashboardPermissions(): Record<string, boolean> {
  const result: Record<string, boolean> = {}
  DASHBOARD_CARDS.forEach((card) => {
    result[card.key] = true
  })
  return result
}

/**
 * Busca todas as permissões de seções de um cargo
 */
export async function getRoleDashboardPermissions(role: string): Promise<Record<string, boolean>> {
  const normRole = role.toUpperCase()
  const result: Record<string, boolean> = getDefaultRoleDashboardPermissions()

  try {
    const list = await pb
      .collection('dashboard_permissions')
      .getFullList<DashboardPermissionRecord>({
        filter: `target_type = 'role' && role = '${normRole}'`,
        requestKey: null,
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
 * Busca o modo configurado para o cargo ADMINISTRADOR:
 * Retorna 'tudo' (padrão) ou 'modulos' (seleção customizada de seções)
 */
export async function getAdminDashboardMode(): Promise<{
  mode: 'tudo' | 'modulos'
  permissions: Record<string, boolean>
}> {
  const defaultPerms = getDefaultRoleDashboardPermissions()
  try {
    const list = await pb
      .collection('dashboard_permissions')
      .getFullList<DashboardPermissionRecord>({
        filter: `target_type = 'role' && role = 'ADMINISTRADOR'`,
        requestKey: null,
      })

    if (list.length === 0) {
      return { mode: 'tudo', permissions: defaultPerms }
    }

    const flagRec = list.find((r) => r.widget_key === ADMIN_VIEW_ALL_KEY)
    const isViewAll = flagRec ? Boolean(flagRec.can_view) : true

    const perms: Record<string, boolean> = { ...defaultPerms }
    list.forEach((rec) => {
      if (rec.widget_key !== ADMIN_VIEW_ALL_KEY) {
        perms[rec.widget_key] = Boolean(rec.can_view)
      }
    })

    return {
      mode: isViewAll ? 'tudo' : 'modulos',
      permissions: isViewAll ? defaultPerms : perms,
    }
  } catch (err) {
    console.warn('Erro ao buscar modo do painel do administrador:', err)
    return { mode: 'tudo', permissions: defaultPerms }
  }
}

/**
 * Salva a escolha do Administrador: 'tudo' vs 'modulos'
 */
export async function saveAdminDashboardMode(
  mode: 'tudo' | 'modulos',
  customPermissions?: Record<string, boolean>,
): Promise<void> {
  const isViewAll = mode === 'tudo'

  // Salva a flag principal de modo
  const existing = await pb
    .collection('dashboard_permissions')
    .getFullList<DashboardPermissionRecord>({
      filter: `target_type = 'role' && role = 'ADMINISTRADOR' && widget_key = '${ADMIN_VIEW_ALL_KEY}'`,
      limit: 1,
    })

  if (existing.length > 0) {
    await pb.collection('dashboard_permissions').update(existing[0].id, {
      can_view: isViewAll,
      widget_name: 'ADMINISTRADOR · VISUALIZAR TUDO',
    })
  } else {
    await pb.collection('dashboard_permissions').create({
      target_type: 'role',
      role: 'ADMINISTRADOR',
      widget_key: ADMIN_VIEW_ALL_KEY,
      widget_name: 'ADMINISTRADOR · VISUALIZAR TUDO',
      can_view: isViewAll,
    })
  }

  // Se passou permissões customizadas de seções no modo 'modulos', salva-as
  if (!isViewAll && customPermissions) {
    await saveBulkRoleDashboardPermissions('ADMINISTRADOR', customPermissions)
  }
}

/**
 * Busca todas as permissões configuradas por usuário (sobreposição)
 * Retorna hasCustomConfig: false se o usuário não possuir configuração própria (herda do cargo).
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
        requestKey: null,
      })

    if (list.length > 0) {
      const perms: Record<string, boolean> = getDefaultRoleDashboardPermissions()
      list.forEach((rec) => {
        if (rec.widget_key !== ADMIN_VIEW_ALL_KEY) {
          perms[rec.widget_key] = Boolean(rec.can_view)
        }
      })
      return { hasCustomConfig: true, permissions: perms }
    }
  } catch (err) {
    console.warn('Erro ao buscar permissões personalizadas de usuário:', err)
  }

  return { hasCustomConfig: false, permissions: getDefaultRoleDashboardPermissions() }
}

/**
 * Salva ou atualiza uma permissão de seção para um cargo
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
    if (widgetKey !== ADMIN_VIEW_ALL_KEY) {
      await saveRoleDashboardPermission(role, widgetKey, canView)
    }
  }
}

/**
 * Salva ou atualiza uma permissão de seção para um colaborador específico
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
 * Salva o conjunto completo de seções para um colaborador específico
 */
export async function saveBulkUserDashboardPermissions(
  userId: string,
  collaboratorId: string | undefined,
  collaboratorName: string,
  permissions: Record<string, boolean>,
): Promise<void> {
  for (const [widgetKey, canView] of Object.entries(permissions)) {
    if (widgetKey !== ADMIN_VIEW_ALL_KEY) {
      await saveUserDashboardPermission(
        userId,
        collaboratorId,
        collaboratorName,
        widgetKey,
        canView,
      )
    }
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

// [0.0.1077] Busca o colaborador (sellers) do usuário logado — usada pelas permissões
// individuais do Painel. Com cache em memória curto: getUserCanonicalRole consulta os
// mesmos dados a cada tela (sellers é pequeno e estável).
let collaboratorIdCache: { at: number; byUser: Map<string, string | undefined> } | null = null
const COLLABORATOR_ID_CACHE_TTL_MS = 30_000

async function resolveCollaboratorIdForUser(user: User): Promise<string | undefined> {
  const now = Date.now()
  if (!collaboratorIdCache || now - collaboratorIdCache.at > COLLABORATOR_ID_CACHE_TTL_MS) {
    collaboratorIdCache = { at: now, byUser: new Map() }
  }
  const cache = collaboratorIdCache.byUser
  if (cache.has(user.id)) {
    return cache.get(user.id)
  }

  let collaboratorId: string | undefined
  try {
    const email = (user.email || '').trim().toLowerCase()
    const collabList = await pb.collection('sellers').getFullList({
      filter: `email = '${email}' || user_account = '${user.id}'`,
      limit: 1,
      requestKey: null,
    })
    if (collabList.length > 0) {
      collaboratorId = collabList[0].id
    }
  } catch {
    /* intentionally ignored */
  }
  cache.set(user.id, collaboratorId)
  return collaboratorId
}

async function resolveUserDashboardPermissionsInternal(user: User | null | undefined): Promise<{
  visibleCards: Record<string, boolean>
  isCustomized: boolean
  role: string
  adminMode?: 'tudo' | 'modulos'
}> {
  if (!user) {
    return {
      visibleCards: getDefaultRoleDashboardPermissions(),
      isCustomized: false,
      role: 'ADMINISTRADOR',
      adminMode: 'tudo',
    }
  }

  const isAdmin = isUserAdmin(user)

  // 1. ADMINISTRADOR: verifica se está em modo "TUDO" ou "MÓDULOS"
  if (isAdmin) {
    const adminConfig = await getAdminDashboardMode()
    if (adminConfig.mode === 'tudo') {
      return {
        visibleCards: getDefaultRoleDashboardPermissions(),
        isCustomized: false,
        role: 'ADMINISTRADOR',
        adminMode: 'tudo',
      }
    }
    // Modo módulos: respeita as seções ativadas/desativadas
    return {
      visibleCards: adminConfig.permissions,
      isCustomized: true,
      role: 'ADMINISTRADOR',
      adminMode: 'modulos',
    }
  }

  // [0.0.1077] Resolve em PARALELO: cargo canônico (com o sellers já expandido),
  // colaborador do usuário e modo admin — em vez de 3 round-trips em série.
  const [role, collaboratorId] = await Promise.all([
    getUserCanonicalRole(user),
    resolveCollaboratorIdForUser(user),
  ])

  // 2. Verifica se tem configuração individual
  const userConfig = await getUserDashboardPermissions(user.id, collaboratorId)
  if (userConfig.hasCustomConfig) {
    return {
      visibleCards: userConfig.permissions,
      isCustomized: true,
      role,
    }
  }

  // 3. Herda do cargo
  const rolePermissions = await getRoleDashboardPermissions(role)
  return {
    visibleCards: rolePermissions,
    isCustomized: false,
    role,
  }
}

/**
 * Resolve as permissões finais do Painel Geral para o usuário logado.
 * Envolve a resolução interna com prazo máximo (timeout): se as consultas ao backend
 * pendurarem (broken pipe), cai no padrão (todas as seções) — o /painel SEMPRE monta.
 */
export async function resolveUserDashboardPermissions(user: User | null | undefined): Promise<{
  visibleCards: Record<string, boolean>
  isCustomized: boolean
  role: string
  adminMode?: 'tudo' | 'modulos'
}> {
  const fallback = {
    visibleCards: getDefaultRoleDashboardPermissions(),
    isCustomized: false,
    role: 'ADMINISTRADOR',
    adminMode: 'tudo' as const,
  }
  if (!user) return fallback

  try {
    return await withTimeout(
      resolveUserDashboardPermissionsInternal(user),
      DASHBOARD_PERMISSIONS_TIMEOUT_MS,
    )
  } catch (err) {
    console.warn(
      'Permissões do painel não resolveram a tempo; usando padrão (todas as seções):',
      err,
    )
    return fallback
  }
}
