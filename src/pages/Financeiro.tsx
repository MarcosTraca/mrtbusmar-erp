import { useState, useEffect } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import {
  DollarSign,
  Plus,
  Search,
  Filter,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Edit2,
  Calendar,
  Building,
  CreditCard,
  Check,
  X,
  Loader2,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  getFinanceEntries,
  createFinanceEntry,
  updateFinanceEntry,
  deleteFinanceEntry,
  markFinanceEntryAsPaid,
  getFinanceMetrics,
  getClientFinanceOverview,
  type FinanceEntryModel,
  type FinanceType,
  type FinanceStatus,
  type FinanceStatusFilter,
  type FinanceSummaryMetrics,
  type ClientFinanceOverview,
} from '@/services/finance'
import { getClients, type ClientModel } from '@/services/clients'
import {
  getPaymentMethods,
  type PaymentMethodModel,
  formatPaymentMethodLabel,
} from '@/services/paymentMethods'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'

export default function Financeiro() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const urlClientId = searchParams.get('client') || ''

  const [entries, setEntries] = useState<FinanceEntryModel[]>([])
  const [metrics, setMetrics] = useState<FinanceSummaryMetrics>({
    totalReceivableOpen: 0,
    totalReceivableOverdue: 0,
    totalReceivablePaidThisMonth: 0,
    totalPayableOpen: 0,
    totalReceivableOpenCount: 0,
    totalReceivableOverdueCount: 0,
  })
  const [clients, setClients] = useState<ClientModel[]>([])
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [typeFilter, setTypeFilter] = useState<FinanceType | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<FinanceStatusFilter>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

  // Overview financeiro do cliente quando em contexto de cliente filtrado
  const [clientOverview, setClientOverview] = useState<ClientFinanceOverview | null>(null)

  // Modal Criar/Editar
  const [modalOpen, setModalOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<FinanceEntryModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [formType, setFormType] = useState<FinanceType>('receivable')
  const [formClientId, setFormClientId] = useState<string>('')
  const [formDescription, setFormDescription] = useState<string>('')
  const [formAmount, setFormAmount] = useState<string>('')
  const [formDueDate, setFormDueDate] = useState<string>('')
  const [formPaidAt, setFormPaidAt] = useState<string>('')
  const [formPaymentMethodId, setFormPaymentMethodId] = useState<string>('')
  const [formNotes, setFormNotes] = useState<string>('')

  // Modal Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [entryToDelete, setEntryToDelete] = useState<FinanceEntryModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Sincroniza query param ?client=<id> com os filtros da tela
  useEffect(() => {
    if (urlClientId) {
      setClientFilter(urlClientId)
      // Quando vem da ficha de cliente para ver débitos/títulos, o foco padrão é nas contas a receber
      setTypeFilter('receivable')
      setSearch('')
      setStatusFilter('all')
    } else {
      setClientFilter('all')
    }
  }, [urlClientId])

  // Busca overview consolidado do cliente filtrado
  useEffect(() => {
    const activeClientId = clientFilter !== 'all' ? clientFilter : urlClientId
    if (activeClientId) {
      getClientFinanceOverview(activeClientId)
        .then((res) => setClientOverview(res))
        .catch(() => setClientOverview(null))
    } else {
      setClientOverview(null)
    }
  }, [clientFilter, urlClientId])

  const selectedClient = clients.find(
    (c) => c.id === (clientFilter !== 'all' ? clientFilter : urlClientId),
  )

  const handleClearClientFilter = () => {
    setClientFilter('all')
    setTypeFilter('all')
    setStatusFilter('all')
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('client')
    setSearchParams(nextParams, { replace: true })
  }

  const handleSelectClientFilter = (val: string) => {
    setClientFilter(val)
    const nextParams = new URLSearchParams(searchParams)
    if (val === 'all') {
      nextParams.delete('client')
    } else {
      nextParams.set('client', val)
    }
    setSearchParams(nextParams, { replace: true })
  }

  const activeClientId = clientFilter !== 'all' ? clientFilter : ''

  const loadData = async () => {
    try {
      const [entriesData, metricsData, clientsData, methodsData] = await Promise.all([
        getFinanceEntries({
          type: typeFilter,
          status: statusFilter,
          clientId: activeClientId || undefined,
          search,
        }),
        getFinanceMetrics(),
        getClients(),
        getPaymentMethods().catch(() => []),
      ])

      setEntries(entriesData)
      setMetrics(metricsData)
      setClients(clientsData)
      setPaymentMethods(methodsData)
    } catch (err) {
      console.error('Erro ao carregar dados financeiros:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar as informações do módulo financeiro.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [typeFilter, statusFilter, clientFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('finance_entries', () => loadData())

  const openNewEntryModal = (initialType: FinanceType = 'receivable') => {
    setEditingEntry(null)
    setFormType(initialType)
    setFormClientId('')
    setFormDescription('')
    setFormAmount('')
    // Default data de vencimento: hoje + 15 dias
    const d = new Date()
    d.setDate(d.getDate() + 15)
    setFormDueDate(d.toISOString().slice(0, 10))
    setFormPaidAt('')
    setFormPaymentMethodId('')
    setFormNotes('')
    setModalOpen(true)
  }

  const openEditModal = (entry: FinanceEntryModel) => {
    setEditingEntry(entry)
    setFormType(entry.type)
    setFormClientId(entry.client || '')
    setFormDescription(entry.description || '')
    setFormAmount(String(entry.amount || ''))
    setFormDueDate(entry.due_date ? entry.due_date.slice(0, 10) : '')
    setFormPaidAt(entry.paid_at ? entry.paid_at.slice(0, 10) : '')
    setFormPaymentMethodId(entry.payment_method || '')
    setFormNotes(entry.notes || '')
    setModalOpen(true)
  }

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formDescription.trim()) {
      toast({
        title: 'Descrição obrigatória',
        description: 'Informe a descrição do lançamento financeiro.',
        variant: 'destructive',
      })
      return
    }

    const num = parseFloat(formAmount.replace(/\./g, '').replace(',', '.'))
    if (isNaN(num) || num <= 0) {
      toast({
        title: 'Valor inválido',
        description: 'Informe um valor positivo para o lançamento.',
        variant: 'destructive',
      })
      return
    }

    if (!formDueDate) {
      toast({
        title: 'Data de vencimento obrigatória',
        description: 'Informe a data de vencimento.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<FinanceEntryModel> = {
        type: formType,
        client: formClientId || undefined,
        description: formDescription.trim(),
        amount: num,
        due_date: new Date(formDueDate).toISOString(),
        paid_at: formPaidAt ? new Date(formPaidAt).toISOString() : undefined,
        payment_method: formPaymentMethodId || undefined,
        notes: formNotes.trim(),
      }

      if (editingEntry) {
        await updateFinanceEntry(editingEntry.id, payload)
        toast({
          title: 'Lançamento atualizado',
          description: 'Registro financeiro salvo com sucesso.',
        })
      } else {
        await createFinanceEntry(payload)
        toast({
          title: 'Lançamento registrado',
          description: 'Nova entrada financeira criada com sucesso.',
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Falha ao salvar o lançamento financeiro.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleQuickMarkAsPaid = async (entry: FinanceEntryModel) => {
    try {
      await markFinanceEntryAsPaid(entry.id)
      toast({
        title: 'Título liquidado',
        description: `Lançamento "${entry.description}" marcado como pago.`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao liquidar',
        description: err?.message || 'Falha ao marcar título como pago.',
        variant: 'destructive',
      })
    }
  }

  const confirmDelete = (entry: FinanceEntryModel) => {
    setEntryToDelete(entry)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!entryToDelete) return
    setDeleting(true)
    try {
      await deleteFinanceEntry(entryToDelete.id)
      toast({
        title: 'Lançamento excluído',
        description: 'O registro foi removido com sucesso.',
      })
      setDeleteModalOpen(false)
      setEntryToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Não foi possível excluir o lançamento.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const formatBRL = (val: number) =>
    val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-'
    try {
      return new Date(dateStr).toLocaleDateString('pt-BR')
    } catch {
      return dateStr
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* BARRA SUPERIOR DE RETORNO / NAVEGAÇÃO CONTEXTUAL */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white rounded-2xl p-3 sm:px-5 sm:py-3.5 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)]">
        <div className="flex items-center gap-2.5">
          {selectedClient ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/clientes/${selectedClient.id}`)}
              className="h-9 px-3.5 rounded-xl border-[#8FB887] bg-[#EDF4E9] text-[#3F6B37] hover:bg-[#DCE8D6] text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>Voltar para Ficha de {selectedClient.name}</span>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/painel')}
              className="h-9 px-3 rounded-xl text-[#6E7A68] hover:text-[#22301E] hover:bg-[#F8FAF7] text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar ao Painel</span>
            </Button>
          )}

          {selectedClient && (
            <>
              <span className="text-[#B5C9B0] hidden md:inline">|</span>
              <span className="text-xs text-[#6E7A68] hidden md:inline truncate max-w-sm">
                Exibindo títulos vinculados a{' '}
                <strong className="text-[#22301E]">{selectedClient.name}</strong>
              </span>
            </>
          )}
        </div>

        {selectedClient && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearClientFilter}
              className="h-8 px-2.5 rounded-lg text-xs font-semibold text-[#6E7A68] hover:text-[#22301E] hover:bg-[#F0F5EE]"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Limpar filtro (ver todos)
            </Button>
            <Link
              to={`/clientes/${selectedClient.id}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#3F6B37] hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              Ver cadastro
            </Link>
          </div>
        )}
      </div>

      {/* Topo / Apresentação do Módulo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Contas a Receber & Pagar
            </span>
            <span className="text-xs text-[#6E7A68]">Gestão Financeira Integrada</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            {selectedClient ? `Financeiro · ${selectedClient.name}` : 'Módulo Financeiro'}
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            {selectedClient
              ? `Títulos a receber do cliente ${selectedClient.name}. Acompanhe os débitos em atraso (vencidos) e as faturas que ainda vão vencer.`
              : 'Títulos a receber de serviços de corte e dobra, contas operacionais a pagar e identificação automática de débitos em atraso por cliente.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!selectedClient && (
            <Button
              onClick={() => openNewEntryModal('payable')}
              variant="outline"
              className="h-11 px-4 rounded-2xl border-[#DCE8D6] hover:bg-[#F8FAF7] text-[#22301E] text-xs font-semibold flex items-center gap-2"
            >
              <ArrowDownRight className="h-4 w-4 text-[#C76A5A]" />
              Nova Conta a Pagar
            </Button>
          )}

          <Button
            onClick={() => {
              openNewEntryModal('receivable')
              if (selectedClient) {
                setFormClientId(selectedClient.id)
              }
            }}
            className="h-11 px-4 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            {selectedClient ? 'Novo Título deste Cliente' : 'Nova Conta a Receber'}
          </Button>
        </div>
      </div>

      {/* BANNER EM DESTAQUE QUANDO HÁ CLIENTE SELECIONADO: DUAS SITUAÇÕES VISÍVEIS (VENCIDOS/ATRASO E A VENCER) */}
      {selectedClient && clientOverview && (
        <div className="bg-[#FAFDF9] border border-[#8FB887] rounded-3xl p-5 shadow-[0_4px_24px_rgba(91,140,81,0.1)] space-y-4 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#DCE8D6]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center shrink-0 border border-[#8FB887]/40">
                <Building className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
                    {selectedClient.name}
                  </h3>
                  {selectedClient.cnpj && (
                    <span className="font-mono text-xs text-[#6E7A68]">
                      CNPJ: {selectedClient.cnpj}
                    </span>
                  )}
                  {clientOverview.hasDebts ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2] animate-pulse">
                      <AlertTriangle className="h-3 w-3" /> Cliente em atraso
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]">
                      <CheckCircle2 className="h-3 w-3" /> Situação regular
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6E7A68] mt-0.5">
                  Visualização restrita aos títulos deste cliente, destacando valores vencidos e a
                  vencer.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/clientes/${selectedClient.id}`)}
                className="h-9 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] text-xs font-bold flex items-center gap-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Retornar à Ficha
              </Button>
            </div>
          </div>

          {/* DUAS SITUAÇÕES PRINCIPAIS EM DESTAQUE: 1. Vencidos em Atraso | 2. A Vencer / Em Aberto */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Situação 1: Em Atraso / Vencidos */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'vencido' ? 'all' : 'vencido')}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                statusFilter === 'vencido'
                  ? 'bg-[#FFEBEE] border-[#D32F2F] shadow-md ring-2 ring-[#D32F2F]/30'
                  : clientOverview.hasDebts
                    ? 'bg-[#FFF5F3] border-[#E57373] hover:border-[#D32F2F]'
                    : 'bg-white border-[#DCE8D6] hover:border-[#8FB887]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-[#B71C1C] flex items-center gap-1.5 min-w-0 break-words leading-snug">
                  <AlertTriangle className="h-4 w-4 text-[#D32F2F] shrink-0" />
                  1. Títulos Vencidos (Em Atraso)
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2] whitespace-nowrap shrink-0">
                  {statusFilter === 'vencido' ? 'Filtro Ativo' : 'Clique para filtrar'}
                </span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="font-serif italic font-bold text-xl sm:text-2xl text-[#D32F2F] block break-words leading-tight">
                  {formatBRL(clientOverview.overdueTotal)}
                </span>
                <p className="text-xs text-[#880E4F] mt-1 font-medium">
                  {clientOverview.overdueCount}{' '}
                  {clientOverview.overdueCount === 1 ? 'título vencido' : 'títulos vencidos'}
                  {clientOverview.overdueCount > 0 && ' que bloqueiam crédito para faturamento'}
                </p>
              </div>
            </div>

            {/* Situação 2: A Vencer / Em Aberto Regular */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'aberto' ? 'all' : 'aberto')}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                statusFilter === 'aberto'
                  ? 'bg-[#EDF4E9] border-[#5B8C51] shadow-md ring-2 ring-[#5B8C51]/30'
                  : 'bg-white border-[#DCE8D6] hover:border-[#8FB887]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-[#22301E] flex items-center gap-1.5 min-w-0 break-words leading-snug">
                  <Clock className="h-4 w-4 text-[#5B8C51] shrink-0" />
                  2. Títulos a Vencer (No Prazo)
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40 whitespace-nowrap shrink-0">
                  {statusFilter === 'aberto' ? 'Filtro Ativo' : 'Clique para filtrar'}
                </span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="font-serif italic font-bold text-xl sm:text-2xl text-[#22301E] block break-words leading-tight">
                  {formatBRL(clientOverview.openTotal)}
                </span>
                <p className="text-xs text-[#6E7A68] mt-1 font-medium">
                  {clientOverview.openCount}{' '}
                  {clientOverview.openCount === 1 ? 'título a vencer' : 'títulos a vencer'}{' '}
                  (faturamento em aberto)
                </p>
              </div>
            </div>

            {/* Total Consolidado Pendente (Vencidos + A Vencer) */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'pendentes' ? 'all' : 'pendentes')}
              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                statusFilter === 'pendentes'
                  ? 'bg-[#EDF4E9] border-[#3F6B37] shadow-md ring-2 ring-[#3F6B37]/30'
                  : 'bg-white border-[#DCE8D6] hover:border-[#8FB887]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="text-xs font-bold text-[#3F6B37] flex items-center gap-1.5 min-w-0 break-words leading-snug">
                  <ArrowUpRight className="h-4 w-4 text-[#5B8C51] shrink-0" />
                  Total a Receber do Cliente
                </span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-[#F8FAF7] text-[#6E7A68] border border-[#DCE8D6] whitespace-nowrap shrink-0">
                  {statusFilter === 'pendentes' ? 'Filtro: Pendentes' : 'Vencidos + A Vencer'}
                </span>
              </div>
              <div className="mt-3 min-w-0">
                <span className="font-serif italic font-bold text-xl sm:text-2xl text-[#3F6B37] block break-words leading-tight">
                  {formatBRL(clientOverview.overdueTotal + clientOverview.openTotal)}
                </span>
                <p className="text-xs text-[#6E7A68] mt-1">
                  {clientOverview.overdueCount + clientOverview.openCount} título(s) pendente(s) ·{' '}
                  {clientOverview.paidCount} já quitado(s)
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cards de Resumo no Topo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total a Receber em Aberto */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6E7A68] min-w-0 break-words leading-snug">
              A Receber em Aberto
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center shrink-0">
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-xl sm:text-2xl lg:text-3xl text-[#22301E] block break-words leading-tight">
              {formatBRL(metrics.totalReceivableOpen)}
            </span>
            <p className="text-[11px] text-[#6E7A68] mt-1">
              {metrics.totalReceivableOpenCount} título(s) pendente(s)
            </p>
          </div>
        </div>

        {/* Card 2: Total Vencido (Alerta) */}
        <div className="bg-[#FFF5F3] rounded-3xl p-5 border-2 border-[#E57373] shadow-[0_4px_20px_rgba(229,115,115,0.12)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-bold text-[#B71C1C] flex items-center gap-1 min-w-0 break-words leading-snug">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Total Vencido em Atraso
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#FFEBEE] text-[#D32F2F] flex items-center justify-center border border-[#FFCDD2] shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-xl sm:text-2xl lg:text-3xl text-[#D32F2F] block break-words leading-tight">
              {formatBRL(metrics.totalReceivableOverdue)}
            </span>
            <p className="text-[11px] text-[#880E4F] mt-1 font-medium">
              {metrics.totalReceivableOverdueCount} título(s) com clientes em atraso
            </p>
          </div>
        </div>

        {/* Card 3: Total Recebido no Mês */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6E7A68] min-w-0 break-words leading-snug">
              Recebido neste Mês
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#E8F5E9] text-[#2E7D32] flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-xl sm:text-2xl lg:text-3xl text-[#2E7D32] block break-words leading-tight">
              {formatBRL(metrics.totalReceivablePaidThisMonth)}
            </span>
            <p className="text-[11px] text-[#6E7A68] mt-1">Valores liquidados no mês corrente</p>
          </div>
        </div>

        {/* Card 4: Total a Pagar em Aberto */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-xs font-semibold text-[#6E7A68] min-w-0 break-words leading-snug">
              A Pagar em Aberto
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#FBE9E7] text-[#C76A5A] flex items-center justify-center shrink-0">
              <ArrowDownRight className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 min-w-0">
            <span className="font-serif italic font-bold text-xl sm:text-2xl lg:text-3xl text-[#B85D19] block break-words leading-tight">
              {formatBRL(metrics.totalPayableOpen)}
            </span>
            <p className="text-[11px] text-[#6E7A68] mt-1">Despesas e fornecedores a quitar</p>
          </div>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Busca textual */}
          <div className="flex-1 min-w-0 flex items-center gap-2 bg-[#F8FAF7] px-3 py-2 rounded-xl border border-[#DCE8D6]">
            <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
            <Input
              type="text"
              placeholder={
                selectedClient
                  ? `Buscar nos títulos de ${selectedClient.name} (descrição ou observações)...`
                  : 'Buscar por descrição, observações ou cliente...'
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm bg-transparent min-w-0"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="text-xs text-[#6E7A68] hover:text-[#22301E]"
              >
                Limpar
              </button>
            )}
          </div>

          {/* Filtro por Tipo (oculto na visão restrita do cliente: foco exclusivo nos títulos dele) */}
          {!selectedClient && (
            <div className="w-full md:w-44">
              <Select value={typeFilter} onValueChange={(v: any) => setTypeFilter(v)}>
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                  <SelectValue placeholder="Tipo de título" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  <SelectItem value="all">Todos os tipos</SelectItem>
                  <SelectItem value="receivable">A Receber</SelectItem>
                  <SelectItem value="payable">A Pagar</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Filtro por Status */}
          <div className="w-full md:w-48">
            <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
              <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6]">
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="pendentes">Pendentes (Vencidos + A Vencer)</SelectItem>
                <SelectItem value="vencido">Vencidos (Em Atraso)</SelectItem>
                <SelectItem value="aberto">A Vencer (Em Aberto)</SelectItem>
                <SelectItem value="pago">Pagos</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Filtro por Cliente (na visão restrita, fixo no cliente consultado) */}
          {selectedClient ? (
            <div className="flex items-center gap-2 h-10 px-3 rounded-xl bg-[#EDF4E9] border border-[#8FB887]/50 md:w-72 min-w-0">
              <Building className="h-4 w-4 text-[#5B8C51] shrink-0" />
              <div className="flex flex-col min-w-0 leading-tight">
                <span className="text-[9px] font-bold uppercase tracking-wide text-[#6E7A68] truncate">
                  Consulta restrita
                </span>
                <span className="text-xs font-bold text-[#3F6B37] truncate">
                  {selectedClient.name}
                </span>
              </div>
            </div>
          ) : (
            <div className="w-full md:w-60">
              <Select value={clientFilter} onValueChange={handleSelectClientFilter}>
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs truncate">
                  <SelectValue placeholder="Filtrar por cliente" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] max-h-60">
                  <SelectItem value="all">Todos os clientes</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {/* Tabela de Lançamentos Financeiros */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden min-w-0">
        {selectedClient && (
          <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              <Building className="h-3 w-3" />
              Exibindo somente títulos de {selectedClient.name}
            </span>
            {search && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8FAF7] text-[#6E7A68] border border-[#DCE8D6] min-w-0 max-w-full">
                <Search className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  busca aplicada dentro dos títulos deste cliente: “{search}”
                </span>
              </span>
            )}
          </div>
        )}
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando lançamentos financeiros...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-16 text-center px-4">
            <DollarSign className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              {selectedClient
                ? `Nenhum título de ${selectedClient.name} encontrado`
                : 'Nenhum lançamento financeiro encontrado'}
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              {selectedClient
                ? search
                  ? 'Nenhum título deste cliente corresponde ao termo buscado. A consulta está restrita aos títulos dele.'
                  : 'Este cliente não possui títulos financeiros registrados no módulo.'
                : 'Crie uma conta a receber ou a pagar para manter o fluxo e o controle de crédito atualizados.'}
            </p>
            {!selectedClient && (
              <Button
                onClick={() => openNewEntryModal('receivable')}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
              >
                + Novo Lançamento
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-4 px-6 font-semibold">Tipo</th>
                  <th className="py-4 px-4 font-semibold">Cliente / Vinculado</th>
                  <th className="py-4 px-4 font-semibold">Descrição / Detalhes</th>
                  <th className="py-4 px-4 font-semibold">Vencimento</th>
                  <th className="py-4 px-4 font-semibold">Status</th>
                  <th className="py-4 px-4 font-semibold text-right">Valor</th>
                  <th className="py-4 px-6 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {entries.map((entry) => {
                  const isReceivable = entry.type === 'receivable'
                  const isPaid = entry.status === 'pago'
                  const isOverdue = entry.status === 'vencido'

                  return (
                    <tr key={entry.id} className="hover:bg-[#F9FCF8] transition-colors">
                      {/* Tipo */}
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                            isReceivable
                              ? 'bg-[#EDF4E9] text-[#3F6B37] border-[#8FB887]/50'
                              : 'bg-[#FFF7ED] text-[#B85D19] border-[#FED7AA]'
                          }`}
                        >
                          {isReceivable ? (
                            <>
                              <ArrowUpRight className="h-3 w-3" /> A Receber
                            </>
                          ) : (
                            <>
                              <ArrowDownRight className="h-3 w-3" /> A Pagar
                            </>
                          )}
                        </span>
                      </td>

                      {/* Cliente */}
                      <td className="py-4 px-4 text-[#22301E]">
                        {entry.expand?.client ? (
                          <Link
                            to={`/clientes/${entry.expand.client.id}`}
                            className="font-semibold hover:text-[#3F6B37] underline decoration-[#8FB887] decoration-1 underline-offset-2 flex items-center gap-1.5"
                          >
                            <Building className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                            <span className="truncate max-w-[180px]">
                              {entry.expand.client.name}
                            </span>
                          </Link>
                        ) : (
                          <span className="text-[#6E7A68] italic">Despesa operacional geral</span>
                        )}
                      </td>

                      {/* Descrição */}
                      <td className="py-4 px-4 max-w-xs">
                        <p className="font-medium text-[#22301E] truncate">{entry.description}</p>
                        {entry.notes && (
                          <p className="text-[11px] text-[#6E7A68] truncate">{entry.notes}</p>
                        )}
                      </td>

                      {/* Vencimento */}
                      <td className="py-4 px-4 text-[#6E7A68] whitespace-nowrap font-mono text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
                          <span>{formatDate(entry.due_date)}</span>
                        </div>
                        {isPaid && entry.paid_at && (
                          <span className="text-[10px] text-[#2E7D32]">
                            Pago em {formatDate(entry.paid_at)}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4">
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]">
                            <CheckCircle2 className="h-3 w-3" /> Pago
                          </span>
                        ) : isOverdue ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#FFEBEE] text-[#C62828] border border-[#FFCDD2] animate-pulse">
                            <AlertTriangle className="h-3 w-3" /> Vencido
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
                            <Clock className="h-3 w-3" /> Em Aberto
                          </span>
                        )}
                      </td>

                      {/* Valor */}
                      <td className="py-4 px-4 text-right font-semibold whitespace-nowrap text-xs">
                        <span
                          className={
                            isOverdue
                              ? 'text-[#C62828] font-bold'
                              : isPaid
                                ? 'text-[#2E7D32]'
                                : 'text-[#22301E]'
                          }
                        >
                          {formatBRL(entry.amount)}
                        </span>
                      </td>

                      {/* Ações */}
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isPaid && (
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Marcar como Pago"
                              onClick={() => handleQuickMarkAsPaid(entry)}
                              className="h-8 px-2 rounded-lg text-[#2E7D32] hover:bg-[#E8F5E9]"
                            >
                              <Check className="h-3.5 w-3.5 mr-1" />
                              Liquidar
                            </Button>
                          )}

                          <Button
                            variant="ghost"
                            size="sm"
                            title="Editar"
                            onClick={() => openEditModal(entry)}
                            className="h-8 w-8 p-0 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9]"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            title="Excluir"
                            onClick={() => confirmDelete(entry)}
                            className="h-8 w-8 p-0 rounded-lg text-[#C76A5A] hover:bg-[#FDF0EE]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Criar / Editar Lançamento */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-xl rounded-3xl border-[#DCE8D6]">
          <form onSubmit={handleSaveEntry} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E]">
                {editingEntry ? 'Editar Lançamento Financeiro' : 'Novo Lançamento Financeiro'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Registre receitas de serviços de corte/dobra ou despesas operacionais da empresa.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 text-xs">
              {/* Tipo de Título */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">Tipo de Lançamento</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('receivable')}
                    className={`h-10 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition-all ${
                      formType === 'receivable'
                        ? 'bg-[#5B8C51] text-white border-[#5B8C51] shadow-xs'
                        : 'bg-white text-[#6E7A68] border-[#DCE8D6] hover:bg-[#F8FAF7]'
                    }`}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                    Conta a Receber (Cliente)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType('payable')}
                    className={`h-10 rounded-xl font-bold border flex items-center justify-center gap-1.5 transition-all ${
                      formType === 'payable'
                        ? 'bg-[#C76A5A] text-white border-[#C76A5A] shadow-xs'
                        : 'bg-white text-[#6E7A68] border-[#DCE8D6] hover:bg-[#F8FAF7]'
                    }`}
                  >
                    <ArrowDownRight className="h-4 w-4" />
                    Conta a Pagar (Despesa)
                  </button>
                </div>
              </div>

              {/* Cliente (obrigatório/opcional conforme tipo) */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">
                  Cliente Vinculado {formType === 'receivable' ? '*' : '(Opcional)'}
                </Label>
                <Select value={formClientId} onValueChange={setFormClientId}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6]">
                    <SelectValue placeholder="Selecione o cliente..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                    <SelectItem value="">Nenhum cliente (Despesa geral)</SelectItem>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.cnpj ? `(${c.cnpj})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formType === 'receivable' && (
                  <p className="text-[11px] text-[#5B8C51]">
                    Vincular o cliente permite que títulos vencidos assinalem o alerta de atraso
                    automaticamente.
                  </p>
                )}
              </div>

              {/* Descrição */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">Descrição *</Label>
                <Input
                  type="text"
                  placeholder="Ex.: NF-e 1050 · Corte a laser e dobra de calhas galvanizadas"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6]"
                />
              </div>

              {/* Valor e Data de Vencimento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Valor (R$) *</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#6E7A68] font-bold">
                      R$
                    </span>
                    <Input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0,00"
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      className="h-10 pl-9 rounded-xl border-[#DCE8D6] font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Data de Vencimento *</Label>
                  <Input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              {/* Data de Pagamento (opcional) & Forma de Pagamento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">
                    Data de Pagamento (se já quitado)
                  </Label>
                  <Input
                    type="date"
                    value={formPaidAt}
                    onChange={(e) => setFormPaidAt(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Forma de Pagamento</Label>
                  <Select value={formPaymentMethodId} onValueChange={setFormPaymentMethodId}>
                    <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6]">
                      <SelectValue placeholder="Selecione..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      <SelectItem value="">Não informada</SelectItem>
                      {paymentMethods.map((pm) => (
                        <SelectItem key={pm.id} value={pm.id}>
                          {formatPaymentMethodLabel(pm)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Observações */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">Observações / Detalhes</Label>
                <Textarea
                  rows={2}
                  placeholder="Informações adicionais, número de boleto, banco ou chave Pix..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="rounded-xl border-[#DCE8D6] text-xs resize-none"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-xl border-[#DCE8D6]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Salvando...
                  </>
                ) : editingEntry ? (
                  'Salvar Alterações'
                ) : (
                  'Criar Lançamento'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Confirmar Exclusão */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Lançamento Financeiro
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja excluir o lançamento "
              <strong className="text-[#22301E]">{entryToDelete?.description}</strong>"? Esta ação
              não pode ser desfeita e recalculará os débitos do cliente vinculado.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-9 rounded-xl border-[#DCE8D6]"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl font-semibold bg-[#C76A5A] hover:bg-[#A85244]"
            >
              {deleting ? 'Excluindo...' : 'Sim, Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
