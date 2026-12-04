import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { User } from '@/hooks/use-auth'

export interface DepartmentPermissionModel extends RecordModel {
  department: string // ID do departamento
  module_key: string
  module_name: string
  description?: string
  can_view: boolean
  can_add: boolean
  can_update: boolean
  can_delete: boolean
  can_cancel?: boolean
  can_configure: boolean
  visible_in_sidebar: boolean
  can_view_values?: boolean
  can_print_with_value?: boolean
  can_print_without_value?: boolean
  can_settle_payable?: boolean
  can_settle_receivable?: boolean
  can_view_payment_terms?: boolean
  can_view_files?: boolean
  can_delete_files?: boolean
}

export interface GroupPermissionModel extends RecordModel {
  group: string // ID do grupo (collaborator_groups)
  module_key: string
  module_name: string
  description?: string
  can_view: boolean
  can_add: boolean
  can_update: boolean
  can_delete: boolean
  can_cancel?: boolean
  can_configure: boolean
  visible_in_sidebar: boolean
  can_view_values?: boolean
  can_print_with_value?: boolean
  can_print_without_value?: boolean
  can_settle_payable?: boolean
  can_settle_receivable?: boolean
  can_view_payment_terms?: boolean
  can_view_files?: boolean
  can_delete_files?: boolean
}

export interface MenuPermissionModel extends RecordModel {
  role?: string
  department?: string
  user_id?: string
  menu_key: string
  menu_name: string
  can_view: boolean
  can_edit: boolean
  can_add?: boolean
  can_update?: boolean
  can_delete?: boolean
  can_cancel?: boolean
  can_configure?: boolean
  visible_in_sidebar: boolean
  custom_notes?: string
  can_view_values?: boolean
  can_print_with_value?: boolean
  can_print_without_value?: boolean
  can_settle_payable?: boolean
  can_settle_receivable?: boolean
  can_view_payment_terms?: boolean
  can_view_files?: boolean
  can_delete_files?: boolean
}

export interface ModuleDefinition {
  key: string
  name: string
  path: string
  description: string
}

/**
 * Módulos/menus fora da pasta Sistema configurados pela tela de Permissões.
 */
