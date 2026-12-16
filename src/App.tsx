/* Main App Component - MRT Busmar App */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/guardedSonner'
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
import { useAppBrandFavicon } from '@/hooks/use-app-brand-favicon'
import { useBuildRefreshWatcher, BuildRefreshBanner } from '@/hooks/use-build-refresh'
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
import EstoqueChapas from '@/pages/EstoqueChapas'
import Etiquetas from '@/pages/Etiquetas'
import Movimentacoes from '@/pages/Movimentacoes'
import MovimentacaoForm from '@/pages/MovimentacaoForm'
import Vendedores from '@/pages/Vendedores'
import Departamentos from '@/pages/Departamentos'
import TipoCategoriaCusto from '@/pages/TipoCategoriaCusto'

import FormasPagamento from '@/pages/FormasPagamento'
import CondicaoFaturamento from '@/pages/CondicaoFaturamento'
import Financeiro from '@/pages/Financeiro'
import SaudeFinanceira from '@/pages/SaudeFinanceira'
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
import Agenda from '@/pages/Agenda'
import Webdesk from '@/pages/Webdesk'
import AlteracoesSistema from '@/pages/AlteracoesSistema'
import SugestoesIdeias from '@/pages/SugestoesIdeias'
import ZerarDados from '@/pages/ZerarDados'
import CrmLeads from '@/pages/CrmLeads'
import CrmLeadsForm from '@/pages/CrmLeadsForm'
import CrmAtividades from '@/pages/CrmAtividades'
import CrmPosVenda from '@/pages/CrmPosVenda'
import ProducaoUnidades from '@/pages/ProducaoUnidades'
import ProducaoDistribuicao from '@/pages/ProducaoDistribuicao'
import TransferenciaMateriais from '@/pages/TransferenciaMateriais'
import Fornecedores from '@/pages/Fornecedores'
import FornecedorForm from '@/pages/FornecedorForm'
import Patrimonio from '@/pages/Patrimonio'
import Manutencao from '@/pages/Manutencao'
import Compras from '@/pages/Compras'
import CredenciaisColaboradores from '@/pages/CredenciaisColaboradores'
import LinhasWhatsApp from '@/pages/LinhasWhatsApp'
import Bancos from '@/pages/Bancos'
import TaxaJuros from '@/pages/TaxaJuros'
import { Envios } from '@/pages/Envios'
import { ConfigAgentes } from '@/pages/ConfigAgentes'
import { AgentMensagens } from '@/pages/AgentMensagens'
import { MessagingPermissionGate } from '@/components/MessagingPermissionGate'
import { AgentConfigGate } from '@/components/AgentConfigGate'
import Transportadoras from '@/pages/Transportadoras'
import AvaliacaoProposta from '@/pages/AvaliacaoProposta'
import VisualizacaoPropostaPublica from '@/pages/VisualizacaoPropostaPublica'
import VisualizacaoOSPublica from '@/pages/VisualizacaoOSPublica'
import VisualizacaoNotaPublica from '@/pages/VisualizacaoNotaPublica'
import VisualizacaoCompraPublica from '@/pages/VisualizacaoCompraPublica'
import ShortLinkRedirect from '@/pages/ShortLinkRedirect'
import Busca from '@/pages/Busca'
import PontoKiosk from '@/pages/PontoKiosk'
import Manual from '@/pages/Manual'
import NotFound from '@/pages/NotFound'
import RelatorioPropostas from '@/pages/relatorios/RelatorioPropostas'
import RelatorioOrdensServico from '@/pages/relatorios/RelatorioOrdensServico'
import RelatorioFinanceiro from '@/pages/relatorios/RelatorioFinanceiro'
import RelatorioCompras from '@/pages/relatorios/RelatorioCompras'
import RelatorioManutencao from '@/pages/relatorios/RelatorioManutencao'
import RelatorioPatrimonio from '@/pages/relatorios/RelatorioPatrimonio'
import RelatorioAvaliacaoAtendimento from '@/pages/relatorios/RelatorioAvaliacaoAtendimento'
import RelatorioProducaoDistribuicao from '@/pages/relatorios/RelatorioProducaoDistribuicao'
import { useLocation } from 'react-router-dom'
import { RoleRouteGuard } from '@/components/RoleRouteGuard'
import { AdminOnlyRouteGuard } from '@/components/AdminOnlyRouteGuard'
import { SmartModuleRedirect } from '@/components/SmartModuleRedirect'

