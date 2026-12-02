import pb from '@/lib/pocketbase/client'
import type { User } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'

export interface RolePermissionModel {
  id: string
  role: string
  module_key: string
  module_name: string
  can_view: boolean
  can_add?: boolean
  can_delete?: boolean
  can_edit?: boolean
  can_save?: boolean
  can_print?: boolean
  can_export?: boolean
  can_view_totals?: boolean
  can_send?: boolean
  can_deactivate?: boolean
  only_user?: boolean
  created?: string
  updated?: string
}

export interface RoleModulePermissionRules {
  can_view: boolean
  can_add: boolean
  can_delete: boolean
  can_edit: boolean
  can_save: boolean
  can_print: boolean
  can_export: boolean
  can_view_totals?: boolean
  can_send: boolean
  can_deactivate: boolean
  only_user: boolean
}

export interface SystemModuleItem {
  key: string
  name: string
  path: string
  category: 'PRINCIPAL' | 'CRM' | 'PRODUÇÃO' | 'FINANCEIRO' | 'SISTEMA'
  description: string
}

export const CANONICAL_ROLES = ['PRODUÇÃO', 'FINANCEIRO', 'ADMINISTRATIVO', 'COMERCIAL'] as const

export type CanonicalRole = (typeof CANONICAL_ROLES)[number]

