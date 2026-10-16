import { useState, useEffect } from 'react'
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { useTheme } from '@/hooks/use-theme'
import { useRealtime } from '@/hooks/use-realtime'
import { NotificationBell } from '@/components/NotificationBell'
import { UserCustomizationModal } from '@/components/UserCustomizationModal'
import { SuggestionsModal } from '@/components/SuggestionsModal'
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
  Plus,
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
  ChevronUp,
  MessageSquareQuote,
  ShieldCheck,
  Settings,
  Sun,
  Moon,
  LifeBuoy,
  Users2,
  FileCode2,
  Lightbulb,
  Phone,
  Mail,
  MessageCircle,
} from 'lucide-react'
import { formatWhatsAppNumberForLink } from '@/services/authAttempts'
import { formatPhone, cleanDigits } from '@/services/externalLookup'
import pb from '@/lib/pocketbase/client'
import { Button } from '@/components/ui/button'
import {
  isUserAdmin,
  resolveUserPermissions,
  type ResolvedPermissions,
} from '@/services/menuPermissions'

export default function Layout() {
  const { user, signOut } = useAuth()
  const { mode, setMode } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sistemaFolderOpen, setSistemaFolderOpen] = useState(true)
  const [userPermissions, setUserPermissions] = useState<ResolvedPermissions | null>(null)
  const [pendingWebdeskCount, setPendingWebdeskCount] = useState<number>(0)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  const [customizationModalOpen, setCustomizationModalOpen] = useState(false)
  const [suggestionsModalOpen, setSuggestionsModalOpen] = useState(false)
  const [companyBannerExpanded, setCompanyBannerExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mrt_company_banner_expanded')
      return saved !== null ? saved === 'true' : true
    } catch {
      return true
    }
  })

  const toggleCompanyBanner = () => {
    setCompanyBannerExpanded((prev) => {
      const next = !prev
      try {
        localStorage.setItem('mrt_company_banner_expanded', String(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }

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
  const fetchBadge = async () => {
    try {
      const email = user?.email || ''
      const filter = email
        ? `(status = 'Aberto' || status = 'Em atendimento' || status = 'Aguardando solicitante') && (created_by_email = '${email}' || assigned_name ~ '${user?.name || ''}')`
        : `(status = 'Aberto' || status = 'Em atendimento')`
      const list = await pb.collection('webdesk_tickets').getList(1, 1, {
        filter,
        fields: 'id',
        requestKey: null,
      })
      setPendingWebdeskCount(list.totalItems)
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

  // Carrega permissões resolvidas por departamento do colaborador
  useEffect(() => {
    if (!isAdmin && user) {
      resolveUserPermissions(user).then((res) => {
        setUserPermissions(res)
      })
    }
  }, [isAdmin, user?.id, user?.email])

  const isMenuVisible = (key: string) => {
    if (isAdmin) return true
    if (!userPermissions) return true
    const mod = userPermissions.modules[key]
    if (!mod) return true
    return Boolean(mod.visible_in_sidebar)
  }

  // Itens principais (fora da pasta Sistema)
  const mainNavItems = [
    { key: 'painel', name: 'Painel', path: '/painel', icon: LayoutDashboard },
    { key: 'clientes', name: 'Clientes', path: '/clientes', icon: Users },
    { key: 'financeiro', name: 'Financeiro', path: '/financeiro', icon: DollarSign },
    { key: 'ordens_servico', name: 'Ordens de Serviço', path: '/ordens-servico', icon: FileCheck2 },
    { key: 'propostas', name: 'Propostas de Serviço', path: '/propostas', icon: FileText },
    { key: 'itens', name: 'Produtos e Serviços', path: '/itens', icon: Package },
    { key: 'movimentacoes', name: 'Movimentações', path: '/movimentacoes', icon: ArrowLeftRight },
    { key: 'busca', name: 'Busca', path: '/busca', icon: Search },
    {
      key: 'webdesk',
      name: 'Webchat MRT',
      path: '/webdesk',
      icon: LifeBuoy,
      badge: pendingWebdeskCount > 0 ? pendingWebdeskCount : undefined,
    },
  ].filter((item) => isMenuVisible(item.key))

  // Pasta Sistema (itens administrativos agrupados)
  // "Dizeres" movido para dentro da pasta Sistema, além de Grupos e Alterações do Sistema
  const sistemaNavItems = [
    { key: 'tipos_producao', name: 'Tipo de Produção', path: '/tipos-producao', icon: Wrench },
    { key: 'status_comercial', name: 'Status Comercial', path: '/status-comercial', icon: Tag },
    { key: 'colaboradores', name: 'Colaboradores', path: '/colaboradores', icon: UserCheck },
    { key: 'departamentos', name: 'Departamentos', path: '/departamentos', icon: FolderTree },
    { key: 'grupos', name: 'Grupos', path: '/grupos', icon: Users2 },
    {
      key: 'formas_pagamento',
      name: 'Formas de Pagamento',
      path: '/formas-pagamento',
      icon: CreditCard,
    },
    { key: 'minha_empresa', name: 'Minha Empresa', path: '/minha-empresa', icon: Building2 },
    { key: 'dizeres', name: 'Dizeres', path: '/dizeres', icon: MessageSquareQuote },
    {
      key: 'alteracoes_sistema',
      name: 'Alterações do Sistema',
      path: '/alteracoes-sistema',
      icon: FileCode2,
    },
    {
      key: 'sugestoes_ideias',
      name: 'Sugestões e Ideias',
      path: '/sugestoes-ideias',
      icon: Lightbulb,
    },
    { key: 'permissoes', name: 'Permissões', path: '/permissoes', icon: ShieldCheck },
  ].filter((item) => isMenuVisible(item.key))

  // Título dinâmico da página atual
  const getPageTitle = () => {
    const path = location.pathname
    if (path.startsWith('/painel')) return 'Painel Geral'
    if (path.startsWith('/clientes/novo')) return 'Novo Cliente'
    if (path.startsWith('/clientes/')) return 'Editar Cliente'
    if (path.startsWith('/clientes')) return 'Cadastro de Clientes'
    if (path.startsWith('/financeiro')) return 'Módulo Financeiro'
    if (path.startsWith('/ordens-servico/novo')) return 'Nova Ordem de Serviço'
    if (path.startsWith('/ordens-servico/')) return 'Ordem de Serviço (OS)'
    if (path.startsWith('/ordens-servico')) return 'Ordens de Serviço (OS)'
    if (path.startsWith('/propostas/nova') || path.startsWith('/propostas/novo'))
      return 'Nova Proposta de Serviço'
    if (path.startsWith('/propostas/')) return 'Editar Proposta de Serviço'
    if (path.startsWith('/propostas')) return 'Propostas de Serviço'
    if (path.startsWith('/tipos-producao')) return 'Tipos de Produção'
    if (path.startsWith('/status-comercial')) return 'Status Comercial'
    if (path.startsWith('/colaboradores') || path.startsWith('/vendedores'))
      return 'Cadastro de Colaboradores'
    if (path.startsWith('/departamentos')) return 'Cadastro de Departamentos'
    if (path.startsWith('/formas-pagamento')) return 'Cadastro de Formas de Pagamento'
    if (path.startsWith('/itens/novo')) return 'Novo Produto/Serviço'
    if (path.startsWith('/itens/')) return 'Editar Produto/Serviço'
    if (path.startsWith('/itens')) return 'Cadastro de Produtos e Serviços'
    if (path.startsWith('/movimentacoes/novo')) return 'Nova Movimentação'
    if (path.startsWith('/movimentacoes/')) return 'Detalhe da Movimentação'
    if (path.startsWith('/movimentacoes')) return 'Movimentações de Estoque & Atendimento'
    if (path.startsWith('/busca')) return 'Busca & Filtros Globais'
    if (path.startsWith('/minha-empresa')) return 'Minha Empresa'
    if (path.startsWith('/dizeres')) return 'Dizeres dos Documentos'
    if (path.startsWith('/grupos')) return 'Grupos de Colaboradores'
    if (path.startsWith('/webdesk')) return 'Webchat MRT — Central de Chamadas Internas'
    if (path.startsWith('/alteracoes-sistema')) return 'Alterações do Sistema — Demandas'
    if (path.startsWith('/sugestoes-ideias')) return 'Sugestões e Ideias — Painel da Administração'
    if (path.startsWith('/permissoes')) return 'Permissões de Acesso'
    return 'MRT Busmar'
  }

  // Verifica se a rota atual é de formulário de cliente, proposta ou OS em tela cheia
  const isClienteFormPage =
    location.pathname === '/clientes/novo' ||
    (location.pathname.startsWith('/clientes/') && location.pathname !== '/clientes') ||
    location.pathname === '/propostas/nova' ||
    location.pathname === '/propostas/novo' ||
    (location.pathname.startsWith('/propostas/') && location.pathname !== '/propostas') ||
    location.pathname === '/ordens-servico/novo' ||
    (location.pathname.startsWith('/ordens-servico/') && location.pathname !== '/ordens-servico')

  // Telas onde os atalhos de cabeçalho (+cliente, +novo produto/serviço) não devem aparecer:
  // - Painel
  // - Clientes (listagem e formulários já têm seus próprios botões)
  // - Propostas (já tem botão próprio na tela)
  // - Ordens de Serviço (já tem botão próprio na tela)
  // - Financeiro (todo o módulo financeiro)
  // - Produtos e Serviços (/itens)
  // - Movimentações (/movimentacoes)
  // - Webchat MRT
  const isClientesListPage = location.pathname === '/clientes'
  const isPropostasListPage = location.pathname === '/propostas'
  const isOrdensListPage = location.pathname === '/ordens-servico'
  const isPainelPage = location.pathname === '/' || location.pathname.startsWith('/painel')
  const isFinanceiroPage = location.pathname.startsWith('/financeiro')
  const isItensPage = location.pathname.startsWith('/itens')
  const isMovimentacoesPage = location.pathname.startsWith('/movimentacoes')
  const isWebdeskPage = location.pathname.startsWith('/webdesk')

  const hideGlobalHeaderActions =
    isClienteFormPage ||
    isClientesListPage ||
    isPropostasListPage ||
    isOrdensListPage ||
    isPainelPage ||
    isFinanceiroPage ||
    isItensPage ||
    isMovimentacoesPage ||
    isWebdeskPage

  return (
    <div className="min-h-screen flex bg-[#F4F8F2] dark:bg-[#121611] text-[#22301E] dark:text-[#E2ECE0]">
      {/* Overlay Mobile */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Desktop & Drawer Mobile */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-[260px] bg-[#EDF4E9] dark:bg-[#161D15] border-r border-[#DCE8D6] dark:border-[#2C3629] flex flex-col justify-between transition-transform duration-300 ease-in-out md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Logo & Marca: Logo centralizada, maior e sem razão social */}
          <div className="p-4 sm:p-5 border-b border-[#DCE8D6] dark:border-[#2C3629] relative flex items-center justify-center">
            <Link
              to="/painel"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center group w-full"
              title="MRT Busmar - Ir para o Painel"
            >
              {companyProfile?.logo ? (
                <div className="h-16 w-full max-w-[200px] rounded-2xl overflow-hidden bg-white/95 dark:bg-[#1C241B] flex items-center justify-center p-2 border border-[#DCE8D6] dark:border-[#2C3629] shadow-sm hover:shadow-md transition-all">
                  <img
                    src={getCompanyLogoUrl(companyProfile) || ''}
                    alt={companyProfile.legal_name || 'Logo MRT Busmar'}
                    className="max-h-12 max-w-full w-auto h-auto object-contain transition-transform group-hover:scale-105"
                  />
                </div>
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(91,140,81,0.3)] border-2 border-[#8FB887] group-hover:bg-[#3F6B37] group-hover:scale-105 transition-all">
                  <span className="font-serif italic font-bold text-2xl tracking-tight">MB</span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 p-1.5 rounded-lg text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E] dark:hover:text-[#E2ECE0] md:hidden"
              aria-label="Fechar menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Links de Navegação */}
          <nav className="p-4 space-y-1.5 flex-1">
            <div className="px-3 py-2 text-[10px] font-bold text-[#6E7A68] dark:text-[#9AAB96] uppercase tracking-wider">
              Navegação Principal
            </div>

            {/* Menus Principais */}
            {mainNavItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-[#5B8C51] text-white shadow-[0_4px_12px_rgba(91,140,81,0.2)] font-semibold'
                        : 'text-[#22301E] dark:text-[#D4DFD2] hover:bg-[#DCE8D6] dark:hover:bg-[#222B20] hover:text-[#3F6B37] dark:hover:text-[#8FC982]'
                    }`
                  }
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  {item.badge !== undefined && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C76A5A] text-white">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              )
            })}

            {/* PASTA SISTEMA (Grupo colapsável contendo cadastros administrativos) */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSistemaFolderOpen(!sistemaFolderOpen)}
                className="w-full flex items-center justify-between px-3 py-2 text-[11px] font-bold text-[#3F6B37] dark:text-[#8FC982] uppercase tracking-wider hover:bg-[#DCE8D6]/60 dark:hover:bg-[#222B20] rounded-xl transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Settings className="h-4 w-4 text-[#5B8C51]" />
                  <span>Sistema</span>
                </div>
                {sistemaFolderOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 text-[#6E7A68] dark:text-[#9AAB96]" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-[#6E7A68] dark:text-[#9AAB96]" />
                )}
              </button>

              {sistemaFolderOpen && (
                <div className="pl-2 pr-1 pt-1 space-y-1 border-l-2 border-[#5B8C51]/30 ml-3.5">
                  {sistemaNavItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileMenuOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-[#5B8C51] text-white font-semibold shadow-2xs'
                              : 'text-[#556350] dark:text-[#A7B6A4] hover:bg-[#DCE8D6] dark:hover:bg-[#222B20] hover:text-[#22301E] dark:hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </NavLink>
                    )
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Box de Informações Rápidas na Sidebar */}
          <div className="p-4 mx-3 mb-4 rounded-2xl bg-white/70 dark:bg-[#1F271E] border border-[#DCE8D6] dark:border-[#2C3629] text-xs text-[#6E7A68] dark:text-[#9AAB96] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#3F6B37] dark:text-[#8FC982]">
              <Building2 className="h-3.5 w-3.5" />
              <span>Unidade Rio de Janeiro</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Corte laser, plasma, dobra CNC, calandra e solda industrial.
            </p>
          </div>
        </div>

        {/* Rodapé da Sidebar: Usuário + Botão de Personalização + Seletor Dark/Claro + Logout */}
        <div className="p-4 border-t border-[#DCE8D6] dark:border-[#2C3629] bg-[#E7F0E2] dark:bg-[#1A2218] space-y-3">
          <div className="flex items-center justify-between gap-2">
            {/* Cartão do Usuário Clicável para abrir Personalização */}
            <button
              type="button"
              onClick={() => setCustomizationModalOpen(true)}
              className="flex items-center gap-2.5 min-w-0 text-left p-1 -m-1 rounded-xl hover:bg-white/60 dark:hover:bg-[#242D21]/60 transition-colors group flex-1"
              title="Clique para personalizar cores e tema do seu perfil"
            >
              <div className="relative">
                <div className="h-9 w-9 rounded-full bg-[#5B8C51]/20 dark:bg-[#5B8C51]/30 text-[#3F6B37] dark:text-[#9AD88F] flex items-center justify-center font-bold text-sm shrink-0 border border-[#8FB887]/50 dark:border-[#4B5E46] group-hover:border-[#5B8C51] transition-colors">
                  {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div
                  className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-[#1A2218] shadow-2xs"
                  style={{ backgroundColor: 'var(--mrt-theme-primary)' }}
                  title="Cor ativa do perfil"
                />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0] truncate group-hover:text-[#3F6B37] dark:group-hover:text-[#8FC982]">
                  {formatDisplayName(user)}
                </span>
                <span className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] truncate">
                  {user?.email}
                </span>
              </div>
            </button>

            <button
              onClick={handleSignOut}
              title="Sair do sistema"
              className="p-2 rounded-xl text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#C76A5A] dark:hover:text-[#E57373] hover:bg-white dark:hover:bg-[#242D21] transition-all shrink-0"
              aria-label="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>

          {/* Atalho de Personalização e Alternador Tema Dark / Claro no cartão do usuário */}
          <div className="pt-2 border-t border-[#DCE8D6]/60 dark:border-[#2C3629]/60 flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setCustomizationModalOpen(true)}
              className="text-[11px] font-semibold text-[#3F6B37] dark:text-[#8FC982] hover:underline flex items-center gap-1 py-1"
              title="Abrir painel completo de personalização de cores e tema"
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0 shadow-2xs"
                style={{ backgroundColor: 'var(--mrt-theme-primary)' }}
              />
              <span>Cores & Tema</span>
            </button>
            <div className="flex items-center p-0.5 rounded-xl bg-white/80 dark:bg-[#242D21] border border-[#DCE8D6] dark:border-[#2C3629] shrink-0">
              <button
                type="button"
                onClick={() => setMode('light')}
                title="Modo Claro"
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                  mode === 'light'
                    ? 'bg-[#5B8C51] text-white shadow-2xs'
                    : 'text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="text-[10px] pr-0.5">Claro</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('dark')}
                title="Modo Escuro"
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                  mode === 'dark'
                    ? 'bg-[#5B8C51] text-white shadow-2xs'
                    : 'text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E]'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="text-[10px] pr-0.5">Dark</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Modal de Personalização de Cores e Tema do Usuário Logado */}
      <UserCustomizationModal
        open={customizationModalOpen}
        onOpenChange={setCustomizationModalOpen}
      />

      {/* Modal de Envio de Sugestões e Ideias */}
      <SuggestionsModal open={suggestionsModalOpen} onOpenChange={setSuggestionsModalOpen} />

      {/* Área Principal de Conteúdo */}
      <div className="flex-1 flex flex-col md:pl-[260px] min-w-0">
        {/* Header Superior Fixo com Faixa de Dados da Empresa */}
        <header className="sticky top-0 z-30 bg-[#F4F8F2]/95 dark:bg-[#121611]/95 backdrop-blur-md border-b border-[#DCE8D6] dark:border-[#2C3629] print:hidden">
          {/* Linha Principal do Header */}
          <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="p-2 rounded-xl text-[#22301E] dark:text-[#E2ECE0] hover:bg-[#DCE8D6] dark:hover:bg-[#242D21] md:hidden"
                aria-label="Abrir menu lateral"
              >
                <Menu className="h-5 w-5" />
              </button>
              {!isClienteFormPage &&
                !isClientesListPage &&
                !isPropostasListPage &&
                !isOrdensListPage && (
                  <h2 className="font-serif italic font-bold text-lg sm:text-xl text-[#22301E] dark:text-[#E2ECE0] truncate">
                    {getPageTitle()}
                  </h2>
                )}
            </div>

            {/* Lado Direito do Header: Ícone de Sugestões + Sino de Notificações + Atalhos Rápidos */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              {/* Ícone de Sugestões e Ideias (Lâmpada) */}
              <button
                type="button"
                onClick={() => setSuggestionsModalOpen(true)}
                className="relative p-2 rounded-xl text-[#6E7A68] dark:text-[#9AAB96] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-[#DCE8D6] dark:border-[#2C3629] transition-all group shadow-2xs"
                title="Enviar Sugestão ou Ideia para o Sistema"
                aria-label="Enviar Sugestão ou Ideia"
              >
                <Lightbulb className="h-5 w-5 text-amber-500 group-hover:scale-110 transition-transform" />
                <span className="sr-only">Sugestões e Ideias</span>
              </button>

              {/* Sino de Notificações */}
              <NotificationBell />

              {!hideGlobalHeaderActions && (
                <>
                  {(isAdmin || userPermissions?.modules['clientes']?.can_add !== false) && (
                    <Link to="/clientes/novo">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#242E20] text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Novo</span> Cliente
                      </Button>
                    </Link>
                  )}

                  {(isAdmin || userPermissions?.modules['itens']?.can_add !== false) && (
                    <Link to="/itens/novo">
                      <Button
                        size="sm"
                        className="h-9 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Novo</span> Produto/Serviço
                      </Button>
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Cabeçalho Institucional Visível e Interativo com Dados da Minha Empresa */}
          {(() => {
            const rawPhone = companyProfile?.phone?.trim() || ''
            const rawWhatsapp = companyProfile?.whatsapp?.trim() || ''
            const waDigits = formatWhatsAppNumberForLink(rawWhatsapp || rawPhone)
            const telDigits = cleanDigits(rawPhone || rawWhatsapp)
            const emailAddress = companyProfile?.email?.trim() || ''
            const companyName =
              companyProfile?.legal_name?.trim() ||
              companyProfile?.trade_name?.trim() ||
              'MRT Busmar Indústria'

            return (
              <section
                aria-label="Dados institucionais da empresa"
                className="border-t border-[#DCE8D6] dark:border-[#2C3629] bg-gradient-to-r from-[#EDF4E9]/95 via-[#E5EFE0]/90 to-[#EDF4E9]/95 dark:from-[#161D15]/95 dark:via-[#1A2218]/90 dark:to-[#161D15]/95 px-4 sm:px-6 py-2 text-[#3D4A39] dark:text-[#B6C5B3] transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Bloco Esquerdo: Razão Social no topo + dados cadastrais e contatos logo abaixo */}
                  <div className="flex-1 min-w-0">
                    {/* Linha Superior Esquerda: Razão Social com tipografia aumentada e marcante */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="p-1 rounded-md bg-[#5B8C51]/15 dark:bg-[#5B8C51]/25 text-[#3F6B37] dark:text-[#9AD88F] shrink-0">
                          <Building2 className="h-4 w-4" />
                        </span>
                        <h1 className="font-serif italic font-bold text-base sm:text-lg md:text-xl text-[#1E291B] dark:text-[#F0F6EE] tracking-tight leading-snug break-words">
                          {companyName}
                        </h1>
                      </div>

                      {/* Mini-resumo exibido apenas quando colapsado */}
                      {!companyBannerExpanded && (
                        <div className="flex items-center gap-2 text-xs text-[#556350] dark:text-[#9AAB96] font-mono">
                          {companyProfile?.cnpj && (
                            <span className="inline-flex items-center gap-1 bg-white/70 dark:bg-[#20291E]/70 px-2 py-0.5 rounded-md border border-[#DCE8D6] dark:border-[#2C3629]">
                              <strong className="font-semibold not-italic">CNPJ</strong>{' '}
                              {companyProfile.cnpj}
                            </span>
                          )}
                          {(rawWhatsapp || rawPhone) && (
                            <span className="hidden sm:inline-flex items-center gap-1 bg-white/70 dark:bg-[#20291E]/70 px-2 py-0.5 rounded-md border border-[#DCE8D6] dark:border-[#2C3629]">
                              <Phone className="h-3 w-3 text-[#5B8C51]" />
                              {formatPhone(rawWhatsapp || rawPhone)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Linha Inferior: CNPJ, Inscrição Estadual, Inscrição Municipal, Telefone/WhatsApp e E-mail (colapsável) */}
                    {companyBannerExpanded && (
                      <div className="mt-1.5 flex items-center gap-x-2.5 sm:gap-x-3 gap-y-1.5 flex-wrap text-xs sm:text-[13px] leading-relaxed text-[#4A5746] dark:text-[#C2D1BF]">
                        {/* CNPJ */}
                        {companyProfile?.cnpj && (
                          <div className="inline-flex items-center gap-1 font-medium bg-white/80 dark:bg-[#1E261D]/80 px-2 py-0.5 rounded-md border border-[#D8E4D3] dark:border-[#2D382A] shadow-2xs">
                            <span className="font-bold text-[#2A3826] dark:text-[#E2ECE0]">
                              CNPJ
                            </span>
                            <span className="font-mono text-[#1E291B] dark:text-[#EDF4EB]">
                              {companyProfile.cnpj}
                            </span>
                          </div>
                        )}

                        {/* Inscrição Estadual */}
                        {companyProfile?.state_registration && (
                          <div className="inline-flex items-center gap-1 bg-white/80 dark:bg-[#1E261D]/80 px-2 py-0.5 rounded-md border border-[#D8E4D3] dark:border-[#2D382A] shadow-2xs">
                            <span className="font-bold text-[#2A3826] dark:text-[#E2ECE0]">
                              Insc. Estadual
                            </span>
                            <span className="font-mono text-[#1E291B] dark:text-[#EDF4EB]">
                              {companyProfile.state_registration}
                            </span>
                          </div>
                        )}

                        {/* Inscrição Municipal */}
                        {companyProfile?.municipal_registration && (
                          <div className="inline-flex items-center gap-1 bg-white/80 dark:bg-[#1E261D]/80 px-2 py-0.5 rounded-md border border-[#D8E4D3] dark:border-[#2D382A] shadow-2xs">
                            <span className="font-bold text-[#2A3826] dark:text-[#E2ECE0]">
                              Insc. Municipal
                            </span>
                            <span className="font-mono text-[#1E291B] dark:text-[#EDF4EB]">
                              {companyProfile.municipal_registration}
                            </span>
                          </div>
                        )}

                        {/* Telefone / WhatsApp Interativo */}
                        {(rawWhatsapp || rawPhone) && (
                          <div className="inline-flex items-center gap-1.5 bg-white/80 dark:bg-[#1E261D]/80 px-2 py-0.5 rounded-md border border-[#D8E4D3] dark:border-[#2D382A] shadow-2xs">
                            <span className="font-bold text-[#2A3826] dark:text-[#E2ECE0]">
                              Tel/WhatsApp
                            </span>

                            {/* Link de ligação padrão tel: */}
                            {telDigits && (
                              <a
                                href={`tel:${telDigits}`}
                                className="inline-flex items-center gap-1 text-[#256338] dark:text-[#82C979] hover:underline font-semibold focus:outline-hidden focus:ring-1 focus:ring-[#5B8C51] rounded"
                                title="Ligar para o telefone da empresa"
                              >
                                <Phone className="h-3 w-3 shrink-0" />
                                <span>{formatPhone(rawPhone || rawWhatsapp)}</span>
                              </a>
                            )}

                            {/* Atalho direto para WhatsApp se houver número */}
                            {waDigits && (
                              <a
                                href={`https://wa.me/${waDigits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#1B7837] dark:text-[#67D472] hover:text-[#135A28] dark:hover:text-[#88E691] font-semibold hover:underline ml-0.5 pl-1 border-l border-[#CFDDCB] dark:border-[#384635]"
                                title="Abrir conversa no WhatsApp"
                              >
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span className="hidden sm:inline text-[11px] font-medium">
                                  WhatsApp
                                </span>
                              </a>
                            )}
                          </div>
                        )}

                        {/* E-mail Interativo mailto: */}
                        {emailAddress && (
                          <div className="inline-flex items-center gap-1 bg-white/80 dark:bg-[#1E261D]/80 px-2 py-0.5 rounded-md border border-[#D8E4D3] dark:border-[#2D382A] shadow-2xs">
                            <span className="font-bold text-[#2A3826] dark:text-[#E2ECE0]">
                              E-mail
                            </span>
                            <a
                              href={`mailto:${emailAddress}`}
                              className="inline-flex items-center gap-1 text-[#205A85] dark:text-[#78B3DE] hover:underline font-semibold max-w-[240px] truncate focus:outline-hidden focus:ring-1 focus:ring-[#5B8C51] rounded"
                              title={`Enviar e-mail para ${emailAddress}`}
                            >
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="truncate">{emailAddress}</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Botão Discreto de Expandir / Colapsar a Faixa */}
                  <button
                    type="button"
                    onClick={toggleCompanyBanner}
                    className="p-1 sm:p-1.5 rounded-lg text-[#556350] dark:text-[#9AAB96] hover:text-[#1E291B] dark:hover:text-[#F0F6EE] hover:bg-white/80 dark:hover:bg-[#20291E] border border-[#D8E4D3] dark:border-[#2D382A] transition-all shrink-0 shadow-2xs"
                    title={
                      companyBannerExpanded
                        ? 'Recolher dados institucionais do cabeçalho para ganhar espaço'
                        : 'Expandir dados institucionais da empresa'
                    }
                    aria-label={
                      companyBannerExpanded
                        ? 'Recolher cabeçalho institucional'
                        : 'Expandir cabeçalho institucional'
                    }
                    aria-expanded={companyBannerExpanded}
                  >
                    {companyBannerExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </section>
            )
          })()}
        </header>

        {/* Conteúdo da Página */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          <Outlet />
        </main>

        {/* Rodapé Institucional */}
        <footer className="border-t border-[#DCE8D6] dark:border-[#2C3629] py-4 px-6 text-center text-xs text-[#6E7A68] dark:text-[#9AAB96]">
          <p>
            MRT Busmar — Corte e Dobra de Chapas Metálicas · Rio de Janeiro, RJ ·{' '}
            {new Date().getFullYear()}
          </p>
        </footer>
      </div>
    </div>
  )
}
