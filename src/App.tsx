/* Main App Component - MRT Busmar App */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { SessionWarningBanner } from '@/components/SessionWarningBanner'
import { SessionExpirationAlert } from '@/components/SessionExpirationAlert'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/hooks/use-auth'
import { ThemeProvider } from '@/hooks/use-theme'
import { ProtectedRoute, PublicOnlyRoute } from '@/components/ProtectedRoute'
import { SystemLockProvider, useSystemLock } from '@/hooks/use-system-lock'
import { SystemLockScreen } from '@/components/SystemLockScreen'
import { CollaboratorBlockedScreen } from '@/components/CollaboratorBlockedScreen'
import { InactivityLockScreen } from '@/components/InactivityLockScreen'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { useAuth } from '@/hooks/use-auth'
import Layout from '@/components/Layout'

// Páginas Públicas
import Login from '@/pages/Login'
import ForgotPassword from '@/pages/ForgotPassword'
import ResetPassword from '@/pages/ResetPassword'
import VerifyEmail from '@/pages/VerifyEmail'

// Páginas Protegidas
import Painel from '@/pages/Painel'
import Clientes from '@/pages/Clientes'
import ClienteForm from '@/pages/ClienteForm'
import Itens from '@/pages/Itens'
import ItemForm from '@/pages/ItemForm'
import Etiquetas from '@/pages/Etiquetas'
import Movimentacoes from '@/pages/Movimentacoes'
import MovimentacaoForm from '@/pages/MovimentacaoForm'
import Vendedores from '@/pages/Vendedores'
import Departamentos from '@/pages/Departamentos'
import FormasPagamento from '@/pages/FormasPagamento'
import CondicaoFaturamento from '@/pages/CondicaoFaturamento'
import Financeiro from '@/pages/Financeiro'
import AnaliseCredito from '@/pages/AnaliseCredito'
import OrdensServico from '@/pages/OrdensServico'
import { OrdemServicoForm } from '@/pages/OrdemServicoForm'
import PropostasServico from '@/pages/PropostasServico'
import PropostaForm from '@/pages/PropostaForm'
import TiposProducao from '@/pages/TiposProducao'
import StatusComercial from '@/pages/StatusComercial'
import { MinhaEmpresa } from '@/pages/MinhaEmpresa'
import { Permissoes } from '@/pages/Permissoes'
import { Dizeres } from '@/pages/Dizeres'
import Grupos from '@/pages/Grupos'
import Webdesk from '@/pages/Webdesk'
import AlteracoesSistema from '@/pages/AlteracoesSistema'
import SugestoesIdeias from '@/pages/SugestoesIdeias'
import CrmLeads from '@/pages/CrmLeads'
import CrmLeadsForm from '@/pages/CrmLeadsForm'
import CrmAtividades from '@/pages/CrmAtividades'
import CrmPosVenda from '@/pages/CrmPosVenda'
import ProducaoUnidades from '@/pages/ProducaoUnidades'
import ProducaoDistribuicao from '@/pages/ProducaoDistribuicao'
import Fornecedores from '@/pages/Fornecedores'
import FornecedorForm from '@/pages/FornecedorForm'
import CredenciaisColaboradores from '@/pages/CredenciaisColaboradores'
import LinhasWhatsApp from '@/pages/LinhasWhatsApp'
import Bancos from '@/pages/Bancos'
import Transportadoras from '@/pages/Transportadoras'
import AvaliacaoProposta from '@/pages/AvaliacaoProposta'
import VisualizacaoPropostaPublica from '@/pages/VisualizacaoPropostaPublica'
import Busca from '@/pages/Busca'
import PontoKiosk from '@/pages/PontoKiosk'
import NotFound from '@/pages/NotFound'
import { useLocation } from 'react-router-dom'