export const SYSTEM_MODULES: SystemModuleItem[] = [
  {
    key: 'painel',
    name: 'PAINEL GERAL',
    path: '/painel',
    category: 'PRINCIPAL',
    description: 'VISÃO GERAL, INDICADORES E RESUMO OPERACIONAL',
  },
  {
    key: 'ponto_quiosque',
    name: 'PONTO DA PRODUÇÃO',
    path: '/ponto',
    category: 'PRINCIPAL',
    description: 'TERMINAL DE MARCAÇÃO DE PONTO POR PIN DA PRODUÇÃO',
  },
  {
    key: 'crm_leads',
    name: 'CRM — LEADS COMERCIAIS',
    path: '/crm/leads',
    category: 'CRM',
    description: 'GESTÃO E CADASTRO DE PROSPECTOS E LEADS',
  },
  {
    key: 'crm_atividades',
    name: 'CRM — ATIVIDADES & CONTATOS',
    path: '/crm/atividades',
    category: 'CRM',
    description: 'AGENDAMENTOS E REGISTROS DE ATIVIDADES DO CRM',
  },
  {
    key: 'crm_pos_venda',
    name: 'CRM — PÓS-VENDA & SATISFAÇÃO',
    path: '/crm/pos-venda',
    category: 'CRM',
    description: 'ACOMPANHAMENTO E AVALIAÇÕES DE CLIENTES APÓS ENTREGA',
  },
  {
    key: 'producao_distribuicao',
    name: 'PRODUÇÃO — DISTRIBUIÇÃO',
    path: '/producao/distribuicao',
    category: 'PRODUÇÃO',
    description: 'DISTRIBUIÇÃO CENTRALIZADA DE ORDENS E SERVIÇOS',
  },
  {
    key: 'producao_unidades',
    name: 'PRODUÇÃO — UNIDADES (MATRIZ / FILIAL)',
    path: '/producao/unidades',
    category: 'PRODUÇÃO',
    description: 'GERENCIAMENTO DAS UNIDADES OPERACIONAIS DE PRODUÇÃO',
  },
  {
    key: 'transferencia_materiais',
    name: 'PRODUÇÃO — TRANSFERÊNCIA DE MATERIAIS',
    path: '/producao/transferencia',
    category: 'PRODUÇÃO',
    description: 'SOLICITAÇÕES, ENVIOS E RECEBIMENTO DE MATERIAIS ENTRE MATRIZ E FILIAL',
  },
  {
    key: 'fornecedores',
    name: 'FORNECEDORES',
    path: '/fornecedores',
    category: 'PRINCIPAL',
    description: 'CADASTRO DE FORNECEDORES E PARCEIROS',
  },
  {
    key: 'patrimonio',
    name: 'PATRIMÔNIO',
    path: '/patrimonio',
    category: 'PRINCIPAL',
    description: 'GESTÃO E CONTROLE DE PATRIMÔNIO (CARROS, MÁQUINAS E IMÓVEIS)',
  },
  {
    key: 'manutencao',
    name: 'CONTROLE DE MANUTENÇÃO',
    path: '/manutencao',
    category: 'PRINCIPAL',
    description: 'SOLICITAÇÕES E GESTÃO DE MANUTENÇÃO DE ATIVOS (MATRIZ E FILIAL)',
  },
  {
    key: 'compras',
    name: 'COMPRAS',
    path: '/compras',
    category: 'PRINCIPAL',
    description: 'GESTÃO E CONTROLE COMPLETO DE COMPRAS E SOLICITAÇÕES (MATRIZ E FILIAL)',
  },
  {
    key: 'clientes',
    name: 'CLIENTES',
    path: '/clientes',
    category: 'PRINCIPAL',
    description: 'BASE DE CLIENTES E CONTATOS COMERCIAIS',
  },
  {
    key: 'financeiro',
    name: 'FINANCEIRO — CONTAS & CAIXA',
    path: '/financeiro',
    category: 'FINANCEIRO',
    description: 'CONTAS A PAGAR, RECEBER, EXTRATO E FLUXO DE CAIXA',
  },
  {
    key: 'saude_financeira',
    name: 'SAÚDE FINANCEIRA',
    path: '/saude-financeira',
    category: 'FINANCEIRO',
    description: 'INDICADORES DE LUCRO, MARGENS E EVOLUÇÃO MÊS A MÊS',
  },
  {
    key: 'analise_credito',
    name: 'FINANCEIRO — ANÁLISE DE CRÉDITO',
    path: '/financeiro/analise-credito',
    category: 'FINANCEIRO',
    description: 'SOLICITAÇÕES E LIBERAÇÕES DE CRÉDITO E FATURAMENTO',
  },
  {
    key: 'colaboradores',
    name: 'COLABORADORES & RH',
    path: '/colaboradores',
    category: 'FINANCEIRO',
    description: 'GESTÃO DA EQUIPE, PONTO, HOLERITES E FOLHA',
  },
  {
    key: 'ordens_servico',
    name: 'ORDENS DE SERVIÇO (OS)',
    path: '/ordens-servico',
    category: 'PRINCIPAL',
    description: 'EMISSÃO, PROGRAMAÇÃO E CONTROLE DE EXECUÇÃO DE OS',
  },
  {
    key: 'os_historico_retirada',
    name: 'HISTÓRICO DE RETIRADA (OS)',
    path: '/ordens-servico',
    category: 'PRINCIPAL',
    description: 'VISUALIZAR, IMPRIMIR, INCLUIR E EDITAR RETIRADAS DE PEÇAS NA OS (CARD 10)',
  },
  {
    key: 'propostas',
    name: 'PROPOSTAS DE SERVIÇO (PS)',
    path: '/propostas',
    category: 'PRINCIPAL',
    description: 'ORÇAMENTOS, PROPOSTAS COMERCIAIS E NEGOCIAÇÕES',
  },
  {
    key: 'itens',
    name: 'PRODUTOS & SERVIÇOS (CATÁLOGO / ESTOQUE)',
    path: '/itens',
    category: 'PRINCIPAL',
    description: 'MATÉRIAS-PRIMAS, SERVIÇOS E PRODUTOS CADASTRADOS',
  },
  {
    key: 'chapas_estoque',
    name: 'ESTOQUE DE CHAPAS',
    path: '/estoque/chapas',
    category: 'PRINCIPAL',
    description: 'CONTROLE DE CHAPAS INTEIRAS, RETALHOS E CONSUMOS DE OS',
  },
  {
    key: 'etiquetas',
    name: 'ETIQUETAS (IMPRESSÃO TÉRMICA)',
    path: '/etiquetas',
    category: 'PRINCIPAL',
    description: 'IMPRESSÃO E CONFIGURAÇÃO DE ETIQUETAS TÉRMICAS',
  },
  {
    key: 'transportadoras',
    name: 'TRANSPORTADORAS',
    path: '/transportadoras',
    category: 'PRINCIPAL',
    description: 'CADASTRO DE TRANSPORTADORAS E LOGÍSTICA',
  },
  {
    key: 'movimentacoes',
    name: 'MOVIMENTAÇÕES DE ESTOQUE',
    path: '/movimentacoes',
    category: 'PRINCIPAL',
    description: 'ENTRADAS, SAÍDAS E CONSUMO DE MATERIAIS',
  },
  {
    key: 'busca',
    name: 'BUSCA GLOBAL',
    path: '/busca',
    category: 'PRINCIPAL',
    description: 'LOCALIZAÇÃO RÁPIDA DE CLIENTES, PROPOSTAS E ITENS',
  },
  {
    key: 'agenda',
    name: 'AGENDA CORPORATIVA',
    path: '/agenda',
    category: 'PRINCIPAL',
    description: 'AGENDA DE COMPROMISSOS, REUNIÕES E VIDEOCONFERÊNCIAS',
  },
  {
    key: 'webdesk',
    name: 'WEBCHAT MRT (CHAMADOS INTERNOS)',
    path: '/webdesk',
    category: 'PRINCIPAL',
    description: 'COMUNICAÇÃO E SUPORTE INTERNO ENTRE EQUIPES',
  },
  {
    key: 'envios',
    name: 'CENTRAL DE ENVIOS',
    path: '/envios',
    category: 'PRINCIPAL',
    description: 'ENVIO DE PROPOSTAS, OS E LOCALIZAÇÃO POR WHATSAPP E E-MAIL',
  },
  {
    key: 'tipos_producao',
    name: 'TIPOS DE SERVIÇO',
    path: '/tipos-producao',
    category: 'SISTEMA',
    description: 'CADASTRO DE TIPOS DE SERVIÇO E BENEFICIAMENTO',
  },
  {
    key: 'status_comercial',
    name: 'STATUS COMERCIAL',
    path: '/status-comercial',
    category: 'SISTEMA',
    description: 'ESTÁGIOS E STATUS DO FUNIL DE PROPOSTAS',
  },
  {
    key: 'credenciais_colaboradores',
    name: 'CREDENCIAIS DE COLABORADORES',
    path: '/credenciais-colaboradores',
    category: 'SISTEMA',
    description: 'GESTÃO DE ACESSO, PIN DO PONTO E SENHAS',
  },
  {
    key: 'departamentos',
    name: 'DEPARTAMENTOS',
    path: '/departamentos',
    category: 'SISTEMA',
    description: 'ORGANOGRAMA E SETORES DA EMPRESA',
  },
  {
    key: 'grupos',
    name: 'GRUPOS',
    path: '/grupos',
    category: 'SISTEMA',
    description: 'AGRUPAMENTOS DE COLABORADORES',
  },
  {
    key: 'formas_pagamento',
    name: 'FORMAS DE PAGAMENTO',
    path: '/formas-pagamento',
    category: 'SISTEMA',
    description: 'CONDIÇÕES, PRAZOS E TIPOS DE COBRANÇA',
  },
  {
    key: 'condicao_faturamento',
    name: 'CONDIÇÃO DE FATURAMENTO',
    path: '/condicao-faturamento',
    category: 'SISTEMA',
    description: 'REGRAS DE AUTORIZAÇÃO E LIBERAÇÃO FINANCEIRA',
  },
  {
    key: 'bancos',
    name: 'BANCOS E CONTAS',
    path: '/bancos',
    category: 'SISTEMA',
    description: 'CONTAS BANCÁRIAS E CHAVES PIX DA EMPRESA',
  },
  {
    key: 'linhas_whatsapp',
    name: 'LINHAS DE WHATSAPP',
    path: '/linhas-whatsapp',
    category: 'SISTEMA',
    description: 'NÚMEROS OFICIAIS DE ATENDIMENTO',
  },
  {
    key: 'minha_empresa',
    name: 'MINHA EMPRESA',
    path: '/minha-empresa',
    category: 'SISTEMA',
    description: 'DADOS CADASTRAIS, CNPJ, LOGOTIPO E IDENTIDADE',
  },
  {
    key: 'dizeres',
    name: 'NOTAS DO SISTEMA',
    path: '/dizeres',
    category: 'SISTEMA',
    description: 'TEXTOS PADRÃO DE E-MAIL, WHATSAPP E PROPOSTAS',
  },
  {
    key: 'alteracoes_sistema',
    name: 'ALTERAÇÕES DO SISTEMA',
    path: '/alteracoes-sistema',
    category: 'SISTEMA',
    description: 'REGISTRO DE DEMANDAS E MELHORIAS DO SISTEMA',
  },
  {
    key: 'sugestoes_ideias',
    name: 'SUGESTÕES E IDEIAS',
    path: '/sugestoes-ideias',
    category: 'SISTEMA',
    description: 'PAINEL DE SUGESTÕES ENVIADAS PELOS USUÁRIOS',
  },
  {
    key: 'cost_categories',
    name: 'TIPO CATEGORIA DE CUSTO',
    path: '/sistema/tipo-categoria-custo',
    category: 'SISTEMA',
    description: 'TIPOS E CATEGORIAS DE CUSTO (PADRÃO: SOMENTE ADMINISTRADOR)',
  },
  {
    key: 'relatorios',
    name: 'RELATÓRIOS',
    path: '/relatorios',
    category: 'PRINCIPAL',
    description:
      'RELATÓRIOS DE PROPOSTAS, OS, FINANCEIRO, COMPRAS, MANUTENÇÃO E PATRIMÔNIO (POR SUBMÓDULO)',
  },
  {
    key: 'permissoes',
    name: 'PERMISSÕES DE ACESSO',
    path: '/permissoes',
    category: 'SISTEMA',
    description: 'MATRIZ DE ACESSO POR CARGO LIBERADA PELO ADMINISTRADOR',
  },
  {
    key: 'zerar_dados',
    name: 'ZERAGEM DE DADOS',
    path: '/zerar-dados',
    category: 'SISTEMA',
    description: 'ÁREA EXCLUSIVA DO ADMINISTRADOR PARA LIMPEZA E ZERAGEM DE DADOS',
  },
]

