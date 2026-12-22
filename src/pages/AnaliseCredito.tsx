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
  ThumbsUp,
  ThumbsDown,
  Trash2,
  ChevronLeft,
  ChevronRight,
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { checkBillingPermission, type BillingPermissionResult } from '@/services/billingPermissions'
import { isUserAdmin } from '@/services/menuPermissions'
import {
  type ClientModel,
  type CreditStatus,
  getClients,
  getClientAttachmentUrl,
  updateClient,
  syncProposalsBillingStatusOnRelease,
} from '@/services/clients'
import {
  CREDIT_STATUS_LABELS,
  CREDIT_STATUS_BADGE_CLASSES,
  formatCreditReleasedStatus,
  isCreditReleaseExpired,
  clearCreditAnalysisQueue,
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
import {
  getPaymentMethods,
  formatPaymentMethodLabel,
  type PaymentMethodModel,
} from '@/services/paymentMethods'
import { HEADER_BTN_CLASS, HEADER_BTN_STYLE } from '@/lib/headerActionStyles'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

type FilterTab = 'todos' | CreditStatus | 'credito_liberado' | 'outros'

export default function AnaliseCredito() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const [clients, setClients] = useState<ClientModel[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState<FilterTab>('todos')
  const [currentPage, setCurrentPage] = useState(1)
  const PAGE_SIZE = 20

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

  // Modal de Exclusão de Análise de Crédito da Lista
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [clientToDelete, setClientToDelete] = useState<ClientModel | null>(null)
  const [deletingAnalysis, setDeletingAnalysis] = useState(false)

  // Limpeza total da lista de análises (exclusivo ADMINISTRADOR)
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [clearingAll, setClearingAll] = useState(false)

  // Histórico do cliente selecionado no modal
  const [clientHistory, setClientHistory] = useState<CreditAnalysisHistoryModel[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Formas de pagamento (fonte das condições de faturamento) + condição aprovada selecionada
  const [paymentMethodsList, setPaymentMethodsList] = useState<PaymentMethodModel[]>([])
  const [approvedCondition, setApprovedCondition] = useState('')

  useEffect(() => {
    getPaymentMethods()
      .then(setPaymentMethodsList)
      .catch(() => setPaymentMethodsList([]))
  }, [])

  // Carrega permissões
  useEffect(() => {
    checkBillingPermission(user).then(setPermission)
  }, [user])

  // Limpeza da fila inicial ao carregar a tela (remove entradas da tabela credit_analysis_history sem tocar nos clientes)
  useEffect(() => {
    const runInitialQueueCleanup = async () => {
      try {
        const res = await clearCreditAnalysisQueue()
        if (res.deletedCount > 0) {
          console.info(
            `Fila de análise de crédito limpa: ${res.deletedCount} registro(s) removido(s).`,
          )
        }
      } catch (err) {
        console.warn('Rotina de limpeza de fila de análise:', err)
      }
    }
    runInitialQueueCleanup()
  }, [])

  // Busca dados de clientes
  const fetchClients = useCallback(async () => {
    setLoading(true)
    try {
      const allClients = await getClients()

      // Filtra e programa remoção de clientes liberados há mais de 15 dias úteis
      // Apenas filtra da listagem de análise de crédito ativa
      const activeClients = allClients.filter((c) => {
        const isReleased = c.credit_status === 'liberado_limite' || Boolean(c.billing_released)
        if (isReleased && c.credit_analyzed_at) {
          // Se liberado há mais de 15 dias úteis, expira da lista de análise
          if (isCreditReleaseExpired(c.credit_analyzed_at, 15)) {
            return false
          }
        }
        return true
      })

      setClients(activeClients)

      // Se houver parâmetro `client` na URL, abre automaticamente o modal para análise
      const clientIdParam = searchParams.get('client')
      if (clientIdParam) {
        const found = activeClients.find((c) => c.id === clientIdParam)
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
  }, [searchParams, toast, permission.canRelease])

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
      credito_liberado: 0,
      liberado_limite: 0,
      somente_a_vista: 0,
      bloqueado: 0,
      outros: 0,
    }
    clients.forEach((c) => {
      const isReleased = c.credit_status === 'liberado_limite' || Boolean(c.billing_released)
      const st = (c.credit_status ||
        (c.billing_released ? 'liberado_limite' : 'somente_a_vista')) as CreditStatus

      if (res[st] !== undefined) {
        res[st]++
      }

      // Contador de CRÉDITO LIBERADO (com ou sem limite)
      if (isReleased) {
        res.credito_liberado++
      } else if (st === 'somente_a_vista' || st === 'bloqueado') {
        res.outros++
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

      const isReleased = effectiveStatus === 'liberado_limite' || Boolean(c.billing_released)

      if (activeTab === 'credito_liberado') {
        if (!isReleased) return false
      } else if (activeTab === 'outros') {
        if (effectiveStatus !== 'somente_a_vista' && effectiveStatus !== 'bloqueado') {
          return false
        }
      } else if (activeTab !== 'todos' && effectiveStatus !== activeTab) {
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

  // Reseta para a primeira página quando os filtros mudam
  useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, activeTab])

  // Paginação canônica de 20 registros por página
  const totalPages = Math.max(1, Math.ceil(filteredClients.length / PAGE_SIZE))
  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredClients.slice(start, start + PAGE_SIZE)
  }, [filteredClients, currentPage, PAGE_SIZE])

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

    // Condição de faturamento aprovada: traz a condição de pagamento cadastrada do cliente
    // ou, na falta, a primeira condição cadastrada em FORMAS DE PAGAMENTO
    const clientCond = (client.payment_term || '').trim().toUpperCase()
    const fallbackCond = paymentMethodsList[0]
      ? formatPaymentMethodLabel(paymentMethodsList[0]).toUpperCase()
      : ''
    setApprovedCondition(clientCond || fallbackCond)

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
      // 1. Salva os dados completos da análise no cadastro do cliente (limite, status, data da liberação)
      const approvedLimit = isApprove ? (releaseMode === 'com_limite' ? newCreditLimitNum : 0) : 0
      const clientUpdatePayload: Partial<ClientModel> = {
        billing_released: newBillingReleased,
        billing_condition: newCondition,
        credit_status: newCreditStatus,
        release_responsible: isApprove ? operatorName : '',
        release_date: isApprove ? nowIso : '',
        credit_analyzed_at: nowIso,
        credit_analyzed_by_name: operatorName,
        credit_analyzed_by_user: user?.id,
        credit_limit: approvedLimit,
        approved_credit: approvedLimit,
      }
      // Condição de faturamento aprovada (escolhida entre as FORMAS DE PAGAMENTO):
      // fica registrada no cadastro do cliente como condição de pagamento dele
      const approvedCond = (approvedCondition || '').trim().toUpperCase()
      if (isApprove && approvedCond) {
        clientUpdatePayload.payment_term = approvedCond
        historyNotes += ` CONDIÇÃO DE FATURAMENTO APROVADA: [${approvedCond}].`
      }
      await updateClient(actionClient.id, clientUpdatePayload)

      // [0.0.1376] Sincroniza o status de FATURAMENTO das PS à vista do cliente:
      // LIBEROU -> 'Faturamento Liberado'; REVOGOU -> volta para 'Autorizado à Vista'.
      // Apenas authorization_status muda — status/commercial_status intocados.
      try {
        const synced = await syncProposalsBillingStatusOnRelease(
          actionClient.id,
          newBillingReleased,
        )
        if (synced > 0) {
          console.info(
            `[0.0.1376] Faturamento sincronizado em ${synced} PS à vista do cliente ${actionClient.name}.`,
          )
        }
      } catch (syncErr) {
        console.warn('[0.0.1376] Falha ao sincronizar faturamento das PS:', syncErr)
      }

      // 2. Grava registro formal na coleção billing_release_history em CAIXA ALTA
      await createBillingReleaseHistory({
        client: actionClient.id,
        billing_released: newBillingReleased,
        status_label: isApprove
          ? approvedLimit > 0
            ? `CRÉDITO LIBERADO C/LIMITE ${formatCurrencyBRL(approvedLimit)}`
            : 'CRÉDITO LIBERADO'
          : 'NÃO LIBERADO (À VISTA)',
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

  // Confirmar exclusão de entrada da lista de análise de crédito
  const confirmDeleteAnalysis = (client: ClientModel) => {
    setClientToDelete(client)
    setDeleteConfirmOpen(true)
  }

  // Executar exclusão da entrada de análise de crédito da lista
  const handleDeleteAnalysis = async () => {
    if (!clientToDelete) return
    setDeletingAnalysis(true)
    try {
      // Limpa os campos da solicitação de análise de crédito no cliente sem apagar o cadastro
      await updateClient(clientToDelete.id, {
        credit_status: 'somente_a_vista',
        credit_requested: false,
        credit_requested_at: '',
        credit_requested_by_name: '',
        credit_requested_by_user: '',
        credit_proposal_number: '',
      })

      // Remove da lista local
      setClients((prev) => prev.filter((c) => c.id !== clientToDelete.id))

      toast({
        title: 'ENTRADA REMOVIDA',
        description: `A ANÁLISE DE CRÉDITO DO CLIENTE ${clientToDelete.name.toUpperCase()} FOI EXCLUÍDA DA LISTA COM SUCESSO.`,
      })

      setDeleteConfirmOpen(false)
      setClientToDelete(null)
    } catch (err: any) {
      console.error('Erro ao excluir análise da lista:', err)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: (
          err?.message || 'NÃO FOI POSSÍVEL REMOVER A ENTRADA DE ANÁLISE.'
        ).toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setDeletingAnalysis(false)
    }
  }

  // ADMINISTRADOR tem acesso total à análise de crédito (bypass do guard de rota)
  const isAdminUser = Boolean(user && isUserAdmin(user))

  // LIMPAR ANÁLISES (ADMIN): retira TODOS os clientes da lista de análise de
  // crédito de uma vez, limpando os campos de crédito de cada cadastro (mesma
  // semântica da exclusão individual). Não apaga o cadastro do cliente.
  const handleClearAllAnalyses = async () => {
    if (!isAdminUser) return
    if (clients.length === 0) return
    setClearingAll(true)
    try {
      const results = await Promise.allSettled(
        clients.map((c) =>
          updateClient(c.id, {
            credit_status: 'somente_a_vista',
            credit_requested: false,
            // 0.0.834: credit_requested_at é campo DATE — servidor rejeita string
            // vazia; grava null (data nula) para limpar o registro.
            credit_requested_at: null,
            credit_requested_by_name: '',
            credit_requested_by_user: '',
            credit_proposal_number: '',
          }),
        ),
      )
      const failed = results.filter((r) => r.status === 'rejected').length
      const ok = results.length - failed

      setClients([])
      setClearConfirmOpen(false)

      if (failed > 0) {
        toast({
          title: 'LIMPEZA PARCIAL',
          description: `${ok} ANÁLISE(S) REMOVIDA(S). ${failed} REGISTRO(S) NÃO PUDERAM SER LIMPOS — TENTE NOVAMENTE.`,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'ANÁLISES LIMPAS',
          description: `TODAS AS ${ok} ANÁLISE(S) FORAM REMOVIDAS DA LISTA. A LISTA AGORA ESTÁ VAZIA.`,
        })
      }
      fetchClients()
    } catch (err: any) {
      console.error('Erro ao limpar análises de crédito:', err)
      toast({
        title: 'ERRO AO LIMPAR',
        description: (err?.message || 'NÃO FOI POSSÍVEL LIMPAR A LISTA DE ANÁLISES.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setClearingAll(false)
    }
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Cabeçalho da Página — Padrão Azul MRT Busmar (#2070A0) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/20 text-white flex items-center justify-center shadow-sm border border-white/30">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white uppercase tracking-tight">
              ANÁLISE DE CRÉDITO
            </h1>
            <p className="text-[11px] sm:text-xs text-white/90 uppercase">
              GESTÃO DE FATURAMENTO, AUTORIZAÇÃO DE PRAZO E CONCESSÃO DE LIMITE DE CRÉDITO (MÓDULO
              FINANCEIRO)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchClients}
            disabled={loading}
            className={HEADER_BTN_CLASS}
            style={HEADER_BTN_STYLE}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            ATUALIZAR
          </Button>

          {/* LIMPAR ANÁLISES: exclusivo ADMINISTRADOR, oculto sem análises na lista */}
          {isAdminUser && clients.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setClearConfirmOpen(true)}
              disabled={loading || clearingAll}
              className={`${HEADER_BTN_CLASS} !border-white !text-white hover:!bg-[rgba(255,255,255,0.12)]`}
              style={HEADER_BTN_STYLE}
              aria-label="LIMPAR ANÁLISES"
            >
              <Trash2 className="h-3.5 w-3.5" />
              LIMPAR ANÁLISES
            </Button>
          )}

          <Link to="/condicao-faturamento">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              CONDIÇÕES DE FATURAMENTO →
            </Button>
          </Link>

          <Link to="/financeiro">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={HEADER_BTN_CLASS}
              style={HEADER_BTN_STYLE}
            >
              ABRIR FINANCEIRO GERAL →
            </Button>
          </Link>
        </div>
      </div>

      {/* Alerta de Perfil de Acesso */}
      {!permission.canRelease && !isAdminUser && (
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
              ? 'bg-[#2070A0] text-white shadow-xs'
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
          onClick={() => setActiveTab('credito_liberado')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'credito_liberado' || activeTab === 'liberado_limite'
              ? 'bg-[#2E7D32] text-white shadow-xs'
              : 'bg-[#EDF4E9] border border-[#A5D6A7] text-[#2E7D32] hover:bg-[#DCE8D6]'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>CRÉDITO LIBERADO</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#2E7D32]">
            {counts.credito_liberado}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('outros')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 uppercase ${
            activeTab === 'outros'
              ? 'bg-[#556350] text-white shadow-xs'
              : 'bg-[#F4F6F3] border border-[#DCE8D6] text-[#556350] hover:bg-[#EAEFE8]'
          }`}
        >
          <DollarSign className="h-3.5 w-3.5" />
          <span>OUTROS</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#556350]">
            {counts.outros}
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

      {/* Barra de Pesquisa e Resumo (BUSCA COMPLETA primeiro à esquerda) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-[#DCE8D6]">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8FB887]" />
          <Input
            type="text"
            placeholder="BUSCA COMPLETA: RAZÃO SOCIAL, CNPJ, CPF, CIDADE OU TELEFONE..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value.toUpperCase())}
            className="pl-10 h-10 rounded-xl border-[#DCE8D6] text-xs uppercase"
            style={{ backgroundColor: '#FFFFFF', color: '#0F172A' }}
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
                <tr
                  className="font-semibold uppercase"
                  style={{ backgroundColor: '#2070A0', color: '#FFFFFF' }}
                >
                  <th className="py-2 px-3 sm:px-4">CLIENTE / DOCUMENTO</th>
                  <th className="py-2 px-3 sm:px-4">STATUS DE CRÉDITO</th>
                  <th className="py-2 px-3 sm:px-4">REFERÊNCIA</th>
                  <th className="py-2 px-3 sm:px-4 text-right">LIMITE DE CRÉDITO</th>
                  <th className="py-2 px-3 sm:px-4">CONDIÇÃO LIBERADA</th>
                  <th className="py-2 px-3 sm:px-4">ÚLTIMA ANÁLISE</th>
                  <th className="py-2 px-3 sm:px-4 text-center">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {paginatedClients.map((client) => {
                  const effectiveStatus: CreditStatus =
                    (client.credit_status as CreditStatus) ||
                    (client.billing_released ? 'liberado_limite' : 'somente_a_vista')

                  const badgeClass =
                    CREDIT_STATUS_BADGE_CLASSES[effectiveStatus] ||
                    CREDIT_STATUS_BADGE_CLASSES.somente_a_vista

                  const currentLimit = client.credit_limit ?? client.approved_credit ?? 0

                  // Referência da OS vinculada (solicitação de crédito vem da OS)
                  const osRefRaw = client.credit_proposal_number || ''
                  let osRefDisplay = ''
                  if (osRefRaw) {
                    const cleanNum = osRefRaw
                      .replace(/^PS\s*N?[ºo]?\s*/i, '')
                      .replace(/^OS\s*N?[ºo]?\s*/i, '')
                      .trim()
                    osRefDisplay = cleanNum.includes('/26')
                      ? `OS nº ${cleanNum}`
                      : `OS nº ${cleanNum}/26`
                  }

                  return (
                    <tr key={client.id} className="hover:bg-[#FAFCF9] transition-colors">
                      {/* Cliente */}
                      <td className="py-2 px-3 sm:px-4">
                        <div className="space-y-0.5">
                          <Link
                            to={`/clientes/${client.id}`}
                            className="font-bold text-xs text-[#22301E] hover:text-[#2070A0] hover:underline flex items-center gap-1.5"
                          >
                            <Building2 className="h-3.5 w-3.5 text-[#2070A0] shrink-0" />
                            <span>{client.name}</span>
                          </Link>
                          <div className="flex items-center gap-2 text-[11px] text-[#6E7A68] font-mono leading-tight">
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
                      <td className="py-2 px-3 sm:px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${badgeClass.bg} ${badgeClass.text} ${badgeClass.border}`}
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
                            {effectiveStatus === 'liberado_limite'
                              ? formatCreditReleasedStatus(currentLimit)
                              : (
                                  CREDIT_STATUS_LABELS[effectiveStatus] || effectiveStatus
                                ).toUpperCase()}
                          </span>
                        </span>
                      </td>

                      {/* Referência da OS */}
                      <td className="py-2 px-3 sm:px-4 text-xs">
                        {osRefDisplay ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#F0F7FB] border border-[#2070A0]/20 font-mono font-bold text-[10.5px] text-[#2070A0]">
                            <FileText className="h-3 w-3 text-[#2070A0]" />
                            {osRefDisplay}
                          </span>
                        ) : (
                          <span className="text-gray-400 font-mono text-[11px]">—</span>
                        )}
                      </td>

                      {/* Limite */}
                      <td className="py-2 px-3 sm:px-4 text-right font-mono font-bold text-xs text-[#22301E]">
                        {effectiveStatus === 'liberado_limite' && currentLimit > 0 ? (
                          <span className="text-[#2070A0] font-bold">
                            {formatCurrencyBRL(currentLimit)}
                          </span>
                        ) : (
                          <span className="text-[#6E7A68] font-normal">—</span>
                        )}
                      </td>

                      {/* Condição */}
                      <td className="py-2 px-3 sm:px-4 text-xs text-[#22301E]">
                        {(
                          client.payment_term ||
                          (client.billing_released ? 'FATURAMENTO LIBERADO' : 'SOMENTE À VISTA')
                        ).toUpperCase()}
                      </td>

                      {/* Última Análise */}
                      <td className="py-2 px-3 sm:px-4 text-xs text-[#6E7A68]">
                        {client.credit_analyzed_at ? (
                          <div className="leading-tight">
                            <span className="font-mono text-xs">
                              {formatDate2Digits(client.credit_analyzed_at)}
                            </span>
                            {client.credit_analyzed_by_name && (
                              <p className="text-[10px] text-[#556350] truncate max-w-[130px]">
                                POR: {client.credit_analyzed_by_name.toUpperCase()}
                              </p>
                            )}
                          </div>
                        ) : client.credit_requested_at ? (
                          <div className="leading-tight">
                            <span className="font-mono text-[#B85D19] text-xs">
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

                      {/* Ações: apenas ícones com tooltip */}
                      <td className="py-2 px-3 sm:px-4 text-center">
                        <TooltipProvider delayDuration={150}>
                          <div className="flex items-center justify-center gap-1.5">
                            {permission.canRelease ? (
                              <>
                                {/* APROVAR: joinha verde */}
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() => openActionModal(client, 'aprovar')}
                                      className="h-8 w-8 p-0 rounded-xl bg-[#2E7D32] hover:bg-[#1E5D22] text-white shadow-2xs"
                                      aria-label="APROVAR CRÉDITO"
                                    >
                                      <ThumbsUp className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="bg-[#2E7D32] text-white text-[10px] font-bold uppercase">
                                    APROVAR CRÉDITO
                                  </TooltipContent>
                                </Tooltip>

                                {/* NÃO LIBERADO: joinha com o dedo para baixo em vermelho */}
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => openActionModal(client, 'nao_liberar')}
                                      className="h-8 w-8 p-0 rounded-xl border-[#F5C2BC] text-red-600 hover:bg-[#FDF2F0] hover:text-red-700"
                                      aria-label="NÃO LIBERADO (À VISTA)"
                                    >
                                      <ThumbsDown className="h-4 w-4" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent className="bg-red-600 text-white text-[10px] font-bold uppercase">
                                    NÃO LIBERADO (RETORNAR PARA À VISTA)
                                  </TooltipContent>
                                </Tooltip>
                              </>
                            ) : null}

                            {/* VER DETALHES: apenas ícone */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openAnalysisModal(client)}
                                  className="h-8 w-8 p-0 rounded-xl bg-[#F0F7FB] text-[#2070A0] hover:bg-[#E2F0F8] border border-[#2070A0]/20"
                                  aria-label="VER DETALHES DA ANÁLISE"
                                >
                                  <ShieldCheck className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent className="bg-[#2070A0] text-white text-[10px] font-bold uppercase">
                                VER DETALHES
                              </TooltipContent>
                            </Tooltip>

                            {/* FICHA DO CLIENTE */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Link to={`/clientes/${client.id}`}>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 rounded-xl text-[#6E7A68] hover:text-[#2070A0] hover:bg-[#F0F7FB]"
                                    aria-label="ABRIR FICHA DO CLIENTE"
                                  >
                                    <ExternalLink className="h-4 w-4" />
                                  </Button>
                                </Link>
                              </TooltipTrigger>
                              <TooltipContent className="bg-gray-800 text-white text-[10px] font-bold uppercase">
                                ABRIR FICHA DO CLIENTE
                              </TooltipContent>
                            </Tooltip>

                            {/* EXCLUIR: lixeira após ficha do cliente com confirmação */}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => confirmDeleteAnalysis(client)}
                                  className="h-8 w-8 p-0 rounded-xl text-[#C76A5A] hover:text-red-700 hover:bg-[#FDF2F0]"
                                  aria-label="EXCLUIR ANÁLISE DE CRÉDITO"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent className="bg-red-700 text-white text-[10px] font-bold uppercase">
                                EXCLUIR DA LISTA DE ANÁLISE
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </TooltipProvider>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Paginação da Listagem (20 registros por página) */}
          {filteredClients.length > PAGE_SIZE && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#F8FAF7] border-t border-[#DCE8D6] text-xs">
              <span className="text-[#6E7A68] uppercase">
                EXIBINDO PÁGINA <strong className="text-[#2070A0]">{currentPage}</strong> DE{' '}
                <strong className="text-[#22301E]">{totalPages}</strong> ({filteredClients.length}{' '}
                TOTAL)
              </span>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                  className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#EDF4E9] text-xs font-bold uppercase disabled:opacity-40"
                  aria-label="PÁGINA ANTERIOR"
                >
                  <ChevronLeft className="h-4 w-4 mr-1 text-[#2070A0]" />
                  <span>ANTERIOR</span>
                </Button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => {
                    // Limita exibição de números de páginas se houver muitas
                    if (
                      pg === 1 ||
                      pg === totalPages ||
                      (pg >= currentPage - 2 && pg <= currentPage + 2)
                    ) {
                      return (
                        <button
                          key={pg}
                          type="button"
                          onClick={() => setCurrentPage(pg)}
                          className={`h-8 w-8 rounded-xl font-mono text-xs font-bold transition-all uppercase ${
                            pg === currentPage
                              ? 'bg-[#2070A0] text-white shadow-2xs'
                              : 'bg-white border border-[#DCE8D6] text-[#556350] hover:bg-[#F0F7FB]'
                          }`}
                        >
                          {pg}
                        </button>
                      )
                    }
                    if (pg === currentPage - 3 || pg === currentPage + 3) {
                      return (
                        <span key={pg} className="px-1 text-gray-400 font-mono">
                          ...
                        </span>
                      )
                    }
                    return null
                  })}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="h-8 px-2.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#EDF4E9] text-xs font-bold uppercase disabled:opacity-40"
                  aria-label="PRÓXIMA PÁGINA"
                >
                  <span>PRÓXIMA</span>
                  <ChevronRight className="h-4 w-4 ml-1 text-[#2070A0]" />
                </Button>
              </div>
            </div>
          )}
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

              {/* CONDIÇÃO DE FATURAMENTO APROVADA (fonte: FORMAS DE PAGAMENTO) */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#DCE8D6] space-y-2">
                <Label
                  htmlFor="approvedConditionSelect"
                  className="text-xs font-bold text-[#22301E] uppercase flex items-center justify-between"
                >
                  <span>CONDIÇÃO DE FATURAMENTO APROVADA *</span>
                  <span className="text-[10px] text-[#6E7A68] font-normal">
                    FONTE: FORMAS DE PAGAMENTO
                  </span>
                </Label>
                <Select
                  value={approvedCondition}
                  onValueChange={(val) => setApprovedCondition(val.toUpperCase())}
                >
                  <SelectTrigger
                    id="approvedConditionSelect"
                    className="h-11 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase"
                    style={{ backgroundColor: '#FFFFFF', color: '#0F172A' }}
                  >
                    <SelectValue placeholder="SELECIONE A CONDIÇÃO..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {paymentMethodsList.map((m) => (
                      <SelectItem
                        key={m.id}
                        value={formatPaymentMethodLabel(m).toUpperCase()}
                        className="text-xs uppercase"
                      >
                        {formatPaymentMethodLabel(m).toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-[#6E7A68] uppercase">
                  A CONDIÇÃO APROVADA FICA REGISTRADA NO CADASTRO DO CLIENTE E NO PAINEL DE ANÁLISE
                  FINANCEIRA. AO PUXAR O CLIENTE, A CONDIÇÃO DE PAGAMENTO DELE VEM PREENCHIDA.
                </p>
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
                  <span className="text-[#6E7A68]">CONDIÇÃO APROVADA:</span>
                  <strong className="text-[#2070A0]">
                    {approvedCondition || 'NÃO SELECIONADA'}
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
                    <span className="text-[11px] text-[#6E7A68]">CONDIÇÃO DE PAGAMENTO:</span>
                    <p className="font-bold text-[#2070A0]">
                      {(selectedClient.payment_term || 'NÃO DEFINIDA').toUpperCase()}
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
                      <span className="text-[11px] text-[#6E7A68]">
                        ORDEM DE SERVIÇO (OS) VINCULADA:
                      </span>
                      <p className="font-mono font-bold text-xs text-[#2070A0]">
                        {(() => {
                          const raw = selectedClient.credit_proposal_number
                          const clean = raw
                            .replace(/^PS\s*N?[ºo]?\s*/i, '')
                            .replace(/^OS\s*N?[ºo]?\s*/i, '')
                            .trim()
                          return clean.includes('/26') ? `OS nº ${clean}` : `OS nº ${clean}/26`
                        })()}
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
                              <span className="px-1.5 py-0.2 rounded bg-[#F0F7FB] border border-[#2070A0]/20 text-[10px] font-mono font-bold text-[#2070A0]">
                                {(() => {
                                  const clean = item.proposal_number
                                    .replace(/^PS\s*N?[ºo]?\s*/i, '')
                                    .replace(/^OS\s*N?[ºo]?\s*/i, '')
                                    .trim()
                                  return clean.includes('/26')
                                    ? `OS nº ${clean}`
                                    : `OS nº ${clean}/26`
                                })()}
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

      {/* MODAL DE CONFIRMAÇÃO: LIMPAR TODAS AS ANÁLISES DA LISTA (ADMIN) */}
      <Dialog
        open={clearConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !clearingAll) setClearConfirmOpen(false)
        }}
      >
        <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif italic text-xl text-[#C76A5A] uppercase flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-[#C76A5A]" />
              <span>LIMPAR TODAS AS ANÁLISES</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] pt-2 uppercase">
              ESTA AÇÃO REMOVE <strong>TODAS AS {clients.length} ANÁLISE(S)</strong> DA LISTA DE
              ANÁLISE DE CRÉDITO E NÃO TEM VOLTA. OS CADASTROS DOS CLIENTES SÃO MANTIDOS — APENAS OS
              DADOS DE CRÉDITO/ANÁLISE DE CADA UM SÃO LIMPOS.
            </DialogDescription>
          </DialogHeader>

          <div className="py-3 text-xs bg-[#FDF2F0] p-3 rounded-2xl border border-[#F6C6C0] space-y-1.5 uppercase">
            <div className="flex justify-between">
              <span className="text-[#6E7A68]">REGISTROS NA LISTA:</span>
              <strong className="text-[#C76A5A]">{clients.length}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6E7A68]">RESPONSÁVEL:</span>
              <strong className="text-[#22301E]">
                {(user?.name || user?.email || 'ADMINISTRADOR').toUpperCase()}
              </strong>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-2">
            <Button
              type="button"
              variant="outline"
              disabled={clearingAll}
              onClick={() => setClearConfirmOpen(false)}
              className="rounded-xl border-[#DCE8D6] uppercase text-xs"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={clearingAll}
              onClick={handleClearAllAnalyses}
              className="rounded-xl bg-[#C76A5A] hover:bg-[#B83E2C] text-white uppercase text-xs font-bold flex items-center gap-1.5"
            >
              {clearingAll ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  LIMPANDO...
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>SIM, LIMPAR TUDO</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
