import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  DollarSign,
  Plus,
  Search,
  Filter,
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
  type FinanceEntryModel,
  type FinanceType,
  type FinanceStatus,
  type FinanceSummaryMetrics,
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
  const [statusFilter, setStatusFilter] = useState<FinanceStatus | 'all'>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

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

  const loadData = async () => {
    try {
      const [entriesData, metricsData, clientsData, methodsData] = await Promise.all([
        getFinanceEntries({
          type: typeFilter,
          status: statusFilter,
          clientId: clientFilter !== 'all' ? clientFilter : undefined,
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
            Módulo Financeiro
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Títulos a receber de serviços de corte e dobra, contas operacionais a pagar e
            identificação automática de débitos em atraso por cliente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            onClick={() => openNewEntryModal('payable')}
            variant="outline"
            className="h-11 px-4 rounded-2xl border-[#DCE8D6] hover:bg-[#F8FAF7] text-[#22301E] text-xs font-semibold flex items-center gap-2"
          >
            <ArrowDownRight className="h-4 w-4 text-[#C76A5A]" />
            Nova Conta a Pagar
          </Button>

          <Button
            onClick={() => openNewEntryModal('receivable')}
            className="h-11 px-4 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Nova Conta a Receber
          </Button>
        </div>
      </div>

      {/* Cards de Resumo no Topo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total a Receber em Aberto */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E7A68]">A Receber em Aberto</span>
            <div className="h-9 w-9 rounded-2xl bg-[#EDF4E9] text-[#5B8C51] flex items-center justify-center">
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
              {formatBRL(metrics.totalReceivableOpen)}
            </span>
            <p className="text-[11px] text-[#6E7A68] mt-1">
              {metrics.totalReceivableOpenCount} título(s) pendente(s)
            </p>
          </div>
        </div>

        {/* Card 2: Total Vencido (Alerta) */}
        <div className="bg-[#FFF5F3] rounded-3xl p-5 border-2 border-[#E57373] shadow-[0_4px_20px_rgba(229,115,115,0.12)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#B71C1C] flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              Total Vencido em Atraso
            </span>
            <div className="h-9 w-9 rounded-2xl bg-[#FFEBEE] text-[#D32F2F] flex items-center justify-center border border-[#FFCDD2]">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#D32F2F]">
              {formatBRL(metrics.totalReceivableOverdue)}
            </span>
            <p className="text-[11px] text-[#880E4F] mt-1 font-medium">
              {metrics.totalReceivableOverdueCount} título(s) com clientes em atraso
            </p>
          </div>
        </div>

        {/* Card 3: Total Recebido no Mês */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E7A68]">Recebido neste Mês</span>
            <div className="h-9 w-9 rounded-2xl bg-[#E8F5E9] text-[#2E7D32] flex items-center justify-center">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#2E7D32]">
              {formatBRL(metrics.totalReceivablePaidThisMonth)}
            </span>
            <p className="text-[11px] text-[#6E7A68] mt-1">Valores liquidados no mês corrente</p>
          </div>
        </div>

        {/* Card 4: Total a Pagar em Aberto */}
        <div className="bg-white rounded-3xl p-5 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#6E7A68]">A Pagar em Aberto</span>
            <div className="h-9 w-9 rounded-2xl bg-[#FBE9E7] text-[#C76A5A] flex items-center justify-center">
              <ArrowDownRight className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="font-serif italic font-bold text-2xl sm:text-3xl text-[#B85D19]">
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
          <div className="flex-1 flex items-center gap-2 bg-[#F8FAF7] px-3 py-2 rounded-xl border border-[#DCE8D6]">
            <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
            <Input
              type="text"
              placeholder="Buscar por descrição, observações ou cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 p-0 text-xs sm:text-sm bg-transparent"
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

          {/* Filtro por Tipo */}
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

          {/* Filtro por Status */}
          <div className="w-full md:w-44">
            <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
              <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-[#DCE8D6]">
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="aberto">Em Aberto</SelectItem>
                <SelectItem value="vencido">Vencidos (Atraso)</SelectItem>
                <SelectItem value="pago">Pagos</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Filtro por Cliente */}
          <div className="w-full md:w-56">
            <Select value={clientFilter} onValueChange={setClientFilter}>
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
        </div>
      </div>

      {/* Tabela de Lançamentos Financeiros */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando lançamentos financeiros...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="py-16 text-center px-4">
            <DollarSign className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Nenhum lançamento financeiro encontrado
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              Crie uma conta a receber ou a pagar para manter o fluxo e o controle de crédito
              atualizados.
            </p>
            <Button
              onClick={() => openNewEntryModal('receivable')}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
            >
              + Novo Lançamento
            </Button>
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