/**
 * Mapeamento padrão inicial da matriz por cargo:
 * - PRODUÇÃO perde PAINEL GERAL e UNIDADES já na versão inicial
 * - DEMAIS cargos preservam a visibilidade atual
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, Record<string, boolean>> = {
  PRODUÇÃO: {
    painel: true,
    ponto_quiosque: true,
    envios: false,
    crm_leads: false,
    crm_atividades: false,
    crm_pos_venda: false,
    producao_distribuicao: true,
    producao_unidades: false, // BLOQUEADO PARA PRODUÇÃO
    transferencia_materiais: true, // VISÍVEL POR PADRÃO PARA PRODUÇÃO
    fornecedores: false,
    patrimonio: true,
    manutencao: true,
    compras: true,
    clientes: false,
    financeiro: false,
    analise_credito: false,
    colaboradores: false,
    ordens_servico: true,
    os_historico_retirada: true,
    propostas: false,
    itens: true,
    etiquetas: true,
    transportadoras: false,
    movimentacoes: true,
    busca: false,
    agenda: true,
    webdesk: true,
    tipos_producao: false,
    status_comercial: false,
    credenciais_colaboradores: false,
    departamentos: false,
    grupos: false,
    formas_pagamento: false,
    condicao_faturamento: false,
    bancos: false,
    linhas_whatsapp: false,
    minha_empresa: false,
    dizeres: false,
    alteracoes_sistema: false,
    sugestoes_ideias: true,
    permissoes: false,
    zerar_dados: false,
    cost_categories: false,
    saude_financeira: false,
    relatorios: true,
  },
  FINANCEIRO: {
    painel: true,
    ponto_quiosque: false,
    crm_leads: false,
    crm_atividades: false,
    crm_pos_venda: false,
    envios: true,
    producao_distribuicao: false,
    producao_unidades: false,
    transferencia_materiais: false,
    fornecedores: true,
    patrimonio: true,
    manutencao: true,
    compras: true,
    clientes: true,
    financeiro: true,
    analise_credito: true,
    colaboradores: true,
    ordens_servico: true,
    os_historico_retirada: true,
    propostas: true,
    itens: true,
    etiquetas: false,
    transportadoras: true,
    movimentacoes: false,
    busca: true,
    agenda: true,
    webdesk: true,
    tipos_producao: false,
    status_comercial: false,
    credenciais_colaboradores: true,
    departamentos: false,
    grupos: false,
    formas_pagamento: true,
    condicao_faturamento: true,
    bancos: true,
    linhas_whatsapp: false,
    minha_empresa: false,
    dizeres: false,
    alteracoes_sistema: false,
    sugestoes_ideias: true,
    permissoes: false,
    zerar_dados: false,
    cost_categories: false,
    saude_financeira: true,
    relatorios: true,
  },
  ADMINISTRATIVO: {
    painel: true,
    ponto_quiosque: false,
    crm_leads: true,
    crm_atividades: true,
    crm_pos_venda: true,
    envios: true,
    producao_distribuicao: true,
    producao_unidades: true,
    transferencia_materiais: false,
    fornecedores: true,
    patrimonio: true,
    manutencao: true,
    compras: true,
    clientes: true,
    financeiro: true,
    analise_credito: true,
    colaboradores: true,
    ordens_servico: true,
    os_historico_retirada: true,
    propostas: true,
    itens: true,
    etiquetas: true,
    transportadoras: true,
    movimentacoes: true,
    busca: true,
    agenda: true,
    webdesk: true,
    tipos_producao: true,
    status_comercial: true,
    credenciais_colaboradores: true,
    departamentos: true,
    grupos: true,
    formas_pagamento: true,
    condicao_faturamento: true,
    bancos: true,
    linhas_whatsapp: true,
    minha_empresa: true,
    dizeres: true,
    alteracoes_sistema: true,
    sugestoes_ideias: true,
    permissoes: false,
    zerar_dados: false,
    cost_categories: false,
    saude_financeira: true,
    relatorios: true,
  },
  COMERCIAL: {
    painel: true,
    ponto_quiosque: false,
    crm_leads: true,
    crm_atividades: true,
    crm_pos_venda: true,
    producao_distribuicao: false,
    producao_unidades: true, // COMERCIAL VÊ A LOCALIZAÇÃO DAS UNIDADES (SEM EDITAR)
    envios: true,
    transferencia_materiais: false,
    fornecedores: false,
    patrimonio: false,
    manutencao: false,
    compras: false,
    clientes: true,
    financeiro: false,
    analise_credito: false,
    colaboradores: false,
    ordens_servico: true,
    os_historico_retirada: true,
    propostas: true,
    itens: true,
    etiquetas: true,
    transportadoras: true,
    movimentacoes: false,
    busca: true,
    agenda: true,
    webdesk: true,
    tipos_producao: false,
    status_comercial: true,
    credenciais_colaboradores: false,
    departamentos: false,
    grupos: false,
    formas_pagamento: false,
    condicao_faturamento: false,
    bancos: true,
    linhas_whatsapp: false,
    minha_empresa: false,
    dizeres: false,
    alteracoes_sistema: false,
    sugestoes_ideias: true,
    permissoes: false,
    zerar_dados: false,
    cost_categories: false,
    saude_financeira: false,
    relatorios: true,
  },
}

/**
 * Ações padrão por cargo/módulo aplicadas POR CIMA dos defaults e dos registros gravados.
 * Regra do usuário: COMERCIAL vê e ENVIA/COMPARTILHA dados bancários (Bancos) e
 * localização (Unidades), mas NÃO edita, NÃO exclui e NÃO desativa.
 */
