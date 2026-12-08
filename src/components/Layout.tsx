import { useState, useEffect, useRef } from 'react'
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { useTheme } from '@/hooks/use-theme'
import { useRealtime } from '@/hooks/use-realtime'
import { NotificationBell } from '@/components/NotificationBell'
import { UserCustomizationModal } from '@/components/UserCustomizationModal'
import { SuggestionsModal } from '@/components/SuggestionsModal'
import { RequestOvertimeModal, WorkShiftLunchWatcher } from '@/components/WorkShiftLunchWatcher'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import {
  LayoutDashboard,
  Users,
  Package,
  ArrowLeftRight,
  Search,
  LogOut,
  Menu,
  X,
  Building2,
  UserCheck,
  FolderTree,
  CreditCard,
  DollarSign,
  FileCheck2,
  FileText,
  Wrench,
  Tag,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  MessageSquareQuote,
  ShieldCheck,
  Settings,
  Sun,
  Moon,
  LifeBuoy,
  BookOpen,
  Users2,
  FileCode2,
  Lightbulb,
  Landmark,
  MessageSquare,
  Truck,
  Printer,
  Timer,
  KeyRound,
  UserCheck2,
  Calendar,
  CalendarCheck2,
  Target,
  Factory,
  Layers,
  HeartHandshake,
  Store,
  FileCheck,
  Clock,
  Database,
  ShoppingCart,
  BarChart3,
  Coins,
  Percent,
  FolderCog,
  Lock,
  Send,
  Bot,
  HeartPulse,
  ShieldAlert,
  Star,
  FolderInput,
} from 'lucide-react'
import pb from '@/lib/pocketbase/client'
import { isWebdeskAdminUser, isWebdeskTicketVisibleToUser } from '@/services/webdesk'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Folder as FolderIcon, Briefcase, KeyRound as KeyRoundIcon, Wallet } from 'lucide-react'
import {
  isUserAdmin,
  resolveUserPermissions,
  type ResolvedPermissions,
} from '@/services/menuPermissions'
import {
  resolveFirstAllowedSubroute,
  type ModuleWithSubroutes,
} from '@/services/smartModuleRedirect'
import { getUserCanonicalRole, getRolePermissionsMap } from '@/services/rolePermissions'
import { useDragReorder } from '@/hooks/useDragReorder'
import { DragGripHandle } from '@/components/DragGripHandle'
import { getUserPreference, setUserPreference } from '@/services/userPreferences'
import { usePendingBadges } from '@/hooks/use-pending-badges'
import { useIsMobile } from '@/hooks/use-mobile'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { APP_VERSION } from '@/version'
import { useAgentConfigPermission, useMessagingPermission } from '@/hooks/use-messaging-permission'

export interface SidebarItem {
  key: string
  name: string
  path: string
  icon: React.ComponentType<{ className?: string }>
  visible?: boolean
  end?: boolean
}

interface SidebarOrderPreference {
  main?: string[]
  crm?: string[]
  producao?: string[]
  fornecedores?: string[]
  financeiro?: string[]
  relatorios?: string[]
  sistema?: string[]
  comercial?: string[]
  senhas?: string[]
  financeiro_config?: string[]
}

const SIDEBAR_ORDER_PREF_KEY = 'sidebar_order'
const SIDEBAR_WIDTH_PREF_KEY = 'sidebar_width'
const SIDEBAR_WIDTH_MIN = 220
const SIDEBAR_WIDTH_MAX = 400
const SIDEBAR_WIDTH_DEFAULT = 260

