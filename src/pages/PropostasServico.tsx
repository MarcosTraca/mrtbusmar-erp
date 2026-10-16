import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  Edit2,
  Calendar,
  Building,
  Loader2,
  MessageCircle,
  Package,
  Send,
  XCircle,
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
  getServiceProposals,
  createServiceProposal,
  updateServiceProposal,
  deleteServiceProposal,
  buildProposalWhatsAppUrl,
  parseProposalItems,
  type ServiceProposalModel,
  type ServiceProposalStatus,
  type ProposalItem,
} from '@/services/serviceProposals'
import { getClients, type ClientModel } from '@/services/clients'
import { getItems, type ItemModel } from '@/services/items'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'

export default function PropostasServico() {
  const { user } = useAuth()
  const { toast } = useToast()

  const [proposals, setProposals] = useState<ServiceProposalModel[]>([])
  const [clients, setClients] = useState<ClientModel[]>([])
  const [catalogItems, setCatalogItems] = useState<ItemModel[]>([])
  const [loading, setLoading] = useState(true)

  // Filtros
  const [statusFilter, setStatusFilter] = useState<ServiceProposalStatus | 'all'>('all')
  const [clientFilter, setClientFilter] = useState<string>('all')
  const [search, setSearch] = useState('')

  // Modal Criar / Editar
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProposal, setEditingProposal] = useState<ServiceProposalModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Form
  const [formClientId, setFormClientId] = useState('')
  const [formStatus, setFormStatus] = useState<ServiceProposalStatus>('rascunho')
  const [formValidUntil, setFormValidUntil] = useState('')
  const [formResponsible, setFormResponsible] = useState('')
  const [formNotes, setFormNotes] = useState('')

  // Itens da Proposta
  const [proposalItems, setProposalItems] = useState<ProposalItem[]>([])
  const [selectedItemId, setSelectedItemId] = useState('')
  const [itemQuantity, setItemQuantity] = useState('1')

  // Modal Exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [proposalToDelete, setProposalToDelete] = useState<ServiceProposalModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async () => {
    try {
      const [proposalsData, clientsData, itemsData] = await Promise.all([
        getServiceProposals({
          status: statusFilter,
          clientId: clientFilter !== 'all' ? clientFilter : undefined,
          search,
        }),
        getClients(),
        getItems(),
      ])
      setProposals(proposalsData)
      setClients(clientsData)
      setCatalogItems(itemsData)
    } catch (err) {
      console.error('Erro ao carregar propostas:', err)
      toast({
        title: 'Erro ao carregar',
        description: 'Não foi possível carregar as propostas de serviço.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [statusFilter, clientFilter])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  useRealtime('service_proposals', () => loadData())

  const openNewProposalModal = () => {
    setEditingProposal(null)
    setFormClientId('')
    setFormStatus('rascunho')
    // Validade padrão: hoje + 10 dias
    const d = new Date()
    d.setDate(d.getDate() + 10)
    setFormValidUntil(d.toISOString().slice(0, 10))
    setFormResponsible(user?.name || user?.email || 'Comercial')
    setFormNotes('')
    setProposalItems([])
    setSelectedItemId('')
    setItemQuantity('1')
    setModalOpen(true)
  }

  const openEditModal = (prop: ServiceProposalModel) => {
    setEditingProposal(prop)
    setFormClientId(prop.client)
    setFormStatus(prop.status)
    setFormValidUntil(prop.valid_until ? prop.valid_until.slice(0, 10) : '')
    setFormResponsible(prop.responsible || '')
    setFormNotes(prop.notes || '')
    setProposalItems(parseProposalItems(prop.items))
    setSelectedItemId('')
    setItemQuantity('1')
    setModalOpen(true)
  }

  const handleAddItem = () => {
    if (!selectedItemId) return
    const catItem = catalogItems.find((i) => i.id === selectedItemId)
    if (!catItem) return

    const qty = parseFloat(itemQuantity) || 1
    const price = catItem.price || 0
    const newItem: ProposalItem = {
      itemId: catItem.id,
      name: catItem.name,
      unit: catItem.unit,
      quantity: qty,
      unitPrice: price,
      subtotal: qty * price,
    }

    setProposalItems((prev) => [...prev, newItem])
    setSelectedItemId('')
    setItemQuantity('1')
  }

  const handleRemoveItem = (index: number) => {
    setProposalItems((prev) => prev.filter((_, i) => i !== index))
  }

  const calculateTotal = () => {
    return proposalItems.reduce((acc, curr) => acc + (curr.subtotal || 0), 0)
  }

  const handleSaveProposal = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formClientId) {
      toast({
        title: 'Cliente obrigatório',
        description: 'Selecione o cliente para gerar a proposta comercial.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      const payload: Partial<ServiceProposalModel> = {
        client: formClientId,
        status: formStatus,
        valid_until: formValidUntil ? new Date(formValidUntil).toISOString() : undefined,
        responsible: formResponsible.trim(),
        notes: formNotes.trim(),
        items: proposalItems,
        total: calculateTotal(),
      }

      if (editingProposal) {
        await updateServiceProposal(editingProposal.id, payload)
        toast({
          title: 'Proposta atualizada',
          description: `Proposta ${editingProposal.number} salva com sucesso.`,
        })
      } else {
        const created = await createServiceProposal(payload)
        toast({
          title: 'Proposta criada',
          description: `${created.number} gerada com sucesso.`,
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar proposta',
        description: err?.message || 'Falha ao salvar a proposta.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSendWhatsApp = (proposal: ServiceProposalModel) => {
    const client = clients.find((c) => c.id === proposal.client)
    const waUrl = buildProposalWhatsAppUrl(proposal, client)
    if (!waUrl) {
      toast({
        title: 'Telefone não cadastrado',
        description: 'O cliente não possui WhatsApp ou telefone informado na ficha cadastral.',
        variant: 'destructive',
      })
      return
    }
    window.open(waUrl, '_blank', 'noopener,noreferrer')
  }

  const confirmDelete = (proposal: ServiceProposalModel) => {
    setProposalToDelete(proposal)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!proposalToDelete) return
    setDeleting(true)
    try {
      await deleteServiceProposal(proposalToDelete.id)
      toast({
        title: 'Proposta excluída',
        description: 'A proposta comercial foi removida.',
      })
      setDeleteModalOpen(false)
      setProposalToDelete(null)
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err?.message || 'Falha ao excluir a proposta.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const getStatusBadge = (status: ServiceProposalStatus) => {
    switch (status) {
      case 'rascunho':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#F8FAF7] text-[#6E7A68] border border-[#DCE8D6]">
            Rascunho
          </span>
        )
      case 'enviada':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#EFF5FC] text-[#245D9E] border border-[#BFD9F5]">
            <Send className="h-3 w-3" /> Enviada
          </span>
        )
      case 'aceita':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#E8F5E9] text-[#2E7D32] border border-[#A5D6A7]">
            <CheckCircle2 className="h-3 w-3" /> Aceita
          </span>
        )
      case 'recusada':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#FDF0EE] text-[#C76A5A] border border-[#F6C6C0]">
            <XCircle className="h-3 w-3" /> Recusada
          </span>
        )
      case 'vencida':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold bg-[#FFF8E6] text-[#A66C06] border border-[#FCE19D]">
            <Clock className="h-3 w-3" /> Vencida
          </span>
        )
    }
  }

  const formatBRL = (val?: number) =>
    (val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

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
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-[#DCE8D6] shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDF4E9] text-[#3F6B37] border border-[#8FB887]/40">
              Comercial & Vendas
            </span>
            <span className="text-xs text-[#6E7A68]">Orçamentos e Cotações com Envio WhatsApp</span>
          </div>
          <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E] mt-1">
            Propostas de Serviço
          </h1>
          <p className="text-xs sm:text-sm text-[#6E7A68] mt-1 max-w-2xl">
            Elabore cotações personalizadas com peças e serviços do catálogo, calcule totais e envie
            diretamente ao WhatsApp do cliente (compras ou financeiro).
          </p>
        </div>

        <Button
          onClick={openNewProposalModal}
          className="h-11 px-5 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold shadow-[0_4px_14px_rgba(91,140,81,0.25)] flex items-center gap-2 shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nova Proposta de Serviço
        </Button>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-[0_2px_12px_rgba(91,140,81,0.04)] flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-[#F8FAF7] px-3 py-2 rounded-xl border border-[#DCE8D6]">
          <Search className="h-4 w-4 text-[#6E7A68] shrink-0" />
          <Input
            type="text"
            placeholder="Buscar por número (ex: PROP-0001), cliente ou observações..."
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
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="all">Todos os status</SelectItem>
              <SelectItem value="rascunho">Rascunho</SelectItem>
              <SelectItem value="enviada">Enviada</SelectItem>
              <SelectItem value="aceita">Aceita</SelectItem>
              <SelectItem value="recusada">Recusada</SelectItem>
              <SelectItem value="vencida">Vencida</SelectItem>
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
            <p className="text-xs text-[#6E7A68]">Carregando propostas comerciais...</p>
          </div>
        ) : proposals.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileText className="h-10 w-10 text-[#8FB887] mx-auto mb-3" />
            <h3 className="font-serif italic font-bold text-lg text-[#22301E]">
              Nenhuma proposta encontrada
            </h3>
            <p className="text-xs text-[#6E7A68] max-w-sm mx-auto mt-1 mb-4">
              Crie orçamentos para cotações de corte a laser, plasma e dobra de chapas industriais.
            </p>
            <Button
              onClick={openNewProposalModal}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold"
            >
              + Criar Primeira Proposta
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-4 px-6 font-semibold">Número</th>
                  <th className="py-4 px-4 font-semibold">Cliente</th>
                  <th className="py-4 px-4 font-semibold">Itens</th>
                  <th className="py-4 px-4 font-semibold">Validade</th>
                  <th className="py-4 px-4 font-semibold">Status</th>
                  <th className="py-4 px-4 font-semibold text-right">Valor Total</th>
                  <th className="py-4 px-6 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {proposals.map((prop) => (
                  <tr key={prop.id} className="hover:bg-[#F9FCF8] transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-[#3F6B37]">{prop.number}</td>

                    <td className="py-4 px-4">
                      {prop.expand?.client ? (
                        <Link
                          to={`/clientes/${prop.expand.client.id}`}
                          className="font-semibold text-[#22301E] hover:text-[#3F6B37] underline decoration-[#8FB887] underline-offset-2 flex items-center gap-1.5"
                        >
                          <Building className="h-3.5 w-3.5 text-[#5B8C51] shrink-0" />
                          <span className="truncate max-w-[170px]">{prop.expand.client.name}</span>
                        </Link>
                      ) : (
                        <span className="text-[#6E7A68]">-</span>
                      )}
                    </td>

                    <td className="py-4 px-4 max-w-xs">
                      {(() => {
                        const itemsList = parseProposalItems(prop.items)
                        return itemsList.length > 0 ? (
                          <p className="text-[11px] text-[#22301E] truncate">
                            {itemsList.map((i) => i.name).join(', ')}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#6E7A68] italic">Serviços sob medida</p>
                        )
                      })()}
                    </td>

                    <td className="py-4 px-4 text-[#6E7A68] whitespace-nowrap font-mono text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
                        <span>{formatDate(prop.valid_until)}</span>
                      </div>
                    </td>

                    <td className="py-4 px-4 whitespace-nowrap">{getStatusBadge(prop.status)}</td>

                    <td className="py-4 px-4 text-right font-semibold text-[#22301E] whitespace-nowrap">
                      {formatBRL(prop.total)}
                    </td>

                    <td className="py-4 px-6 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSendWhatsApp(prop)}
                          className="h-8 px-2.5 rounded-lg border-[#8FB887] text-[#2E7D32] hover:bg-[#E8F5E9] font-semibold text-[11px] flex items-center gap-1"
                          title="Enviar Proposta pelo WhatsApp"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-[#25D366]" />
                          WhatsApp
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(prop)}
                          className="h-8 w-8 p-0 rounded-lg text-[#5B8C51] hover:bg-[#EDF4E9]"
                          title="Editar"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDelete(prop)}
                          className="h-8 w-8 p-0 rounded-lg text-[#C76A5A] hover:bg-[#FDF0EE]"
                          title="Excluir"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Nova / Editar Proposta */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl rounded-3xl border-[#DCE8D6] max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveProposal} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E]">
                {editingProposal
                  ? `Editar Proposta ${editingProposal.number}`
                  : 'Nova Proposta de Serviço'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#6E7A68]">
                Monte os itens e condições comerciais para envio imediato ao WhatsApp do cliente.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              {/* Cliente */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">Cliente *</Label>
                <Select value={formClientId} onValueChange={setFormClientId}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6]">
                    <SelectValue placeholder="Selecione o cliente..." />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.purchase_whatsapp ? `(WhatsApp: ${c.purchase_whatsapp})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Status, Validade e Responsável */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Status da Proposta</Label>
                  <Select value={formStatus} onValueChange={(v: any) => setFormStatus(v)}>
                    <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-[#DCE8D6]">
                      <SelectItem value="rascunho">Rascunho</SelectItem>
                      <SelectItem value="enviada">Enviada</SelectItem>
                      <SelectItem value="aceita">Aceita</SelectItem>
                      <SelectItem value="recusada">Recusada</SelectItem>
                      <SelectItem value="vencida">Vencida</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Válida Até</Label>
                  <Input
                    type="date"
                    value={formValidUntil}
                    onChange={(e) => setFormValidUntil(e.target.value)}
                    className="h-10 rounded-xl border-[#DCE8D6]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#22301E]">Vendedor / Contato</Label>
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
                  Itens e Serviços Orçados
                </Label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1">
                    <Select value={selectedItemId} onValueChange={setSelectedItemId}>
                      <SelectTrigger className="h-9 rounded-xl border-[#DCE8D6]">
                        <SelectValue placeholder="Selecione do catálogo de itens/serviços..." />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6] max-h-56">
                        {catalogItems.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.name} ({item.unit}) — R$ {item.price?.toFixed(2)}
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
                      placeholder="Qtd"
                      value={itemQuantity}
                      onChange={(e) => setItemQuantity(e.target.value)}
                      className="h-9 rounded-xl border-[#DCE8D6]"
                    />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddItem}
                    disabled={!selectedItemId}
                    className="h-9 px-3 rounded-xl border-[#8FB887] text-[#3F6B37] font-semibold shrink-0"
                  >
                    Adicionar Item
                  </Button>
                </div>

                {proposalItems.length > 0 && (
                  <div className="space-y-1.5 mt-2 bg-[#F8FAF7] p-2.5 rounded-2xl border border-[#DCE8D6]">
                    {proposalItems.map((it, idx) => (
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
                      Total Proposta: {formatBRL(calculateTotal())}
                    </div>
                  </div>
                )}
              </div>

              {/* Observações */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#22301E]">
                  Condições de Pagamento e Observações
                </Label>
                <Textarea
                  rows={2}
                  placeholder="Condição 28 DDL, frete FOB, prazo de fabricação ou dados bancários..."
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
                ) : editingProposal ? (
                  'Salvar Alterações'
                ) : (
                  'Gerar Proposta'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Excluir */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#DCE8D6]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Excluir Proposta Comercial
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              Tem certeza que deseja excluir a proposta{' '}
              <strong className="text-[#22301E]">{proposalToDelete?.number}</strong>?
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