/**
 * [0.0.971] Ações padrão do módulo HISTÓRICO DE RETIRADA (OS) por cargo.
 * Mantém, como fallback (quando não há registro gravado na matriz), exatamente
 * o comportamento anterior aos gates configuráveis:
 * - Admin: sempre tudo (fora da matriz, nunca bloqueado)
 * - Financeiro: edita/visualiza/imprime (não inclui)
 * - Comercial e Administrativo (Gerência): incluem/visualizam/imprimem
 * - Produção: somente visualiza
 */
export const WITHDRAWAL_HISTORY_ACTION_DEFAULTS: Record<
  string,
  { can_add: boolean; can_edit: boolean; can_print: boolean }
> = {
  PRODUÇÃO: { can_add: false, can_edit: false, can_print: false },
  FINANCEIRO: { can_add: false, can_edit: true, can_print: true },
  ADMINISTRATIVO: { can_add: true, can_edit: false, can_print: false },
  COMERCIAL: { can_add: true, can_edit: false, can_print: true },
}

export const ROLE_ACTION_OVERRIDES: Record<
  string,
  Record<string, Partial<RoleModulePermissionRules>>
> = {
  COMERCIAL: {
    bancos: {
      can_send: true,
      can_edit: false,
      can_delete: false,
      can_deactivate: false,
      can_add: false,
    },
    producao_unidades: {
      can_send: true,
      can_edit: false,
      can_delete: false,
      can_deactivate: false,
      can_add: false,
    },
  },
}

