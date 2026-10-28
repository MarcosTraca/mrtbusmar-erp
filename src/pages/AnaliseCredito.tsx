import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CreditCard,
  Search,
  CheckCircle2,
  Clock,
  Ban,
  FileText,
  DollarSign,
  AlertTriangle,
  Loader2,
  Building2,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  FileCheck,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { checkBillingPermission, type BillingPermissionResult } from '@/services/billingPermissions'
import {
  type ClientModel,
  type CreditStatus,
  getClients,
  getClientAttachmentUrl,
  updateClient,
} from '@/services/clients'
import {
  CREDIT_STATUS_LABELS,
  CREDIT_STATUS_BADGE_CLASSES,
  getCreditAnalysisHistory,
  type CreditAnalysisHistoryModel,
} from '@/services/creditAnalysis'
import { createBillingReleaseHistory } from '@/services/billingReleaseHistory'
import {
  getClientCreditBalance,
  type ClientCreditBalanceSummary,
} from '@/services/billingConditions'
import {
  formatCurrencyBRL,
  formatDate2Digits,
  parseCurrencyInput,
  formatCurrencyValue,
} from '@/lib/formatters'

type FilterTab = 'todos' | CreditStatus

export default function AnaliseCredito() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [clients, setClients] = useState<ClientModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<FilterTab>('todos')

  // Permissões de liberação (Admin ou Financeiro)
  const [permission, setPermission] = useState<BillingPermissionResult>({
    canRelease: false,
    isAdmin: false,
    isFinanceRole: false,
    isSellerRole: false,
    canViewBillingConditions: false,
    canManageBillingConditions: false,
    roleTitle: '',
  })

  // Modal de Conclusão / Atualização de Análise (Apenas Consulta / Ficha)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedClient, setSelectedClient] = useState<ClientModel | null>(null)

  // Modal canônico de Liberação / Ação Financeira (0.0.384 unificado)
  const [actionModalOpen, setActionModalOpen] = useState(false)
  const [actionClient, setActionClient] = useState<ClientModel | null>(null)
  const [actionType, setActionType] = useState<'aprovar' | 'nao_liberar'>('aprovar')
  const [releaseMode, setReleaseMode] = useState<'com_limite' | 'sem_limite'>('sem_limite')
  const [modalCreditLimitInput, setModalCreditLimitInput] = useState('')
  const [processingAction, setProcessingAction] = useState(false)

  // Saldo e histórico financeiro do cliente em análise
  const [clientCreditSummary, setClientCreditSummary] = useState<ClientCreditBalanceSummary>({
    creditLimit: 0,
    hasLimit: false,
    openTitlesTotal: 0,
    availableBalance: 0,
    isOverLimit: false,
  })

  // Histórico do cliente selecionado no modal
  const [clientHistory, setClientHistory] = useState<CreditAnalysisHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Carrega permissões
  useEffect(() => {
    checkBillingPermission(user).then(setPermission)
  }, [user])

  // Busca dados de clientes
  const fetchClients = useCallback(async () => {
    setLoading(true)
    try {
      const allClients = await getClients()
      setClients(allClients)

      // Se houver parâmetro `client` na URL, abre automaticamente o modal para análise
      const clientIdParam = searchParams.get('client')
      if (clientIdParam) {
        const found = allClients.find((c) => c.id === clientIdParam)
        if (found) {
          if (permission.canRelease) {
            openActionModal(found, 'aprovar')
          } else {
            openAnalysisModal(found)
          }
        }
      }
    } catch (err) {
      console.error('Erro ao buscar clientes para análise:', err)
      toast({
        title: 'Erro',
        description: 'Falha ao carregar lista de análise de crédito.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [searchParams, toast])

  useEffect(() => {
    fetchClients()
  }, [fetchClients])

  // Realtime para atualizar status caso outro operador altere
  useRealtime('clients', () => fetchClients(), true)

  // Contadores por etapa
  const counts = useMemo(() => {
    const res: Record<FilterTab, number> = {
      todos: clients.length,
      enviado_analise: 0,
      em_analise: 0,
      liberado_limite: 0,
      somente_a_vista: 0,
      bloqueado: 0,
    }
    clients.forEach((c) => {
      const st = (c.credit_status ||
        (c.billing_released ? 'liberado_limite' : 'somente_a_vista')) as CreditStatus
      if (res[st] !== undefined) {
        res[st]++
      }
    })
    return res
  }, [clients])

  // Filtragem
  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const effectiveStatus: CreditStatus =
        (c.credit_status as CreditStatus) ||
        (c.billing_released ? 'liberado_limite' : 'somente_a_vista')

      if (activeTab !== 'todos' && effectiveStatus !== activeTab) {
        return false
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const matchName = (c.name || '').toLowerCase().includes(q)
        const matchCnpj = (c.cnpj || '').toLowerCase().includes(q)
        const matchCpf = (c.cpf || '').toLowerCase().includes(q)
        const matchCity = (c.city || '').toLowerCase().includes(q)
        const matchPhone = (c.phone || '').includes(q) || (c.whatsapp || '').includes(q)
        return matchName || matchCnpj || matchCpf || matchCity || matchPhone
      }

      return true
    })
  }, [clients, activeTab, searchQuery])

  // Abrir modal de liberação/ação financeira
  const openActionModal = async (client: ClientModel, type: 'aprovar' | 'nao_liberar') => {
    if (!permission.canRelease) {
      toast({
        title: 'ACESSO RESTRITO',
        description:
          'A LIBERAÇÃO DE FATURAMENTO É PERMITIDA APENAS PARA FINANCEIRO OU ADMINISTRADOR.',
        variant: 'destructive',
      })
      return
    }

    setActionClient(client)
    setActionType(type)

    if (type === 'aprovar') {
      const currentLimitVal = Number(client.credit_limit || client.approved_credit || 0)
      if (currentLimitVal > 0) {
        setReleaseMode('com_limite')
        setModalCreditLimitInput(formatCurrencyValue(currentLimitVal))
      } else {
        setReleaseMode('sem_limite')
        setModalCreditLimitInput('')
      }
    }

    setActionModalOpen(true)

    // Busca saldo atualizado
    try {
      const summary = await getClientCreditBalance(
        client.id,
        Number(client.credit_limit || client.approved_credit || 0),
      )
      setClientCreditSummary(summary)
    } catch (err) {
      console.warn('Erro ao carregar saldo de crédito do cliente:', err)
    }
  }

  // Executar ação de liberação financeira (APROVADO com/sem limite OU NÃO LIBERADO)
  const handleExecuteFinancialAction = async () => {
    if (!actionClient) return
    if (!permission.canRelease) {
      toast({
        title: 'ACESSO RESTRITO',
        description:
          'A LIBERAÇÃO DE FATURAMENTO É PERMITIDA APENAS PARA FINANCEIRO OU ADMINISTRADOR.',
        variant: 'destructive',
      })
      return
    }

    setProcessingAction(true)
    const isApprove = actionType === 'aprovar'
    const newBillingReleased = isApprove
    const newCondition = isApprove ? 'FATURAMENTO LIBERADO' : 'À VISTA'
    const nowIso = new Date().toISOString()
    const operatorName = (user?.name || user?.email || 'FINANCEIRO').toUpperCase()
    const prevCond = (
      actionClient.billing_condition ||
      (actionClient.billing_released ? 'FATURAMENTO LIBERADO' : 'À VISTA')
    ).toUpperCase()

    let newCreditLimitNum = 0
    let modalidadeLabel = 'NÃO LIBERADO (À VISTA)'
    let historyNotes = ''

    if (isApprove) {
      if (releaseMode === 'com_limite') {
        newCreditLimitNum = parseCurrencyInput(modalCreditLimitInput)
        modalidadeLabel = 'COM LIMITE DE CRÉDITO'
        historyNotes = `LIBERAÇÃO COM LIMITE DE CRÉDITO: ${formatCurrencyBRL(newCreditLimitNum)}. CONDIÇÃO ALTERADA DE [${prevCond}] PARA [FATURAMENTO LIBERADO] PELO FINANCEIRO/ADMINISTRADOR (${operatorName}).`
      } else {
        newCreditLimitNum = 0
        modalidadeLabel = 'SEM LIMITE DE CRÉDITO'
        historyNotes = `LIBERAÇÃO SEM LIMITE DE CRÉDITO (SEM LIMITE INFORMADO). CONDIÇÃO ALTERADA DE [${prevCond}] PARA [FATURAMENTO LIBERADO] PELO FINANCEIRO/ADMINISTRADOR (${operatorName}).`
      }
    } else {
      newCreditLimitNum = 0
      historyNotes = `CONDIÇÃO ALTERADA DE [${prevCond}] PARA [À VISTA] PELO FINANCEIRO/ADMINISTRADOR (${operatorName}).`
    }

    const newCreditStatus: CreditStatus = isApprove ? 'liberado_limite' : 'somente_a_vista'

    try {
      // 1. Atualiza o cadastro do cliente via clients.ts
      const clientUpdatePayload: Partial<ClientModel> = {
        billing_released: newBillingReleased,
        billing_condition: newCondition,
        credit_status: newCreditStatus,
        release_responsible: isApprove ? operatorName : '',
        release_date: isApprove ? nowIso : '',
        credit_analyzed_at: nowIso,
        credit_analyzed_by_name: operatorName,
        credit_analyzed_by_user: user?.id,
        credit_limit: isApprove ? (releaseMode === 'com_limite' ? newCreditLimitNum : 0) : 0,
        approved_credit: isApprove ? (releaseMode === 'com_limite' ? newCreditLimitNum : 0) : 0,
      }
      await updateClient(actionClient.id, clientUpdatePayload)

      // 2. Grava registro formal na coleção billing_release_history em CAIXA ALTA
      await createBillingReleaseHistory({
        client: actionClient.id,
        billing_released: newBillingReleased,
        status_label: isApprove ? `FATURAMENTO LIBERADO (${modalidadeLabel})` : 'À VISTA',
        responsible_name: operatorName,
        responsible_user: user?.id,
        notes: historyNotes,
      })

      toast({
        title: isApprove ? 'FATURAMENTO LIBERADO' : 'CONDIÇÃO DEFINIDA: À VISTA',
        description: isApprove
          ? `O CLIENTE ${actionClient.name.toUpperCase()} FOI APROVADO PARA FATURAMENTO (${modalidadeLabel}) POR ${operatorName}.`
          : `O CLIENTE ${actionClient.name.toUpperCase()} FOI RETORNADO PARA A CONDIÇÃO À VISTA POR ${operatorName}.`,
      })

      setActionModalOpen(false)
      setActionClient(null)
      if (searchParams.get('client')) {
        setSearchParams({})
      }
      fetchClients()
    } catch (err: any) {
      console.error('Erro ao salvar liberação de crédito:', err)
      toast({
        title: 'ERRO NA OPERAÇÃO',
        description: (
          err?.message || 'NÃO FOI POSSÍVEL ATUALIZAR A CONDIÇÃO FINANCEIRA DO CLIENTE.'
        ).toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setProcessingAction(false)
    }
  }

  // Abrir modal de visualização de ficha/detalhes
  const openAnalysisModal = async (client: ClientModel) => {
    setSelectedClient(client)
    setModalOpen(true)

    // Busca histórico do cliente
    setLoadingHistory(true)
    try {
      const hist = await getCreditAnalysisHistory(client.id, 10)
      setClientHistory(hist)
    } catch (err) {
      console.warn('Erro ao carregar histórico:', err)
      setClientHistory([])
    } finally {
      setLoadingHistory(false)
    }
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#DCE8D6]">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#EDF4E9] text-[#2E7D32] border border-[#A5D6A7]">
              <CreditCard className="h-5 w-5" />
            </span>
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E] uppercase">
              ANÁLISE DE CRÉDITO
            </h1>
          </div>
          <p className="text-xs text-[#6E7A68] mt-1 uppercase">
            GESTÃO DE FATURAMENTO, AUTORIZAÇÃO DE PRAZO E CONCESSÃO DE LIMITE DE CRÉDITO (MÓDULO
            FINANCEIRO)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchClients}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 uppercase"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            ATUALIZAR
          </Button>

          <Link to="/condicao-faturamento">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#2E7D32] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5 uppercase"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#5B8C51]" />
              CONDIÇÕES DE FATURAMENTO →
            </Button>
          </Link>

          <Link to="/financeiro">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 px-3.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] text-xs font-semibold uppercase"
            >
              ABRIR FINANCEIRO GERAL →
            </Button>
          </Link>
        </div>
      </div>

      {/* Alerta de Perfil de Acesso */}
      {!permission.canRelease && (
        <div className="p-3.5 rounded-2xl bg-[#FFF8E6] border border-[#FDE68A] flex items-center gap-3 text-xs text-[#8F6306] uppercase">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B85D19]" />
          <span>
            <strong>MODO DE CONSULTA:</strong> O SEU USUÁRIO NÃO POSSUI PERFIL DE{' '}
            <em>FINANCEIRO</em> OU <em>ADMINISTRADOR</em>. É POSSÍVEL VISUALIZAR OS STATUS E
            SOLICITAR ANÁLISE, PORÉM A APROVAÇÃO E CONCESSÃO DE LIMITE SÃO RESTRITAS.
          </span>
        </div>
      )}

      {/* Abas de Etapas/Filtros */}
      <div className="flex flex-wrap items-center gap-2 pb-1 border-b border-[#EDF4E9]">
        <button
          type="button"
          onClick={() => setActiveTab('todos')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'todos'
              ? 'bg-[#22301E] text-white shadow-xs'
              : 'bg-white border border-[#DCE8D6] text-[#556350] hover:bg-[#F8FAF7]'
          }`}
        >
          <span>TODOS</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
              activeTab === 'todos' ? 'bg-white/20 text-white' : 'bg-[#EDF4E9] text-[#2E7D32]'
            }`}
          >
            {counts.todos}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('enviado_analise')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'enviado_analise'
              ? 'bg-[#B85D19] text-white shadow-xs'
              : 'bg-[#FFF7ED] border border-[#FED7AA] text-[#B85D19] hover:bg-[#FFEDD5]'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>ENVIADO PARA ANÁLISE</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#B85D19]">
            {counts.enviado_analise}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('em_analise')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'em_analise'
              ? 'bg-[#1D4ED8] text-white shadow-xs'
              : 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#DBEAFE]'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span>EM ANÁLISE</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#1D4ED8]">
            {counts.em_analise}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('liberado_limite')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'liberado_limite'
              ? 'bg-[#2E7D32] text-white shadow-xs'
              : 'bg-[#EDF4E9] border border-[#A5D6A7] text-[#2E7D32] hover:bg-[#DCE8D6]'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>LIBERADO COM LIMITE</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#2E7D32]">
            {counts.liberado_limite}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('somente_a_vista')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'somente_a_vista'
              ? 'bg-[#8F6306] text-white shadow-xs'
              : 'bg-[#FEF3D6] border border-[#FDE68A] text-[#8F6306] hover:bg-[#FEEDB3]'
          }`}
        >
          <DollarSign className="h-3.5 w-3.5" />
          <span>SOMENTE À VISTA</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#8F6306]">
            {counts.somente_a_vista}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bloqueado')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'bloqueado'
              ? 'bg-[#C76A5A] text-white shadow-xs'
              : 'bg-[#FDF2F0] border border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FBE4E1]'
          }`}
        >
          <Ban className="h-3.5 w-3.5" />
          <span>BLOQUEADO</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#C76A5A]">
            {counts.bloqueado}
          </span>
        </button>
      </div>

      {/* Barra de Pesquisa e Resumo */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-[#DCE8D6]">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8FB887]" />
          <Input
            type="text"
            placeholder="BUSCAR CLIENTE POR RAZÃO SOCIAL, CNPJ, CPF, CIDADE OU TELEFONE..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value.toUpperCase())}
            className="pl-10 h-10 rounded-xl border-[#DCE8D6] text-xs bg-[#FCFDFC] focus:bg-white uppercase"
          />
        </div>

        <div className="text-xs text-[#6E7A68] px-2 flex items-center gap-1.5 shrink-0 uppercase">
          <span>EXIBINDO:</span>
          <strong className="text-[#22301E]">{filteredClients.length}</strong>
          <span>DE {clients.length} CLIENTE(S)</span>
        </div>
      </div>

      {/* Listagem em Tabela e Cards */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-[#DCE8D6]">
          <Loader2 className="h-8 w-8 animate-spin text-[#5B8C51] mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68] uppercase">CARREGANDO CARTEIRA DE CLIENTES...</p>
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-[#DCE8D6]">
          <CreditCard className="h-10 w-10 text-[#8FB887] mx-auto mb-2 opacity-50" />
          <p className="font-semibold text-sm text-[#22301E] uppercase">
            NENHUM CLIENTE ENCONTRADO
          </p>
          <p className="text-xs text-[#6E7A68] mt-1 uppercase">
            NENHUM REGISTRO CORRESPONDE AOS FILTROS SELECIONADOS.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs uppercase">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68] font-semibold">
                  <th className="py-3 px-4">CLIENTE / DOCUMENTO</th>
                  <th className="py-3 px-4">STATUS DE CRÉDITO</th>
                  <th className="py-3 px-4">PROPOSTA</th>
                  <th className="py-3 px-4 text-right">LIMITE DE CRÉDITO</th>
                  <th className="py-3 px-4">CONDIÇÃO LIBERADA</th>
                  <th className="py-3 px-4">ÚLTIMA ANÁLISE</th>
                  <th className="py-3 px-4 text-center">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {filteredClients.map((client) => {
                  const effectiveStatus: CreditStatus =
                    (client.credit_status as CreditStatus) ||
                    (client.billing_released ? 'liberado_limite' : 'somente_a_vista')

                  const badgeClass =
                    CREDIT_STATUS_BADGE_CLASSES[effectiveStatus] ||
                    CREDIT_STATUS_BADGE_CLASSES.somente_a_vista

                  const currentLimit = client.credit_limit ?? client.approved_credit ?? 0

                  return (
                    <tr key={client.id} className="hover:bg-[#FAFCF9] transition-colors">
                      {/* Cliente */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          <Link
                            to={`/clientes/${client.id}`}
                            className="font-bold text-xs text-[#22301E] hover:text-[#2E7D32] hover:underline flex items-center gap-1.5"
                          >
                            <Building2 className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                            <span>{client.name}</span>
                          </Link>
                          <div className="flex items-center gap-2 text-[11px] text-[#6E7A68] font-mono">
                            <span>{client.cnpj || client.cpf || 'SEM DOCUMENTO'}</span>
                            {client.city && (
                              <span>
                                • {client.city}/{client.state || 'RJ'}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Status de Crédito */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeClass.bg} ${badgeClass.text} ${badgeClass.border}`}
                        >
                          {effectiveStatus === 'liberado_limite' && (
                            <CheckCircle2 className="h-3 w-3" />
                          )}
                          {effectiveStatus === 'enviado_analise' && <Clock className="h-3 w-3" />}
                          {effectiveStatus === 'em_analise' && <Search className="h-3 w-3" />}
                          {effectiveStatus === 'somente_a_vista' && (
                            <DollarSign className="h-3 w-3" />
                          )}
                          {effectiveStatus === 'bloqueado' && <Ban className="h-3 w-3" />}
                          <span>
                            {(
                              CREDIT_STATUS_LABELS[effectiveStatus] || effectiveStatus
                            ).toUpperCase()}
                          </span>
                        </span>
                      </td>

                      {/* Proposta Vinculada */}
                      <td className="py-3.5 px-4 text-xs">
                        {client.credit_proposal_number ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F0F5EE] border border-[#DCE8D6] font-mono font-bold text-[11px] text-[#2E7D32]">
                            <FileText className="h-3 w-3 text-[#5B8C51]" />
                            {client.credit_proposal_number.startsWith('PS')
                              ? client.credit_proposal_number
                              : `PS Nº ${client.credit_proposal_number}`}
                          </span>
                        ) : (
                          <span className="text-gray-400 font-mono text-[11px]">—</span>
                        )}
                      </td>

                      {/* Limite */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-xs text-[#22301E]">
                        {effectiveStatus === 'liberado_limite' && currentLimit > 0 ? (
                          <span className="text-[#2E7D32]">{formatCurrencyBRL(currentLimit)}</span>
                        ) : (
                          <span className="text-[#6E7A68] font-normal">—</span>
                        )}
                      </td>

                      {/* Condição */}
                      <td className="py-3.5 px-4 text-xs text-[#22301E]">
                        {(
                          client.payment_term ||
                          (client.billing_released ? 'FATURAMENTO LIBERADO' : 'SOMENTE À VISTA')
                        ).toUpperCase()}
                      </td>

                      {/* Última Análise */}
                      <td className="py-3.5 px-4 text-xs text-[#6E7A68]">
                        {client.credit_analyzed_at ? (
                          <div>
                            <span className="font-mono">
                              {formatDate2Digits(client.credit_analyzed_at)}
                            </span>
                            {client.credit_analyzed_by_name && (
                              <p className="text-[10px] text-[#556350] truncate max-w-[130px]">
                                POR: {client.credit_analyzed_by_name.toUpperCase()}
                              </p>
                            )}
                          </div>
                        ) : client.credit_requested_at ? (
                          <div>
                            <span className="font-mono text-[#B85D19]">
                              SOLICITADO EM {formatDate2Digits(client.credit_requested_at)}
                            </span>
                            {client.credit_requested_by_name && (
                              <p className="text-[10px] text-[#B85D19] truncate max-w-[130px]">
                                POR: {client.credit_requested_by_name.toUpperCase()}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 italic text-[11px]">SEM REGISTRO</span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {permission.canRelease ? (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => openActionModal(client, 'aprovar')}
                                className="h-8 px-2.5 rounded-xl bg-[#2E7D32] hover:bg-[#1E5D22] text-white text-[11px] font-bold uppercase flex items-center gap-1 shadow-2xs"
                                title="LIBERAR CLIENTE PARA FATURAMENTO COM OU SEM LIMITE"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>APROVAR</span>
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openActionModal(client, 'nao_liberar')}
                                className="h-8 px-2.5 rounded-xl border-[#F5C2BC] text-[#C76A5A] hover:bg-[#FDF2F0] text-[11px] font-bold uppercase flex items-center gap-1"
                                title="RETORNAR CLIENTE PARA A CONDIÇÃO À VISTA"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>NÃO LIBERADO</span>
                              </Button>
                            </>
                          ) : null}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openAnalysisModal(client)}
                            className="h-8 px-2.5 rounded-xl bg-[#F4F8F2] text-[#3F6B37] hover:bg-[#EDF4E9] text-[11px] font-bold uppercase flex items-center gap-1 border border-[#DCE8D6]"
                            title="VISUALIZAR DETALHES E DOCUMENTAÇÃO DO CLIENTE"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>VER DETALHES</span>
                          </Button>

                          <Link to={`/clientes/${client.id}`}>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 rounded-xl text-[#6E7A68] hover:text-[#22301E] hover:bg-[#F4F8F2]"
                              title="ABRIR FICHA DO CLIENTE"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CANÔNICO DE LIBERAÇÃO PARA FATURAMENTO: COM OU SEM LIMITE DE CRÉDITO OU NÃO LIBERADO */}
      <Dialog
        open={actionModalOpen}
        onOpenChange={(open) => {
          if (!open) {
            setActionModalOpen(false)
            setActionClient(null)
          }
        }}
      >
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#22301E] uppercase flex items-center gap-2">
              {actionType === 'aprovar' ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-[#2E7D32]" />
                  <span>LIBERAR PARA FATURAMENTO</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-5 w-5 text-[#C76A5A]" />
                  <span>CONFIRMAR RETORNO PARA À VISTA</span>
                </>
              )}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2 uppercase">
              {actionType === 'aprovar' ? (
                <>
                  ESCOLHA A MODALIDADE DE LIBERAÇÃO PARA O CLIENTE{' '}
                  <strong>"{actionClient?.name}"</strong>. AMBAS GRAVAM A CONDIÇÃO{' '}
                  <strong>FATURAMENTO LIBERADO</strong> E REGISTRAM A MODALIDADE NO HISTÓRICO COM O
                  SEU USUÁRIO RESPONSÁVEL.
                </>
              ) : (
                <>
                  VOCÊ ESTÁ PRESTES A DEFINIR O CLIENTE <strong>"{actionClient?.name}"</strong> COM
                  CONDIÇÃO <strong>À VISTA</strong> (NÃO LIBERADO). ESTA AÇÃO BLOQUEARÁ FATURAMENTO
                  A PRAZO E SERÁ REGISTRADA NO HISTÓRICO.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {actionType === 'aprovar' ? (
            <div className="py-2 space-y-4">
              {/* Seleção de Modalidade: Com Limite ou Sem Limite */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setReleaseMode('com_limite')}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 uppercase ${
                    releaseMode === 'com_limite'
                      ? 'bg-[#EDF4E9] border-[#2E7D32] ring-2 ring-[#2E7D32]/30 shadow-xs'
                      : 'bg-white border-[#DCE8D6] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#22301E] flex items-center gap-1.5">
                      <CreditCard className="h-4 w-4 text-[#2E7D32]" />
                      <span>LIBERAR COM LIMITE DE CRÉDITO</span>
                    </span>
                    <span
                      className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                        releaseMode === 'com_limite'
                          ? 'border-[#2E7D32] bg-[#2E7D32]'
                          : 'border-[#A6B2A0] bg-white'
                      }`}
                    >
                      {releaseMode === 'com_limite' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#6E7A68] font-medium leading-relaxed">
                    ESTIPULA UM TETO DE CRÉDITO PARA CONTROLE AUTOMÁTICO DE SALDO E NOVAS VENDAS A
                    PRAZO.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setReleaseMode('sem_limite')}
                  className={`p-3.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2 uppercase ${
                    releaseMode === 'sem_limite'
                      ? 'bg-[#EDF4E9] border-[#2E7D32] ring-2 ring-[#2E7D32]/30 shadow-xs'
                      : 'bg-white border-[#DCE8D6] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#22301E] flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-[#2E7D32]" />
                      <span>LIBERAR SEM LIMITE DE CRÉDITO</span>
                    </span>
                    <span
                      className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                        releaseMode === 'sem_limite'
                          ? 'border-[#2E7D32] bg-[#2E7D32]'
                          : 'border-[#A6B2A0] bg-white'
                      }`}
                    >
                      {releaseMode === 'sem_limite' && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                      )}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#6E7A68] font-medium leading-relaxed">
                    LIBERA O CLIENTE PARA FATURAMENTO SEM FIXAR VALOR MÁXIMO (SEM LIMITE INFORMADO).
                  </p>
                </button>
              </div>

              {/* Campo para informar/editar o limite quando modalidade "com_limite" */}
              {releaseMode === 'com_limite' && (
                <div className="p-3.5 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-2 uppercase">
                  <Label
                    htmlFor="modalCreditLimitInput"
                    className="text-xs font-bold text-[#22301E] flex items-center justify-between"
                  >
                    <span>VALOR DO LIMITE DE CRÉDITO (R$) *</span>
                    <span className="text-[10px] text-[#6E7A68] font-normal">
                      INFORME OU AJUSTE O VALOR
                    </span>
                  </Label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6E7A68]">
                      R$
                    </span>
                    <Input
                      id="modalCreditLimitInput"
                      type="text"
                      placeholder="0,00"
                      value={modalCreditLimitInput}
                      onChange={(e) => setModalCreditLimitInput(e.target.value)}
                      className="h-11 pl-11 rounded-xl border-[#8FB887] text-sm font-mono font-bold text-[#2E7D32] bg-white uppercase"
                      autoFocus
                    />
                  </div>
                  <p className="text-[10px] text-[#6E7A68]">
                    SE JÁ HOUVER LIMITE NO CADASTRO, ELE FOI TRAZIDO PREENCHIDO ACIMA E PODE SER
                    ALTERADO.
                  </p>
                </div>
              )}

              {/* Resumo da Liberação */}
              <div className="text-xs bg-[#FAFCF9] p-3 rounded-2xl border border-[#DCE8D6] space-y-1.5 uppercase">
                <div className="flex justify-between">
                  <span className="text-[#6E7A68]">CLIENTE:</span>
                  <strong className="text-[#22301E]">
                    {actionClient?.name || 'NÃO INFORMADO'}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6E7A68]">RESPONSÁVEL:</span>
                  <strong className="text-[#3F6B37]">
                    {(user?.name || user?.email || 'FINANCEIRO').toUpperCase()}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6E7A68]">CONDIÇÃO RESULTANTE:</span>
                  <strong className="text-[#2E7D32]">FATURAMENTO LIBERADO</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6E7A68]">MODALIDADE:</span>
                  <strong className="text-[#2E7D32]">
                    {releaseMode === 'com_limite'
                      ? `COM LIMITE (${modalCreditLimitInput ? formatCurrencyBRL(parseCurrencyInput(modalCreditLimitInput)) : 'A DEFINIR'})`
                      : 'SEM LIMITE DE CRÉDITO (SEM LIMITE INFORMADO)'}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-3 text-xs bg-[#F8FAF7] p-3 rounded-2xl border border-[#DCE8D6] space-y-1.5 uppercase">
              <div className="flex justify-between">
                <span className="text-[#6E7A68]">CLIENTE:</span>
                <strong className="text-[#22301E]">{actionClient?.name || 'NÃO INFORMADO'}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7A68]">RESPONSÁVEL:</span>
                <strong className="text-[#3F6B37]">
                  {(user?.name || user?.email || 'FINANCEIRO').toUpperCase()}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7A68]">NOVA CONDIÇÃO:</span>
                <strong className="text-[#C76A5A]">À VISTA</strong>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              disabled={processingAction}
              onClick={() => {
                setActionModalOpen(false)
                setActionClient(null)
              }}
              className="rounded-xl border-[#DCE8D6] uppercase text-xs"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={processingAction}
              onClick={handleExecuteFinancialAction}
              className={`rounded-xl text-white uppercase text-xs font-bold flex items-center gap-1.5 ${
                actionType === 'aprovar'
                  ? 'bg-[#2E7D32] hover:bg-[#1B5E20]'
                  : 'bg-[#C76A5A] hover:bg-[#B83E2C]'
              }`}
            >
              {processingAction ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  GRAVANDO...
                </>
              ) : actionType === 'aprovar' ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {releaseMode === 'com_limite'
                      ? 'CONFIRMAR LIBERAÇÃO COM LIMITE'
                      : 'CONFIRMAR LIBERAÇÃO SEM LIMITE'}
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-3.5 w-3.5" />
                  <span>SIM, DEFINIR À VISTA</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DE VISUALIZAÇÃO DE DETALHES DA ANÁLISE DE CRÉDITO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 border-[#DCE8D6]">
          <DialogHeader className="border-b border-[#EDF4E9] pb-3">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[#EDF4E9] text-[#2E7D32]">
                <CreditCard className="h-5 w-5" />
              </span>
              <div>
                <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] uppercase">
                  FICHA DE ANÁLISE: {selectedClient?.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] uppercase">
                  VISUALIZAÇÃO DA DOCUMENTAÇÃO, DADOS CADASTRAIS E HISTÓRICO DE CRÉDITO.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {selectedClient && (
            <div className="space-y-4 pt-2">
              {/* Card Resumo do Cliente */}
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-2 text-xs uppercase">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[11px] text-[#6E7A68]">CNPJ / CPF:</span>
                    <p className="font-mono font-bold text-[#22301E]">
                      {selectedClient.cnpj || selectedClient.cpf || 'NÃO CADASTRADO'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#6E7A68]">TELEFONE / CONTATO:</span>
                    <p className="font-semibold text-[#22301E]">
                      {selectedClient.phone || selectedClient.whatsapp || 'NÃO CADASTRADO'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#6E7A68]">CONDIÇÃO ATUAL:</span>
                    <p className="font-bold text-[#2E7D32]">
                      {selectedClient.billing_condition ||
                        (selectedClient.billing_released ? 'FATURAMENTO LIBERADO' : 'À VISTA')}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#6E7A68]">LIMITE DE CRÉDITO:</span>
                    <p className="font-mono font-bold text-[#22301E]">
                      {Number(selectedClient.credit_limit || selectedClient.approved_credit || 0) >
                      0
                        ? formatCurrencyBRL(
                            Number(
                              selectedClient.credit_limit || selectedClient.approved_credit || 0,
                            ),
                          )
                        : selectedClient.billing_released
                          ? 'SEM LIMITE INFORMADO'
                          : 'SEM LIMITE FIXADO'}
                    </p>
                  </div>
                  {selectedClient.credit_proposal_number && (
                    <div className="col-span-1 sm:col-span-2 pt-1 border-t border-[#E3EDE0]">
                      <span className="text-[11px] text-[#6E7A68]">PROPOSTA VINCULADA:</span>
                      <p className="font-mono font-bold text-xs text-[#2E7D32]">
                        {selectedClient.credit_proposal_number.startsWith('PS')
                          ? selectedClient.credit_proposal_number
                          : `PS Nº ${selectedClient.credit_proposal_number}`}
                      </p>
                    </div>
                  )}
                </div>

                {/* Documentação Anexada */}
                <div className="pt-2 border-t border-[#E3EDE0]">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[11px] font-semibold text-[#22301E] flex items-center gap-1.5">
                      <FileCheck className="h-3.5 w-3.5 text-[#5B8C51]" />
                      DOCUMENTAÇÃO ANEXA ({selectedClient.attachments?.length || 0} ARQUIVO(S)):
                    </span>
                    <Link
                      to={`/clientes/${selectedClient.id}`}
                      target="_blank"
                      className="text-[10px] text-[#3F6B37] font-semibold hover:underline flex items-center gap-1"
                    >
                      ABRIR FICHA PARA ANEXAR MAIS <ExternalLink className="h-2.5 w-2.5" />
                    </Link>
                  </div>

                  {selectedClient.attachments && selectedClient.attachments.length > 0 ? (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {selectedClient.attachments.map((file) => (
                        <a
                          key={file}
                          href={getClientAttachmentUrl(selectedClient, file)}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#DCE8D6] text-[11px] font-semibold text-[#3F6B37] hover:bg-[#EDF4E9] flex items-center gap-1 transition-colors"
                        >
                          <FileText className="h-3 w-3" />
                          <span className="truncate max-w-[140px]">{file}</span>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#B85D19] italic pt-1">
                      NENHUM DOCUMENTO ANEXADO AINDA. SOLICITE AO VENDEDOR O ENVIO DO CONTRATO
                      SOCIAL E FICHA SERASA NO CADASTRO DO CLIENTE.
                    </p>
                  )}
                </div>
              </div>

              {/* Histórico Recente de Análises */}
              <div className="pt-2 border-t border-[#EDF4E9] space-y-2 uppercase">
                <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#5B8C51]" />
                  HISTÓRICO DE ALTERAÇÕES DE CRÉDITO
                </span>

                {loadingHistory ? (
                  <p className="text-xs text-[#6E7A68] italic py-2">CARREGANDO HISTÓRICO...</p>
                ) : clientHistory.length === 0 ? (
                  <p className="text-xs text-[#6E7A68] italic py-2">
                    NENHUM HISTÓRICO REGISTRADO AINDA.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                    {clientHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-2 rounded-xl bg-[#F8FAF7] border border-[#E3EDE0] text-[11px] flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-[#22301E]">
                              {(
                                item.status_label ||
                                CREDIT_STATUS_LABELS[item.status] ||
                                item.status
                              ).toUpperCase()}
                            </span>
                            {item.proposal_number && (
                              <span className="px-1.5 py-0.2 rounded bg-[#EDF4E9] border border-[#DCE8D6] text-[10px] font-mono font-bold text-[#2E7D32]">
                                {item.proposal_number.startsWith('PS')
                                  ? item.proposal_number
                                  : `PS Nº ${item.proposal_number}`}
                              </span>
                            )}
                          </div>
                          {item.credit_limit ? (
                            <span className="text-[#2E7D32] font-mono font-bold ml-1.5">
                              ({formatCurrencyBRL(item.credit_limit)})
                            </span>
                          ) : null}
                          {item.notes && <p className="text-[#6E7A68] mt-0.5">{item.notes}</p>}
                        </div>

                        <div className="text-right shrink-0 text-[#6E7A68] font-mono text-[10px]">
                          <span>{formatDate2Digits(item.created)}</span>
                          {item.operator_name && <p>{item.operator_name.toUpperCase()}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="border-t border-[#EDF4E9] pt-3 flex items-center justify-between gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
              className="h-9 px-4 rounded-xl border-[#DCE8D6] text-xs uppercase"
            >
              FECHAR
            </Button>

            {permission.canRelease && selectedClient && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setModalOpen(false)
                  openActionModal(selectedClient, 'aprovar')
                }}
                className="h-9 px-4 rounded-xl bg-[#2E7D32] hover:bg-[#1E5D22] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(46,125,50,0.25)] uppercase"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                LIBERAR FATURAMENTO
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
