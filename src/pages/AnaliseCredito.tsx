import { useState, useEffect, useMemo, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  CreditCard,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  Ban,
  ArrowRight,
  UserCheck,
  FileText,
  DollarSign,
  AlertTriangle,
  Loader2,
  Building2,
  Phone,
  Calendar,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  PlusCircle,
  FileCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { checkBillingPermission, type BillingPermissionResult } from '@/services/billingPermissions'
import {
  type ClientModel,
  type CreditStatus,
  getClients,
  getClientById,
  getClientAttachmentUrl,
} from '@/services/clients'
import {
  CREDIT_STATUS_LABELS,
  CREDIT_STATUS_BADGE_CLASSES,
  updateCreditAnalysisStatus,
  getCreditAnalysisHistory,
  type CreditAnalysisHistoryModel,
} from '@/services/creditAnalysis'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'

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

  // Modal de Conclusão / Atualização de Análise
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedClient, setSelectedClient] = useState<ClientModel | null>(null)
  const [newStatus, setNewStatus] = useState<CreditStatus>('liberado_limite')
  const [creditLimitInput, setCreditLimitInput] = useState('')
  const [analysisNotes, setAnalysisNotes] = useState('')
  const [savingAnalysis, setSavingAnalysis] = useState(false)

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
          openAnalysisModal(found)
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

  // Abrir modal de análise
  const openAnalysisModal = async (client: ClientModel) => {
    setSelectedClient(client)
    const currentStatus: CreditStatus =
      (client.credit_status as CreditStatus) ||
      (client.billing_released ? 'liberado_limite' : 'somente_a_vista')

    setNewStatus(currentStatus === 'enviado_analise' ? 'em_analise' : currentStatus)
    setCreditLimitInput(
      client.credit_limit !== undefined && client.credit_limit !== null
        ? String(client.credit_limit)
        : client.approved_credit !== undefined && client.approved_credit !== null
          ? String(client.approved_credit)
          : '',
    )
    setAnalysisNotes(client.credit_notes || '')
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

  // Submeter conclusão/alteração
  const handleSaveAnalysis = async () => {
    if (!selectedClient) return
    if (!permission.canRelease) {
      toast({
        title: 'Acesso Restrito',
        description:
          'Apenas usuários do Departamento Financeiro ou Administradores podem concluir análises de crédito.',
        variant: 'destructive',
      })
      return
    }

    setSavingAnalysis(true)
    try {
      const operatorName = user?.name || user?.email || 'Financeiro'
      const numLimit = creditLimitInput.trim()
        ? parseFloat(creditLimitInput.replace(',', '.'))
        : undefined

      await updateCreditAnalysisStatus({
        clientId: selectedClient.id,
        status: newStatus,
        creditLimit: numLimit,
        notes: analysisNotes,
        operatorName,
        operatorUserId: user?.id,
      })

      toast({
        title: 'Análise Concluída',
        description: `Status do cliente ${selectedClient.name} atualizado para "${CREDIT_STATUS_LABELS[newStatus]}".`,
      })

      setModalOpen(false)
      // Limpa parâmetro client da url se houver
      if (searchParams.get('client')) {
        setSearchParams({})
      }
      fetchClients()
    } catch (err) {
      console.error('Erro ao salvar análise:', err)
      toast({
        title: 'Erro ao salvar',
        description: 'Não foi possível concluir a análise de crédito.',
        variant: 'destructive',
      })
    } finally {
      setSavingAnalysis(false)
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
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E]">
              Análise de Crédito
            </h1>
          </div>
          <p className="text-xs text-[#6E7A68] mt-1">
            Gestão de faturamento, autorização de prazo e concessão de limite de crédito (módulo
            Financeiro)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchClients}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </Button>

          <Link to="/condicao-faturamento">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 px-3.5 rounded-xl border-[#8FB887] text-[#2E7D32] hover:bg-[#EDF4E9] text-xs font-semibold flex items-center gap-1.5"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#5B8C51]" />
              Condições de Faturamento →
            </Button>
          </Link>

          <Link to="/financeiro">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10 px-3.5 rounded-xl border-[#DCE8D6] text-[#22301E] hover:bg-[#F4F8F2] text-xs font-semibold"
            >
              Abrir Financeiro Geral →
            </Button>
          </Link>
        </div>
      </div>

      {/* Alerta de Perfil de Acesso */}
      {!permission.canRelease && (
        <div className="p-3.5 rounded-2xl bg-[#FFF8E6] border border-[#FDE68A] flex items-center gap-3 text-xs text-[#8F6306]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#B85D19]" />
          <span>
            <strong>Modo de Consulta:</strong> O seu usuário não possui perfil de{' '}
            <em>Financeiro</em> ou <em>Administrador</em>. É possível visualizar os status e
            solicitar análise, porém a aprovação e concessão de limite são restritas.
          </span>
        </div>
      )}

      {/* Abas de Etapas/Filtros */}
      <div className="flex flex-wrap items-center gap-2 pb-1 border-b border-[#EDF4E9]">
        <button
          type="button"
          onClick={() => setActiveTab('todos')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
            activeTab === 'todos'
              ? 'bg-[#22301E] text-white shadow-xs'
              : 'bg-white border border-[#DCE8D6] text-[#556350] hover:bg-[#F8FAF7]'
          }`}
        >
          <span>Todos</span>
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
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
            activeTab === 'enviado_analise'
              ? 'bg-[#B85D19] text-white shadow-xs'
              : 'bg-[#FFF7ED] border border-[#FED7AA] text-[#B85D19] hover:bg-[#FFEDD5]'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Enviado para análise</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#B85D19]">
            {counts.enviado_analise}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('em_analise')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
            activeTab === 'em_analise'
              ? 'bg-[#1D4ED8] text-white shadow-xs'
              : 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] hover:bg-[#DBEAFE]'
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          <span>Em análise</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#1D4ED8]">
            {counts.em_analise}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('liberado_limite')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
            activeTab === 'liberado_limite'
              ? 'bg-[#2E7D32] text-white shadow-xs'
              : 'bg-[#EDF4E9] border border-[#A5D6A7] text-[#2E7D32] hover:bg-[#DCE8D6]'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Liberado com limite</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#2E7D32]">
            {counts.liberado_limite}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('somente_a_vista')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
            activeTab === 'somente_a_vista'
              ? 'bg-[#8F6306] text-white shadow-xs'
              : 'bg-[#FEF3D6] border border-[#FDE68A] text-[#8F6306] hover:bg-[#FEEDB3]'
          }`}
        >
          <DollarSign className="h-3.5 w-3.5" />
          <span>Somente à vista</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-white/60 text-[#8F6306]">
            {counts.somente_a_vista}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bloqueado')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${
            activeTab === 'bloqueado'
              ? 'bg-[#C76A5A] text-white shadow-xs'
              : 'bg-[#FDF2F0] border border-[#F6C6C0] text-[#C76A5A] hover:bg-[#FBE4E1]'
          }`}
        >
          <Ban className="h-3.5 w-3.5" />
          <span>Bloqueado</span>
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
            placeholder="Buscar cliente por Razão Social, CNPJ, CPF, Cidade ou Telefone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 h-10 rounded-xl border-[#DCE8D6] text-xs bg-[#FCFDFC] focus:bg-white"
          />
        </div>

        <div className="text-xs text-[#6E7A68] px-2 flex items-center gap-1.5 shrink-0">
          <span>Exibindo:</span>
          <strong className="text-[#22301E]">{filteredClients.length}</strong>
          <span>de {clients.length} cliente(s)</span>
        </div>
      </div>

      {/* Listagem em Tabela e Cards */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-[#DCE8D6]">
          <Loader2 className="h-8 w-8 animate-spin text-[#5B8C51] mx-auto mb-2" />
          <p className="text-xs text-[#6E7A68]">Carregando carteira de clientes...</p>
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-dashed border-[#DCE8D6]">
          <CreditCard className="h-10 w-10 text-[#8FB887] mx-auto mb-2 opacity-50" />
          <p className="font-semibold text-sm text-[#22301E]">Nenhum cliente encontrado</p>
          <p className="text-xs text-[#6E7A68] mt-1">
            Nenhum registro corresponde aos filtros selecionados.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68] font-semibold">
                  <th className="py-3 px-4">Cliente / Documento</th>
                  <th className="py-3 px-4">Status de Crédito</th>
                  <th className="py-3 px-4">Proposta</th>
                  <th className="py-3 px-4 text-right">Limite de Crédito</th>
                  <th className="py-3 px-4">Condição Liberada</th>
                  <th className="py-3 px-4">Última Análise</th>
                  <th className="py-3 px-4 text-center">Ações</th>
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
                            <span>{client.cnpj || client.cpf || 'Sem documento'}</span>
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
                          <span>{CREDIT_STATUS_LABELS[effectiveStatus] || effectiveStatus}</span>
                        </span>
                      </td>

                      {/* Proposta Vinculada */}
                      <td className="py-3.5 px-4 text-xs">
                        {client.credit_proposal_number ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F0F5EE] border border-[#DCE8D6] font-mono font-bold text-[11px] text-[#2E7D32]">
                            <FileText className="h-3 w-3 text-[#5B8C51]" />
                            {client.credit_proposal_number.startsWith('PS')
                              ? client.credit_proposal_number
                              : `PS nº ${client.credit_proposal_number}`}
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
                        {client.payment_term ||
                          (client.billing_released ? 'Faturamento Liberado' : 'Somente à vista')}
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
                                Por: {client.credit_analyzed_by_name}
                              </p>
                            )}
                          </div>
                        ) : client.credit_requested_at ? (
                          <div>
                            <span className="font-mono text-[#B85D19]">
                              Solicitado em {formatDate2Digits(client.credit_requested_at)}
                            </span>
                            {client.credit_requested_by_name && (
                              <p className="text-[10px] text-[#B85D19] truncate max-w-[130px]">
                                Por: {client.credit_requested_by_name}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400 italic text-[11px]">Sem registro</span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openAnalysisModal(client)}
                            className="h-8 px-3 rounded-xl bg-[#EDF4E9] text-[#2E7D32] hover:bg-[#DCE8D6] text-xs font-semibold flex items-center gap-1 border border-[#A5D6A7]"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{permission.canRelease ? 'Analisar' : 'Ver Ficha'}</span>
                          </Button>

                          <Link to={`/clientes/${client.id}`}>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 rounded-xl text-[#6E7A68] hover:text-[#22301E] hover:bg-[#F4F8F2]"
                              title="Abrir cadastro completo"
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

      {/* MODAL DE CONCLUSÃO / ATUALIZAÇÃO DA ANÁLISE DE CRÉDITO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 border-[#DCE8D6]">
          <DialogHeader className="border-b border-[#EDF4E9] pb-3">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[#EDF4E9] text-[#2E7D32]">
                <CreditCard className="h-5 w-5" />
              </span>
              <div>
                <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E]">
                  Análise de Crédito: {selectedClient?.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68]">
                  {permission.canRelease
                    ? 'Avalie a documentação e defina o status e limite de crédito aprovado.'
                    : 'Visualização da situação de crédito do cliente.'}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {selectedClient && (
            <div className="space-y-4 pt-2">
              {/* Card Resumo do Cliente */}
              <div className="p-4 rounded-2xl bg-[#F8FAF7] border border-[#DCE8D6] space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[11px] text-[#6E7A68]">CNPJ / CPF:</span>
                    <p className="font-mono font-bold text-[#22301E]">
                      {selectedClient.cnpj || selectedClient.cpf || 'Não cadastrado'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-[#6E7A68]">Telefone / Contato:</span>
                    <p className="font-semibold text-[#22301E]">
                      {selectedClient.phone || selectedClient.whatsapp || 'Não cadastrado'}
                    </p>
                  </div>
                  {selectedClient.credit_proposal_number && (
                    <div className="col-span-1 sm:col-span-2 pt-1 border-t border-[#E3EDE0]">
                      <span className="text-[11px] text-[#6E7A68]">Proposta Vinculada:</span>
                      <p className="font-mono font-bold text-xs text-[#2E7D32]">
                        {selectedClient.credit_proposal_number.startsWith('PS')
                          ? selectedClient.credit_proposal_number
                          : `PS nº ${selectedClient.credit_proposal_number}`}
                      </p>
                    </div>
                  )}
                </div>

                {/* Documentação Anexada */}
                <div className="pt-2 border-t border-[#E3EDE0]">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-[11px] font-semibold text-[#22301E] flex items-center gap-1.5">
                      <FileCheck className="h-3.5 w-3.5 text-[#5B8C51]" />
                      Documentação Anexa ({selectedClient.attachments?.length || 0} arquivo(s)):
                    </span>
                    <Link
                      to={`/clientes/${selectedClient.id}`}
                      target="_blank"
                      className="text-[10px] text-[#3F6B37] font-semibold hover:underline flex items-center gap-1"
                    >
                      Abrir ficha para anexar mais <ExternalLink className="h-2.5 w-2.5" />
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
                      Nenhum documento anexado ainda. Solicite ao vendedor o envio do Contrato
                      Social e Ficha Serasa no cadastro do cliente.
                    </p>
                  )}
                </div>
              </div>

              {/* Formulário de Decisão (Apenas se canRelease) */}
              {permission.canRelease ? (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Novo Status */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-[#22301E]">
                        Conclusão / Status de Crédito *
                      </Label>
                      <Select
                        value={newStatus}
                        onValueChange={(val: CreditStatus) => setNewStatus(val)}
                      >
                        <SelectTrigger className="h-11 rounded-xl border-[#8FB887] font-semibold text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-[#DCE8D6]">
                          <SelectItem value="em_analise">Em análise (em andamento)</SelectItem>
                          <SelectItem value="liberado_limite">
                            Liberado com limite de crédito
                          </SelectItem>
                          <SelectItem value="somente_a_vista">
                            Somente à vista (sem faturamento)
                          </SelectItem>
                          <SelectItem value="bloqueado">Bloqueado</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Limite de Crédito (exibido e editável se liberado_limite) */}
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-[#22301E]">
                        Limite de Crédito Aprovado (R$)
                      </Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#6E7A68]">
                          R$
                        </span>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          value={creditLimitInput}
                          onChange={(e) => setCreditLimitInput(e.target.value)}
                          disabled={newStatus !== 'liberado_limite'}
                          className={`h-11 pl-9 rounded-xl border-[#DCE8D6] text-xs font-mono font-bold ${
                            newStatus === 'liberado_limite'
                              ? 'bg-white border-[#8FB887] text-[#2E7D32]'
                              : 'bg-[#F4F8F2] text-gray-400 cursor-not-allowed'
                          }`}
                        />
                      </div>
                      <p className="text-[10px] text-[#6E7A68]">
                        {newStatus === 'liberado_limite'
                          ? 'Informe o teto de crédito em faturamento a prazo.'
                          : 'Aplicável apenas para faturamento liberado com limite.'}
                      </p>
                    </div>
                  </div>

                  {/* Observações da Análise */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-[#22301E]">
                      Parecer / Observações da Análise
                    </Label>
                    <Textarea
                      rows={3}
                      placeholder="Ex.: Aprovado conforme análise de balanço e Serasa sem restrições. Condição autorizada até 30 dias..."
                      value={analysisNotes}
                      onChange={(e) => setAnalysisNotes(e.target.value)}
                      className="rounded-xl border-[#DCE8D6] text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#F8FAF7] border border-[#DCE8D6] text-xs space-y-1">
                  <p className="font-semibold text-[#22301E]">
                    Situação Atual:{' '}
                    <span className="text-[#3F6B37]">{CREDIT_STATUS_LABELS[newStatus]}</span>
                  </p>
                  {selectedClient.credit_notes && (
                    <p className="text-[#6E7A68] italic">
                      Parecer: "{selectedClient.credit_notes}"
                    </p>
                  )}
                </div>
              )}

              {/* Histórico Recente de Análises */}
              <div className="pt-2 border-t border-[#EDF4E9] space-y-2">
                <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#5B8C51]" />
                  Histórico de Alterações de Crédito
                </span>

                {loadingHistory ? (
                  <p className="text-xs text-[#6E7A68] italic py-2">Carregando histórico...</p>
                ) : clientHistory.length === 0 ? (
                  <p className="text-xs text-[#6E7A68] italic py-2">
                    Nenhum histórico registrado ainda.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {clientHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-2 rounded-xl bg-[#F8FAF7] border border-[#E3EDE0] text-[11px] flex items-start justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-[#22301E]">
                              {item.status_label ||
                                CREDIT_STATUS_LABELS[item.status] ||
                                item.status}
                            </span>
                            {item.proposal_number && (
                              <span className="px-1.5 py-0.2 rounded bg-[#EDF4E9] border border-[#DCE8D6] text-[10px] font-mono font-bold text-[#2E7D32]">
                                {item.proposal_number.startsWith('PS')
                                  ? item.proposal_number
                                  : `PS nº ${item.proposal_number}`}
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
                          {item.operator_name && <p>{item.operator_name}</p>}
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
              className="h-9 px-4 rounded-xl border-[#DCE8D6] text-xs"
            >
              Fechar
            </Button>

            {permission.canRelease && (
              <Button
                type="button"
                size="sm"
                onClick={handleSaveAnalysis}
                disabled={savingAnalysis}
                className="h-9 px-4 rounded-xl bg-[#2E7D32] hover:bg-[#1E5D22] text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(46,125,50,0.25)]"
              >
                {savingAnalysis ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Concluir Análise & Notificar
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