/**
 * Normaliza o cargo do colaborador para um dos cargos canônicos do sistema
 */
export function normalizeCanonicalRole(rawRole?: string, deptName?: string): CanonicalRole {
  const r = (rawRole || '').trim().toUpperCase()
  const d = (deptName || '').trim().toUpperCase()

  if (
    r.includes('PRODU') ||
    r.includes('OPERADOR') ||
    r.includes('CORTE') ||
    r.includes('DOBRA') ||
    r.includes('MECANIC') ||
    r.includes('TORNEIR') ||
    r.includes('SOLDA') ||
    d.includes('PRODU')
  ) {
    return 'PRODUÇÃO'
  }

  if (
    r.includes('FINANC') ||
    r.includes('FATUR') ||
    r.includes('COBRAN') ||
    r.includes('CONTAB') ||
    d.includes('FINANC')
  ) {
    return 'FINANCEIRO'
  }

  if (
    r.includes('COMERC') ||
    r.includes('VEND') ||
    r.includes('ORÇAMENT') ||
    r.includes('ORCAMENT') ||
    d.includes('COMERC') ||
    d.includes('VEND')
  ) {
    return 'COMERCIAL'
  }

  return 'ADMINISTRATIVO'
}

/**
 * Identifica o cargo de um usuário logado buscando no cadastro de colaboradores (sellers)
 */