export const MODULE_MENUS: ModuleDefinition[] = [
  {
    key: 'painel',
    name: 'Painel',
    path: '/painel',
    description:
      'Visão geral com indicadores rápidos de desempenho, métricas financeiras e resumos do sistema.',
  },
  {
    key: 'clientes',
    name: 'Clientes',
    path: '/clientes',
    description:
      'Permite gerenciamento completo do cadastro de clientes, fornecedores, histórico comercial e contatos.',
  },
  {
    key: 'itens',
    name: 'Produtos e Serviços',
    path: '/itens',
    description:
      'Permite gerenciar catálogo de produtos, matérias-primas, insumos, serviços e estoque.',
  },
  {
    key: 'movimentacoes',
    name: 'Movimentações',
    path: '/movimentacoes',
    description:
      'Permite registrar e acompanhar movimentações de estoque, entradas, saídas e envio à produção.',
  },
  {
    key: 'busca',
    name: 'Busca',
    path: '/busca',
    description:
      'Permite consulta ágil e pesquisa unificada de cadastros, ordens, contatos e itens.',
  },
  {
    key: 'financeiro',
    name: 'Financeiro',
    path: '/financeiro',
    description:
      'Permite visualizar e gerenciar lançamentos de contas a receber e a pagar, fluxo de caixa e baixas.',
  },
  {
    key: 'ordens_servico',
    name: 'Ordens de Serviço',
    path: '/ordens-servico',
    description:
      'Permite gerenciar as ordens de serviço, status de produção, acompanhamento fabril e entregas.',
  },
  {
    key: 'propostas',
    name: 'Propostas',
    path: '/propostas',
    description:
      'Permite emitir, calcular, imprimir e gerenciar orçamentos e propostas comerciais técnicas.',
  },
  {
    key: 'colaboradores',
    name: 'Colaboradores (Financeiro & RH)',
    path: '/colaboradores',
    description:
      'Permite gerenciar o cadastro da equipe de vendedores, operadores, cargos, departamentos e ficha financeira/RH.',
  },
  {
    key: 'credenciais_colaboradores',
    name: 'Credenciais de Colaboradores',
    path: '/credenciais-colaboradores',
    description:
      'Permite gerenciar contas de acesso, e-mail de login, redefinição de senhas e bloqueios/liberações no sistema.',
  },
  {
    key: 'transportadoras',
    name: 'Transportadoras',
    path: '/transportadoras',
    description:
      'Permite cadastrar e gerenciar transportadoras, motoristas, placas e dados de frete.',
  },
  {
    key: 'etiquetas',
    name: 'Etiquetas',
    path: '/etiquetas',
    description:
      'Permite criar, personalizar modelos, gerar códigos de barra/QR e imprimir etiquetas de produtos e clientes.',
  },
  {
    key: 'agenda',
    name: 'Agenda Corporativa',
    path: '/agenda',
    description:
      'Agenda corporativa de compromissos, reuniões online, visitas e videoconferências.',
  },
  {
    key: 'webdesk',
    name: 'Webchat MRT',
    path: '/webdesk',
    description:
      'Central de chamadas e solicitações internas entre colaboradores, departamentos e grupos.',
  },
  {
    key: 'crm',
    name: 'Módulo CRM',
    path: '/crm/leads',
    description:
      'Gestão de Leads comerciais, atividades, histórico de interações e conversão em clientes.',
  },
  {
    key: 'producao',
    name: 'Módulo Produção',
    path: '/producao/distribuicao',
    description:
      'Gestão de unidades de produção (matriz e filiais) e distribuição centralizada de serviços.',
  },
  {
    key: 'transferencia_materiais',
    name: 'Transferência de Materiais',
    path: '/producao/transferencia',
    description:
      'Transferência e solicitação de insumos e matérias-primas entre unidades Matriz e Filial.',
  },
  {
    key: 'fornecedores',
    name: 'Fornecedores',
    path: '/fornecedores',
    description:
      'Permite gerenciar cadastro completo de fornecedores, dados de contato e dados bancários para pagamentos.',
  },
  {
    key: 'patrimonio',
    name: 'Patrimônio',
    path: '/patrimonio',
    description:
      'Permite cadastrar, acompanhar e gerenciar bens de patrimônio (carros, máquinas operacionais e imóveis) em Matriz e Filial.',
  },
  {
    key: 'manutencao',
    name: 'CONTROLE DE MANUTENÇÃO',
    path: '/manutencao',
    description:
      'Permite solicitar, aprovar e controlar manutenções preventivas, corretivas e preditivas do patrimônio.',
  },
  {
    key: 'compras',
    name: 'Compras',
    path: '/compras',
    description:
      'Permite solicitar, aprovar, cotar, comprar e receber compras e insumos para Matriz e Filial.',
  },
  {
    key: 'departamentos',
    name: 'Departamentos (Sistema)',
    path: '/departamentos',
    description:
      'Permite cadastrar e gerenciar os departamentos da empresa e sua vinculação com colaboradores.',
  },
  {
    key: 'grupos',
    name: 'Grupos de Colaboradores (Sistema)',
    path: '/grupos',
    description:
      'Permite criar e gerenciar grupos de colaboradores e as permissões aplicadas por grupo.',
  },
  {
    key: 'cost_categories',
    name: 'Tipo Categoria de Custo (Sistema)',
    path: '/sistema/tipo-categoria-custo',
    description:
      'Permite gerenciar os tipos de categoria de custo utilizados nos lançamentos financeiros.',
  },
  {
    key: 'formas_pagamento',
    name: 'Formas de Pagamento (Sistema)',
    path: '/formas-pagamento',
    description: 'Permite cadastrar e gerenciar as formas de pagamento aceitas pelo sistema.',
  },
  {
    key: 'condicao_faturamento',
    name: 'Condição de Faturamento (Sistema)',
    path: '/condicao-faturamento',
    description:
      'Permite cadastrar e gerenciar as condições de faturamento aplicadas a clientes e propostas.',
  },
  {
    key: 'saude_financeira',
    name: 'Saúde Financeira (Financeiro)',
    path: '/saude-financeira',
    description:
      'Permite visualizar os indicadores de saúde financeira (lucro, margens e evolução mês a mês).',
  },
  {
    key: 'linhas_whatsapp',
    name: 'Linhas de WhatsApp (Sistema)',
    path: '/linhas-whatsapp',
    description:
      'Permite cadastrar e gerenciar as linhas de WhatsApp utilizadas nos envios do sistema.',
  },
  {
    key: 'bancos',
    name: 'Cadastro de Bancos (Sistema)',
    path: '/bancos',
    description: 'Permite cadastrar e gerenciar bancos e contas para uso nos módulos financeiros.',
  },
  {
    key: 'taxa_juros',
    name: 'Taxa e Juros (Financeiro)',
    path: '/financeiro/taxa-juros',
    description:
      'Permite configurar os percentuais de multa (mora) e juros ao mês aplicados às parcelas em atraso do contas a receber.',
  },
  {
    key: 'minha_empresa',
    name: 'Minha Empresa (Sistema)',
    path: '/minha-empresa',
    description:
      'Permite visualizar e editar os dados cadastrais da empresa (CNPJ, endereço, contatos e logotipo).',
  },
  {
    key: 'alteracoes_sistema',
    name: 'Alterações do Sistema (Sistema)',
    path: '/alteracoes-sistema',
    description: 'Permite consultar o histórico de alterações e versões aplicadas ao sistema.',
  },
  {
    key: 'permissoes',
    name: 'Permissões de Acesso (Sistema)',
    path: '/permissoes',
    description:
      'ÁREA EXCLUSIVA DO ADMINISTRADOR PARA CONFIGURAR A MATRIZ DE PERMISSÕES POR CARGO E DEPARTAMENTO.',
  },
  {
    key: 'zerar_dados',
    name: 'Zeragem de Dados (Sistema)',
    path: '/zerar-dados',
    description: 'ÁREA EXCLUSIVA DO ADMINISTRADOR PARA LIMPEZA E ZERAGEM DE DADOS',
  },
]