export default function Layout() {
  const { user, signOut } = useAuth()
  const { mode, setMode } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [crmFolderOpen, setCrmFolderOpen] = useState(false)
  const [producaoFolderOpen, setProducaoFolderOpen] = useState(false)
  const [fornecedoresFolderOpen, setFornecedoresFolderOpen] = useState(false)
  const [financeiroFolderOpen, setFinanceiroFolderOpen] = useState(false)
  const [relatoriosFolderOpen, setRelatoriosFolderOpen] = useState(false)
  const [sistemaFolderOpen, setSistemaFolderOpen] = useState(false)
  const [comercialFolderOpen, setComercialFolderOpen] = useState(false)
  const [senhasFolderOpen, setSenhasFolderOpen] = useState(false)
  const [financeiroConfigFolderOpen, setFinanceiroConfigFolderOpen] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_WIDTH_DEFAULT)
  const [currentUserRole, setCurrentUserRole] = useState<string>('')
  const [userPermissions, setUserPermissions] = useState<ResolvedPermissions | null>(null)
  const [pendingWebdeskCount, setPendingWebdeskCount] = useState<number>(0)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [logoFailed, setLogoFailed] = useState(false)
  const [customizationModalOpen, setCustomizationModalOpen] = useState(false)
  const [suggestionsModalOpen, setSuggestionsModalOpen] = useState(false)
  const [overtimeModalOpen, setOvertimeModalOpen] = useState(false)
  // Regra de envio de mensagens (mesma fonte do envio em Bancos/Unidades e da rota /envios)
  const canSendMessages = useMessagingPermission()
  // CONFIG. AGENTE usa gate ESTRITO (só Comercial, Financeiro, Gerência e Administrador),
  // diferente do gate largo do hub /envios (que inclui Vendas/Faturamento/Cobrança/Contabilidade)
  const canAccessAgentConfig = useAgentConfigPermission()

  // Carrega dados da Minha Empresa (logo e nome) para exibir no topo da sidebar
  const fetchProfile = async () => {
    try {
      const p = await getCompanyProfile()
      setCompanyProfile(p)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    fetchProfile()
  }, [])

  useRealtime('company_profile', () => fetchProfile(), true)

  // Badge de chamados do Webdesk
  // [0.0.1128] Mesma regra de privacidade da tela: o badge só conta conversas
  // visíveis para o usuário logado (participant_users); administrador conta todas.
  const fetchBadge = async () => {
    try {
      const statusFilter = `(status = 'Aberto' || status = 'Em atendimento' || status = 'Aguardando solicitante')`
      const isAdminWebdesk = isWebdeskAdminUser(user as any)
      const list = await pb.collection('webdesk_tickets').getList(1, 500, {
        filter: statusFilter,
        fields: 'id,participant_users,created_by_user,assigned_user',
        requestKey: null,
      })
      const visibleCount = (list.items || []).filter((t) =>
        isWebdeskTicketVisibleToUser(t as any, user?.id, isAdminWebdesk),
      ).length
      setPendingWebdeskCount(visibleCount)
    } catch {
      /* intentionally ignored */
    }
  }

  useEffect(() => {
    fetchBadge()
    const timer = setInterval(fetchBadge, 30000)
    return () => {
      clearInterval(timer)
    }
  }, [user?.email, user?.name])

  // Realtime para badge refletir novas mensagens e chamados na hora
  useRealtime('webdesk_tickets', () => fetchBadge(), Boolean(user))
  useRealtime('webdesk_replies', () => fetchBadge(), Boolean(user))

  const handleSignOut = () => {
    signOut()
    navigate('/login')
  }

  const isAdmin = isUserAdmin(user)

  // Permissões por cargo carregadas do banco (role_permissions)
  const [rolePermissionsMap, setRolePermissionsMap] = useState<Record<string, boolean>>({})
  // [0.0.1104] Indica se a(s) cadeia(s) de permissão do menu já CONCLUÍRAM (ok ou erro).
  // Enquanto false, o menu usa apenas itens SEMPRE visíveis (painel/manual/busca) —
  // evita renderizar o menu "pela metade" (só os padrões) durante a carga.
  const [permissionsLoaded, setPermissionsLoaded] = useState(false)

  // Carrega permissões resolvidas por cargo e departamento do colaborador
  // [0.0.1104] Com Promise.all e fallback: o menu NÃO depende de uma cadeia
  // sequencial de consultas — se qualquer consulta falhar ou demorar, o estado
  // de erro NÃO apaga o menu; cada peça resolve no seu tempo.
  useEffect(() => {
    if (!isAdmin && user) {
      let active = true
      const roleTask = getUserCanonicalRole(user)
        .then(async (userRole) => {
          if (!active) return
          setCurrentUserRole(userRole)
          if (userRole !== 'ADMINISTRADOR') {
            const map = await getRolePermissionsMap(userRole)
            if (!active) return
            setRolePermissionsMap((prev) => ({ ...prev, ...map }))
          }
        })
        .catch((err) => {
          // Menu NÃO some por erro de permissão: cai no fallback por departamento
          console.warn('Layout: falha ao carregar matriz de cargo do menu:', err)
        })
      const permsTask = resolveUserPermissions(user)
        .then((res) => {
          if (active) setUserPermissions(res)
        })
        .catch((err) => {
          console.warn('Layout: falha ao carregar permissões resolvidas do menu:', err)
        })
      Promise.allSettled([roleTask, permsTask]).finally(() => {
        if (active) setPermissionsLoaded(true)
      })
      return () => {
        active = false
      }
    } else if (isAdmin) {
      setCurrentUserRole('ADMINISTRADOR')
      setPermissionsLoaded(true)
    }
  }, [isAdmin, user?.id, user?.email])

  const resolveMenuVisibleBase = (key: string) => {
    if (isAdmin) return true

    // O Painel Geral está sempre visível no menu lateral para todos os usuários autenticados.
    // O controle fino de seções exibidas é feito em PERMISSÕES > PAINEL GERAL.
    if (key === 'painel') {
      return true
    }

    // Checagem primária pela matriz de cargo
    if (rolePermissionsMap && Object.keys(rolePermissionsMap).length > 0) {
      if (rolePermissionsMap[key] !== undefined) {
        return Boolean(rolePermissionsMap[key])
      }
    }

    if (key === 'ponto_quiosque') {
      // Padrão do ponto: visível apenas para PRODUÇÃO e ADMINISTRADOR
      return false
    }

    if (!userPermissions) return false
    const mod = userPermissions.modules[key]
    if (!mod) return false
    return Boolean(mod.visible_in_sidebar)
  }

  // [0.0.1104] Fallback do menu enquanto a cadeia de permissões não termina:
  // itens SEMPRE visíveis (Painel/Busca/Manual + pastas com filhos liberados)
  // continuam; os demais aguardam a decisão real (ok ou erro) — o menu não
  // aparece "pela metade" nem some por erro silencioso.
  const menuStillLoading = !isAdmin && !permissionsLoaded
  const isMenuVisible = (key: string) => {
    if (menuStillLoading) {
      // Itens liberados por padrão independem da consulta
      if (
        key === 'painel' ||
        key === 'busca' ||
        key === 'manual_sistema' ||
        key === 'propostas' ||
        key === 'ordens_servico' ||
        key === 'clientes' ||
        key === 'webdesk' ||
        key === 'etiquetas' ||
        key === 'movimentacoes' ||
        key === 'itens' ||
        key === 'chapas_estoque' ||
        key === 'transportadoras'
      ) {
        return true
      }
      return false
    }
    return resolveMenuVisibleBase(key)
  }

  // Badges dinâmicos de solicitações pendentes (Compras, Manutenção, etc.)
  const pendingBadges = usePendingBadges({
    canViewCompras: isMenuVisible('compras'),
    canViewManutencao: isMenuVisible('manutencao'),
    // [0.0.819] Badge do item Sugestões & Ideias (notificações de sugestão não lidas)
    canViewSugestoes: isMenuVisible('sugestoes_ideias'),
  })

  // Subitens da pasta CRM (Leads e Atividades)
  const rawCrmSubItems: SidebarItem[] = [
    {
      key: 'crm_leads',
      name: 'Leads',
      path: '/crm/leads',
      icon: UserCheck2,
      visible: isMenuVisible('crm_leads') || isMenuVisible('crm'),
    },
    {
      key: 'crm_atividades',
      name: 'Atividades',
      path: '/crm/atividades',
      icon: CalendarCheck2,
      visible: isMenuVisible('crm_atividades') || isMenuVisible('crm'),
    },
    {
      key: 'crm_pos_venda',
      name: 'Pós-Venda',
      path: '/crm/pos-venda',
      icon: HeartHandshake,
      visible: isMenuVisible('crm_pos_venda') || isMenuVisible('crm'),
    },
  ].filter((item) => item.visible)

  // Subitens da pasta Produção (Unidades, Distribuição e Transferência de Materiais)
  const rawProducaoSubItems: SidebarItem[] = [
    {
      key: 'producao_unidades',
      name: 'Unidades',
      path: '/producao/unidades',
      icon: Factory,
      visible: isMenuVisible('producao_unidades'),
    },
    {
      key: 'producao_distribuicao',
      name: 'Distribuição',
      path: '/producao/distribuicao',
      icon: Layers,
      visible: isMenuVisible('producao_distribuicao') || isMenuVisible('producao'),
    },
    {
      key: 'transferencia_materiais',
      name: 'Transferência de Materiais',
      path: '/producao/transferencia',
      icon: ArrowLeftRight,
      visible: isMenuVisible('transferencia_materiais'),
    },
  ].filter((item) => item.visible)

  // Subitens da pasta Fornecedores (Cadastro)
  const rawFornecedoresSubItems: SidebarItem[] = [
    {
      key: 'fornecedores_cadastro',
      name: 'Cadastro',
      path: '/fornecedores',
      icon: FileCheck,
      visible: isMenuVisible('fornecedores'),
    },
  ].filter((item) => item.visible)

  // Subitens da pasta Financeiro base
  const rawFinanceiroSubItems: SidebarItem[] = [
    {
      key: 'financeiro_contas',
      name: 'Contas & Caixa',
      path: '/financeiro',
      icon: DollarSign,
      end: true,
      visible: isMenuVisible('financeiro'),
    },
    {
      key: 'financeiro_analise_credito',
      name: 'Análise de Crédito',
      path: '/financeiro/analise-credito',
      icon: CreditCard,
      visible: isMenuVisible('analise_credito'),
    },
    {
      key: 'financeiro_colaboradores',
      name: 'Colaboradores & RH',
      path: '/colaboradores',
      icon: UserCheck,
      visible: isMenuVisible('colaboradores'),
    },
  ].filter((item) => item.visible)

  // Subitens da pasta Relatórios (Propostas, Ordens de Serviço, Financeiro, Compras, Manutenção, Patrimônio)
  const rawRelatoriosSubItems: SidebarItem[] = [
    {
      key: 'relatorios_propostas',
      name: 'Propostas',
      path: '/relatorios/propostas',
      icon: FileText,
      visible: isMenuVisible('propostas'),
    },
    {
      key: 'relatorios_ordens_servico',
      name: 'Ordens de Serviço',
      path: '/relatorios/ordens-servico',
      icon: FileCheck2,
      visible: isMenuVisible('ordens_servico'),
    },
    {
      key: 'relatorios_financeiro',
      name: 'Financeiro',
      path: '/relatorios/financeiro',
      icon: DollarSign,
      visible: isMenuVisible('financeiro') && currentUserRole !== 'PRODUÇÃO',
    },
    {
      key: 'relatorios_compras',
      name: 'Compras',
      path: '/relatorios/compras',
      icon: ShoppingCart,
      visible: isMenuVisible('compras'),
    },
    {
      key: 'relatorios_manutencao',
      name: 'Manutenção',
      path: '/relatorios/manutencao',
      icon: Wrench,
      visible: isMenuVisible('manutencao'),
    },
    {
      key: 'relatorios_patrimonio',
      name: 'Patrimônio',
      path: '/relatorios/patrimonio',
      icon: Landmark,
      visible: isMenuVisible('patrimonio'),
    },
    {
      key: 'relatorios_avaliacao_atendimento',
      name: 'Avaliação por Atendimento',
      path: '/relatorios/avaliacao-atendimento',
      icon: Star,
      visible: isMenuVisible('relatorios'),
    },
    {
      // 0.0.1244: Relatório de Produção/Distribuição — visível para quem acessa a
      // tela de Distribuição (permissão da própria Distribuição OU do módulo Produção)
      key: 'relatorios_producao_distribuicao',
      name: 'Produção/Distribuição',
      path: '/relatorios/producao-distribuicao',
      icon: FolderInput,
      visible: isMenuVisible('producao_distribuicao') || isMenuVisible('producao'),
    },
  ].filter((item) => item.visible)

  // Navegação inteligente para pastas com subitens
  const handleSmartNavigate = async (module: ModuleWithSubroutes) => {
    const target = await resolveFirstAllowedSubroute(user, module)
    navigate(target)
  }

  // Itens principais (fora da pasta Sistema) — ordem padrão do menu lateral
  // (itens não citados pelo usuário — Transportadoras e Agenda — ficam ao final)
  const rawMainNavItems: (SidebarItem & { badge?: string | number; hasPending?: boolean })[] = [
    { key: 'painel', name: 'Painel', path: '/painel', icon: LayoutDashboard, visible: true },
    { key: 'busca', name: 'Busca', path: '/busca', icon: Search },
    {
      key: 'agenda',
      name: 'Agenda',
      path: '/agenda',
      icon: Calendar,
      visible: isMenuVisible('agenda'),
    },
    {
      key: 'webdesk',
      name: 'Webchat MRT',
      path: '/webdesk',
      icon: LifeBuoy,
      badge: pendingWebdeskCount > 0 ? pendingWebdeskCount : undefined,
    },
    { key: 'clientes', name: 'Clientes', path: '/clientes', icon: Users },
    { key: 'propostas', name: 'Propostas de Serviço', path: '/propostas', icon: FileText },
    { key: 'ordens_servico', name: 'Ordens de Serviço', path: '/ordens-servico', icon: FileCheck2 },
    { key: 'etiquetas', name: 'Etiquetas', path: '/etiquetas', icon: Printer },
    {
      key: 'crm',
      name: 'Crm',
      path: '/crm',
      icon: Target,
      visible:
        isMenuVisible('crm') ||
        isMenuVisible('crm_leads') ||
        isMenuVisible('crm_atividades') ||
        isMenuVisible('crm_pos_venda'),
    },
    {
      key: 'producao',
      name: 'Produção',
      path: '/producao',
      icon: Factory,
      visible:
        isMenuVisible('producao') ||
        isMenuVisible('producao_distribuicao') ||
        isMenuVisible('producao_unidades') ||
        isMenuVisible('transferencia_materiais'),
    },
    { key: 'movimentacoes', name: 'Movimentações', path: '/movimentacoes', icon: ArrowLeftRight },
    {
      key: 'manutencao',
      name: 'Controle de Manutenção',
      path: '/manutencao',
      icon: Wrench,
      visible: isMenuVisible('manutencao'),
      badge: pendingBadges.formatted.manutencao,
      hasPending: pendingBadges.manutencao > 0,
    },
    {
      key: 'ponto_quiosque',
      name: 'Ponto da Produção',
      path: '/ponto',
      icon: Clock,
      visible: isMenuVisible('ponto_quiosque'),
    },
    {
      key: 'fornecedores',
      name: 'Fornecedores',
      path: '/fornecedores',
      icon: Store,
      visible: isMenuVisible('fornecedores'),
    },
    { key: 'itens', name: 'Produtos e Serviços', path: '/itens', icon: Package },
    { key: 'chapas_estoque', name: 'Estoque de Chapas', path: '/estoque/chapas', icon: Layers },
    {
      key: 'compras',
      name: 'Compras',
      path: '/compras',
      icon: ShoppingCart,
      visible: isMenuVisible('compras'),
      badge: pendingBadges.formatted.compras,
      hasPending: pendingBadges.compras > 0,
    },
    { key: 'transportadoras', name: 'Transportadoras', path: '/transportadoras', icon: Truck },
    {
      key: 'envios',
      name: 'Envios',
      path: '/envios',
      icon: Send,
      visible: canSendMessages,
    },
    {
      key: 'config_agente',
      name: 'Config. Agente',
      path: '/config-agentes',
      icon: Bot,
      // Gate ESTRITO: apenas Comercial, Financeiro, Gerência e Administrador
      // (mesma regra do AgentConfigGate na rota — useAgentConfigPermission)
      visible: canAccessAgentConfig,
    },
    {
      key: 'saude_financeira',
      name: 'Saúde Financeira',
      path: '/saude-financeira',
      icon: HeartPulse,
      visible: isMenuVisible('saude_financeira'),
    },
    {
      key: 'financeiro',
      name: 'Financeiro',
      path: '/financeiro',
      icon: DollarSign,
      // Se tiver permissão em financeiro, analise_credito ou colaboradores, o menu pai Financeiro deve ser considerado
      visible:
        isMenuVisible('financeiro') ||
        isMenuVisible('analise_credito') ||
        isMenuVisible('colaboradores'),
    },
    {
      key: 'relatorios',
      name: 'Relatórios',
      path: '/relatorios',
      icon: BarChart3,
      // [0.0.797] Pasta agora também respeita a permissão RELATÓRIOS da matriz (/permissoes)
      visible: rawRelatoriosSubItems.length > 0 && isMenuVisible('relatorios'),
    },
    {
      key: 'patrimonio',
      name: 'Patrimônio',
      path: '/patrimonio',
      icon: Landmark,
      visible: isMenuVisible('patrimonio'),
    },
    {
      key: 'sugestoes_ideias',
      name: 'Sugestões e Ideias',
      path: '/sugestoes-ideias',
      icon: Lightbulb,
      visible: isMenuVisible('sugestoes_ideias'),
      // [0.0.819] Badge com o NÚMERO de notificações de sugestões não lidas
      // (ex.: as 2 ideias enviadas pelo comercial aparecem como "2")
      badge: pendingBadges.sugestoes > 0 ? pendingBadges.sugestoes : undefined,
      hasPending: pendingBadges.sugestoes > 0,
    },
    // MANUAL DO SISTEMA — ÚLTIMO item do menu principal (0.0.1038).
    // Visível para todos os autenticados: o conteúdo da página /manual é
    // filtrado internamente pelas permissões (departamento/colaborador estendido).
    {
      key: 'manual_sistema',
      name: 'Manual do Sistema',
      path: '/manual',
      icon: BookOpen,
      visible: true,
    },
  ].filter((item) => (item.visible !== undefined ? item.visible : isMenuVisible(item.key)))

  // Pasta Sistema (itens administrativos agrupados).
  // Itens movidos para novas pastas: Comercial (Tipo de Serviço/Status Comercial/Formas de
  // Pagamento/Etiquetas/Notas do Sistema), Senhas (Credenciais/Permissões/Zeragem) e
  // Financeiro > Configurações (Tipo de Categoria/Bancos).
  const rawSistemaNavItems: SidebarItem[] = [
    { key: 'departamentos', name: 'Departamentos', path: '/departamentos', icon: FolderTree },
    { key: 'grupos', name: 'Grupos', path: '/grupos', icon: Users2 },
    {
      key: 'condicao_faturamento',
      name: 'Condição de Faturamento',
      path: '/condicao-faturamento',
      icon: FileText,
    },
    {
      key: 'linhas_whatsapp',
      name: 'Linhas de WhatsApp',
      path: '/linhas-whatsapp',
      icon: MessageSquare,
    },
    { key: 'minha_empresa', name: 'Minha Empresa', path: '/minha-empresa', icon: Building2 },
    {
      key: 'alteracoes_sistema',
      name: 'Alterações do Sistema',
      path: '/alteracoes-sistema',
      icon: FileCode2,
    },
  ].filter(
    (item: SidebarItem) =>
      // Pasta SISTEMA: visível apenas para ADMINISTRADOR (0.0.804)
      isAdmin && (item.visible !== undefined ? item.visible : isMenuVisible(item.key)),
  )

  // Ordem personalizada salva pelo usuário no backend
  const [sidebarOrder, setSidebarOrder] = useState<SidebarOrderPreference>({})

  // Carrega preferência de ordem do menu salva no login/abertura
  useEffect(() => {
    let active = true
    getUserPreference<SidebarOrderPreference>(SIDEBAR_ORDER_PREF_KEY, {}).then((pref) => {
      if (active && pref && typeof pref === 'object') {
        const cleanedPref = { ...pref }
        if (cleanedPref.sistema && cleanedPref.sistema.includes('ponto_quiosque')) {
          cleanedPref.sistema = cleanedPref.sistema.filter((k) => k !== 'ponto_quiosque')
        }
        setSidebarOrder(cleanedPref)
      }
    })
    return () => {
      active = false
    }
  }, [user?.id])

  // Helper para ordenar array com base na lista de chaves salvas
  const applyCustomOrder = <T extends { key: string }>(items: T[], orderKeys?: string[]): T[] => {
    if (!orderKeys || orderKeys.length === 0) return items
    const map = new Map(items.map((it) => [it.key, it]))
    const ordered: T[] = []
    orderKeys.forEach((k) => {
      const it = map.get(k)
      if (it) {
        ordered.push(it)
        map.delete(k)
      }
    })
    items.forEach((it) => {
      if (map.has(it.key)) {
        ordered.push(it)
      }
    })
    return ordered
  }

  const mainNavItems = applyCustomOrder(rawMainNavItems, sidebarOrder.main)
  const crmSubItems = applyCustomOrder(rawCrmSubItems, sidebarOrder.crm)
  const producaoSubItems = applyCustomOrder(rawProducaoSubItems, sidebarOrder.producao)
  const fornecedoresSubItems = applyCustomOrder(rawFornecedoresSubItems, sidebarOrder.fornecedores)
  const financeiroSubItems = applyCustomOrder(rawFinanceiroSubItems, sidebarOrder.financeiro)
  const relatoriosSubItems = applyCustomOrder(rawRelatoriosSubItems, sidebarOrder.relatorios)
  const sistemaNavItems = applyCustomOrder(rawSistemaNavItems, sidebarOrder.sistema)

  // Pastas novas (Comercial, Senhas, Financeiro > Configurações) — itens saem da pasta Sistema
  const rawComercialSubItems: SidebarItem[] = [
    { key: 'tipos_producao', name: 'Tipo de Serviço', path: '/tipos-producao', icon: Wrench },
    { key: 'status_comercial', name: 'Status Comercial', path: '/status-comercial', icon: Tag },
    {
      key: 'formas_pagamento',
      name: 'Formas de Pagamento',
      path: '/formas-pagamento',
      icon: CreditCard,
    },
    { key: 'etiquetas', name: 'Etiquetas', path: '/etiquetas', icon: Printer },
    { key: 'dizeres', name: 'Notas do Sistema', path: '/dizeres', icon: MessageSquareQuote },
  ].filter(
    (item: SidebarItem) =>
      // Pasta COMERCIAL: visível apenas para ADMINISTRADOR (0.0.804)
      isAdmin && (item.visible !== undefined ? item.visible : isMenuVisible(item.key)),
  )

  const rawSenhasSubItems: SidebarItem[] = [
    {
      key: 'credenciais_colaboradores',
      name: 'Credenciais de Colaboradores',
      path: '/credenciais-colaboradores',
      icon: KeyRound,
    },
    {
      key: 'permissoes',
      name: 'Permissões',
      path: '/permissoes',
      icon: ShieldCheck,
      visible: isAdmin,
    },
    {
      key: 'zerar_dados',
      name: 'Zeragem de Dados',
      path: '/zerar-dados',
      icon: Database,
      visible: isAdmin,
    },
  ].filter(
    (item: SidebarItem) =>
      // Pasta SENHAS: visível apenas para ADMINISTRADOR (0.0.804)
      isAdmin && (item.visible !== undefined ? item.visible : isMenuVisible(item.key)),
  )

  const rawFinanceiroConfigSubItems: SidebarItem[] = [
    {
      key: 'cost_categories',
      name: 'Tipo de Categoria',
      path: '/sistema/tipo-categoria-custo',
      icon: Coins,
    },
    { key: 'bancos', name: 'Bancos', path: '/bancos', icon: Landmark },
    {
      key: 'taxa_juros',
      name: 'Taxa e Juros',
      path: '/financeiro/taxa-juros',
      icon: Percent,
    },
  ].filter(
    (item: SidebarItem) =>
      // Pasta FINANCEIRO (Configurações): visível apenas para ADMINISTRADOR (0.0.804)
      isAdmin && (item.visible !== undefined ? item.visible : isMenuVisible(item.key)),
  )

  const comercialSubItems = applyCustomOrder(rawComercialSubItems, sidebarOrder.comercial)
  const senhasSubItems = applyCustomOrder(rawSenhasSubItems, sidebarOrder.senhas)
  const financeiroConfigSubItems = applyCustomOrder(
    rawFinanceiroConfigSubItems,
    sidebarOrder.financeiro_config,
  )

  // Hooks de DnD nativo para cada nível de pastas e subitens
  const { getItemProps: getMainItemProps } = useDragReorder({
    getId: (item: (typeof rawMainNavItems)[number]) => item.key,
    items: mainNavItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, main: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getCrmItemProps } = useDragReorder({
    getId: (item: (typeof rawCrmSubItems)[number]) => item.key,
    items: crmSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, crm: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getProducaoItemProps } = useDragReorder({
    getId: (item: (typeof rawProducaoSubItems)[number]) => item.key,
    items: producaoSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, producao: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getFornecedoresItemProps } = useDragReorder({
    getId: (item: (typeof rawFornecedoresSubItems)[number]) => item.key,
    items: fornecedoresSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, fornecedores: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getFinanceiroItemProps } = useDragReorder({
    getId: (item: (typeof rawFinanceiroSubItems)[number]) => item.key,
    items: financeiroSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, financeiro: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getRelatoriosItemProps } = useDragReorder({
    getId: (item: (typeof rawRelatoriosSubItems)[number]) => item.key,
    items: relatoriosSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, relatorios: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getSistemaItemProps } = useDragReorder({
    getId: (item: (typeof rawSistemaNavItems)[number]) => item.key,
    items: sistemaNavItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, sistema: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getComercialItemProps } = useDragReorder({
    getId: (item: (typeof rawComercialSubItems)[number]) => item.key,
    items: comercialSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, comercial: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getSenhasItemProps } = useDragReorder({
    getId: (item: (typeof rawSenhasSubItems)[number]) => item.key,
    items: senhasSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, senhas: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  const { getItemProps: getFinanceiroConfigItemProps } = useDragReorder({
    getId: (item: (typeof rawFinanceiroConfigSubItems)[number]) => item.key,
    items: financeiroConfigSubItems,
    onReorder: (_newItems, newOrderIds) => {
      setSidebarOrder((prev) => {
        const next = { ...prev, financeiro_config: newOrderIds }
        setUserPreference(SIDEBAR_ORDER_PREF_KEY, next)
        return next
      })
    },
  })

  // ===== Largura ajustável da sidebar (persistida em user_preferences) =====
  const isMobileScreen = useIsMobile()
  const isResizingRef = useRef(false)

  useEffect(() => {
    if (!user?.id) return
    let active = true
    getUserPreference<number>(SIDEBAR_WIDTH_PREF_KEY, SIDEBAR_WIDTH_DEFAULT).then((w) => {
      if (active && typeof w === 'number' && w >= SIDEBAR_WIDTH_MIN && w <= SIDEBAR_WIDTH_MAX) {
        setSidebarWidth(w)
      }
    })
    return () => {
      active = false
    }
  }, [user?.id])

  useEffect(() => {
    if (isMobileScreen) return
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingRef.current) return
      e.preventDefault()
      const next = Math.min(SIDEBAR_WIDTH_MAX, Math.max(SIDEBAR_WIDTH_MIN, e.clientX))
      setSidebarWidth(next)
    }
    const handleMouseUp = () => {
      if (!isResizingRef.current) return
      isResizingRef.current = false
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      setSidebarWidth((finalWidth) => {
        setUserPreference(SIDEBAR_WIDTH_PREF_KEY, finalWidth)
        return finalWidth
      })
    }
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isMobileScreen])

  const handleResizeStart = (e: React.MouseEvent) => {
    if (isMobileScreen || isCompactMode) return
    e.preventDefault()
    isResizingRef.current = true
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
  }

  // Título dinâmico da página atual
  const getPageTitle = () => {
    const path = location.pathname
    if (path.startsWith('/relatorios/propostas')) return 'Relatório de Propostas'
    if (path.startsWith('/relatorios/ordens-servico')) return 'Relatório de Ordens de Serviço'
    if (path.startsWith('/relatorios/financeiro')) return 'Relatório Financeiro'
    if (path.startsWith('/relatorios/compras')) return 'Relatório de Compras'
    if (path.startsWith('/relatorios/manutencao')) return 'Relatório de Controle de Manutenção'
    if (path.startsWith('/relatorios/patrimonio')) return 'Relatório de Patrimônio'
    if (path.startsWith('/relatorios/avaliacao-atendimento'))
      return 'Relatório de Avaliação por Atendimento'
    if (path.startsWith('/relatorios/producao-distribuicao'))
      return 'Relatório de Produção/Distribuição'
    if (path.startsWith('/relatorios')) return 'Relatórios'
    if (path.startsWith('/painel')) return 'Painel Geral'
    if (path.startsWith('/crm/leads/novo')) return 'Novo Lead — Crm'
    if (path.startsWith('/crm/leads/')) return 'Ficha do Lead — Crm'
    if (path.startsWith('/crm/leads')) return 'Leads Comerciais — Crm'
    if (path.startsWith('/crm/atividades')) return 'Atividades & Interações — Crm'
    if (path.startsWith('/crm/pos-venda')) return 'Pós-Venda & Satisfação — Crm'
    if (path.startsWith('/crm')) return 'Módulo Crm'
    if (path.startsWith('/producao/unidades')) return 'UNIDADES DE PRODUÇÃO — MATRIZ & FILIAL'
    if (path.startsWith('/producao/distribuicao'))
      return 'DISTRIBUIÇÃO DE PRODUÇÃO — DEFINIDA PELA MATRIZ'
    if (path.startsWith('/producao/transferencia'))
      return 'TRANSFERÊNCIA DE MATERIAIS — MATRIZ & FILIAL'
    if (path.startsWith('/producao')) return 'MÓDULO PRODUÇÃO'
    if (path.startsWith('/fornecedores/novo')) return 'NOVO FORNECEDOR'
    if (path.startsWith('/fornecedores/')) return 'FICHA DO FORNECEDOR'
    if (path.startsWith('/fornecedores')) return 'FORNECEDORES'
    if (path.startsWith('/patrimonio')) return 'PATRIMÔNIO (CARROS, MÁQUINAS & IMÓVEIS)'
    if (path.startsWith('/manutencao')) return 'CONTROLE DE MANUTENÇÃO'
    if (path.startsWith('/compras')) return 'COMPRAS'
    if (path.startsWith('/clientes/novo')) return 'Novo Cliente'
    if (path.startsWith('/clientes/')) return 'Editar Cliente'
    if (path.startsWith('/clientes')) return 'Cadastro de Clientes'
    if (path.startsWith('/saude-financeira')) return 'SAÚDE FINANCEIRA'
    if (path.startsWith('/financeiro/analise-credito')) return 'Análise de Crédito — Financeiro'
    if (path.startsWith('/financeiro')) return 'Módulo Financeiro'
    if (path.startsWith('/ordens-servico/novo')) return 'Nova Ordem de Serviço'
    if (path.startsWith('/ordens-servico/')) return 'Ordem de Serviço (OS)'
    if (path.startsWith('/ordens-servico')) return 'Ordens de Serviço (OS)'
    if (
      path.startsWith('/propostas/nova') ||
      path.startsWith('/propostas/novo') ||
      (path.startsWith('/propostas/') && path !== '/propostas')
    )
      return 'Cadastro de proposta'
    if (path.startsWith('/propostas')) return 'Proposta de serviço'
    if (path.startsWith('/tipos-producao')) return 'Tipos de Serviço'
    if (path.startsWith('/status-comercial')) return 'Status Comercial'
    if (path.startsWith('/credenciais-colaboradores')) return 'CREDENCIAIS DE COLABORADORES'
    if (path.startsWith('/colaboradores') || path.startsWith('/vendedores'))
      return 'GESTÃO DE COLABORADORES & RH'
    if (path.startsWith('/departamentos')) return 'Cadastro de Departamentos'
    if (path.startsWith('/formas-pagamento')) return 'Cadastro de Formas de Pagamento'
    if (path.startsWith('/bancos')) return 'Cadastro de Bancos'
    if (path.startsWith('/linhas-whatsapp')) return 'Linhas de WhatsApp'
    if (path.startsWith('/itens/novo')) return 'Novo Produto/Serviço'
    if (path.startsWith('/itens/')) return 'Editar Produto/Serviço'
    if (path.startsWith('/itens')) return 'Cadastro de Produtos e Serviços'
    if (path.startsWith('/etiquetas')) return 'Editor & Impressora de Etiquetas'
    if (path.startsWith('/movimentacoes/novo')) return 'Nova Movimentação'
    if (path.startsWith('/movimentacoes/')) return 'Detalhe da Movimentação'
    if (path.startsWith('/movimentacoes')) return 'Movimentações de Estoque & Atendimento'
    if (path.startsWith('/busca')) return 'Busca & Filtros Globais'
    if (path.startsWith('/minha-empresa')) return 'Minha Empresa'
    if (path.startsWith('/dizeres')) return 'Notas do Sistema'
    if (path.startsWith('/grupos')) return 'Grupos de Colaboradores'
    if (path.startsWith('/agenda')) return 'AGENDA CORPORATIVA'
    if (path.startsWith('/webdesk')) return 'Webchat MRT — Central de Chamadas Internas'
    if (path.startsWith('/alteracoes-sistema')) return 'Alterações do Sistema — Demandas'
    if (path.startsWith('/sugestoes-ideias')) return 'Sugestões e Ideias — Painel da Administração'
    if (path.startsWith('/permissoes')) return 'Permissões de Acesso'
    if (path.startsWith('/zerar-dados')) return 'ZONA DE ZERAGEM DE DADOS'
    return 'MRT Busmar'
  }

  const { layoutStyle } = useTheme()
  const isTopNav = layoutStyle === 'top-navigation'

  // Estado de recolhimento da sidebar desktop persistido no localStorage
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mrt_busmar_sidebar_collapsed')
      if (saved !== null) {
        return saved === 'true'
      }
    } catch {
      /* ignore */
    }
    return layoutStyle === 'sidebar-compact'
  })

  // Estado de expansão temporária por hover quando a sidebar está recolhida
  const [isSidebarHovered, setIsSidebarHovered] = useState(false)

  // Salva no localStorage quando o usuário alternar recolher/expandir
  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('mrt_busmar_sidebar_collapsed', String(next))
      } catch {
        /* ignore */
      }
      return next
    })
    // Ao clicar para alternar, cancela hover temporário para evitar inconsistência
    setIsSidebarHovered(false)
  }

  // A sidebar está no modo recolhido (ícones) se estiver configurada para compact ou collapsed pelo usuário
  const isCompactMode = isSidebarCollapsed || layoutStyle === 'sidebar-compact'

  // Visualmente expandida (exibe rótulos, logo completo, etc) se não estiver recolhida OU se estiver em hover temporário
  const isVisuallyExpanded = !isCompactMode || isSidebarHovered

  // Se estiver recolhida e com hover ativo, ela flutua sobre o layout como overlay (com sombra profunda sem empurrar o layout)
  const isFloatingHover = isCompactMode && isSidebarHovered

  // Handlers para hover da sidebar recolhida
  const handleSidebarMouseEnter = () => {
    if (isCompactMode) {
      setIsSidebarHovered(true)
    }
  }

  const handleSidebarMouseLeave = () => {
    if (isCompactMode) {
      setIsSidebarHovered(false)
    }
  }

  // Largura visual da sidebar no desktop (dinâmica quando expandida)
  const currentSidebarWidth = isVisuallyExpanded ? sidebarWidth : 72

  // Padding do conteúdo principal (NÃO empurra layout quando em hover flutuante!)
  // Quando isCompactMode for true, o conteúdo sempre fica recuado a 72px no desktop, mantendo o layout fixo
  const contentPaddingLeft = isTopNav ? 0 : isCompactMode ? 72 : sidebarWidth

  // Rótulo direto sem tooltip flutuante no menu lateral conforme pedido do usuário
  const renderWithTooltip = (_label: string, children: React.ReactNode) => {
    return <>{children}</>
  }

  // Classes de texto e fundo para subitens de pastas (visibilidade permanente e contraste claro)
  const getSubItemLinkClass = (isActive: boolean) =>
    `flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
      isActive
        ? 'bg-[#2070A0] text-white font-semibold shadow-2xs'
        : 'text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
    }`

  return (
    <TooltipProvider delayDuration={150}>
      <div
        data-layout-style={layoutStyle}
        className={`min-h-screen flex flex-col ${
          isTopNav ? 'mrt-layout-top' : 'md:flex-row'
        } bg-[#F2F7FA] dark:bg-[#111A24] text-[#1B2A38] dark:text-[#E1EAF2]`}
        style={{ backgroundColor: 'var(--mrt-custom-bg, #F2F7FA)' }}
      >
        {/* Overlay Mobile */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        {/* Sidebar Desktop & Drawer Mobile */}
        <aside
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
          style={{
            width: isMobileScreen ? undefined : `${currentSidebarWidth}px`,
          }}
          className={`print-hide fixed top-0 bottom-0 left-0 z-50 bg-white dark:bg-[#141E2B] border-r border-[#D6E3EE] dark:border-[#203144] flex flex-col justify-between transition-[width,transform] duration-200 ease-in-out md:translate-x-0 overflow-x-hidden select-none ${
            isFloatingHover
              ? 'shadow-[8px_0_30px_rgba(0,0,0,0.18)] dark:shadow-[8px_0_30px_rgba(0,0,0,0.65)] ring-1 ring-black/5 dark:ring-white/10'
              : ''
          } ${isTopNav ? 'hidden md:hidden' : ''} ${
            mobileMenuOpen ? '!flex translate-x-0 shadow-2xl !w-[260px]' : '-translate-x-full'
          }`}
        >
          {/* Conteúdo do menu (desktop + drawer mobile): as 4 pastas finais (Comercial,
              Senhas, Financeiro > Configurações e Sistema) são admin-only e seus
              blocos inteiros desaparecem para qualquer outro cargo (0.0.804) */}
          {isMobileScreen && !isAdmin && (
            <div className="px-3 pt-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wide bg-[#FDF0EE] dark:bg-[#2F1F1D] text-[#C76A5A] dark:text-[#E57373] border border-[#F2D9D3] dark:border-[#4A2F2A] transition-colors"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>ÁREAS ADMINISTRATIVAS RESTRITAS</span>
              </button>
            </div>
          )}
          <div className="flex flex-col flex-1 overflow-y-auto overflow-x-hidden">
            {/* Logo & Marca + Botão de recolher/expandir (Desktop) */}
            <div
              className={`${
                !isVisuallyExpanded ? 'p-2 flex-col gap-1.5' : 'px-4 py-5 flex-row'
              } border-b border-[#D6E3EE] dark:border-[#203144] relative flex items-center justify-between min-h-[76px] transition-all overflow-hidden`}
            >
              <Link
                to="/painel"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center ${!isVisuallyExpanded ? 'justify-center w-full' : 'justify-start min-w-0 flex-1'} group`}
                title="MRT Busmar - Ir para o Painel"
              >
                {(() => {
                  const logoUrl = getCompanyLogoUrl(companyProfile)
                  if (logoUrl && !logoFailed) {
                    return (
                      <div
                        className={`flex items-center justify-center bg-white rounded-xl p-1 shadow-2xs ${
                          !isVisuallyExpanded ? 'w-[52px] h-11' : 'max-w-[180px] h-14'
                        }`}
                      >
                        <img
                          src={logoUrl}
                          alt={companyProfile?.legal_name || 'Logo MRT Busmar'}
                          onError={() => setLogoFailed(true)}
                          className={`w-auto ${
                            !isVisuallyExpanded ? 'max-h-9 max-w-[46px]' : 'max-h-12 max-w-full'
                          } h-auto object-contain bg-white transition-transform group-hover:scale-105`}
                        />
                      </div>
                    )
                  }
                  return (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`${
                          !isVisuallyExpanded
                            ? 'h-10 w-10 text-base rounded-xl'
                            : 'h-12 w-12 text-xl rounded-xl'
                        } bg-[#2070A0] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(32,112,160,0.3)] border-2 border-[#2070A0] group-hover:bg-[#1B5E86] group-hover:scale-105 transition-all shrink-0`}
                      >
                        <span className="font-serif italic font-bold tracking-tight">MB</span>
                      </div>
                      {isVisuallyExpanded && (
                        <div className="flex flex-col min-w-0">
                          <span className="font-serif italic font-bold text-sm text-[#1B2A38] dark:text-[#E1EAF2] truncate">
                            {companyProfile?.legal_name || 'MRT Busmar'}
                          </span>
                          <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] truncate">
                            Corte e Dobra
                          </span>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </Link>

              {/* Botão de recolher/expandir a sidebar no desktop (ícone Chevron contido e centralizado) */}
              <div
                className={`hidden md:flex items-center shrink-0 ${
                  !isVisuallyExpanded ? 'w-full justify-center mt-1' : 'ml-1'
                }`}
              >
                <button
                  type="button"
                  onClick={toggleSidebarCollapse}
                  className="p-1.5 rounded-lg text-[#5A6D80] dark:text-[#8EABC0] hover:text-[#1B2A38] dark:hover:text-[#E1EAF2] hover:bg-[#D6E3EE]/60 dark:hover:bg-[#1B2838] transition-colors"
                  title={
                    isCompactMode
                      ? 'Fixar sidebar expandida'
                      : 'Recolher sidebar (ícones compactos)'
                  }
                  aria-label={isCompactMode ? 'Expandir barra lateral' : 'Recolher barra lateral'}
                >
                  {isCompactMode ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronLeft className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Botão fechar drawer no mobile */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#5A6D80] dark:text-[#8EABC0] hover:text-[#1B2A38] dark:hover:text-[#E1EAF2] md:hidden"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Links de Navegação */}
            <nav
              className={`${!isVisuallyExpanded ? 'p-2' : 'p-4'} space-y-1.5 flex-1 transition-all`}
            >
              {isVisuallyExpanded && (
                <div className="px-3 py-2 text-[10px] font-semibold text-[#5A6D80] dark:text-[#8EABC0] tracking-wider">
                  Navegação Principal
                </div>
              )}

              {/* Menus Principais com reordenação arrastável */}
              {mainNavItems.map((item) => {
                const Icon = item.icon
                const dndProps = getMainItemProps(item.key)
                const isItemOver = dndProps['data-drag-over'] === 'true'
                const itemDropPos = dndProps['data-drop-position']
                const isItemDragging = dndProps['data-dragging'] === 'true'

                // Estilo indicador visual de inserção acima ou abaixo
                const dropIndicatorClass = isItemOver
                  ? itemDropPos === 'before'
                    ? 'border-t-2 border-[#2070A0]'
                    : 'border-b-2 border-[#2070A0]'
                  : ''

                // Se o item for CRM, renderizamos como pasta expansível contendo LEADS e ATIVIDADES
                if (item.key === 'crm') {
                  const isCrmActive = location.pathname.startsWith('/crm')
                  return (
                    <div
                      key="crm-group"
                      {...dndProps}
                      className={`space-y-1 group transition-all ${dropIndicatorClass} ${
                        isItemDragging ? 'opacity-40' : ''
                      }`}
                    >
                      {renderWithTooltip(
                        'Crm',
                        <div
                          className={`flex items-center ${
                            !isVisuallyExpanded
                              ? 'justify-center p-2.5'
                              : 'justify-between px-3.5 py-2'
                          } rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                            isCrmActive
                              ? 'bg-[#2070A0] text-white shadow-[0_4px_12px_rgba(32,112,160,0.2)] font-semibold'
                              : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                          }`}
                          onClick={() => {
                            if (!isVisuallyExpanded) {
                              handleSmartNavigate('crm')
                              setMobileMenuOpen(false)
                            } else {
                              setCrmFolderOpen(!crmFolderOpen)
                            }
                          }}
                        >
                          <div
                            className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2.5'}`}
                          >
                            {isVisuallyExpanded && (
                              <DragGripHandle title="Arrastar para reordenar menu" />
                            )}
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className={!isVisuallyExpanded ? 'hidden' : ''}>Crm</span>
                          </div>
                          {isVisuallyExpanded && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setCrmFolderOpen(!crmFolderOpen)
                                }}
                                className="p-0.5 rounded hover:bg-black/10 transition-colors"
                              >
                                {crmFolderOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>,
                      )}

                      {/* Subitens / Pasta CRM com reordenação arrastável interna */}
                      {isVisuallyExpanded && crmFolderOpen && (
                        <div className="pl-3 pr-1 py-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-4">
                          {crmSubItems.map((subItem) => {
                            const SubIcon = subItem.icon
                            const subDndProps = getCrmItemProps(subItem.key)
                            const isSubOver = subDndProps['data-drag-over'] === 'true'
                            const subDropPos = subDndProps['data-drop-position']
                            const isSubDragging = subDndProps['data-dragging'] === 'true'
                            const subDropClass = isSubOver
                              ? subDropPos === 'before'
                                ? 'border-t-2 border-[#2070A0]'
                                : 'border-b-2 border-[#2070A0]'
                              : ''

                            return (
                              <div
                                key={subItem.key}
                                {...subDndProps}
                                className={`group/sub transition-all ${subDropClass} ${
                                  isSubDragging ? 'opacity-40' : ''
                                }`}
                              >
                                <NavLink
                                  to={subItem.path}
                                  onClick={() => {
                                    setMobileMenuOpen(false)
                                    setCrmFolderOpen(false)
                                  }}
                                  className={({ isActive }) => getSubItemLinkClass(isActive)}
                                >
                                  <div className="flex items-center gap-2 min-w-0 truncate">
                                    <DragGripHandle
                                      className="opacity-0 group-hover/sub:opacity-80"
                                      title="Arrastar para reordenar"
                                    />
                                    <SubIcon className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{subItem.name}</span>
                                  </div>
                                </NavLink>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                // Se o item for Produção, renderizamos como pasta expansível contendo UNIDADES e DISTRIBUIÇÃO
                if (item.key === 'producao') {
                  const isProducaoActive = location.pathname.startsWith('/producao')
                  return (
                    <div
                      key="producao-group"
                      {...dndProps}
                      className={`space-y-1 group transition-all ${dropIndicatorClass} ${
                        isItemDragging ? 'opacity-40' : ''
                      }`}
                    >
                      {renderWithTooltip(
                        'Produção',
                        <div
                          className={`flex items-center ${
                            !isVisuallyExpanded
                              ? 'justify-center p-2.5'
                              : 'justify-between px-3.5 py-2'
                          } rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                            isProducaoActive
                              ? 'bg-[#2070A0] text-white shadow-[0_4px_12px_rgba(32,112,160,0.2)] font-semibold'
                              : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                          }`}
                          onClick={() => {
                            if (!isVisuallyExpanded) {
                              handleSmartNavigate('producao')
                              setMobileMenuOpen(false)
                            } else {
                              setProducaoFolderOpen(!producaoFolderOpen)
                            }
                          }}
                        >
                          <div
                            className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2.5'}`}
                          >
                            {isVisuallyExpanded && (
                              <DragGripHandle title="Arrastar para reordenar menu" />
                            )}
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className={!isVisuallyExpanded ? 'hidden' : ''}>Produção</span>
                          </div>
                          {isVisuallyExpanded && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setProducaoFolderOpen(!producaoFolderOpen)
                                }}
                                className="p-0.5 rounded hover:bg-black/10 transition-colors"
                              >
                                {producaoFolderOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>,
                      )}

                      {/* Subitens / Pasta Produção com reordenação arrastável interna */}
                      {isVisuallyExpanded && producaoFolderOpen && (
                        <div className="pl-3 pr-1 py-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-4">
                          {producaoSubItems.map((subItem) => {
                            const SubIcon = subItem.icon
                            const subDndProps = getProducaoItemProps(subItem.key)
                            const isSubOver = subDndProps['data-drag-over'] === 'true'
                            const subDropPos = subDndProps['data-drop-position']
                            const isSubDragging = subDndProps['data-dragging'] === 'true'
                            const subDropClass = isSubOver
                              ? subDropPos === 'before'
                                ? 'border-t-2 border-[#2070A0]'
                                : 'border-b-2 border-[#2070A0]'
                              : ''

                            return (
                              <div
                                key={subItem.key}
                                {...subDndProps}
                                className={`group/sub transition-all ${subDropClass} ${
                                  isSubDragging ? 'opacity-40' : ''
                                }`}
                              >
                                <NavLink
                                  to={subItem.path}
                                  onClick={() => {
                                    setMobileMenuOpen(false)
                                    setProducaoFolderOpen(false)
                                  }}
                                  className={({ isActive }) => getSubItemLinkClass(isActive)}
                                >
                                  <div className="flex items-center gap-2 min-w-0 truncate">
                                    <DragGripHandle
                                      className="opacity-0 group-hover/sub:opacity-80"
                                      title="Arrastar para reordenar"
                                    />
                                    <SubIcon className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{subItem.name}</span>
                                  </div>
                                </NavLink>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                // Se o item for Fornecedores, renderizamos como pasta expansível (mesmo padrão do CRM e Produção)
                if (item.key === 'fornecedores') {
                  const isFornecedoresActive = location.pathname.startsWith('/fornecedores')
                  return (
                    <div
                      key="fornecedores-group"
                      {...dndProps}
                      className={`space-y-1 group transition-all ${dropIndicatorClass} ${
                        isItemDragging ? 'opacity-40' : ''
                      }`}
                    >
                      {renderWithTooltip(
                        'Fornecedores',
                        <div
                          className={`flex items-center ${
                            !isVisuallyExpanded
                              ? 'justify-center p-2.5'
                              : 'justify-between px-3.5 py-2'
                          } rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                            isFornecedoresActive
                              ? 'bg-[#2070A0] text-white shadow-[0_4px_12px_rgba(32,112,160,0.2)] font-semibold'
                              : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                          }`}
                          onClick={() => {
                            if (!isVisuallyExpanded) {
                              navigate('/fornecedores')
                              setMobileMenuOpen(false)
                            } else {
                              setFornecedoresFolderOpen(!fornecedoresFolderOpen)
                            }
                          }}
                        >
                          <div
                            className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2.5'}`}
                          >
                            {isVisuallyExpanded && (
                              <DragGripHandle title="Arrastar para reordenar menu" />
                            )}
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className={!isVisuallyExpanded ? 'hidden' : ''}>
                              Fornecedores
                            </span>
                          </div>
                          {isVisuallyExpanded && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setFornecedoresFolderOpen(!fornecedoresFolderOpen)
                                }}
                                className="p-0.5 rounded hover:bg-black/10 transition-colors"
                              >
                                {fornecedoresFolderOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>,
                      )}

                      {/* Subitens / Pasta Fornecedores com reordenação arrastável interna */}
                      {isVisuallyExpanded && fornecedoresFolderOpen && (
                        <div className="pl-3 pr-1 py-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-4">
                          {fornecedoresSubItems.map((subItem) => {
                            const SubIcon = subItem.icon
                            const subDndProps = getFornecedoresItemProps(subItem.key)
                            const isSubOver = subDndProps['data-drag-over'] === 'true'
                            const subDropPos = subDndProps['data-drop-position']
                            const isSubDragging = subDndProps['data-dragging'] === 'true'
                            const subDropClass = isSubOver
                              ? subDropPos === 'before'
                                ? 'border-t-2 border-[#2070A0]'
                                : 'border-b-2 border-[#2070A0]'
                              : ''

                            return (
                              <div
                                key={subItem.key}
                                {...subDndProps}
                                className={`group/sub transition-all ${subDropClass} ${
                                  isSubDragging ? 'opacity-40' : ''
                                }`}
                              >
                                <NavLink
                                  to={subItem.path}
                                  onClick={() => {
                                    setMobileMenuOpen(false)
                                    setFornecedoresFolderOpen(false)
                                  }}
                                  className={({ isActive }) => getSubItemLinkClass(isActive)}
                                >
                                  <div className="flex items-center gap-2 min-w-0 truncate">
                                    <DragGripHandle
                                      className="opacity-0 group-hover/sub:opacity-80"
                                      title="Arrastar para reordenar"
                                    />
                                    <SubIcon className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{subItem.name}</span>
                                  </div>
                                </NavLink>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                // Se o item for Financeiro, renderizamos como pasta expansível contendo Geral e Análise de Crédito
                if (item.key === 'financeiro') {
                  const isFinanceiroActive = location.pathname.startsWith('/financeiro')
                  return (
                    <div
                      key="financeiro-group"
                      {...dndProps}
                      className={`space-y-1 group transition-all ${dropIndicatorClass} ${
                        isItemDragging ? 'opacity-40' : ''
                      }`}
                    >
                      {renderWithTooltip(
                        'Módulo Financeiro',
                        <div
                          className={`flex items-center ${
                            !isVisuallyExpanded
                              ? 'justify-center p-2.5'
                              : 'justify-between px-3.5 py-2'
                          } rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                            isFinanceiroActive
                              ? 'bg-[#2070A0] text-white shadow-[0_4px_12px_rgba(32,112,160,0.2)] font-semibold'
                              : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                          }`}
                          onClick={() => {
                            if (!isVisuallyExpanded) {
                              handleSmartNavigate('financeiro')
                              setMobileMenuOpen(false)
                            } else {
                              setFinanceiroFolderOpen(!financeiroFolderOpen)
                            }
                          }}
                        >
                          <div
                            className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2.5'}`}
                          >
                            {isVisuallyExpanded && (
                              <DragGripHandle title="Arrastar para reordenar menu" />
                            )}
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className={!isVisuallyExpanded ? 'hidden' : ''}>Financeiro</span>
                          </div>
                          {isVisuallyExpanded && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setFinanceiroFolderOpen(!financeiroFolderOpen)
                                }}
                                className="p-0.5 rounded hover:bg-black/10 transition-colors"
                              >
                                {financeiroFolderOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>,
                      )}

                      {/* Subitens / Pasta Financeiro com reordenação arrastável interna */}
                      {isVisuallyExpanded && financeiroFolderOpen && (
                        <div className="pl-3 pr-1 py-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-4">
                          {financeiroSubItems.map((subItem) => {
                            const SubIcon = subItem.icon
                            const subDndProps = getFinanceiroItemProps(subItem.key)
                            const isSubOver = subDndProps['data-drag-over'] === 'true'
                            const subDropPos = subDndProps['data-drop-position']
                            const isSubDragging = subDndProps['data-dragging'] === 'true'
                            const subDropClass = isSubOver
                              ? subDropPos === 'before'
                                ? 'border-t-2 border-[#2070A0]'
                                : 'border-b-2 border-[#2070A0]'
                              : ''

                            return (
                              <div
                                key={subItem.key}
                                {...subDndProps}
                                className={`group/sub transition-all ${subDropClass} ${
                                  isSubDragging ? 'opacity-40' : ''
                                }`}
                              >
                                <NavLink
                                  to={subItem.path}
                                  end={subItem.end}
                                  onClick={() => {
                                    setMobileMenuOpen(false)
                                    setFinanceiroFolderOpen(false)
                                  }}
                                  className={({ isActive }) => getSubItemLinkClass(isActive)}
                                >
                                  <div className="flex items-center gap-2 min-w-0 truncate">
                                    <DragGripHandle
                                      className="opacity-0 group-hover/sub:opacity-80"
                                      title="Arrastar para reordenar"
                                    />
                                    <SubIcon className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{subItem.name}</span>
                                  </div>
                                </NavLink>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                // Se o item for Relatórios, renderizamos como pasta expansível
                if (item.key === 'relatorios') {
                  const isRelatoriosActive = location.pathname.startsWith('/relatorios')
                  return (
                    <div
                      key="relatorios-group"
                      {...dndProps}
                      className={`space-y-1 group transition-all ${dropIndicatorClass} ${
                        isItemDragging ? 'opacity-40' : ''
                      }`}
                    >
                      {renderWithTooltip(
                        'Relatórios',
                        <div
                          className={`flex items-center ${
                            !isVisuallyExpanded
                              ? 'justify-center p-2.5'
                              : 'justify-between px-3.5 py-2'
                          } rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                            isRelatoriosActive
                              ? 'bg-[#2070A0] text-white shadow-[0_4px_12px_rgba(32,112,160,0.2)] font-semibold'
                              : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                          }`}
                          onClick={() => {
                            if (!isVisuallyExpanded) {
                              handleSmartNavigate('relatorios')
                              setMobileMenuOpen(false)
                            } else {
                              setRelatoriosFolderOpen(!relatoriosFolderOpen)
                            }
                          }}
                        >
                          <div
                            className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2.5'}`}
                          >
                            {isVisuallyExpanded && (
                              <DragGripHandle title="Arrastar para reordenar menu" />
                            )}
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className={!isVisuallyExpanded ? 'hidden' : ''}>Relatórios</span>
                          </div>
                          {isVisuallyExpanded && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setRelatoriosFolderOpen(!relatoriosFolderOpen)
                                }}
                                className="p-0.5 rounded hover:bg-black/10 transition-colors"
                                aria-label="Alternar pasta de relatórios"
                              >
                                {relatoriosFolderOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 opacity-80" />
                                )}
                              </button>
                            </div>
                          )}
                        </div>,
                      )}

                      {/* Subitens / Pasta Relatórios com reordenação arrastável interna */}
                      {isVisuallyExpanded && relatoriosFolderOpen && (
                        <div className="pl-3 pr-1 py-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-4">
                          {relatoriosSubItems.map((subItem) => {
                            const SubIcon = subItem.icon
                            const subDndProps = getRelatoriosItemProps(subItem.key)
                            const isSubOver = subDndProps['data-drag-over'] === 'true'
                            const subDropPos = subDndProps['data-drop-position']
                            const isSubDragging = subDndProps['data-dragging'] === 'true'
                            const subDropClass = isSubOver
                              ? subDropPos === 'before'
                                ? 'border-t-2 border-[#2070A0]'
                                : 'border-b-2 border-[#2070A0]'
                              : ''

                            return (
                              <div
                                key={subItem.key}
                                {...subDndProps}
                                className={`group/sub transition-all ${subDropClass} ${
                                  isSubDragging ? 'opacity-40' : ''
                                }`}
                              >
                                <NavLink
                                  to={subItem.path}
                                  onClick={() => {
                                    setMobileMenuOpen(false)
                                    setRelatoriosFolderOpen(false)
                                  }}
                                  className={({ isActive }) => getSubItemLinkClass(isActive)}
                                >
                                  <div className="flex items-center gap-2 min-w-0 truncate">
                                    <DragGripHandle
                                      className="opacity-0 group-hover/sub:opacity-80"
                                      title="Arrastar para reordenar"
                                    />
                                    <SubIcon className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">{subItem.name}</span>
                                  </div>
                                </NavLink>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                const navLink = (
                  <div
                    key={item.key}
                    {...dndProps}
                    className={`group transition-all ${dropIndicatorClass} ${
                      isItemDragging ? 'opacity-40' : ''
                    }`}
                  >
                    <NavLink
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center ${
                          !isVisuallyExpanded
                            ? 'justify-center p-2.5 relative'
                            : 'justify-between px-3.5 py-2'
                        } rounded-xl text-xs sm:text-sm font-medium transition-all ${
                          isActive
                            ? 'bg-[#2070A0] text-white shadow-[0_4px_12px_rgba(32,112,160,0.2)] font-semibold'
                            : item.hasPending
                              ? 'text-[#1B2A38] dark:text-[#E1EAF2] bg-amber-50/60 dark:bg-amber-950/20 hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8] border border-amber-200/50 dark:border-amber-900/30'
                              : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                        }`
                      }
                    >
                      <div
                        className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2.5'}`}
                      >
                        {isVisuallyExpanded && (
                          <DragGripHandle title="Arrastar para reordenar menu" />
                        )}
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            item.hasPending ? 'text-amber-600 dark:text-amber-400' : ''
                          }`}
                        />
                        <span className={!isVisuallyExpanded ? 'hidden' : ''}>{item.name}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span
                          className={`${
                            !isVisuallyExpanded
                              ? 'absolute -top-1 -right-1 px-1.5 py-0.5 min-w-[18px] h-[18px] text-[10px]'
                              : 'px-2 py-0.5 min-w-[20px] text-[11px]'
                          } rounded-full font-bold bg-[#C76A5A] text-white flex items-center justify-center shadow-xs animate-in fade-in zoom-in-75 duration-200`}
                          title={`${item.badge} pendência(s)`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  </div>
                )

                return renderWithTooltip(item.name, navLink)
              })}

              {/* PASTA COMERCIAL (Tipo de Serviço, Status Comercial, Formas de Pagamento, Etiquetas, Notas do Sistema) */}
              {comercialSubItems.length > 0 && (
                <div className="pt-2">
                  {renderWithTooltip(
                    'Comercial',
                    <button
                      type="button"
                      onClick={() => {
                        if (!isVisuallyExpanded) {
                          navigate('/status-comercial')
                          setMobileMenuOpen(false)
                        } else {
                          setComercialFolderOpen(!comercialFolderOpen)
                        }
                      }}
                      className={`w-full flex items-center ${
                        !isVisuallyExpanded ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                      } text-[11px] font-semibold text-[#1B5E86] dark:text-[#6DB8E8] tracking-wider hover:bg-[#D6E3EE]/60 dark:hover:bg-[#1B2838] rounded-xl transition-colors`}
                    >
                      <div
                        className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2'}`}
                      >
                        <Briefcase className="h-4 w-4 text-[#2070A0]" />
                        <span className={!isVisuallyExpanded ? 'hidden' : ''}>Comercial</span>
                      </div>
                      {isVisuallyExpanded &&
                        (comercialFolderOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ))}
                    </button>,
                  )}

                  {isVisuallyExpanded && comercialFolderOpen && (
                    <div className="pl-2 pr-1 pt-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-3.5">
                      {comercialSubItems.map((item) => {
                        const Icon = item.icon
                        const itemDndProps = getComercialItemProps(item.key)
                        const isOver = itemDndProps['data-drag-over'] === 'true'
                        const dropPos = itemDndProps['data-drop-position']
                        const isDragging = itemDndProps['data-dragging'] === 'true'
                        const dropIndicator = isOver
                          ? dropPos === 'before'
                            ? 'border-t-2 border-[#2070A0]'
                            : 'border-b-2 border-[#2070A0]'
                          : ''

                        const linkContent = (
                          <NavLink
                            to={item.path}
                            onClick={() => {
                              setMobileMenuOpen(false)
                              setComercialFolderOpen(false)
                            }}
                            className={({ isActive }) =>
                              `flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                isActive
                                  ? 'bg-[#2070A0] text-white font-semibold shadow-2xs'
                                  : 'text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                              }`
                            }
                          >
                            <div className="flex items-center gap-2 min-w-0 truncate">
                              <DragGripHandle
                                className="opacity-0 group-hover/com:opacity-80"
                                title="Arrastar para reordenar"
                              />
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{item.name}</span>
                            </div>
                          </NavLink>
                        )

                        return (
                          <div
                            key={item.key}
                            {...itemDndProps}
                            className={`group/com transition-all ${dropIndicator} ${
                              isDragging ? 'opacity-40' : ''
                            }`}
                          >
                            {renderWithTooltip(item.name, linkContent)}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* PASTA SENHAS (Credenciais de Colaboradores, Permissões, Zeragem de Dados) */}
              {senhasSubItems.length > 0 && (
                <div className="pt-2">
                  {renderWithTooltip(
                    'Senhas',
                    <button
                      type="button"
                      onClick={() => {
                        if (!isVisuallyExpanded) {
                          navigate('/credenciais-colaboradores')
                          setMobileMenuOpen(false)
                        } else {
                          setSenhasFolderOpen(!senhasFolderOpen)
                        }
                      }}
                      className={`w-full flex items-center ${
                        !isVisuallyExpanded ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                      } text-[11px] font-semibold text-[#1B5E86] dark:text-[#6DB8E8] tracking-wider hover:bg-[#D6E3EE]/60 dark:hover:bg-[#1B2838] rounded-xl transition-colors`}
                    >
                      <div
                        className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2'}`}
                      >
                        <KeyRoundIcon className="h-4 w-4 text-[#2070A0]" />
                        <span className={!isVisuallyExpanded ? 'hidden' : ''}>Senhas</span>
                      </div>
                      {isVisuallyExpanded &&
                        (senhasFolderOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ))}
                    </button>,
                  )}

                  {isVisuallyExpanded && senhasFolderOpen && (
                    <div className="pl-2 pr-1 pt-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-3.5">
                      {senhasSubItems.map((item) => {
                        const Icon = item.icon
                        const itemDndProps = getSenhasItemProps(item.key)
                        const isOver = itemDndProps['data-drag-over'] === 'true'
                        const dropPos = itemDndProps['data-drop-position']
                        const isDragging = itemDndProps['data-dragging'] === 'true'
                        const dropIndicator = isOver
                          ? dropPos === 'before'
                            ? 'border-t-2 border-[#2070A0]'
                            : 'border-b-2 border-[#2070A0]'
                          : ''

                        const linkContent = (
                          <NavLink
                            to={item.path}
                            onClick={() => {
                              setMobileMenuOpen(false)
                              setSenhasFolderOpen(false)
                            }}
                            className={({ isActive }) =>
                              `flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                isActive
                                  ? 'bg-[#2070A0] text-white font-semibold shadow-2xs'
                                  : 'text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                              }`
                            }
                          >
                            <div className="flex items-center gap-2 min-w-0 truncate">
                              <DragGripHandle
                                className="opacity-0 group-hover/sen:opacity-80"
                                title="Arrastar para reordenar"
                              />
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{item.name}</span>
                            </div>
                          </NavLink>
                        )

                        return (
                          <div
                            key={item.key}
                            {...itemDndProps}
                            className={`group/sen transition-all ${dropIndicator} ${
                              isDragging ? 'opacity-40' : ''
                            }`}
                          >
                            {renderWithTooltip(item.name, linkContent)}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* PASTA FINANCEIRO (Configurações: Tipo de Categoria, Bancos) */}
              {financeiroConfigSubItems.length > 0 && (
                <div className="pt-2">
                  {renderWithTooltip(
                    'Financeiro (Config)',
                    <button
                      type="button"
                      onClick={() => {
                        if (!isVisuallyExpanded) {
                          navigate('/bancos')
                          setMobileMenuOpen(false)
                        } else {
                          setFinanceiroConfigFolderOpen(!financeiroConfigFolderOpen)
                        }
                      }}
                      className={`w-full flex items-center ${
                        !isVisuallyExpanded ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                      } text-[11px] font-semibold text-[#1B5E86] dark:text-[#6DB8E8] tracking-wider hover:bg-[#D6E3EE]/60 dark:hover:bg-[#1B2838] rounded-xl transition-colors`}
                    >
                      <div
                        className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2'}`}
                      >
                        <Wallet className="h-4 w-4 text-[#2070A0]" />
                        <span className={!isVisuallyExpanded ? 'hidden' : ''}>Financeiro</span>
                      </div>
                      {isVisuallyExpanded &&
                        (financeiroConfigFolderOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ))}
                    </button>,
                  )}

                  {isVisuallyExpanded && financeiroConfigFolderOpen && (
                    <div className="pl-2 pr-1 pt-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-3.5">
                      {financeiroConfigSubItems.map((item) => {
                        const Icon = item.icon
                        const itemDndProps = getFinanceiroConfigItemProps(item.key)
                        const isOver = itemDndProps['data-drag-over'] === 'true'
                        const dropPos = itemDndProps['data-drop-position']
                        const isDragging = itemDndProps['data-dragging'] === 'true'
                        const dropIndicator = isOver
                          ? dropPos === 'before'
                            ? 'border-t-2 border-[#2070A0]'
                            : 'border-b-2 border-[#2070A0]'
                          : ''

                        const linkContent = (
                          <NavLink
                            to={item.path}
                            onClick={() => {
                              setMobileMenuOpen(false)
                              setFinanceiroConfigFolderOpen(false)
                            }}
                            className={({ isActive }) =>
                              `flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                isActive
                                  ? 'bg-[#2070A0] text-white font-semibold shadow-2xs'
                                  : 'text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                              }`
                            }
                          >
                            <div className="flex items-center gap-2 min-w-0 truncate">
                              <DragGripHandle
                                className="opacity-0 group-hover/fincfg:opacity-80"
                                title="Arrastar para reordenar"
                              />
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{item.name}</span>
                            </div>
                          </NavLink>
                        )

                        return (
                          <div
                            key={item.key}
                            {...itemDndProps}
                            className={`group/fincfg transition-all ${dropIndicator} ${
                              isDragging ? 'opacity-40' : ''
                            }`}
                          >
                            {renderWithTooltip(item.name, linkContent)}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* PASTA SISTEMA (Grupo colapsável contendo cadastros administrativos) — só exibe se houver subitens permitidos */}
              {sistemaNavItems.length > 0 && (
                <div className="pt-2">
                  {renderWithTooltip(
                    'Módulo Sistema',
                    <button
                      type="button"
                      onClick={() => {
                        if (!isVisuallyExpanded) {
                          navigate('/minha-empresa')
                          setMobileMenuOpen(false)
                        } else {
                          setSistemaFolderOpen(!sistemaFolderOpen)
                        }
                      }}
                      className={`w-full flex items-center ${
                        !isVisuallyExpanded ? 'justify-center p-2.5' : 'justify-between px-3 py-2'
                      } text-[11px] font-semibold text-[#1B5E86] dark:text-[#6DB8E8] tracking-wider hover:bg-[#D6E3EE]/60 dark:hover:bg-[#1B2838] rounded-xl transition-colors`}
                    >
                      <div
                        className={`flex items-center ${!isVisuallyExpanded ? 'justify-center' : 'gap-2'}`}
                      >
                        <Settings className="h-4 w-4 text-[#2070A0]" />
                        <span className={!isVisuallyExpanded ? 'hidden' : ''}>Sistema</span>
                      </div>
                      {isVisuallyExpanded &&
                        (sistemaFolderOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#5A6D80] dark:text-[#8EABC0]" />
                        ))}
                    </button>,
                  )}

                  {isVisuallyExpanded && sistemaFolderOpen && (
                    <div className="pl-2 pr-1 pt-1 space-y-1 border-l-2 border-[#2070A0]/30 ml-3.5">
                      {sistemaNavItems.map((item) => {
                        const Icon = item.icon
                        const itemDndProps = getSistemaItemProps(item.key)
                        const isOver = itemDndProps['data-drag-over'] === 'true'
                        const dropPos = itemDndProps['data-drop-position']
                        const isDragging = itemDndProps['data-dragging'] === 'true'
                        const dropIndicator = isOver
                          ? dropPos === 'before'
                            ? 'border-t-2 border-[#2070A0]'
                            : 'border-b-2 border-[#2070A0]'
                          : ''

                        const linkContent = (
                          <NavLink
                            to={item.path}
                            onClick={() => {
                              setMobileMenuOpen(false)
                              setSistemaFolderOpen(false)
                            }}
                            className={({ isActive }) =>
                              `flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                                isActive
                                  ? 'bg-[#2070A0] text-white font-semibold shadow-2xs'
                                  : 'text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86] dark:hover:text-[#6DB8E8]'
                              }`
                            }
                          >
                            <div className="flex items-center gap-2 min-w-0 truncate">
                              <DragGripHandle
                                className="opacity-0 group-hover/sis:opacity-80"
                                title="Arrastar para reordenar"
                              />
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{item.name}</span>
                            </div>
                          </NavLink>
                        )

                        return (
                          <div
                            key={item.key}
                            {...itemDndProps}
                            className={`group/sis transition-all ${dropIndicator} ${
                              isDragging ? 'opacity-40' : ''
                            }`}
                          >
                            {renderWithTooltip(item.name, linkContent)}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </nav>
          </div>

          {/* Resizer da borda direita da sidebar (desktop apenas, quando não compacta) */}
          {!isMobileScreen && !isCompactMode && (
            <div
              onMouseDown={handleResizeStart}
              className="hidden md:block absolute top-0 right-0 bottom-0 w-2 cursor-col-resize hover:bg-[#2070A0]/30 active:bg-[#2070A0]/60 transition-colors z-50 group"
              title="Arrastar para redimensionar largura do menu"
            >
              <div className="w-[2px] h-8 bg-[#A8C5DA] dark:bg-[#3B526A] rounded-full mx-auto my-auto relative top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          )}
        </aside>

        {/* Modal de Personalização de Cores e Tema do Usuário Logado */}
        <UserCustomizationModal
          open={customizationModalOpen}
          onOpenChange={setCustomizationModalOpen}
        />

        {/* Modal de Envio de Sugestões e Ideias */}
        <SuggestionsModal open={suggestionsModalOpen} onOpenChange={setSuggestionsModalOpen} />

        {/* Área Principal de Conteúdo */}
        <div
          style={{
            paddingLeft: isMobileScreen ? undefined : `${contentPaddingLeft}px`,
          }}
          className="print-content-area flex-1 flex flex-col min-w-0 transition-[padding] duration-200"
        >
          {/* Header Superior Fixo */}
          <header className="print-hide sticky top-0 z-30 bg-white dark:bg-[#111A24] shadow-xs border-b border-[#D6E3EE] dark:border-[#203144] print:hidden">
            {/* Linha Principal do Header */}
            <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="p-2 rounded-xl bg-white dark:bg-[#141E2B] border border-[#D6E3EE] dark:border-[#203144] text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#F2F7FA] dark:hover:bg-[#1B2838] shadow-2xs md:hidden transition-all"
                  title="ABRIR MENU LATERAL"
                  aria-label="ABRIR MENU LATERAL"
                >
                  <Menu className="h-5 w-5" />
                </button>

                {/* No modo navegação pelo topo em desktop, exibe o logo da empresa no cabeçalho */}
                {isTopNav ? (
                  <Link
                    to="/painel"
                    className="hidden md:flex items-center gap-2 mr-3 shrink-0 group"
                    title="MRT Busmar - Ir para o Painel"
                  >
                    {(() => {
                      const logoUrl = getCompanyLogoUrl(companyProfile)
                      if (logoUrl && !logoFailed) {
                        return (
                          <div className="p-1 bg-white rounded-lg shadow-2xs">
                            <img
                              src={logoUrl}
                              alt={companyProfile?.legal_name || 'Logo MRT Busmar'}
                              onError={() => setLogoFailed(true)}
                              className="h-9 w-auto max-w-[130px] object-contain bg-white"
                            />
                          </div>
                        )
                      }
                      return (
                        <div className="h-9 w-9 rounded-xl bg-[#2070A0] text-white flex items-center justify-center font-bold text-sm italic font-serif shadow-sm">
                          MB
                        </div>
                      )
                    })()}{' '}
                    <span className="font-serif italic font-bold text-base text-[#1B2A38] dark:text-[#E1EAF2]">
                      {companyProfile?.legal_name || 'MRT Busmar'}
                    </span>
                  </Link>
                ) : null}

                {/* Título exibido no cabeçalho superior (alinhado ao menu hambúrguer, ideia e sino). */}
                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-wrap">
                  <h2 className="font-serif italic font-bold text-base sm:text-lg md:text-xl text-[#1B2A38] dark:text-[#E1EAF2] truncate max-w-[200px] sm:max-w-[340px] md:max-w-none">
                    {getPageTitle()}
                  </h2>
                  {/* Container para badges dinâmicos injetados pela página (ex.: crachá PS nº X/26 da proposta) */}
                  <div
                    id="mrt-header-extra"
                    className="flex items-center gap-2 empty:hidden flex-wrap"
                  />
                </div>
              </div>

              {/* Lado Direito do Header: Ícone de Sugestões + Sino de Notificações + Avatar do Usuário */}
              <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                {/* Botão de personalização rápido visível no topo caso esteja em Top Navigation (somente ícone com tooltip em caixa alta) */}
                {isTopNav && (
                  <button
                    type="button"
                    onClick={() => setCustomizationModalOpen(true)}
                    className="hidden md:inline-flex items-center justify-center h-9 w-9 rounded-xl bg-white dark:bg-[#141E2B] hover:bg-[#F2F7FA] dark:hover:bg-[#1B2838] border border-[#D6E3EE] dark:border-[#203144] shadow-2xs transition-all"
                    title="PERSONALIZAR CORES E TEMA"
                    aria-label="PERSONALIZAR CORES E TEMA"
                  >
                    <span
                      className="h-3 w-3 rounded-full shrink-0 shadow-2xs"
                      style={{ backgroundColor: 'var(--mrt-theme-primary)' }}
                    />
                  </button>
                )}{' '}
                {/* Ícone de Sugestões e Ideias (Lâmpada) */}
                <button
                  type="button"
                  onClick={() => setSuggestionsModalOpen(true)}
                  className="relative p-2 rounded-xl bg-white dark:bg-[#141E2B] text-[#5A6D80] dark:text-[#8EABC0] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50/70 dark:hover:bg-amber-950/40 border border-[#D6E3EE] dark:border-[#203144] transition-all group shadow-2xs"
                  title="ENVIAR SUGESTÃO OU IDEIA PARA O SISTEMA"
                  aria-label="ENVIAR SUGESTÃO OU IDEIA PARA O SISTEMA"
                >
                  <Lightbulb className="h-5 w-5 text-amber-500 group-hover:scale-110 transition-transform" />
                  <span className="sr-only">SUGESTÕES E IDEIAS</span>
                </button>
                {/* Sino de Notificações */}
                <NotificationBell />
                {/* Avatar / Crachá de Perfil do Usuário "M" realocado para o topo direito, ao lado do sino */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="relative p-0.5 rounded-full hover:ring-2 hover:ring-[#2070A0]/40 transition-all shrink-0 focus:outline-none"
                      title={formatDisplayName(user)?.toUpperCase() || 'PERFIL DO USUÁRIO'}
                      aria-label="MENU DO PERFIL DO USUÁRIO"
                    >
                      <div className="h-9 w-9 rounded-full bg-[#2070A0]/20 dark:bg-[#2070A0]/30 text-[#1B5E86] dark:text-[#8EC5E8] flex items-center justify-center font-bold text-sm shrink-0 border border-[#2070A0]/50 dark:border-[#2070A0]/60 transition-colors">
                        {user?.name ? user.name.charAt(0).toUpperCase() : 'M'}
                      </div>
                      <div
                        className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-[#111A24] shadow-2xs"
                        style={{ backgroundColor: 'var(--mrt-theme-primary)' }}
                        title="Status do perfil"
                      />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-56 rounded-2xl border-[#D6E3EE] p-1.5 shadow-lg"
                  >
                    <DropdownMenuLabel className="px-2 py-1.5 font-normal">
                      <div className="flex flex-col space-y-0.5">
                        <p className="text-xs font-bold text-[#1B2A38] dark:text-[#E1EAF2] truncate">
                          {formatDisplayName(user)}
                        </p>
                        <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] truncate">
                          {user?.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-[#D6E3EE] dark:bg-[#203144] my-1" />
                    <DropdownMenuItem
                      onClick={() => setOvertimeModalOpen(true)}
                      className="text-xs font-medium cursor-pointer rounded-xl flex items-center gap-2 py-2 px-2 text-[#1B2A38] dark:text-[#E1EAF2] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]"
                    >
                      <Timer className="h-4 w-4 text-[#2070A0]" />
                      <span>Solicitação de Hora</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => setCustomizationModalOpen(true)}
                      className="text-xs font-medium cursor-pointer rounded-xl flex items-center gap-2 py-2 px-2 text-[#1B2A38] dark:text-[#E1EAF2]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 shadow-2xs"
                        style={{ backgroundColor: 'var(--mrt-theme-primary)' }}
                      />
                      <span>Personalizar Cores & Tema</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="bg-[#D6E3EE] dark:bg-[#203144] my-1" />
                    <DropdownMenuItem
                      onClick={handleSignOut}
                      className="text-xs font-semibold cursor-pointer rounded-xl flex items-center gap-2 py-2 px-2 text-[#C76A5A] dark:text-[#E57373] hover:bg-[#FDF0EE] dark:hover:bg-[#2F1F1D]"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sair do sistema</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Barra de Navegação Horizontal exclusiva do modelo "Navegação pelo Topo" */}
            {isTopNav && (
              <div className="hidden md:flex items-center gap-1 px-4 sm:px-6 py-1.5 overflow-x-auto border-t border-[#D6E3EE] dark:border-[#203144] bg-white/95 dark:bg-[#141E2B]">
                {mainNavItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                          isActive
                            ? 'bg-[#2070A0] text-white shadow-xs font-semibold'
                            : 'text-[#1B2A38] dark:text-[#D0DFEB] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838] hover:text-[#1B5E86]'
                        }`
                      }
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.name}</span>
                      {item.badge !== undefined && (
                        <span className="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-[#C76A5A] text-white shadow-2xs">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  )
                })}

                {/* Menus do Sistema em dropdown inline na barra horizontal */}
                <div className="h-4 w-px bg-[#D6E3EE] dark:border-[#203144] mx-1 shrink-0" />
                {sistemaNavItems.slice(0, 5).map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                          isActive
                            ? 'bg-[#2070A0] text-white font-semibold'
                            : 'text-[#4A5E73] dark:text-[#9FB7CC] hover:bg-[#D6E3EE] dark:hover:bg-[#1B2838]'
                        }`
                      }
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{item.name}</span>
                    </NavLink>
                  )
                })}
              </div>
            )}
          </header>

          {/* Conteúdo da Página */}
          <main
            className="flex-1 px-2.5 py-3 sm:px-3.5 sm:py-4 md:px-4 md:py-4 w-full max-w-none animate-fade-in"
            style={{ backgroundColor: 'var(--mrt-custom-bg, #F2F7FA)' }}
          >
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </main>

          {/* Rodapé Institucional */}
          <footer
            className="print-hide border-t border-[#D6E3EE] dark:border-[#203144] py-4 px-4 sm:px-6 text-center text-xs text-[#5A6D80] dark:text-[#8EABC0]"
            style={{ backgroundColor: 'var(--mrt-custom-bg, #F2F7FA)' }}
          >
            <p className="break-words uppercase">
              MRT BUSMAR — SOLUÇÃO EM CORTE E DOBRA · {new Date().getFullYear()} · V{APP_VERSION}
            </p>
          </footer>
        </div>
      </div>

      {/* Modal de Solicitação de Hora Extra acessado via avatar */}
      <RequestOvertimeModal open={overtimeModalOpen} onOpenChange={setOvertimeModalOpen} />

      {/* Observador ativo de Almoço (lembrete 5 min antes, bloqueio 1h) e Hora Extra (lembrete 10 min antes) */}
      <WorkShiftLunchWatcher />
    </TooltipProvider>
  )
}