// [0.0.1076] Cache em memória do cargo canônico por usuário (mesma TTL das permissões):
// o guard do Painel, o Layout e cada página chamam isso de novo a cada navegação.
const canonicalRoleCache = new Map<string, { at: number; value: CanonicalRole | 'ADMINISTRADOR' }>()

// [0.0.1104] TTL estendido (5 min): a matriz só é recarregada quando o admin salva
// (saveRolePermission limpa o cache) ou a cada 5 min — navegações do colaborador NÃO
// reconsultam sellers/role_permissions a cada tela (era a rajada que derrubava 429).
const ROLE_PERMISSIONS_CACHE_TTL_MS = 300_000

// [0.0.1104] Deduplicação de chamadas em voo: no mount, guard + Layout + página pedem
// o MESMO cargo ao mesmo tempo — sem isso, N consultas idênticas em rajada (429).
const canonicalRoleInflight = new Map<string, Promise<CanonicalRole | 'ADMINISTRADOR'>>()

/** Limpa também o cache de cargo (ex.: logout). */
export function clearCanonicalRoleCache(): void {
  canonicalRoleCache.clear()
}

// [0.0.1104] Corpo original preservado; o wrapper ABAIXO (mesmo nome, hoisted via
// function declaration) adiciona deduplicação de chamadas em voo.
async function _loadUserCanonicalRoleUncached(
  user: User | null | undefined,
): Promise<CanonicalRole | 'ADMINISTRADOR'> {
  if (!user) return 'PRODUÇÃO'
  if (isUserAdmin(user)) return 'ADMINISTRADOR'

  const cacheKey = user.id
  const cached = canonicalRoleCache.get(cacheKey)
  if (cached && Date.now() - cached.at < ROLE_PERMISSIONS_CACHE_TTL_MS) {
    return cached.value
  }

  const email = (user.email || '').trim().toLowerCase()
  try {
    const list = await pb.collection('sellers').getFullList({
      filter: `email = '${email}' || user_account = '${user.id}'`,
      expand: 'department',
      limit: 1,
      // [0.0.1104] Projeção mínima: para o cargo só precisam de role + departamento
      fields: 'id,role,expand.department.name',
      requestKey: null,
    })

    if (list.length > 0) {
      const s = list[0]
      const roleStr = String(s.role || '')
      const deptName = String(s.expand?.department?.name || '')
      const resolved = normalizeCanonicalRole(roleStr, deptName)
      canonicalRoleCache.set(cacheKey, { at: Date.now(), value: resolved })
      return resolved
    }
  } catch (err) {
    console.warn('Erro ao identificar cargo do usuário:', err)
  }

  canonicalRoleCache.set(cacheKey, { at: Date.now(), value: 'ADMINISTRATIVO' })
  return 'ADMINISTRATIVO'
}

export async function getUserCanonicalRole(
  user: User | null | undefined,
): Promise<CanonicalRole | 'ADMINISTRADOR'> {
  if (!user) return 'PRODUÇÃO'
  if (isUserAdmin(user)) return 'ADMINISTRADOR'
  const cacheKey = user.id
  const inflight = canonicalRoleInflight.get(cacheKey)
  if (inflight) return inflight
  const promise = _loadUserCanonicalRoleUncached(user).finally(() =>
    canonicalRoleInflight.delete(cacheKey),
  )
  canonicalRoleInflight.set(cacheKey, promise)
  return promise
}

