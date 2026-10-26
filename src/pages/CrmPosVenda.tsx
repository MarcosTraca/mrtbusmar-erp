import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  HeartHandshake,
  Search,
  Plus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Edit2,
  Trash2,
  Target,
  FileCheck2,
  Building,
  Filter,
  Save,
  RotateCcw,
  Sparkles,
  Phone,
  MessageSquare,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  getCrmPosVendaList,
  createCrmPosVenda,
  updateCrmPosVenda,
  deleteCrmPosVenda,
  CRM_POS_VENDA_TIPOS,
  CRM_POS_VENDA_STATUSES,
  CRM_POS_VENDA_SATISFACOES,
  getPosVendaStatusBadgeStyle,
  type CrmPosVendaModel,
  type CrmPosVendaStatus,
  type CrmPosVendaTipo,
  type CrmPosVendaSatisfacao,
} from '@/services/crm'
import {
  getServiceOrders,
  formatOrderOfficialNumber,
  type ServiceOrderModel,
} from '@/services/serviceOrders'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { formatDate2Digits } from '@/lib/formatters'

export default function CrmPosVenda() {
  const [searchParams] = useSearchParams()
  const initialOrderId = searchParams.get('orderId') || ''

  const [posVendas, setPosVendas] = useState<CrmPosVendaModel[]>([])
  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [search, setSearch] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<CrmPosVendaStatus | 'ALL'>('ALL')
  const [selectedTipo, setSelectedTipo] = useState<CrmPosVendaTipo | 'ALL'>('ALL')
  const [selectedOrderFilter, setSelectedOrderFilter] = useState<string>(initialOrderId || 'ALL')
  const [loading, setLoading] = useState(true)

  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()

  // Modal Criar / Editar Pós-Venda
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<CrmPosVendaModel | null>(null)
  const [formOrderId, setFormOrderId] = useState<string>(initialOrderId)
  const [formTipo, setFormTipo] = useState<CrmPosVendaTipo>('CONTATO PÓS-ENTREGA')
  const [formStatus, setFormStatus] = useState<CrmPosVendaStatus>('PENDENTE')
  const [formSatisfacao, setFormSatisfacao] = useState<CrmPosVendaSatisfacao | 'NONE'>('NONE')
  const [formAssunto, setFormAssunto] = useState('')
  const [formDescricao, setFormDescricao] = useState('')
  const [formDataContato, setFormDataContato] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [formDataConclusao, setFormDataConclusao] = useState('')
  const [formContatoNome, setFormContatoNome] = useState('')
  const [formContatoTelefone, setFormContatoTelefone] = useState('')
  const [formObservacoes, setFormObservacoes] = useState('')
  const [saving, setSaving] = useState(false)

  // Carrega lista de OSs para seleção e relacionamento
  const loadOrders = async () => {
    try {
      const allOrders = await getServiceOrders()
      setOrders(allOrders)
    } catch (err) {
      console.warn('Erro ao carregar Ordens de Serviço:', err)
    }
  }

  const loadData = async () => {
    try {
      setLoading(true)
      const data = await getCrmPosVendaList({
        search,
        status: selectedStatus === 'ALL' ? '' : selectedStatus,
        tipo: selectedTipo === 'ALL' ? '' : selectedTipo,
        orderId: selectedOrderFilter === 'ALL' ? undefined : selectedOrderFilter,
      })
      setPosVendas(data)
    } catch (err: any) {
      toast({
        title: 'ERRO AO CARREGAR PÓS-VENDA',
        description: err?.message || 'NÃO FOI POSSÍVEL BUSCAR OS REGISTROS.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOrders()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData()
    }, 200)
    return () => clearTimeout(timer)
  }, [search, selectedStatus, selectedTipo, selectedOrderFilter])

  useRealtime('crm_pos_venda', () => loadData())
  useRealtime('service_orders', () => loadOrders())

  const handleOpenCreate = (preselectedOrderId?: string) => {
    setEditingItem(null)
    const orderIdToUse =
      preselectedOrderId ||
      (selectedOrderFilter !== 'ALL' ? selectedOrderFilter : orders[0]?.id || '')
    setFormOrderId(orderIdToUse)

    // Preenche contato sugerido se achar a OS
    const matchedOrder = orders.find((o) => o.id === orderIdToUse)
    const clientName = matchedOrder?.expand?.client?.name || ''
    const clientPhone =
      matchedOrder?.expand?.client?.whatsapp || matchedOrder?.expand?.client?.phone || ''

    setFormTipo('CONTATO PÓS-ENTREGA')
    setFormStatus('PENDENTE')
    setFormSatisfacao('NONE')
    setFormAssunto(
      matchedOrder
        ? `PÓS-VENDA — OS ${formatOrderOfficialNumber(matchedOrder.number, matchedOrder.order_seq, matchedOrder.order_year)}`
        : 'ACOMPANHAMENTO PÓS-VENDA',
    )
    setFormDescricao('')
    setFormDataContato(new Date().toISOString().slice(0, 10))
    setFormDataConclusao('')
    setFormContatoNome(clientName)
    setFormContatoTelefone(clientPhone)
    setFormObservacoes('')
    setModalOpen(true)
  }

  const handleOpenEdit = (item: CrmPosVendaModel) => {
    setEditingItem(item)
    setFormOrderId(item.service_order)
    setFormTipo(item.tipo)
    setFormStatus(item.status)
    setFormSatisfacao(item.satisfacao || 'NONE')
    setFormAssunto(item.assunto)
    setFormDescricao(item.descricao || '')
    setFormDataContato(item.data_contato ? item.data_contato.slice(0, 10) : '')
    setFormDataConclusao(item.data_conclusao ? item.data_conclusao.slice(0, 10) : '')
    setFormContatoNome(item.contato_nome || '')
    setFormContatoTelefone(item.contato_telefone || '')
    setFormObservacoes(item.observacoes || '')
    setModalOpen(true)
  }

  const handleOrderChangeInForm = (newOrderId: string) => {
    setFormOrderId(newOrderId)
    const matchedOrder = orders.find((o) => o.id === newOrderId)
    if (matchedOrder) {
      if (!formAssunto || formAssunto.startsWith('PÓS-VENDA — OS')) {
        setFormAssunto(
          `PÓS-VENDA — OS ${formatOrderOfficialNumber(
            matchedOrder.number,
            matchedOrder.order_seq,
            matchedOrder.order_year,
          )}`,
        )
      }
      if (!formContatoNome) {
        setFormContatoNome(matchedOrder.expand?.client?.name || '')
      }
      if (!formContatoTelefone) {
        setFormContatoTelefone(
          matchedOrder.expand?.client?.whatsapp || matchedOrder.expand?.client?.phone || '',
        )
      }
    }
  }

  const handleSaveModal = async () => {
    if (!formOrderId) {
      toast({
        title: 'ORDEM DE SERVIÇO OBRIGATÓRIA',
        description: 'VINCULE ESTE PÓS-VENDA A UMA ORDEM DE SERVIÇO EXISTENTE.',
        variant: 'destructive',
      })
      return
    }

    if (!formAssunto.trim()) {
      toast({
        title: 'ASSUNTO OBRIGATÓRIO',
        description: 'INFORME O ASSUNTO OU MOTIVO DO CONTATO.',
        variant: 'destructive',
      })
      return
    }

    const matchedOrder = orders.find((o) => o.id === formOrderId)
    const clientId = matchedOrder?.client || matchedOrder?.expand?.client?.id || undefined

    try {
      setSaving(true)
      const payload: Partial<CrmPosVendaModel> = {
        service_order: formOrderId,
        client: clientId,
        tipo: formTipo,
        status: formStatus,
        satisfacao: formSatisfacao === 'NONE' ? undefined : formSatisfacao,
        assunto: formAssunto.trim().toUpperCase(),
        descricao: formDescricao.trim().toUpperCase(),
        data_contato: formDataContato || undefined,
        data_conclusao:
          formStatus === 'CONCLUÍDO'
            ? formDataConclusao || new Date().toISOString().slice(0, 10)
            : formDataConclusao || undefined,
        contato_nome: formContatoNome.trim().toUpperCase(),
        contato_telefone: formContatoTelefone.trim(),
        observacoes: formObservacoes.trim().toUpperCase(),
        responsavel_nome: (user?.name || user?.email || 'COMERCIAL').toUpperCase(),
      }

      if (editingItem) {
        await updateCrmPosVenda(editingItem.id, payload)
        toast({
          title: 'PÓS-VENDA ATUALIZADO',
          description: 'REGISTRO SALVO COM SUCESSO.',
        })
      } else {
        await createCrmPosVenda(payload)
        toast({
          title: 'PÓS-VENDA REGISTRADO',
          description: 'NOVO ACOMPANHAMENTO VINCULADO À ORDEM DE SERVIÇO.',
        })
      }

      setModalOpen(false)
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO SALVAR PÓS-VENDA',
        description: err?.message || 'FALHA NA GRAVAÇÃO DOS DADOS.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (item: CrmPosVendaModel, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`CONFIRMA A EXCLUSÃO DO REGISTRO "${item.assunto.toUpperCase()}"?`)) {
      return
    }

    try {
      await deleteCrmPosVenda(item.id)
      toast({
        title: 'PÓS-VENDA EXCLUÍDO',
        description: 'REGISTRO REMOVIDO COM SUCESSO.',
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'ERRO AO EXCLUIR',
        description: err?.message || 'NÃO FOI POSSÍVEL EXCLUIR O REGISTRO.',
        variant: 'destructive',
      })
    }
  }

  // Contadores
  const stats = useMemo(() => {
    const total = posVendas.length
    const pendentes = posVendas.filter((p) => p.status === 'PENDENTE').length
    const emAndamento = posVendas.filter((p) => p.status === 'EM ANDAMENTO').length
    const concluidos = posVendas.filter((p) => p.status === 'CONCLUÍDO').length
    return { total, pendentes, emAndamento, concluidos }
  }, [posVendas])

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 uppercase">
      {/* Cabeçalho da página */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#DCE8D6] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-[#EDF4E9] text-[#3F6B37] border border-[#DCE8D6]">
              <HeartHandshake className="h-6 w-6" />
            </span>
            <div>
              <h1 className="font-serif italic font-bold text-2xl sm:text-3xl text-[#22301E]">
                CRM — PÓS-VENDA & SATISFAÇÃO
              </h1>
              <p className="text-xs text-[#6E7A68] mt-0.5">
                GESTÃO DE PÓS-VENDA, ACOMPANHAMENTO E OCORRÊNCIAS INTEGRADOS ÀS ORDENS DE SERVIÇO
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link to="/crm/leads">
            <Button
              variant="outline"
              className="h-10 px-3.5 rounded-xl border-[#DCE8D6] bg-white hover:bg-[#F4F8F2] text-[#3F6B37] text-xs font-bold flex items-center gap-1.5 shadow-2xs"
            >
              <Target className="h-4 w-4" />
              <span>LEADS</span>
            </Button>
          </Link>
          <Button
            onClick={() => handleOpenCreate()}
            className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
          >
            <Plus className="h-4 w-4" />
            <span>NOVO PÓS-VENDA</span>
          </Button>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-[#DCE8D6] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#6E7A68]">TOTAL DE REGISTROS</p>
          <p className="text-2xl font-serif italic font-bold text-[#22301E]">{stats.total}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#B45309]">PENDENTES</p>
          <p className="text-2xl font-serif italic font-bold text-[#92400E]">{stats.pendentes}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#E0F2FE] border border-[#BAE6FD] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#0369A1]">EM ANDAMENTO</p>
          <p className="text-2xl font-serif italic font-bold text-[#0284C7]">{stats.emAndamento}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] shadow-2xs space-y-1">
          <p className="text-[10px] font-bold text-[#15803D]">CONCLUÍDOS</p>
          <p className="text-2xl font-serif italic font-bold text-[#16A34A]">{stats.concluidos}</p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-2xl p-4 border border-[#DCE8D6] shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8FB887]" />
          <Input
            type="text"
            placeholder="BUSCAR POR N.º DA OS, CLIENTE, ASSUNTO OU CONTATO..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 pl-9 pr-3 rounded-xl border-[#DCE8D6] text-xs uppercase"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filtro por OS */}
          <div className="w-56">
            <Select value={selectedOrderFilter} onValueChange={setSelectedOrderFilter}>
              <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="FILTRAR POR OS" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODAS AS ORDENS
                </SelectItem>
                {orders.map((o) => (
                  <SelectItem key={o.id} value={o.id} className="text-xs uppercase">
                    OS {formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)}
                    {o.expand?.client?.name ? ` — ${o.expand.client.name}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filtro por Status */}
          <div className="w-44">
            <Select value={selectedStatus} onValueChange={(val) => setSelectedStatus(val as any)}>
              <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="STATUS (TODOS)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODOS OS STATUS
                </SelectItem>
                {CRM_POS_VENDA_STATUSES.map((st) => (
                  <SelectItem key={st} value={st} className="text-xs font-bold uppercase">
                    {st}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Filtro por Tipo */}
          <div className="w-48">
            <Select value={selectedTipo} onValueChange={(val) => setSelectedTipo(val as any)}>
              <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold uppercase bg-white">
                <SelectValue placeholder="TIPO (TODOS)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs font-bold uppercase">
                  TODOS OS TIPOS
                </SelectItem>
                {CRM_POS_VENDA_TIPOS.map((tp) => (
                  <SelectItem key={tp} value={tp} className="text-xs font-bold uppercase">
                    {tp}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Listagem de Pós-Venda */}
      <div className="bg-white rounded-3xl border border-[#DCE8D6] overflow-hidden shadow-[0_4px_20px_rgba(91,140,81,0.06)]">
        {loading ? (
          <div className="p-16 text-center text-xs font-mono text-[#6E7A68]">
            CARREGANDO REGISTROS DE PÓS-VENDA...
          </div>
        ) : posVendas.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <HeartHandshake className="h-12 w-12 text-[#8FB887] mx-auto opacity-70" />
            <p className="text-sm font-bold text-[#22301E]">
              NENHUM REGISTRO DE PÓS-VENDA ENCONTRADO
            </p>
            <p className="text-xs text-[#6E7A68] max-w-md mx-auto">
              CADASTRE CONTATOS PÓS-ENTREGA, SATISFAÇÃO DE CLIENTES OU REGISTRE OCORRÊNCIAS
              VINCULADAS ÀS ORDENS DE SERVIÇO.
            </p>
            <Button
              type="button"
              onClick={() => handleOpenCreate()}
              className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold"
            >
              + REGISTRAR PRIMEIRO PÓS-VENDA
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAF7] border-b border-[#DCE8D6] text-[#6E7A68]">
                  <th className="py-3.5 px-4 font-semibold">N.º DA OS</th>
                  <th className="py-3.5 px-4 font-semibold">CLIENTE</th>
                  <th className="py-3.5 px-4 font-semibold">TIPO & ASSUNTO</th>
                  <th className="py-3.5 px-3 font-semibold text-center">STATUS</th>
                  <th className="py-3.5 px-3 font-semibold text-center">SATISFAÇÃO</th>
                  <th className="py-3.5 px-3 font-semibold">DATA CONTATO</th>
                  <th className="py-3.5 px-3 font-semibold">RESPONSÁVEL</th>
                  <th className="py-3.5 px-4 font-semibold text-right">AÇÕES</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F5EE]">
                {posVendas.map((item) => {
                  const statusBadge = getPosVendaStatusBadgeStyle(item.status)
                  const so = item.expand?.service_order
                  const officialNumber = so
                    ? formatOrderOfficialNumber(so.number, so.order_seq, so.order_year)
                    : 'OS VINCULADA'
                  const clientName =
                    item.expand?.client?.name ||
                    so?.expand?.client?.name ||
                    item.contato_nome ||
                    'NÃO INFORMADO'

                  return (
                    <tr
                      key={item.id}
                      onClick={() => handleOpenEdit(item)}
                      className="hover:bg-[#FAFDF9] transition-colors cursor-pointer"
                    >
                      {/* N.º DA OS CLICÁVEL QUE LEVA AO FORMULÁRIO DA OS */}
                      <td
                        className="py-3.5 px-4 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          to={`/ordens-servico/${item.service_order}`}
                          className="inline-flex items-center gap-1.5 font-mono font-bold text-xs text-[#2D5A27] bg-[#EDF4E9] hover:bg-[#DCE8D6] px-2.5 py-1 rounded-md border border-[#C5DEC0] transition-colors"
                          title="ABRIR FORMULÁRIO DESTA ORDEM DE SERVIÇO"
                        >
                          <FileCheck2 className="h-3.5 w-3.5 text-[#5B8C51]" />
                          <span>{officialNumber}</span>
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </Link>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-[#22301E] block max-w-xs truncate">
                          {clientName}
                        </span>
                        {item.contato_telefone && (
                          <span className="text-[10px] text-[#6E7A68] font-mono block">
                            TEL: {item.contato_telefone}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5 max-w-sm">
                          <span className="text-[10px] font-bold text-[#5B8C51] block">
                            {item.tipo}
                          </span>
                          <p className="font-bold text-[#22301E] truncate">{item.assunto}</p>
                          {item.descricao && (
                            <p className="text-[11px] text-[#6E7A68] line-clamp-1">
                              {item.descricao}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Badge de status com fundo sólido e texto branco em caixa alta */}
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <Badge
                          className={`font-bold text-[10px] px-2.5 py-1 rounded-md uppercase border-none shadow-2xs ${statusBadge.bg} ${statusBadge.text}`}
                        >
                          {item.status}
                        </Badge>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        {item.satisfacao ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]">
                            {item.satisfacao}
                          </span>
                        ) : (
                          <span className="text-[10px] text-[#94A3B8]">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap font-mono text-[11px] text-[#556350]">
                        {formatDate2Digits(item.data_contato || item.created)}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap text-[#556350] text-[11px]">
                        {item.responsavel_nome || 'SISTEMA'}
                      </td>

                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenEdit(item)}
                            className="h-8 px-2 rounded-lg text-[#2D5A27] hover:bg-[#EDF4E9]"
                            title="EDITAR PÓS-VENDA"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(e) => handleDelete(item, e)}
                            className="h-8 px-2 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="EXCLUIR PÓS-VENDA"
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

      {/* Modal Formulário Criar / Editar */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-2xl rounded-3xl border-[#DCE8D6] p-4 sm:p-6 max-h-[92vh] overflow-y-auto uppercase">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] flex items-center gap-2">
              <HeartHandshake className="h-5 w-5 text-[#5B8C51]" />
              {editingItem ? 'EDITAR REGISTRO DE PÓS-VENDA' : 'NOVO REGISTRO DE PÓS-VENDA'}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68]">
              REGISTRE O ACOMPANHAMENTO, VERIFICAÇÃO DE SATISFAÇÃO OU OCORRÊNCIA VINCULADA À ORDEM
              DE SERVIÇO.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 py-2">
            {/* Vínculo obrigatório à Ordem de Serviço */}
            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">
                ORDEM DE SERVIÇO VINCULADA <span className="text-[#C76A5A]">*</span>
              </Label>
              <Select value={formOrderId} onValueChange={handleOrderChangeInForm}>
                <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] font-bold text-xs bg-white">
                  <SelectValue placeholder="SELECIONE UMA ORDEM DE SERVIÇO..." />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {orders.map((o) => (
                    <SelectItem key={o.id} value={o.id} className="text-xs uppercase">
                      OS {formatOrderOfficialNumber(o.number, o.order_seq, o.order_year)}
                      {o.expand?.client?.name ? ` — ${o.expand.client.name}` : ''}
                      {o.status ? ` [${o.status.toUpperCase()}]` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">
                  TIPO DE PÓS-VENDA <span className="text-[#C76A5A]">*</span>
                </Label>
                <Select value={formTipo} onValueChange={(val: any) => setFormTipo(val)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CRM_POS_VENDA_TIPOS.map((tp) => (
                      <SelectItem key={tp} value={tp} className="text-xs font-bold uppercase">
                        {tp}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">
                  STATUS DO PÓS-VENDA <span className="text-[#C76A5A]">*</span>
                </Label>
                <Select value={formStatus} onValueChange={(val: any) => setFormStatus(val)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CRM_POS_VENDA_STATUSES.map((st) => (
                      <SelectItem key={st} value={st} className="text-xs font-bold uppercase">
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">AVALIAÇÃO / SATISFAÇÃO</Label>
                <Select value={formSatisfacao} onValueChange={(val: any) => setFormSatisfacao(val)}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold bg-white">
                    <SelectValue placeholder="SELECIONE..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE" className="text-xs font-bold uppercase">
                      NÃO CLASSIFICADO / PENDENTE
                    </SelectItem>
                    {CRM_POS_VENDA_SATISFACOES.map((sat) => (
                      <SelectItem key={sat} value={sat} className="text-xs font-bold uppercase">
                        {sat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">DATA DO CONTATO</Label>
                <Input
                  type="date"
                  value={formDataContato}
                  onChange={(e) => setFormDataContato(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">
                ASSUNTO / MOTIVO DO PÓS-VENDA <span className="text-[#C76A5A]">*</span>
              </Label>
              <Input
                type="text"
                placeholder="EX: VERIFICAÇÃO DA ENTREGA E QUALIDADE DO CORTE E DOBRA"
                value={formAssunto}
                onChange={(e) => setFormAssunto(e.target.value.toUpperCase())}
                className="h-10 rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">
                  NOME DO CONTATO NO CLIENTE
                </Label>
                <Input
                  type="text"
                  placeholder="EX: ENGENHEIRO CARLOS / MARCOS"
                  value={formContatoNome}
                  onChange={(e) => setFormContatoNome(e.target.value.toUpperCase())}
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-bold text-[#22301E]">TELEFONE / WHATSAPP</Label>
                <Input
                  type="text"
                  placeholder="(41) 00000-0000"
                  value={formContatoTelefone}
                  onChange={(e) => setFormContatoTelefone(e.target.value)}
                  className="h-10 rounded-xl border-[#DCE8D6] text-xs font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">
                DESCRIÇÃO / PARECER DO CONTATO
              </Label>
              <Textarea
                rows={3}
                placeholder="RELATO DO CLIENTE, PONTOS DE SATISFAÇÃO, FEEDBACK TÉCNICO..."
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value.toUpperCase())}
                className="rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-bold text-[#22301E]">
                OBSERVAÇÕES INTERNAS / AÇÕES NECESSÁRIAS
              </Label>
              <Textarea
                rows={2}
                placeholder="RECOMENDAÇÕES PARA PRÓXIMAS ORDENS OU PLANO DE AÇÃO SE HOUVER RETRABALHO..."
                value={formObservacoes}
                onChange={(e) => setFormObservacoes(e.target.value.toUpperCase())}
                className="rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="h-10 rounded-xl border-[#DCE8D6] text-xs font-bold"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={handleSaveModal}
              className="h-10 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="h-4 w-4" />
              {saving ? 'SALVANDO...' : editingItem ? 'SALVAR ALTERAÇÕES' : 'CADASTRAR PÓS-VENDA'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