export const APP_MENUS = [
  { key: 'painel', name: 'Painel Geral', path: '/' },
  { key: 'crm', name: 'Módulo CRM (Leads, Atividades e Pós-Venda)', path: '/crm/leads' },
  { key: 'producao', name: 'Módulo Produção (Matriz e Filial)', path: '/producao/distribuicao' },
  {
    key: 'transferencia_materiais',
    name: 'Transferência de Materiais (Produção)',
    path: '/producao/transferencia',
  },
  { key: 'fornecedores', name: 'Fornecedores', path: '/fornecedores' },
  { key: 'patrimonio', name: 'Patrimônio', path: '/patrimonio' },
  { key: 'manutencao', name: 'CONTROLE DE MANUTENÇÃO', path: '/manutencao' },
  { key: 'compras', name: 'Compras', path: '/compras' },
  { key: 'clientes', name: 'Clientes', path: '/clientes' },
  { key: 'financeiro', name: 'Módulo Financeiro', path: '/financeiro' },
  { key: 'ordens_servico', name: 'Ordens de Serviço (OS)', path: '/ordens-servico' },
  { key: 'propostas', name: 'Propostas de Serviço (PS)', path: '/propostas' },
  { key: 'itens', name: 'Produtos e Serviços (Catálogo / Estoque)', path: '/itens' },
  { key: 'chapas_estoque', name: 'Estoque de Chapas', path: '/estoque/chapas' },
  { key: 'movimentacoes', name: 'Movimentações de Estoque', path: '/movimentacoes' },
  { key: 'busca', name: 'Busca Global', path: '/busca' },
  { key: 'etiquetas', name: 'Etiquetas (Impressão Térmica)', path: '/etiquetas' },
  { key: 'agenda', name: 'Agenda Corporativa', path: '/agenda' },
  { key: 'dizeres', name: 'Notas do Sistema', path: '/dizeres' },
  { key: 'webdesk', name: 'Webchat MRT (Chamadas Internas)', path: '/webdesk' },
  { key: 'tipos_producao', name: 'Tipo de Serviço (Sistema)', path: '/tipos-producao' },
  { key: 'status_comercial', name: 'Status Comercial (Sistema)', path: '/status-comercial' },
  { key: 'transportadoras', name: 'Transportadoras (Sistema)', path: '/transportadoras' },
  { key: 'colaboradores', name: 'Colaboradores (Financeiro & RH)', path: '/colaboradores' },
  {
    key: 'credenciais_colaboradores',
    name: 'Credenciais de Colaboradores (Sistema)',
    path: '/credenciais-colaboradores',
  },
  { key: 'departamentos', name: 'Departamentos (Sistema)', path: '/departamentos' },
  {
    key: 'cost_categories',
    name: 'Tipo Categoria de Custo (Sistema)',
    path: '/sistema/tipo-categoria-custo',
  },
  { key: 'grupos', name: 'Grupos de Colaboradores (Sistema)', path: '/grupos' },
  {
    key: 'alteracoes_sistema',
    name: 'Alterações do Sistema (Sistema)',
    path: '/alteracoes-sistema',
  },
  {
    key: 'sugestoes_ideias',
    name: 'Sugestões e Ideias (Sistema)',
    path: '/sugestoes-ideias',
  },
  {
    key: 'linhas_whatsapp',
    name: 'Linhas de WhatsApp (Sistema)',
    path: '/linhas-whatsapp',
  },
  { key: 'formas_pagamento', name: 'Formas de Pagamento (Sistema)', path: '/formas-pagamento' },
  {
    key: 'condicao_faturamento',
    name: 'Condição de Faturamento (Sistema)',
    path: '/condicao-faturamento',
  },
  { key: 'bancos', name: 'Cadastro de Bancos (Sistema)', path: '/bancos' },
  { key: 'taxa_juros', name: 'Taxa e Juros (Financeiro)', path: '/financeiro/taxa-juros' },
  { key: 'minha_empresa', name: 'Minha Empresa (Sistema)', path: '/minha-empresa' },
  { key: 'saude_financeira', name: 'Saúde Financeira (Financeiro)', path: '/saude-financeira' },
  { key: 'permissoes', name: 'Permissões de Acesso (Sistema)', path: '/permissoes' },
  { key: 'zerar_dados', name: 'Zeragem de Dados (Sistema)', path: '/zerar-dados' },
] as const