/**
 * Carrega a matriz completa de permissões para um cargo específico
 */
export async function getRolePermissionsMapWithInflight(
  role: string,
): Promise<Record<string, boolean>> {
  const normRole = role.toUpperCase()
  // [0.0.1104] Usa o wrapper com deduplicação em voo (guard + Layout + página pedem
  // a mesma matriz ao mesmo tempo no mount — sem dedupe, N consultas em rajada).
  const detailedMap = await getRoleDetailedPermissionsMapWithInflight(normRole)
  const simpleMap: Record<string, boolean> = {}
  for (const [key, rules] of Object.entries(detailedMap)) {
    simpleMap[key] = rules.can_view
  }
  return simpleMap
}

// [0.0.1104] Nome original preservado para compatibilidade dos demais chamadores
// (Permissoes.tsx etc.): mesmo comportamento, já passa pelo wrapper com dedupe.
export const getRolePermissionsMap = getRolePermissionsMapWithInflight

/**
 * Carrega a matriz detalhada com todas as ações (visualizar, adicionar, remover, editar, salvar, enviar, desativar, apenas do usuário)
 */
// [0.0.1076] Cache da matriz de cargo (role_permissions) — consultada a cada tela
// via useModulePermission; TTL curto para refletir edições da matriz rapidamente.
const roleDetailedMapCache = new Map<
  string,
  { at: number; value: Record<string, RoleModulePermissionRules> }
>()

// [0.0.1104] Deduplicação de chamadas em voo da matriz (mesma rajada do guard/Layout).
const roleDetailedMapInflight = new Map<
  string,
  Promise<Record<string, RoleModulePermissionRules>>
>()

export function clearRoleDetailedPermissionsCache(): void {
  roleDetailedMapCache.clear()
}

export async function getRoleDetailedPermissionsMap(
  role: string,
): Promise<Record<string, RoleModulePermissionRules>> {
  const cacheKey = (role || '').toUpperCase()
  const cached = roleDetailedMapCache.get(cacheKey)
  if (cached && Date.now() - cached.at < ROLE_PERMISSIONS_CACHE_TTL_MS) {
    return cached.value
  }
  const inflight = roleDetailedMapInflight.get(cacheKey)
  if (inflight) return inflight
  const normRole = cacheKey
  const defaultViews: Record<string, boolean> = {
    ...(DEFAULT_ROLE_PERMISSIONS[normRole] || DEFAULT_ROLE_PERMISSIONS['ADMINISTRATIVO']),
  }

  const result: Record<string, RoleModulePermissionRules> = {}
  SYSTEM_MODULES.forEach((mod) => {
    const canViewDefault = defaultViews[mod.key] ?? false
    // [0.0.971] HISTÓRICO DE RETIRADA (OS): ações padrão por cargo (fallback = regra
    // anterior); ações sem efeito nesse módulo (remover/salvar/exportar) nascem falsas.
    const isWithdrawalModule = mod.key === 'os_historico_retirada'
    const whActions = WITHDRAWAL_HISTORY_ACTION_DEFAULTS[normRole]
    result[mod.key] = {
      can_view: canViewDefault,
      can_add: isWithdrawalModule && whActions ? whActions.can_add : canViewDefault,
      can_delete: !isWithdrawalModule && canViewDefault,
      can_edit: isWithdrawalModule && whActions ? whActions.can_edit : canViewDefault,
      can_save: !isWithdrawalModule && canViewDefault,
      can_print: isWithdrawalModule && whActions ? whActions.can_print : canViewDefault,
      can_export: !isWithdrawalModule && canViewDefault,
      can_view_totals: normRole !== 'PRODUÇÃO',
      can_send: canViewDefault,
      can_deactivate: canViewDefault,
      only_user: false,
    }
  })

  try {
    const records = await pb.collection('role_permissions').getFullList<RolePermissionModel>({
      filter: `role = '${normRole}'`,
      // [0.0.1104] Projeção mínima: só as colunas de decisão da matriz
      fields:
        'id,role,module_key,module_name,can_view,can_add,can_delete,can_edit,can_save,can_print,can_export,can_view_totals,can_send,can_deactivate,only_user',
      requestKey: null,
    })

    if (records.length > 0) {
      for (const rec of records) {
        const canView = Boolean(rec.can_view)
        result[rec.module_key] = {
          can_view: canView,
          can_add: rec.can_add !== undefined ? Boolean(rec.can_add) : canView,
          can_delete: rec.can_delete !== undefined ? Boolean(rec.can_delete) : canView,
          can_edit: rec.can_edit !== undefined ? Boolean(rec.can_edit) : canView,
          can_save: rec.can_save !== undefined ? Boolean(rec.can_save) : canView,
          can_print: rec.can_print !== undefined ? Boolean(rec.can_print) : canView,
          can_export: rec.can_export !== undefined ? Boolean(rec.can_export) : canView,
          can_view_totals:
            rec.can_view_totals !== undefined
              ? Boolean(rec.can_view_totals)
              : normRole !== 'PRODUÇÃO',
          can_send: rec.can_send !== undefined ? Boolean(rec.can_send) : canView,
          can_deactivate: rec.can_deactivate !== undefined ? Boolean(rec.can_deactivate) : canView,
          only_user: Boolean(rec.only_user),
        }
      }
    }
  } catch (err) {
    console.warn('Erro ao ler role_permissions detalhadas:', err)
  }

  // Aplica as proteções fixas por cargo/módulo (ex.: COMERCIAL não edita/exclui/desativa em Bancos e Unidades)
  const overrides = ROLE_ACTION_OVERRIDES[normRole]
  if (overrides) {
    for (const [modKey, rules] of Object.entries(overrides)) {
      if (result[modKey]) {
        result[modKey] = { ...result[modKey], ...rules }
      }
    }
  }

  roleDetailedMapCache.set(cacheKey, { at: Date.now(), value: result })
  return result
}

