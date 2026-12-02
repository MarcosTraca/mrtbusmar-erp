import { isUserAdmin } from '@/services/menuPermissions'
import {
  getUserCanonicalRole,
  getRolePermissionsMap,
  DEFAULT_ROLE_PERMISSIONS,
} from '@/services/rolePermissions'
import type { User } from '@/hooks/use-auth'

export type ModuleWithSubroutes = 'producao' | 'crm' | 'financeiro' | 'relatorios'

interface SubRouteDef {
  key: string
  path: string
}

export const MODULE_SUBROUTES: Record<ModuleWithSubroutes, SubRouteDef[]> = {
  producao: [
    { key: 'producao_distribuicao', path: '/producao/distribuicao' },
    { key: 'producao_unidades', path: '/producao/unidades' },
    { key: 'transferencia_materiais', path: '/producao/transferencia' },
  ],
  crm: [
    { key: 'crm_leads', path: '/crm/leads' },
    { key: 'crm_atividades', path: '/crm/atividades' },
    { key: 'crm_pos_venda', path: '/crm/pos-venda' },
  ],
  financeiro: [
    { key: 'financeiro', path: '/financeiro' },
    { key: 'analise_credito', path: '/financeiro/analise-credito' },
    { key: 'colaboradores', path: '/colaboradores' },
  ],
  relatorios: [
    { key: 'propostas', path: '/relatorios/propostas' },
    { key: 'ordens_servico', path: '/relatorios/ordens-servico' },
    { key: 'financeiro', path: '/relatorios/financeiro' },
    { key: 'compras', path: '/relatorios/compras' },
    { key: 'manutencao', path: '/relatorios/manutencao' },
    { key: 'patrimonio', path: '/relatorios/patrimonio' },
    { key: 'relatorios', path: '/relatorios/avaliacao-atendimento' },
  ],
}

/**
 * Rota padrão para administrador de cada módulo.
 */
export const DEFAULT_ADMIN_SUBROUTE: Record<ModuleWithSubroutes, string> = {
  producao: '/producao/distribuicao',
  crm: '/crm/leads',
  financeiro: '/financeiro',
  relatorios: '/relatorios/propostas',
}

/**
 * Resolve de forma assíncrona qual é a primeira sub-rota liberada para o usuário no módulo.
 * Se nenhuma sub-rota estiver liberada, retorna '/painel'.
 * Administrador sempre vai para a rota padrão do módulo.
 */
export async function resolveFirstAllowedSubroute(
  user: User | null | undefined,
  module: ModuleWithSubroutes,
): Promise<string> {
  if (!user) return '/painel'

  if (isUserAdmin(user)) {
    return DEFAULT_ADMIN_SUBROUTE[module]
  }

  try {
    const canonicalRole = await getUserCanonicalRole(user)
    if (canonicalRole === 'ADMINISTRADOR') {
      return DEFAULT_ADMIN_SUBROUTE[module]
    }

    const map = await getRolePermissionsMap(canonicalRole)
    const subroutes = MODULE_SUBROUTES[module]

    for (const sub of subroutes) {
      // Regra específica: PRODUÇÃO nunca acessa producao_unidades nem financeiro
      if (
        canonicalRole === 'PRODUÇÃO' &&
        (sub.key === 'producao_unidades' || sub.key === 'financeiro')
      ) {
        continue
      }

      const isAllowed =
        map[sub.key] !== undefined
          ? Boolean(map[sub.key])
          : Boolean(DEFAULT_ROLE_PERMISSIONS[canonicalRole]?.[sub.key])

      if (isAllowed) {
        return sub.path
      }
    }
  } catch (err) {
    console.warn(`Erro ao resolver sub-rota inteligente para o módulo ${module}:`, err)
  }

  return '/painel'
}