/**
 * Verifica se um usuário possui privilégios totais de Administrador (bypass).
 */
export function isUserAdmin(user: User | null | undefined): boolean {
  if (!user) return false
  const email = (user.email || '').trim().toLowerCase()
  if (
    email === 'marcostraca@icloud.com' ||
    email === 'marcos@mrtbusmar.com.br' ||
    email.includes('admin') ||
    (user as any).role === 'admin' ||
    (user as any).role === 'ADMINISTRADOR' ||
    (user as any).is_admin === true
  ) {
    return true
  }
  return false
}

/**
 * Busca todas as permissões configuradas para um departamento específico.
 */
export async function getDepartmentPermissions(
  departmentId: string,
): Promise<DepartmentPermissionModel[]> {
  if (!departmentId) return []
  try {
    const list = await pb
      .collection('department_permissions')
      .getFullList<DepartmentPermissionModel>({
        filter: `department = '${departmentId}'`,
        sort: 'module_key',
      })
    return list
  } catch (err) {
    console.error('Erro ao buscar permissões do departamento:', err)
    return []
  }
}

/**
 * Salva ou atualiza a permissão de um módulo para um determinado departamento.
 */
export async function saveDepartmentPermission(item: {
  department: string
  module_key: string
  module_name: string
  description?: string
  can_view: boolean
  can_add: boolean
  can_update: boolean
  can_delete: boolean
  can_configure: boolean
  visible_in_sidebar: boolean
  can_view_values?: boolean
  can_print_with_value?: boolean
  can_print_without_value?: boolean
  can_settle_payable?: boolean
  can_settle_receivable?: boolean
  can_view_payment_terms?: boolean
  can_view_files?: boolean
  can_delete_files?: boolean
}): Promise<DepartmentPermissionModel> {
  const existing = await pb
    .collection('department_permissions')
    .getFullList<DepartmentPermissionModel>({
      filter: `department = '${item.department}' && module_key = '${item.module_key}'`,
      limit: 1,
    })

  if (existing.length > 0) {
    return await pb
      .collection('department_permissions')
      .update<DepartmentPermissionModel>(existing[0].id, item)
  } else {
    return await pb.collection('department_permissions').create<DepartmentPermissionModel>(item)
  }
}