function AppRoutes() {
  const { isLocked } = useSystemLock()
  const { user, isScreenLocked } = useAuth()
  const location = useLocation()
  // [0.0.859] Detector de build obsoleto: recarrega UMA vez no load/foco quando
  // existe versão publicada mais nova (anti-loop em sessionStorage) e, durante
  // o uso (a cada 60s), só acende o aviso discreto de atualização.
  const buildUpdateAvailable = useBuildRefreshWatcher()

  // Sincroniza o favicon com a marca MRT Busmar (monograma MB azul #2070A0 e logo se cadastrada)
  useAppBrandFavicon()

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
      {/* Aviso discreto "NOVA VERSÃO DISPONÍVEL — CLIQUE PARA ATUALIZAR" (nunca
          recarrega sozinho durante o uso; fora de impressão). */}
      <BuildRefreshBanner visible={buildUpdateAvailable} />
      <Routes>
        {/* Rota do PONTO DA PRODUÇÃO (controlada por permissão de acesso por cargo quando logado) */}
        <Route
          path="/ponto"
          element={
            <RoleRouteGuard moduleKey="ponto_quiosque" moduleName="PONTO DA PRODUÇÃO">
              <PontoKiosk />
            </RoleRouteGuard>
          }
        />

        {/* Rota pública de avaliação do atendimento do cliente */}
        <Route path="/avaliacao/:id" element={<AvaliacaoProposta />} />

        {/* Rota pública de visualização da proposta em tempo real via link compartilhável */}
        <Route path="/p/:token" element={<VisualizacaoPropostaPublica />} />

        {/* Rota pública de visualização da ORDEM DE SERVIÇO em tempo real via link compartilhável (0.0.803) */}
        <Route path="/os/:token" element={<VisualizacaoOSPublica />} />

        {/* Rota pública de visualização + confirmação de recebimento da NOTA FISCAL (0.0.950, Etapa 3) */}
        <Route path="/nota/:token" element={<VisualizacaoNotaPublica />} />

        {/* Rota pública de visualização da FICHA DE COMPRA via link compartilhável (0.0.1346) */}
        <Route path="/compra/:token" element={<VisualizacaoCompraPublica />} />

        {/* Rotas públicas CURTAS de confirmação por WhatsApp (0.0.733):
            /a/<token> → /p/<token>?acao=aprovar&canal=whatsapp
            /r/<token> → /p/<token>?acao=rejeitar&canal=whatsapp */}
        <Route path="/a/:token" element={<ShortLinkRedirect action="aprovar" />} />
        <Route path="/r/:token" element={<ShortLinkRedirect action="rejeitar" />} />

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
            <Route
              path="/painel"
              element={
                <RoleRouteGuard moduleKey="painel" moduleName="PAINEL GERAL">
                  <Painel />
                </RoleRouteGuard>
              }
            />
            {/* CRM - Leads, Atividades & Pós-Venda */}
            <Route path="/crm" element={<SmartModuleRedirect module="crm" />} />
            <Route
              path="/crm/leads"
              element={
                <RoleRouteGuard moduleKey="crm_leads" moduleName="CRM — LEADS">
                  <CrmLeads />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/crm/leads/novo"
              element={
                <RoleRouteGuard moduleKey="crm_leads" moduleName="CRM — NOVO LEAD">
                  <CrmLeadsForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/crm/leads/:id"
              element={
                <RoleRouteGuard moduleKey="crm_leads" moduleName="CRM — EDITAR LEAD">
                  <CrmLeadsForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/crm/atividades"
              element={
                <RoleRouteGuard moduleKey="crm_atividades" moduleName="CRM — ATIVIDADES">
                  <CrmAtividades />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/crm/pos-venda"
              element={
                <RoleRouteGuard moduleKey="crm_pos_venda" moduleName="CRM — PÓS-VENDA">
                  <CrmPosVenda />
                </RoleRouteGuard>
              }
            />
            {/* Manual do Sistema — acessível a todos os autenticados, conteúdo filtrado por permissão */}
            <Route
              path="/manual"
              element={
                <RoleRouteGuard moduleKey="painel" moduleName="MANUAL DO SISTEMA">
                  <Manual />
                </RoleRouteGuard>
              }
            />
            {/* Módulo Produção (Matriz & Filial) */}
            <Route path="/producao" element={<SmartModuleRedirect module="producao" />} />
            <Route
              path="/producao/unidades"
              element={
                <RoleRouteGuard
                  moduleKey="producao_unidades"
                  moduleName="PRODUÇÃO — UNIDADES"
                  allowSenders
                >
                  <ProducaoUnidades />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/producao/distribuicao"
              element={
                <RoleRouteGuard
                  moduleKey="producao_distribuicao"
                  moduleName="PRODUÇÃO — DISTRIBUIÇÃO"
                >
                  <ProducaoDistribuicao />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/producao/transferencia"
              element={
                <RoleRouteGuard
                  moduleKey="transferencia_materiais"
                  moduleName="PRODUÇÃO — TRANSFERÊNCIA DE MATERIAIS"
                >
                  <TransferenciaMateriais />
                </RoleRouteGuard>
              }
            />
            {/* Módulo Fornecedores */}
            <Route
              path="/fornecedores"
              element={
                <RoleRouteGuard moduleKey="fornecedores" moduleName="FORNECEDORES">
                  <Fornecedores />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/fornecedores/novo"
              element={
                <RoleRouteGuard moduleKey="fornecedores" moduleName="NOVO FORNECEDOR">
                  <FornecedorForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/fornecedores/:id"
              element={
                <RoleRouteGuard moduleKey="fornecedores" moduleName="EDITAR FORNECEDOR">
                  <FornecedorForm />
                </RoleRouteGuard>
              }
            />
            {/* Módulo Patrimônio */}
            <Route
              path="/patrimonio"
              element={
                <RoleRouteGuard moduleKey="patrimonio" moduleName="PATRIMÔNIO">
                  <Patrimonio />
                </RoleRouteGuard>
              }
            />
            {/* Módulo Controle de Manutenção */}
            <Route
              path="/manutencao"
              element={
                <RoleRouteGuard moduleKey="manutencao" moduleName="CONTROLE DE MANUTENÇÃO">
                  <Manutencao />
                </RoleRouteGuard>
              }
            />
            {/* Módulo Compras */}
            <Route
              path="/compras"
              element={
                <RoleRouteGuard moduleKey="compras" moduleName="COMPRAS">
                  <Compras />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/clientes"
              element={
                <RoleRouteGuard moduleKey="clientes" moduleName="CLIENTES">
                  <Clientes />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/clientes/novo"
              element={
                <RoleRouteGuard moduleKey="clientes" moduleName="NOVO CLIENTE">
                  <ClienteForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/clientes/:id"
              element={
                <RoleRouteGuard moduleKey="clientes" moduleName="EDITAR CLIENTE">
                  <ClienteForm />
                </RoleRouteGuard>
              }
            />{' '}
            <Route
              path="/colaboradores"
              element={
                <RoleRouteGuard moduleKey="colaboradores" moduleName="COLABORADORES & RH">
                  <Vendedores />
                </RoleRouteGuard>
              }
            />
            <Route path="/vendedores" element={<Navigate to="/colaboradores" replace />} />
            <Route
              path="/departamentos"
              element={
                <RoleRouteGuard moduleKey="departamentos" moduleName="DEPARTAMENTOS">
                  <Departamentos />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/sistema/tipo-categoria-custo"
              element={
                <RoleRouteGuard moduleKey="cost_categories" moduleName="TIPO CATEGORIA DE CUSTO">
                  <TipoCategoriaCusto />
                </RoleRouteGuard>
              }
            />
            {/* Módulos de precificação (Tabela de Preços, Custos Fixos e Variáveis, Simulador de Preço)
                foram removidos do sistema — rotas antigas redirecionam para o painel */}
            <Route path="/sistema/tabela-precos" element={<Navigate to="/painel" replace />} />
            <Route
              path="/sistema/custos-fixos-variaveis"
              element={<Navigate to="/painel" replace />}
            />
            <Route path="/sistema/simulador-preco" element={<Navigate to="/painel" replace />} />
            <Route
              path="/formas-pagamento"
              element={
                <RoleRouteGuard moduleKey="formas_pagamento" moduleName="FORMAS DE PAGAMENTO">
                  <FormasPagamento />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/condicao-faturamento"
              element={
                <RoleRouteGuard
                  moduleKey="condicao_faturamento"
                  moduleName="CONDIÇÃO DE FATURAMENTO"
                >
                  <CondicaoFaturamento />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/financeiro"
              element={
                <RoleRouteGuard moduleKey="financeiro" moduleName="FINANCEIRO">
                  <Financeiro />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/financeiro/inicio"
              element={<SmartModuleRedirect module="financeiro" />}
            />
            <Route
              path="/saude-financeira"
              element={
                <RoleRouteGuard moduleKey="saude_financeira" moduleName="SAÚDE FINANCEIRA">
                  <SaudeFinanceira />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/financeiro/analise-credito"
              element={
                <RoleRouteGuard
                  moduleKey="analise_credito"
                  moduleName="FINANCEIRO — ANÁLISE DE CRÉDITO"
                >
                  <AnaliseCredito />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/ordens-servico"
              element={
                <RoleRouteGuard moduleKey="ordens_servico" moduleName="ORDENS DE SERVIÇO">
                  <OrdensServico />
                </RoleRouteGuard>
              }
            />{' '}
            <Route
              path="/ordens-servico/novo"
              element={
                <RoleRouteGuard moduleKey="ordens_servico" moduleName="NOVA ORDEM DE SERVIÇO">
                  <OrdemServicoForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/ordens-servico/:id"
              element={
                <RoleRouteGuard moduleKey="ordens_servico" moduleName="EDITAR ORDEM DE SERVIÇO">
                  <OrdemServicoForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/propostas"
              element={
                <RoleRouteGuard moduleKey="propostas" moduleName="PROPOSTAS DE SERVIÇO">
                  <PropostasServico />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/propostas/nova"
              element={
                <RoleRouteGuard moduleKey="propostas" moduleName="NOVA PROPOSTA DE SERVIÇO">
                  <PropostaForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/propostas/:id"
              element={
                <RoleRouteGuard moduleKey="propostas" moduleName="EDITAR PROPOSTA DE SERVIÇO">
                  <PropostaForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/tipos-producao"
              element={
                <RoleRouteGuard moduleKey="tipos_producao" moduleName="TIPOS DE SERVIÇO">
                  <TiposProducao />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/status-comercial"
              element={
                <RoleRouteGuard moduleKey="status_comercial" moduleName="STATUS COMERCIAL">
                  <StatusComercial />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/transportadoras"
              element={
                <RoleRouteGuard moduleKey="transportadoras" moduleName="TRANSPORTADORAS">
                  <Transportadoras />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/minha-empresa"
              element={
                <RoleRouteGuard moduleKey="minha_empresa" moduleName="MINHA EMPRESA">
                  <MinhaEmpresa />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/envios"
              element={
                <MessagingPermissionGate moduleName="ENVIOS">
                  <Envios />
                </MessagingPermissionGate>
              }
            />
            <Route
              path="/config-agentes"
              element={
                <AgentConfigGate>
                  <ConfigAgentes />
                </AgentConfigGate>
              }
            />
            <Route
              path="/agentes/mensagens"
              element={
                <MessagingPermissionGate moduleName="MENSAGENS DO AGENTE">
                  <AgentMensagens />
                </MessagingPermissionGate>
              }
            />
            {/* As 4 pastas finais do menu (Comercial, Senhas, Financeiro > Configurações e Sistema)
                ficam EXCLUSIVAS do ADMINISTRADOR — também na navegação direta por rota (0.0.804) */}
            <Route
              path="/bancos"
              element={
                <AdminOnlyRouteGuard moduleName="BANCOS E CONTAS" allowSenders>
                  <Bancos />
                </AdminOnlyRouteGuard>
              }
            />
            {/* [0.0.842] TAXA E JUROS — submenu Financeiro, abaixo de Bancos */}
            <Route
              path="/financeiro/taxa-juros"
              element={
                <AdminOnlyRouteGuard moduleName="TAXA E JUROS" allowSenders>
                  <TaxaJuros />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/permissoes"
              element={
                <AdminOnlyRouteGuard moduleName="PERMISSÕES DE ACESSO">
                  <Permissoes />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/zerar-dados"
              element={
                <AdminOnlyRouteGuard moduleName="ZERAGEM DE DADOS">
                  <ZerarDados />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/dizeres"
              element={
                <AdminOnlyRouteGuard moduleName="NOTAS DO SISTEMA">
                  <Dizeres />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/grupos"
              element={
                <AdminOnlyRouteGuard moduleName="GRUPOS">
                  <Grupos />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/credenciais-colaboradores"
              element={
                <AdminOnlyRouteGuard moduleName="CREDENCIAIS DE COLABORADORES">
                  <CredenciaisColaboradores />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/alteracoes-sistema"
              element={
                <AdminOnlyRouteGuard moduleName="ALTERAÇÕES DO SISTEMA">
                  <AlteracoesSistema />
                </AdminOnlyRouteGuard>
              }
            />
            <Route
              path="/sugestoes-ideias"
              element={
                <RoleRouteGuard moduleKey="sugestoes_ideias" moduleName="SUGESTÕES E IDEIAS">
                  <SugestoesIdeias />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/linhas-whatsapp"
              element={
                <RoleRouteGuard moduleKey="linhas_whatsapp" moduleName="LINHAS DE WHATSAPP">
                  <LinhasWhatsApp />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/agenda"
              element={
                <RoleRouteGuard moduleKey="agenda" moduleName="AGENDA CORPORATIVA">
                  <Agenda />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/webdesk"
              element={
                <RoleRouteGuard moduleKey="webdesk" moduleName="WEBCHAT MRT">
                  <Webdesk />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/itens"
              element={
                <RoleRouteGuard moduleKey="itens" moduleName="PRODUTOS & SERVIÇOS">
                  <Itens />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/itens/novo"
              element={
                <RoleRouteGuard moduleKey="itens" moduleName="NOVO PRODUTO / SERVIÇO">
                  <ItemForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/itens/:id"
              element={
                <RoleRouteGuard moduleKey="itens" moduleName="EDITAR PRODUTO / SERVIÇO">
                  <ItemForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/estoque/chapas"
              element={
                <RoleRouteGuard moduleKey="chapas_estoque" moduleName="ESTOQUE DE CHAPAS">
                  <EstoqueChapas />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/etiquetas"
              element={
                <RoleRouteGuard moduleKey="etiquetas" moduleName="ETIQUETAS">
                  <Etiquetas />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/movimentacoes"
              element={
                <RoleRouteGuard moduleKey="movimentacoes" moduleName="MOVIMENTAÇÕES DE ESTOQUE">
                  <Movimentacoes />
                </RoleRouteGuard>
              }
            />{' '}
            <Route
              path="/movimentacoes/novo"
              element={
                <RoleRouteGuard moduleKey="movimentacoes" moduleName="NOVA MOVIMENTAÇÃO">
                  <MovimentacaoForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/movimentacoes/:id"
              element={
                <RoleRouteGuard moduleKey="movimentacoes" moduleName="EDITAR MOVIMENTAÇÃO">
                  <MovimentacaoForm />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/busca"
              element={
                <RoleRouteGuard moduleKey="busca" moduleName="BUSCA GLOBAL">
                  <Busca />
                </RoleRouteGuard>
              }
            />
            {/* Relatórios do Sistema */}
            <Route path="/relatorios" element={<SmartModuleRedirect module="relatorios" />} />
            <Route
              path="/relatorios/propostas"
              element={
                <RoleRouteGuard moduleKey="propostas" moduleName="RELATÓRIO DE PROPOSTAS">
                  <RelatorioPropostas />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/ordens-servico"
              element={
                <RoleRouteGuard
                  moduleKey="ordens_servico"
                  moduleName="RELATÓRIO DE ORDENS DE SERVIÇO"
                >
                  <RelatorioOrdensServico />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/financeiro"
              element={
                <RoleRouteGuard moduleKey="financeiro" moduleName="RELATÓRIO FINANCEIRO">
                  <RelatorioFinanceiro />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/compras"
              element={
                <RoleRouteGuard moduleKey="compras" moduleName="RELATÓRIO DE COMPRAS">
                  <RelatorioCompras />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/manutencao"
              element={
                <RoleRouteGuard
                  moduleKey="manutencao"
                  moduleName="RELATÓRIO DE CONTROLE DE MANUTENÇÃO"
                >
                  <RelatorioManutencao />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/patrimonio"
              element={
                <RoleRouteGuard moduleKey="patrimonio" moduleName="RELATÓRIO DE PATRIMÔNIO">
                  <RelatorioPatrimonio />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/avaliacao-atendimento"
              element={
                <RoleRouteGuard
                  moduleKey="relatorios"
                  moduleName="RELATÓRIO DE AVALIAÇÃO POR ATENDIMENTO"
                >
                  <RelatorioAvaliacaoAtendimento />
                </RoleRouteGuard>
              }
            />
            <Route
              path="/relatorios/producao-distribuicao"
              element={
                <RoleRouteGuard
                  moduleKey="producao_distribuicao"
                  moduleName="RELATÓRIO DE PRODUÇÃO/DISTRIBUIÇÃO"
                >
                  <RelatorioProducaoDistribuicao />
                </RoleRouteGuard>
              }
            />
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