function AppRoutes() {
  const { isLocked } = useSystemLock()
  const { user, isScreenLocked } = useAuth()
  const location = useLocation()

  // O terminal de Ponto da Produção (/ponto) opera em modo quiosque contínuo:
  // NUNCA bloqueia a tela por inatividade ou bloqueio de usuário logado
  const isKioskRoute = location.pathname.startsWith('/ponto')

  // Checa se o colaborador logado foi bloqueado individualmente
  const isIndividualBlocked = Boolean(user && user.is_blocked)

  return (
    <>
      {/* 1. Tela de Bloqueio Individual do Colaborador (decisão do Administrador) */}
      {!isKioskRoute && isIndividualBlocked && (
        <CollaboratorBlockedScreen
          reason={user?.block_reason}
          blockedAt={user?.blocked_at}
          blockedByName={user?.blocked_by_name}
        />
      )}
      {/* 2. Tela de Bloqueio Geral do Sistema (Manutenção/Emergência) */}
      {!isKioskRoute && isLocked && !isIndividualBlocked && <SystemLockScreen />}

      {/* 3. Tela de Bloqueio por Inatividade do Colaborador (destravamento com a própria senha) */}
      {!isKioskRoute && isScreenLocked && !isIndividualBlocked && !isLocked && (
        <InactivityLockScreen />
      )}
      <Routes>
        {/* Rota pública do PONTO DA PRODUÇÃO (modo quiosque para computador compartilhado) */}
        <Route path="/ponto" element={<PontoKiosk />} />

        {/* Rota pública de avaliação do atendimento do cliente */}
        <Route path="/avaliacao/:id" element={<AvaliacaoProposta />} />

        {/* Rota pública de visualização da proposta em tempo real via link compartilhável */}
        <Route path="/p/:token" element={<VisualizacaoPropostaPublica />} />

        {/* Rotas Públicas de Autenticação */}
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* Redirecionamento da raiz para /painel */}
        <Route path="/" element={<Navigate to="/painel" replace />} />

        {/* Rotas Protegidas dentro do Layout Corporativo MRT Busmar */}
        <Route element={<ProtectedRoute />}>
          <Route
            element={
              <ErrorBoundary>
                <Layout />
              </ErrorBoundary>
            }
          >
            <Route path="/painel" element={<Painel />} />
            {/* CRM - Leads, Atividades & Pós-Venda */}
            <Route path="/crm" element={<Navigate to="/crm/leads" replace />} />
            <Route path="/crm/leads" element={<CrmLeads />} />
            <Route path="/crm/leads/novo" element={<CrmLeadsForm />} />
            <Route path="/crm/leads/:id" element={<CrmLeadsForm />} />
            <Route path="/crm/atividades" element={<CrmAtividades />} />
            <Route path="/crm/pos-venda" element={<CrmPosVenda />} />
            {/* Módulo Produção (Matriz & Filial) */}
            <Route path="/producao" element={<Navigate to="/producao/distribuicao" replace />} />
            <Route path="/producao/unidades" element={<ProducaoUnidades />} />
            <Route path="/producao/distribuicao" element={<ProducaoDistribuicao />} />
            {/* Módulo Fornecedores */}
            <Route path="/fornecedores" element={<Fornecedores />} />
            <Route path="/fornecedores/novo" element={<FornecedorForm />} />
            <Route path="/fornecedores/:id" element={<FornecedorForm />} />
            <Route path="/clientes" element={<Clientes />} />
            <Route path="/clientes/novo" element={<ClienteForm />} />
            <Route path="/clientes/:id" element={<ClienteForm />} />{' '}
            <Route path="/colaboradores" element={<Vendedores />} />
            <Route path="/vendedores" element={<Navigate to="/colaboradores" replace />} />
            <Route path="/departamentos" element={<Departamentos />} />
            <Route path="/formas-pagamento" element={<FormasPagamento />} />
            <Route path="/condicao-faturamento" element={<CondicaoFaturamento />} />
            <Route path="/financeiro" element={<Financeiro />} />
            <Route path="/financeiro/analise-credito" element={<AnaliseCredito />} />
            <Route path="/ordens-servico" element={<OrdensServico />} />{' '}
            <Route path="/ordens-servico/novo" element={<OrdemServicoForm />} />
            <Route path="/ordens-servico/:id" element={<OrdemServicoForm />} />
            <Route path="/propostas" element={<PropostasServico />} />
            <Route path="/propostas/nova" element={<PropostaForm />} />
            <Route path="/propostas/:id" element={<PropostaForm />} />
            <Route path="/tipos-producao" element={<TiposProducao />} />
            <Route path="/status-comercial" element={<StatusComercial />} />
            <Route path="/transportadoras" element={<Transportadoras />} />
            <Route path="/minha-empresa" element={<MinhaEmpresa />} />
            <Route path="/bancos" element={<Bancos />} />
            <Route path="/permissoes" element={<Permissoes />} />
            <Route path="/dizeres" element={<Dizeres />} />
            <Route path="/grupos" element={<Grupos />} />{' '}
            <Route path="/credenciais-colaboradores" element={<CredenciaisColaboradores />} />
            <Route path="/alteracoes-sistema" element={<AlteracoesSistema />} />
            <Route path="/sugestoes-ideias" element={<SugestoesIdeias />} />
            <Route path="/linhas-whatsapp" element={<LinhasWhatsApp />} />
            <Route path="/webdesk" element={<Webdesk />} />
            <Route path="/itens" element={<Itens />} />
            <Route path="/itens/novo" element={<ItemForm />} />
            <Route path="/itens/:id" element={<ItemForm />} />
            <Route path="/etiquetas" element={<Etiquetas />} />
            <Route path="/movimentacoes" element={<Movimentacoes />} />{' '}
            <Route path="/movimentacoes/novo" element={<MovimentacaoForm />} />
            <Route path="/movimentacoes/:id" element={<MovimentacaoForm />} />
            <Route path="/busca" element={<Busca />} />
          </Route>
        </Route>

        {/* Rota 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <SystemLockProvider>
        <ThemeProvider>
          <TooltipProvider>
            <SessionWarningBanner />
            <SessionExpirationAlert />
            <Toaster />
            <Sonner />
            <AppRoutes />
          </TooltipProvider>
        </ThemeProvider>
      </SystemLockProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