/**
 * Salva um lote de permissões para um departamento.
 */
export async function saveBatchDepartmentPermissions(
  departmentId: string,
  items: Array<{
    module_key: string
    module_name: string
    description?: string
    can_view: boolean
    can_add: boolean
    can_update: boolean
    can_delete: boolean
    can_configure: boolean
    visible_in_sidebar: boolean
    can_view_values?: boolean
    can_print_with_value?: boolean
    can_print_without_value?: boolean
    can_settle_payable?: boolean
    can_settle_receivable?: boolean
    can_view_payment_terms?: boolean
  }>,
): Promise<DepartmentPermissionModel[]> {
  const results: DepartmentPermissionModel[] = []
  for (const it of items) {
    const saved = await saveDepartmentPermission({
      ...it,
      department: departmentId,
    })
    results.push(saved)
  }
  return results
}

/**
 * Resolve o departamento do usuário logado via registro de colaborador (coleção sellers).
 */
export async function getUserDepartmentId(user: User | null | undefined): Promise<string | null> {
  if (!user) return null
  // Vínculo colaborador↔usuário: user_account = user.id OU e-mail igual
  // (mesmo critério usado no resto do sistema — ver manualSections.ts);
  // colaboradores sem e-mail preenchido (ex.: lucas@mrtbusmar.com.br vinculado
  // só por user_account) resolvem o departamento normalmente.
  const email = (user.email || '').trim().toLowerCase()
  const userId = user.id || ''
  if (!email && !userId) return null

  try {
    const filter = userId
      ? email
        ? `user_account = '${userId}' || email = '${email}'`
        : `user_account = '${userId}'`
      : `email = '${email}'`
    const sellers = await pb.collection('sellers').getFullList({
      filter,
      expand: 'department',
      limit: 1,
    })
    if (sellers.length > 0 && sellers[0].department) {
      return sellers[0].department
    }
  } catch (err) {
    console.warn('Erro ao identificar departamento do usuário:', err)
  }

  return null
}

export interface ModulePermissionRule {
  can_view: boolean
  can_add: boolean
  can_update: boolean
  can_delete: boolean
  can_cancel: boolean
  can_configure: boolean
  visible_in_sidebar: boolean
  can_view_values: boolean
  can_print_with_value: boolean
  can_print_without_value: boolean
  can_settle_payable: boolean
  can_settle_receivable: boolean
  can_view_payment_terms: boolean
  can_view_files: boolean
  can_delete_files: boolean
}

export interface ResolvedPermissions {
  isAdmin: boolean
  departmentId: string | null
  modules: Record<string, ModulePermissionRule>
  // Acesso rápido consolidado (se o usuário tem permissão para visualizar valores/termos no geral)
  canViewValues: boolean
  canPrintWithValue: boolean
  canPrintWithoutValue: boolean
  canSettlePayable: boolean
  canSettleReceivable: boolean
  canViewPaymentTerms: boolean
  canViewFiles: boolean
  canDeleteFiles: boolean
}

/**
 * Permissão total para administrador
 */
export function getAdminFullPermissions(): ResolvedPermissions {
  const modules: ResolvedPermissions['modules'] = {}
  for (const m of MODULE_MENUS) {
    modules[m.key] = {
      can_view: true,
      can_add: true,
      can_update: true,
      can_delete: true,
      can_cancel: true,
      can_configure: true,
      visible_in_sidebar: true,
      can_view_values: true,
      can_print_with_value: true,
      can_print_without_value: true,
      can_settle_payable: true,
      can_settle_receivable: true,
      can_view_payment_terms: true,
      can_view_files: true,
      can_delete_files: true,
    }
  }
  return {
    isAdmin: true,
    departmentId: null,
    modules,
    canViewValues: true,
    canPrintWithValue: true,
    canPrintWithoutValue: true,
    canSettlePayable: true,
    canSettleReceivable: true,
    canViewPaymentTerms: true,
    canViewFiles: true,
    canDeleteFiles: true,
  }
}

