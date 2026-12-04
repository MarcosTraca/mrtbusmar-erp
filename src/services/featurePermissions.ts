import pb from '@/lib/pocketbase/client'
import type { User } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'

/**
 * Permissões individuais POR COLABORADOR (liga-desliga na tela /permissoes),
 * apoiadas na MESMA coleção usada pelas seções do Painel Geral
 * (dashboard_permissions, target_type = 'user'), com widget_key próprio.
 * O Administrador Master sempre tem todas, sem consultar registro.
 *
 * [0.0.1143] A permissão de retirada passou a ser REGISTRO DE RETIRADA DE MERCADORIA (OS) —
 * controla o botão REGISTRAR RETIRADA do card 10 HISTÓRICO DE RETIRADAS da Ordem de Serviço.
 * O widget_key antigo ('financeiro_registro_retirada') é migrado para o novo
 * ('os_registro_retirada_mercadoria') pela migração 1767500004, preservando os toggles já marcados.
 */
export const MERCHANDISE_WITHDRAWAL_FEATURE_KEY = 'os_registro_retirada_mercadoria'
export const AI_AGENTS_FEATURE_KEY = 'agentes_ia'

/** [0.0.1142→0.0.1143] Chave antiga (legada): migrada pela 1767500004, mantida só p/ referência. */
export const LEGACY_FINANCE_WITHDRAWAL_FEATURE_KEY = 'financeiro_registro_retirada'

export interface FeaturePermissionDefinition {
  key: string
  name: string
  description: string
}

export const FEATURE_PERMISSIONS: FeaturePermissionDefinition[] = [
  {
    key: MERCHANDISE_WITHDRAWAL_FEATURE_KEY,
    name: 'REGISTRO DE RETIRADA DE MERCADORIA (OS)',
    description:
      'PERMITE REGISTRAR A RETIRADA DE MERCADORIA NA ORDEM DE SERVIÇO — CARD 10 HISTÓRICO DE RETIRADAS (BOTÃO REGISTRAR RETIRADA).',
  },
  {
    key: AI_AGENTS_FEATURE_KEY,
    name: 'AGENTES DE IA',
    description: 'PERMITE USAR OS AGENTES DE IA DO SISTEMA (ASSISTENTE / CHAT DE IA).',
  },
]

export type FeaturePermissionMatrix = Record<string, Record<string, boolean>>

function allFeatureKeysFilter(): string {
  return FEATURE_PERMISSIONS.map((f) => `widget_key = '${f.key}'`).join(' || ')
}

/**
 * Matriz completa de toggles por colaborador: matriz[chaveIdentidade][featureKey] = boolean.
 * A chave de identidade aceita tanto o id do colaborador (sellers) quanto o id do
 * usuário (users) — o consumidor consulta os dois caminhos.
 */
export async function getFeaturePermissionsMatrix(): Promise<FeaturePermissionMatrix> {
  const matrix: FeaturePermissionMatrix = {}
  try {
    const list = await pb.collection('dashboard_permissions').getFullList<{
      id: string
      user_id?: string
      collaborator_id?: string
      widget_key: string
      can_view: boolean
    }>({
      filter: allFeatureKeysFilter(),
      requestKey: null,
    })

    list.forEach((rec) => {
      const ids = [rec.collaborator_id, rec.user_id].filter((v): v is string => Boolean(v))
      ids.forEach((id) => {
        if (!matrix[id]) matrix[id] = {}
        matrix[id][rec.widget_key] = Boolean(rec.can_view)
      })
    })
  } catch (err) {
    console.warn('Erro ao carregar permissões individuais (retirada/agentes de IA):', err)
  }
  return matrix
}

/**
 * Grava (upsert) o liga-desliga de UMA feature para UM colaborador.
 * Segue o mesmo padrão de saveUserDashboardPermission (dashboard_permissions).
 */
export async function saveFeatureUserPermission(
  userId: string,
  collaboratorId: string | undefined,
  collaboratorName: string,
  featureKey: string,
  allowed: boolean,
): Promise<void> {
  const featureDef = FEATURE_PERMISSIONS.find((f) => f.key === featureKey)
  const featureName = featureDef ? featureDef.name : featureKey.toUpperCase()

  let filter = `target_type = 'user' && widget_key = '${featureKey}' && user_id = '${userId}'`
  if (collaboratorId) {
    filter = `target_type = 'user' && widget_key = '${featureKey}' && (user_id = '${userId}' || collaborator_id = '${collaboratorId}')`
  }

  const existing = await pb
    .collection('dashboard_permissions')
    .getFullList<{ id: string; collaborator_id?: string }>({
      filter,
      limit: 1,
    })

  if (existing.length > 0) {
    await pb.collection('dashboard_permissions').update(existing[0].id, {
      can_view: allowed,
      widget_name: featureName,
      collaborator_name: collaboratorName,
      collaborator_id: collaboratorId || existing[0].collaborator_id || '',
    })
  } else {
    await pb.collection('dashboard_permissions').create({
      target_type: 'user',
      user_id: userId || null,
      collaborator_id: collaboratorId || '',
      collaborator_name: collaboratorName,
      widget_key: featureKey,
      widget_name: featureName,
      can_view: allowed,
    })
  }
}

/**
 * Resolve as features liberadas para o usuário logado.
 * Administrador Master: tudo liberado, sem checagem. Sem registro gravado: nada liberado.
 */
export async function resolveUserFeaturePermissions(
  user: User | null | undefined,
): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {}
  FEATURE_PERMISSIONS.forEach((f) => {
    result[f.key] = false
  })

  if (!user) return result
  if (isUserAdmin(user)) {
    FEATURE_PERMISSIONS.forEach((f) => {
      result[f.key] = true
    })
    return result
  }

  try {
    const email = (user.email || '').trim().toLowerCase()
    const collabList = await pb.collection('sellers').getFullList<{ id: string }>({
      filter: `email = '${email}' || user_account = '${user.id}'`,
      limit: 1,
      requestKey: null,
    })
    const collaboratorId = collabList.length > 0 ? collabList[0].id : undefined

    const ids = [user.id, collaboratorId].filter((v): v is string => Boolean(v))
    const matrix = await getFeaturePermissionsMatrix()
    FEATURE_PERMISSIONS.forEach((f) => {
      result[f.key] = ids.some((id) => matrix[id]?.[f.key] === true)
    })
  } catch (err) {
    console.warn('Erro ao resolver permissões individuais do usuário:', err)
  }

  return result
}
