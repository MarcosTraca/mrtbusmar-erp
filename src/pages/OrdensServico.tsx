import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  FileCheck2,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Calendar,
  Building,
  Wrench,
  Loader2,
  Package,
  UserPlus,
  Eye,
  RotateCw,
  MessageCircle,
  Mail,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { QuickClientModal } from '@/components/QuickClientModal'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  getServiceOrders,
  createServiceOrder,
  updateServiceOrder,
  deleteServiceOrder,
  cancelServiceOrder,
  parseOrderItems,
  formatOrderOfficialNumber,
  buildOrderFinishedWhatsAppUrl,
  buildOrderFinishedMailtoUrl,
  type ServiceOrderModel,
  type ServiceOrderStatus,
  type ServiceOrderItem,
} from '@/services/serviceOrders'
import {
  EmailClientChoiceModal,
  getPreferredEmailClient,
  setPreferredEmailClient,
  openEmailComposer,
  type EmailClientOption,
} from '@/components/EmailClientChoiceModal'
import {
  getManagersAndAdminsList,
  verifyManagerOrAdminPassword,
  type ManagerOrAdminOption,
} from '@/services/proposalCancellation'
import { Ban, X } from 'lucide-react'
import { getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { useModulePermission } from '@/hooks/use-module-permission'

export default function OrdensServico() {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { canAdd, canUpdate, canDelete, canCancel, canViewValues } =
    useModulePermission('ordens_servico')

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [clients, setClients] = useState<ClientModel[]>([])
  const [catalogItems, setCatalogItems] = useState<ItemModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [search, setSearch] = useState(() => searchParams.get('q') || '')

  // Modal Criar / Editar
  const [modalOpen, setModalOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState<ServiceOrderModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Form
  const [formClientId, setFormClientId] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formStatus, setFormStatus] = useState<ServiceOrderStatus>('aberta')
  const [formDueDate, setFormDueDate] = useState('')
  const [formResponsible, setFormResponsible] = useState('')
  const [formNotes, setFormNotes] = useState('')

  // Itens da OS
  const [orderItems, setOrderItems] = useState<ServiceOrderItem[]>([])
  const [selectedItemId, setSelectedItemId] = useState('')
  const [itemQuantity, setItemQuantity] = useState('1')

  // Modal Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [orderToDelete, setOrderToDelete] = useState<ServiceOrderModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Modal Cancelamento com senha de gerente/administrador
  const [cancelModalOpen, setCancelModalOpen] = useState(false)
  const [orderToCancel, setOrderToCancel] = useState<ServiceOrderModel | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [managersAndAdminsList, setManagersAndAdminsList] = useState<ManagerOrAdminOption[]>([])
  const [selectedManagerOrAdminEmail, setSelectedManagerOrAdminEmail] = useState('')
  const [managerPassword, setManagerPassword] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [quickClientModalOpen, setQuickClientModalOpen] = useState(false)

  // Diálogo e envio de e-mail / whatsapp na listagem
  const [emailChoiceModalOpen, setEmailChoiceModalOpen] = useState(false)
  const [pendingEmailOrder, setPendingEmailOrder] = useState<ServiceOrderModel | null>(null)

  const loadData = async () => {
    try {
      const [ordersData, clientsData, itemsData] = await Promise.all([
        getServiceOrders({
          status: statusFilter,
          clientId: clientFilter !== 'all' ? clientFilter : undefined,
          search,
        }),
        getClients(),
        getItems(),
      ])
      setOrders(ordersData)
      setClients(clientsData)
      setCatalogItems(itemsData)
    } catch (err) {
      console.error('Erro ao carregar Ordens de Serviço:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar as ordens de serviço.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    getManagersAndAdminsList().then((list) => {
      setManagersAndAdminsList(list)
      if (list.length > 0 && !selectedManagerOrAdminEmail) {
        setSelectedManagerOrAdminEmail(list[0].email)
      }
    })
  }, [statusFilter, clientFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('service_orders', () => loadData())

  const openNewOrderModal = () => {
    navigate('/ordens-servico/novo')
  }

  const openEditModal = (order: ServiceOrderModel) => {
    navigate(`/ordens-servico/${order.id}`)
  }

  const handleSendWhatsApp = (order: ServiceOrderModel) => {
    const orderClient = clients.find((c) => c.id === order.client) || order.expand?.client
    const waUrl = buildOrderFinishedWhatsAppUrl(
      order,
      orderClient,
      user?.name || 'Comercial MRT Busmar',
    )
    if (!waUrl) {
      toast({
        title: 'WhatsApp não encontrado',
        description: 'O cliente não possui WhatsApp ou telefone informado na ficha cadastral.',
        variant: 'destructive',
      })
      return
    }
    window.open(waUrl, '_blank')
    toast({
      title: 'WhatsApp aberto',
      description: `Notificação da OS ${order.number || ''} preparada no WhatsApp.`,
    })
  }

  const handleSendEmail = (order: ServiceOrderModel) => {
    const orderClient = clients.find((c) => c.id === order.client) || order.expand?.client
    const mailtoUrl = buildOrderFinishedMailtoUrl(
      order,
      orderClient,
      user?.name || 'Comercial MRT Busmar',
    )
    if (!mailtoUrl) {
      toast({
        title: 'E-mail não encontrado',
        description: 'O cliente não possui e-mail cadastrado na ficha.',
        variant: 'destructive',
      })
      return
    }

    const preferred = getPreferredEmailClient()
    if (!preferred) {
      setPendingEmailOrder(order)
      setEmailChoiceModalOpen(true)
      return
    }

    dispatchOrderEmailWithClient(order, preferred)
  }

  const dispatchOrderEmailWithClient = (
    order: ServiceOrderModel,
    clientChoice: EmailClientOption,
  ) => {
    const orderClient = clients.find((c) => c.id === order.client) || order.expand?.client
    const mailtoUrl = buildOrderFinishedMailtoUrl(
      order,
      orderClient,
      user?.name || 'Comercial MRT Busmar',
    )
    if (!mailtoUrl) return

    // Extrair targetEmail, subject e body do mailtoUrl
    const urlObj = new URL(mailtoUrl)
    const targetEmail = urlObj.pathname
    const subject = urlObj.searchParams.get('subject') || ''
    const body = urlObj.searchParams.get('body') || ''

    openEmailComposer(clientChoice, targetEmail, subject, body)
    toast({
      title: 'E-mail preparado',
      description: `Compositor aberto via ${clientChoice === 'desktop' ? 'aplicativo padrão' : clientChoice}.`,
    })
  }

  const handleAddItemToOrder = () => {
    if (!selectedItemId) return
    const catItem = catalogItems.find((i) => i.id === selectedItemId)
    if (!catItem) return

    const qty = parseFloat(itemQuantity) || 1
    const price = catItem.price || 0
    const newItem: ServiceOrderItem = {
      itemId: catItem.id,
      name: catItem.name,
      unit: catItem.unit,
      quantity: qty,
      unitPrice: price,
      subtotal: qty * price,
    }

    setOrderItems((prev) => [...prev, newItem])
    setSelectedItemId('')
    setItemQuantity('1')
  }

  const handleRemoveItem = (index: number) => {
    setOrderItems((prev) => prev.filter((_, i) => i !== index))
  }

  const calculateTotal = () => {
    return orderItems.reduce((acc, curr) => acc + (curr.subtotal || 0), 0)
  }

  const selectedClient = clients.find((c) => c.id === formClientId)

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formClientId) {
      toast({
        title: 'Cliente obrigatório',
        description: 'Selecione o cliente para gerar a ordem de serviço.',
        variant: 'destructive',
      })
      return
    }

    // REGRA 4: Cliente deve estar liberado para faturamento
    if (!editingOrder && selectedClient && !selectedClient.billing_released) {
      toast({
        title: 'Faturamento não liberado',
        description: 'Cliente somente à vista — liberação de faturamento pendente pelo Financeiro.',
        variant: 'destructive',
      })
      return
    }

    if (!formDescription.trim()) {
      toast({
        title: 'Descrição obrigatória',
        description: 'Informe os serviços e peças solicitadas na ordem de serviço.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<ServiceOrderModel> = {
        client: formClientId,
        description: formDescription.trim(),
        status: formStatus,
        due_date: formDueDate ? new Date(formDueDate).toISOString() : undefined,
        responsible: formResponsible.trim(),
        notes: formNotes.trim(),
        items: orderItems,
        total: calculateTotal(),
      }

      if (editingOrder) {
        await updateServiceOrder(editingOrder.id, payload)
        toast({
          title: 'Ordem de Serviço atualizada',
          description: `OS ${editingOrder.number} salva com sucesso.`,
        })
      } else {
        const created = await createServiceOrder(payload)

        // Geração automática de Contas a Receber no Financeiro
        try {
          const { generateReceivablesFromServiceOrder } = await import('@/services/finance')
          await generateReceivablesFromServiceOrder({
            orderId: created.id,
            orderNumber: created.number || 'OS',
            client: formClientId,
            total: calculateTotal(),
            paymentTerm: 'À vista',
            issueDate: new Date().toISOString(),
            responsibleName: formResponsible.trim() || user?.name || user?.email || 'Comercial',
          })
        } catch (finErr) {
          console.warn('Erro ao gerar Contas a Receber da OS rápida:', finErr)
        }

        toast({
          title: 'Ordem de Serviço criada',
          description: `${created.number} gerada com sucesso e títulos de contas a receber integrados ao Financeiro.`,
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Bloqueio de Faturamento',
        description: err?.message || 'Falha ao salvar ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const confirmCancel = (order: ServiceOrderModel) => {
    setOrderToCancel(order)
    setCancelReason('')
    setManagerPassword('')
    if (managersAndAdminsList.length > 0 && !selectedManagerOrAdminEmail) {
      setSelectedManagerOrAdminEmail(managersAndAdminsList[0].email)
    }
    setCancelModalOpen(true)
  }

  const handleCancelOrder = async () => {
    if (!orderToCancel) return
    const trimmed = cancelReason.trim()
    if (!trimmed) {
      toast({
        title: 'Motivo obrigatório',
        description: 'Informe o motivo do cancelamento da ordem de serviço.',
        variant: 'destructive',
      })
      return
    }

    if (!selectedManagerOrAdminEmail) {
      toast({
        title: 'Autorizador obrigatório',
        description: 'Selecione o gerente ou administrador autorizador.',
        variant: 'destructive',
      })
      return
    }

    if (!managerPassword) {
      toast({
        title: 'Senha obrigatória',
        description: 'Digite a senha do gerente ou administrador para autorizar o cancelamento.',
        variant: 'destructive',
      })
      return
    }

    setCancelling(true)
    try {
      const passResult = await verifyManagerOrAdminPassword(
        selectedManagerOrAdminEmail,
        managerPassword,
      )

      if (!passResult.valid) {
        toast({
          title: 'Autorização recusada',
          description:
            passResult.error || 'Senha inválida ou sem permissão de gerente/administrador.',
          variant: 'destructive',
        })
        setCancelling(false)
        return
      }

      await cancelServiceOrder(orderToCancel.id, trimmed)
      toast({
        title: 'Ordem de serviço cancelada',
        description: `A ordem ${orderToCancel.number} foi cancelada com autorização de ${passResult.authorizedBy || selectedManagerOrAdminEmail}.`,
      })
      setCancelModalOpen(false)
      setOrderToCancel(null)
      setCancelReason('')
      setManagerPassword('')
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar',
        description: err?.message || 'Falha ao cancelar a ordem de serviço.',
        variant: 'destructive',
      })
    } finally {
      setCancelling(false)
    }
  }

  const confirmDelete = (order: ServiceOrderModel) => {
    setOrderToDelete(order)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!orderToDelete) return
    setDeleting(true)
    try {
      await deleteServiceOrder(orderToDelete.id)
      toast({
        title: 'Ordem excluída',
        description: 'A ordem de serviço foi removida.',
      })
      setDeleteModalOpen(false)
      setOrderToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Falha ao excluir a ordem.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const getStatusBadge = (status: ServiceOrderStatus) => {
    switch (status) {
      case 'aberta':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#EFF5FC] text-[#245D9E] border border-[#BFD9F5]">
            <Clock className="h-3 w-3" /> Aberta
          </span>
        )
      case 'em producao':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
            <Wrench className="h-3 w-3" /> Em Produção
          </span>
        )
      case 'pronta':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/50">
            <CheckCircle2 className="h-3 w-3" /> Pronta
          </span>
        )
      case 'entregue':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]">
            <CheckCircle2 className="h-3 w-3" /> Entregue
          </span>
        )
      case 'cancelada':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#FDF0EE] text-[#C76A5A] border border-[#F6C6C0]">
            <X className="h-3 w-3 stroke-[2.5]" /> Cancelado
          </span>
        )
    }
  }

  const formatBRL = (val?: number) =>
    (val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-'
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return dateStr
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    } catch {
      return dateStr
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Operacional & Fábrica
            </span>
            <span className="text-xs text-[#6E7A68]">Corte a Laser, Plasma e Dobra CNC</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Ordens de Serviço (OS)
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Acompanhamento de pedidos para produção. Regra: a emissão de OS exige liberação prévia
            de faturamento pelo Financeiro ou Administrador.
          </p>
        </div>
        {canAdd && (
          <Button
            onClick={openNewOrderModal}
            className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Gerar Nova Ordem de Serviço
          </Button>
        )}{' '}
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-[#F8FAF7] px-3 py-2 rounded-xl border border-[#DCE8D6]">
          <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
          <Input
            type="text"
            placeholder="Buscar por número (ex: OS-0000), descrição ou cliente..."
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

        <div className="w-full md:w-48">
          <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
            <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
              <SelectValue placeholder="Status da OS" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="aberta">Aberta</SelectItem>
              <SelectItem value="em producao">Em Produção</SelectItem>
              <SelectItem value="pronta">Pronta</SelectItem>
              <SelectItem value="entregue">Entregue</SelectItem>
              <SelectItem value="cancelada">Cancelada</SelectItem>
            </SelectContent>
          </Select>
        </div>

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

      {/* Lista / Tabela */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#5B8C51] border-t-transparent mx-auto mb-2" />
            <p className="text-xs text-[#6E7A68]">Carregando ordens de serviço...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileCheck2 className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Nenhuma ordem de serviço encontrada
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              Crie uma ordem de serviço para iniciar o corte, plasma ou dobra de peças para seus
              clientes industriais liberados.
            </p>
            <Button
              onClick={openNewOrderModal}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
            >
              + Gerar Nova OS
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-4 px-6 font-semibold">Número</th>
                  <th className="py-4 px-4 font-semibold">Cliente</th>
                  <th className="py-4 px-4 font-semibold">Serviço Solicitado</th>
                  <th className="py-4 px-4 font-semibold">Prazo de Entrega</th>
                  <th className="py-4 px-4 font-semibold">Status</th>
                  <th className="py-4 px-4 font-semibold text-right">Total</th>
                  <th className="py-4 px-6 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#F9FCF8] transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-[#3F6B37]">{ord.number}</td>

                    <td className="py-4 px-4">
                      {ord.expand?.client ? (
                        <Link
                          to={`/clientes/${ord.expand.client.id}`}
                          className="font-semibold text-[#22301E] hover:text-[#3F6B37] underline decoration-[#8FB887] underline-offset-2 flex items-center gap-1.5"
                        >
                          <Building className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                          <span className="truncate max-w-[170px]">{ord.expand.client.name}</span>
                        </Link>
                      ) : (
                        <span className="text-[#6E7A68]">-</span>
                      )}
                    </td>

                    <td className="py-4 px-4 max-w-xs">
                      <p className="font-medium text-[#22301E] truncate">
                        {ord.description || 'Serviço sob medida'}
                      </p>
                      {ord.items && ord.items.length > 0 && (
                        <p className="text-[11px] text-[#6E7A68]">
                          {ord.items.length}{' '}
                          {ord.items.length === 1 ? 'item catálogo' : 'itens catálogo'}
                        </p>
                      )}
                    </td>

                    <td className="py-4 px-4 text-[#6E7A68] whitespace-nowrap font-mono text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
                        <span>{formatDate(ord.due_date)}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">{getStatusBadge(ord.status)}</td>

                    <td className="py-4 px-4 text-right font-semibold text-[#22301E] whitespace-nowrap">
                      {canViewValues ? formatBRL(ord.total) : '—'}
                    </td>

                    <td
                      className="py-4 px-6 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        {/* A8: Botão Ver */}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(ord)}
                          className="h-8 px-2.5 rounded-lg border-[#8FB887] text-[#2E7D32] hover:bg-[#E8F5E9] font-semibold text-[11px] flex items-center gap-1 shadow-2xs"
                          title="Ver ordem de serviço"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#5B8C51]" />
                          Ver
                        </Button>

                        {/* A8: Botão Reenviar (Dropdown com WhatsApp e E-mail) */}
                        <div className="inline-flex items-center gap-0.5">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 px-2.5 rounded-lg border-[#8FB887] text-[#2E7D32] hover:bg-[#E8F5E9] font-semibold text-[11px] flex items-center gap-1"
                                title="Reenviar ordem de serviço ao cliente"
                              >
                                <RotateCw className="h-3.5 w-3.5 text-[#5B8C51]" />
                                Reenviar
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="rounded-xl border-[#DCE8D6] min-w-[140px]"
                            >
                              <DropdownMenuItem
                                onClick={() => handleSendWhatsApp(ord)}
                                className="text-xs font-medium cursor-pointer flex items-center gap-2 py-2"
                              >
                                <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                                WhatsApp
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleSendEmail(ord)}
                                className="text-xs font-medium cursor-pointer flex items-center gap-2 py-2"
                              >
                                <Mail className="h-3.5 w-3.5 text-[#245D9E]" />
                                E-mail
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          {getPreferredEmailClient() && (
                            <button
                              type="button"
                              onClick={() => {
                                setPreferredEmailClient(null)
                                toast({
                                  title: 'Cliente de e-mail redefinido',
                                  description:
                                    'A preferência foi limpa. Você poderá escolher o aplicativo no próximo envio.',
                                })
                              }}
                              className="h-6 w-6 rounded-md text-[#6E7A68] hover:text-[#245D9E] hover:bg-[#EFF5FC] inline-flex items-center justify-center transition-colors"
                              title="Alterar cliente de e-mail padrão (limpar preferência)"
                              aria-label="Alterar cliente de e-mail padrão"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Nova / Editar OS */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl rounded-3xl border-[#DCE8D6] max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveOrder} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E]">
                {editingOrder
                  ? `Editar Ordem de Serviço ${editingOrder.number}`
                  : 'Gerar Nova Ordem de Serviço'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Ordens de serviço registram peças, cortes, dobras e cronograma de produção.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              {/* Cliente & Validação de Liberação */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="font-semibold text-[#22301E]">Cliente *</Label>
                  {!editingOrder && (
                    <button
                      type="button"
                      onClick={() => setQuickClientModalOpen(true)}
                      className="text-xs font-semibold text-[#3F6B37] hover:text-[#2E5028] flex items-center gap-1 hover:underline"
                    >
                      <UserPlus className="h-3.5 w-3.5" />+ Novo Cliente
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <Select
                    value={formClientId}
                    onValueChange={setFormClientId}
                    disabled={Boolean(editingOrder)}
                  >
                    <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] flex-1">
                      <SelectValue placeholder="Selecione o cliente..." />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name} {c.billing_released ? '✓ (Liberado)' : '• (Somente à vista)'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!editingOrder && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setQuickClientModalOpen(true)}
                      className="h-10 w-10 p-0 rounded-xl border-[#8FB887] text-[#3F6B37] hover:bg-[#EDF4E9] shrink-0"
                      title="Cadastrar Novo Cliente"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {/* Banner de Validação da Regra 4 */}
                {selectedClient && !selectedClient.billing_released && (
                  <div className="p-3 rounded-xl bg-[#FFF7ED] border border-[#FED7AA] text-[#B85D19] flex items-start gap-2 animate-fade-in">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#C76A5A]" />
                    <div>
                      <p className="font-bold text-[11px]">
                        Cliente somente à vista — liberação de faturamento pendente pelo Financeiro
                      </p>
                      <p className="text-[10px] text-[#8C6514] mt-0.5">
                        Não é permitido gerar ordem de serviço faturada para este cliente antes da
                        liberação formal pelo colaborador do Financeiro ou Administrador.
                      </p>
                      <Link
                        to={`/clientes/${selectedClient.id}`}
                        className="inline-block mt-1 font-semibold text-[10px] underline text-[#B85D19] hover:text-[#9A3412]"
                      >
                        Abrir ficha do cliente para verificar liberação →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Descrição do Serviço */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">
                  Serviço / Projeto Solicitado *
                </Label>
                <Input
                  type="text"
                  placeholder="Ex.: Corte a laser de 24 peças em chapa inox 304 2mm e dobra CNC conforme CAD"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6]"
                />
              </div>

              {/* Status, Prazo e Responsável */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Status da OS</Label>
                  <Select value={formStatus} onValueChange={(v: any) => setFormStatus(v)}>
                    <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      <SelectItem value="aberta">Aberta</SelectItem>
                      <SelectItem value="em producao">Em Produção</SelectItem>
                      <SelectItem value="pronta">Pronta</SelectItem>
                      <SelectItem value="entregue">Entregue</SelectItem>
                      <SelectItem value="cancelada">Cancelada</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Prazo de Entrega</Label>
                  <Input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Responsável Técnico</Label>
                  <Input
                    type="text"
                    value={formResponsible}
                    onChange={(e) => setFormResponsible(e.target.value)}
                    placeholder="Nome do operador"
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>
              </div>

              {/* Seção Itens do Catálogo */}
              <div className="pt-2 border-t border-[#EDF4E9] space-y-2">
                <Label className="font-semibold text-[#22301E] flex items-center gap-1.5">
                  <Package className="h-4 w-4 text-[#5B8C51]" />
                  Itens e Matérias-Primas do Catálogo (Opcional)
                </Label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1">
                    <Select value={selectedItemId} onValueChange={setSelectedItemId}>
                      <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6]">
                        <SelectValue placeholder="Selecione um item do estoque..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                        {catalogItems.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name} ({item.unit}) — {formatBRL(item.price)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-24">
                    <Input
                      type="number"
                      step="1"
                      min="1"
                      placeholder="0"
                      value={itemQuantity}
                      onChange={(e) => setItemQuantity(e.target.value)}
                      className="h-9 rounded-xl border-[#DCE8D6]"
                    />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddItemToOrder}
                    disabled={!selectedItemId}
                    className="h-9 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] font-semibold shrink-0"
                  >
                    Adicionar Item
                  </Button>
                </div>

                {orderItems.length > 0 && (
                  <div className="space-y-1.5 mt-2 bg-[#F8FAF7] p-2.5 rounded-2xl border border-[#DCE8D6]">
                    {orderItems.map((it, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs p-1.5 rounded-lg bg-white border border-[#DCE8D6]"
                      >
                        <div className="truncate">
                          <span className="font-semibold text-[#22301E]">{it.name}</span>
                          <span className="text-[#6E7A68] ml-2">
                            {it.quantity} {it.unit} × {formatBRL(it.unitPrice)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-[#3F6B37]">{formatBRL(it.subtotal)}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="text-[#C76A5A] hover:text-[#9A3412] p-1"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                    <div className="text-right pt-1 pr-1 font-bold text-xs text-[#22301E]">
                      Total Calculado: {formatBRL(calculateTotal())}
                    </div>
                  </div>
                )}
              </div>

              {/* Observações */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">
                  Observações e Instruções de Fábrica
                </Label>
                <Textarea
                  rows={2}
                  placeholder="Instruções de tolerância, embalagem, matriz de dobra ou dados de entrega..."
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
                disabled={
                  saving || (!editingOrder && selectedClient && !selectedClient.billing_released)
                }
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Salvando...
                  </>
                ) : editingOrder ? (
                  'Salvar Alterações'
                ) : (
                  'Gerar Ordem de Serviço'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Cadastro Rápido de Cliente */}
      <QuickClientModal
        open={quickClientModalOpen}
        onOpenChange={setQuickClientModalOpen}
        defaultBillingReleased={true}
        sourceLabel="ordem de serviço"
        onClientCreated={(newClient) => {
          setClients((prev) => [newClient, ...prev])
          setFormClientId(newClient.id)
        }}
      />

      {/* Modal Cancelamento da OS com validação de senha de gerente/administrador */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent className="sm:max-w-lg rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Ban className="h-5 w-5 text-[#C76A5A]" />
              Cancelar Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja cancelar a ordem de serviço{' '}
              <strong className="text-[#22301E]">{orderToCancel?.number}</strong>? O cancelamento
              exige autorização de um gerente ou administrador com validação de senha.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Motivo do Cancelamento <span className="text-[#C76A5A]">* (obrigatório)</span>
              </Label>
              <Textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Descreva o motivo pelo qual a OS está sendo cancelada..."
                className="rounded-xl border-[#DCE8D6] min-h-[75px] text-xs resize-none"
              />
              {!cancelReason.trim() && (
                <p className="text-[11px] text-[#C76A5A]">
                  O motivo é obrigatório para confirmar o cancelamento.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Gerente ou Administrador autorizador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Select
                value={selectedManagerOrAdminEmail}
                onValueChange={setSelectedManagerOrAdminEmail}
              >
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs">
                  <SelectValue placeholder="Selecione um gerente ou administrador..." />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6]">
                  {managersAndAdminsList.map((m) => (
                    <SelectItem key={m.email} value={m.email} className="text-xs">
                      <span className="font-medium text-[#22301E]">{m.name}</span>{' '}
                      <span className="text-[#6E7A68]">({m.roleTitle})</span>
                    </SelectItem>
                  ))}
                  {managersAndAdminsList.length === 0 && (
                    <SelectItem value={user?.email || 'admin@busmar.com'} className="text-xs">
                      {user?.name || 'Administrador Atual'} ({user?.email})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-[#22301E]">
                Senha do Gerente ou Administrador <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                type="password"
                value={managerPassword}
                onChange={(e) => setManagerPassword(e.target.value)}
                placeholder="Digite a senha para confirmar..."
                className="h-10 rounded-xl border-[#DCE8D6] bg-white text-xs font-mono"
                autoComplete="current-password"
              />
            </div>
          </div>

          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCancelModalOpen(false)
                setOrderToCancel(null)
                setCancelReason('')
                setManagerPassword('')
              }}
              className="h-9 rounded-xl border-[#DCE8D6]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={
                cancelling ||
                !cancelReason.trim() ||
                !selectedManagerOrAdminEmail ||
                !managerPassword
              }
              onClick={handleCancelOrder}
              className="h-9 px-4 rounded-xl font-semibold bg-[#C76A5A] hover:bg-[#A85244] text-white"
            >
              {cancelling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                  Validando e Cancelando...
                </>
              ) : (
                'Confirmar Cancelamento'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Excluir */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Ordem de Serviço
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja excluir a ordem{' '}
              <strong className="text-[#22301E]">{orderToDelete?.number}</strong>?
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

      {/* Modal de Escolha do Cliente de E-mail */}
      <EmailClientChoiceModal
        open={emailChoiceModalOpen}
        onOpenChange={setEmailChoiceModalOpen}
        currentPreference={getPreferredEmailClient()}
        onSelect={(clientOption, remember) => {
          if (remember) {
            setPreferredEmailClient(clientOption)
          }
          if (pendingEmailOrder) {
            dispatchOrderEmailWithClient(pendingEmailOrder, clientOption)
          }
          setPendingEmailOrder(null)
        }}
      />
    </div>
  )
}