/**
 * Resolve todas as permissões para o usuário conectado, considerando:
 * 1. Admin = acesso total irrestrito a tudo
 * 2. Colaborador com departamento = permissões cadastradas na collection department_permissions
 * 3. Fallback legado se não houver depto cadastrado (consulta menu_permissions com role)
 */
// [0.0.1076] Cache em memória das permissões resolvidas por usuário (TTL curto).
// Evita refazer a cadeia de consultas (sellers + department_permissions) a cada
// navegação entre telas — a resolução roda no guard, no Layout e em cada página.
const PERMISSIONS_CACHE_TTL_MS = 30_000
const permissionsCache = new Map<string, { at: number; value: ResolvedPermissions }>()

export function clearResolvedPermissionsCache(): void {
  permissionsCache.clear()
}

export async function resolveUserPermissions(
  user: User | null | undefined,
): Promise<ResolvedPermissions> {
  const key = user ? `${user.id}|${(user.email || '').trim().toLowerCase()}` : 'anon'
  const cached = permissionsCache.get(key)
  if (cached && Date.now() - cached.at < PERMISSIONS_CACHE_TTL_MS) {
    return cached.value
  }
  const value = await resolveUserPermissionsUncached(user)
  permissionsCache.set(key, { at: Date.now(), value })
  return value
}