// Wrapper com deduplicação em voo (a função acima mantém o corpo original)
const _getRoleDetailedUncached = getRoleDetailedPermissionsMap
export async function getRoleDetailedPermissionsMapWithInflight(
  role: string,
): Promise<Record<string, RoleModulePermissionRules>> {
  const cacheKey = (role || '').toUpperCase()
  const cached = roleDetailedMapCache.get(cacheKey)
  if (cached && Date.now() - cached.at < ROLE_PERMISSIONS_CACHE_TTL_MS) {
    return cached.value
  }
  const inflight = roleDetailedMapInflight.get(cacheKey)
  if (inflight) return inflight
  const promise = _getRoleDetailedUncached(role).finally(() =>
    roleDetailedMapInflight.delete(cacheKey),
  )
  roleDetailedMapInflight.set(cacheKey, promise)
  return promise
}

/**
 * Salva a permissão de um módulo para um cargo no banco (PocketBase) com suporte a todas as regras
 */
export async function saveRolePermission(
  role: string,
  moduleKey: string,
  moduleName: string,
  canView: boolean,
  extraRules?: Partial<RoleModulePermissionRules>,
): Promise<void> {
  const normRole = role.toUpperCase()
  roleDetailedMapCache.delete(normRole)
  const payload: Record<string, any> = {
    role: normRole,
    module_key: moduleKey,
    module_name: moduleName,
    can_view: canView,
  }

  if (extraRules?.can_add !== undefined) payload.can_add = extraRules.can_add
  if (extraRules?.can_delete !== undefined) payload.can_delete = extraRules.can_delete
  if (extraRules?.can_edit !== undefined) payload.can_edit = extraRules.can_edit
  if (extraRules?.can_save !== undefined) payload.can_save = extraRules.can_save
  if (extraRules?.can_print !== undefined) payload.can_print = extraRules.can_print
  if (extraRules?.can_export !== undefined) payload.can_export = extraRules.can_export
  if (extraRules?.can_view_totals !== undefined)
    payload.can_view_totals = extraRules.can_view_totals
  if (extraRules?.can_send !== undefined) payload.can_send = extraRules.can_send
  if (extraRules?.can_deactivate !== undefined) payload.can_deactivate = extraRules.can_deactivate
  if (extraRules?.only_user !== undefined) payload.only_user = extraRules.only_user

  try {
    const existing = await pb.collection('role_permissions').getFullList<RolePermissionModel>({
      filter: `role = '${normRole}' && module_key = '${moduleKey}'`,
      limit: 1,
    })

    if (existing.length > 0) {
      await pb.collection('role_permissions').update(existing[0].id, payload)
    } else {
      await pb.collection('role_permissions').create(payload)
    }
  } catch (err) {
    console.error('Erro ao salvar permissão por cargo:', err)
    throw err
  }
}