async function resolveUserPermissionsUncached(
  user: User | null | undefined,
): Promise<ResolvedPermissions> {
  if (!user) {
    return {
      isAdmin: false,
      departmentId: null,
      modules: {},
      canViewValues: false,
      canPrintWithValue: false,
      canPrintWithoutValue: false,
      canSettlePayable: false,
      canSettleReceivable: false,
      canViewPaymentTerms: false,
      canViewFiles: false,
      canDeleteFiles: false,
    }
  }

  if (isUserAdmin(user)) {
    return getAdminFullPermissions()
  }

  const deptId = await getUserDepartmentId(user)
  const modules: ResolvedPermissions['modules'] = {}

  if (deptId) {
    const deptPerms = await getDepartmentPermissions(deptId)
    for (const m of MODULE_MENUS) {
      const found = deptPerms.find((p) => p.module_key === m.key)
      if (found) {
        modules[m.key] = {
          can_view: Boolean(found.can_view),
          can_add: Boolean(found.can_add),
          can_update: Boolean(found.can_update),
          can_delete: Boolean(found.can_delete),
          can_cancel:
            found.can_cancel !== undefined
              ? Boolean(found.can_cancel)
              : Boolean(found.can_update || found.can_delete),
          can_configure: Boolean(found.can_configure),
          visible_in_sidebar: Boolean(found.visible_in_sidebar),
          can_view_values:
            found.can_view_values !== undefined ? Boolean(found.can_view_values) : true,
          can_print_with_value:
            found.can_print_with_value !== undefined ? Boolean(found.can_print_with_value) : true,
          can_print_without_value:
            found.can_print_without_value !== undefined
              ? Boolean(found.can_print_without_value)
              : true,
          can_settle_payable:
            found.can_settle_payable !== undefined ? Boolean(found.can_settle_payable) : false,
          can_settle_receivable:
            found.can_settle_receivable !== undefined
              ? Boolean(found.can_settle_receivable)
              : false,
          can_view_payment_terms:
            found.can_view_payment_terms !== undefined
              ? Boolean(found.can_view_payment_terms)
              : true,
          can_view_files: found.can_view_files !== undefined ? Boolean(found.can_view_files) : true,
          can_delete_files:
            found.can_delete_files !== undefined ? Boolean(found.can_delete_files) : true,
        }
      } else {
        // Padrão permissivo se módulo não estiver cadastrado no depto ainda
        modules[m.key] = {
          can_view: true,
          can_add: true,
          can_update: true,
          can_delete: m.key !== 'financeiro',
          can_cancel: true,
          can_configure: false,
          visible_in_sidebar: true,
          can_view_values: true,
          can_print_with_value: true,
          can_print_without_value: true,
          can_settle_payable: false,
          can_settle_receivable: false,
          can_view_payment_terms: true,
          can_view_files: true,
          can_delete_files: true,
        }
      }
    }

    // Calcula consolidados gerais (ex: se o usuário pode ver valores se pelo menos um módulo relevante permitir ou conforme financeiro/propostas/os)
    const finMod = modules['financeiro']
    const propMod = modules['propostas']
    const osMod = modules['ordens_servico']

    const canViewValues =
      (finMod?.can_view_values ?? false) ||
      (propMod?.can_view_values ?? false) ||
      (osMod?.can_view_values ?? false) ||
      Object.values(modules).some((m) => m.can_view_values)

    const canPrintWithValue =
      (propMod?.can_print_with_value ?? false) ||
      (osMod?.can_print_with_value ?? false) ||
      Object.values(modules).some((m) => m.can_print_with_value)

    const canPrintWithoutValue =
      (propMod?.can_print_without_value ?? false) ||
      (osMod?.can_print_without_value ?? false) ||
      Object.values(modules).some((m) => m.can_print_without_value)

    const canSettlePayable =
      (finMod?.can_settle_payable ?? false) ||
      Object.values(modules).some((m) => m.can_settle_payable)

    const canSettleReceivable =
      (finMod?.can_settle_receivable ?? false) ||
      Object.values(modules).some((m) => m.can_settle_receivable)

    const canViewPaymentTerms =
      (finMod?.can_view_payment_terms ?? false) ||
      (propMod?.can_view_payment_terms ?? false) ||
      (osMod?.can_view_payment_terms ?? false) ||
      Object.values(modules).some((m) => m.can_view_payment_terms)

    return {
      isAdmin: false,
      departmentId: deptId,
      modules,
      canViewValues,
      canPrintWithValue,
      canPrintWithoutValue,
      canSettlePayable,
      canSettleReceivable,
      canViewPaymentTerms,
      canViewFiles: Object.values(modules).some((m) => m.can_view_files),
      canDeleteFiles: Object.values(modules).some((m) => m.can_delete_files),
    }
  }

  // Fallback: consulta menu_permissions por role 'operador'
  try {
    const legacyPerms = await getMenuPermissions('operador')
    for (const m of MODULE_MENUS) {
      const found = legacyPerms.find((p) => p.menu_key === m.key)
      if (found) {
        modules[m.key] = {
          can_view: Boolean(found.can_view),
          can_add: found.can_add !== undefined ? Boolean(found.can_add) : Boolean(found.can_edit),
          can_update:
            found.can_update !== undefined ? Boolean(found.can_update) : Boolean(found.can_edit),
          can_delete: found.can_delete !== undefined ? Boolean(found.can_delete) : false,
          can_cancel:
            found.can_cancel !== undefined
              ? Boolean(found.can_cancel)
              : Boolean(found.can_edit || found.can_delete),
          can_configure: found.can_configure !== undefined ? Boolean(found.can_configure) : false,
          visible_in_sidebar: Boolean(found.visible_in_sidebar),
          can_view_values:
            found.can_view_values !== undefined ? Boolean(found.can_view_values) : true,
          can_print_with_value:
            found.can_print_with_value !== undefined ? Boolean(found.can_print_with_value) : true,
          can_print_without_value:
            found.can_print_without_value !== undefined
              ? Boolean(found.can_print_without_value)
              : true,
          can_settle_payable:
            found.can_settle_payable !== undefined ? Boolean(found.can_settle_payable) : false,
          can_settle_receivable:
            found.can_settle_receivable !== undefined
              ? Boolean(found.can_settle_receivable)
              : false,
          can_view_payment_terms:
            found.can_view_payment_terms !== undefined
              ? Boolean(found.can_view_payment_terms)
              : true,
          can_view_files: found.can_view_files !== undefined ? Boolean(found.can_view_files) : true,
          can_delete_files:
            found.can_delete_files !== undefined ? Boolean(found.can_delete_files) : true,
        }
      } else {
        modules[m.key] = {
          can_view: true,
          can_add: true,
          can_update: true,
          can_delete: false,
          can_cancel: true,
          can_configure: false,
          visible_in_sidebar: true,
          can_view_values: true,
          can_print_with_value: true,
          can_print_without_value: true,
          can_settle_payable: false,
          can_settle_receivable: false,
          can_view_payment_terms: true,
          can_view_files: true,
          can_delete_files: true,
        }
      }
    }
  } catch {
    // defaults
    for (const m of MODULE_MENUS) {
      modules[m.key] = {
        can_view: true,
        can_add: true,
        can_update: true,
        can_delete: false,
        can_cancel: true,
        can_configure: false,
        visible_in_sidebar: true,
        can_view_values: true,
        can_print_with_value: true,
        can_print_without_value: true,
        can_settle_payable: false,
        can_settle_receivable: false,
        can_view_payment_terms: true,
        can_view_files: true,
        can_delete_files: true,
      }
    }
  }

  const finMod = modules['financeiro']
  return {
    isAdmin: false,
    departmentId: null,
    modules,
    canViewValues: Object.values(modules).some((m) => m.can_view_values),
    canPrintWithValue: Object.values(modules).some((m) => m.can_print_with_value),
    canPrintWithoutValue: Object.values(modules).some((m) => m.can_print_without_value),
    canSettlePayable: finMod?.can_settle_payable ?? false,
    canSettleReceivable: finMod?.can_settle_receivable ?? false,
    canViewPaymentTerms: Object.values(modules).some((m) => m.can_view_payment_terms),
    canViewFiles: Object.values(modules).some((m) => m.can_view_files),
    canDeleteFiles: Object.values(modules).some((m) => m.can_delete_files),
  }
}

/**
 * Busca todas as permissões configuradas para um grupo específico.
 */
export async function getGroupPermissions(groupId: string): Promise<GroupPermissionModel[]> {
  if (!groupId) return []
  try {
    const list = await pb.collection('group_permissions').getFullList<GroupPermissionModel>({
      filter: `group = '${groupId}'`,
      sort: 'module_key',
    })
    return list
  } catch (err) {
    console.error('Erro ao buscar permissões do grupo:', err)
    return []
  }
}

/**
 * Salva ou atualiza a permissão de um módulo para um determinado grupo.
 */
export async function saveGroupPermission(item: {
  group: string
  module_key: string
  module_name: string
  description?: string
  can_view: boolean
  can_add: boolean
  can_update: boolean
  can_delete: boolean
  can_configure: boolean
  visible_in_sidebar: boolean
  can_view_values?: boolean
  can_print_with_value?: boolean
  can_print_without_value?: boolean
  can_settle_payable?: boolean
  can_settle_receivable?: boolean
  can_view_payment_terms?: boolean
  can_view_files?: boolean
  can_delete_files?: boolean
}): Promise<GroupPermissionModel> {
  const existing = await pb.collection('group_permissions').getFullList<GroupPermissionModel>({
    filter: `group = '${item.group}' && module_key = '${item.module_key}'`,
    limit: 1,
  })

  if (existing.length > 0) {
    return await pb
      .collection('group_permissions')
      .update<GroupPermissionModel>(existing[0].id, item)
  } else {
    return await pb.collection('group_permissions').create<GroupPermissionModel>(item)
  }
}

/**
 * Funções legadas mantidas para compatibilidade total.
 */
export async function getMenuPermissions(role = 'operador'): Promise<MenuPermissionModel[]> {
  try {
    const list = await pb.collection('menu_permissions').getFullList<MenuPermissionModel>({
      filter: `role = '${role}'`,
      sort: 'created',
    })
    return list
  } catch (err) {
    console.error('Erro ao buscar permissões:', err)
    return []
  }
}

export async function saveMenuPermission(
  item: Partial<MenuPermissionModel> & { menu_key: string; role: string },
): Promise<MenuPermissionModel> {
  const existing = await pb.collection('menu_permissions').getFullList<MenuPermissionModel>({
    filter: `role = '${item.role}' && menu_key = '${item.menu_key}'`,
    limit: 1,
  })

  if (existing.length > 0) {
    return await pb.collection('menu_permissions').update<MenuPermissionModel>(existing[0].id, item)
  } else {
    return await pb.collection('menu_permissions').create<MenuPermissionModel>(item)
  }
}
