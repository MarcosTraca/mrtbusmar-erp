import React, { useEffect, useState, useMemo } from 'react'
import {
  LifeBuoy,
  Plus,
  Search,
  MessageSquare,
  Clock,
  User,
  AlertTriangle,
  CheckCircle2,
  Send,
  Loader2,
  Calendar,
  Building2,
  Users2,
  Tag,
  ArrowRight,
  ShieldCheck,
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
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { isUserAdmin } from '@/services/menuPermissions'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getDepartments, type DepartmentModel } from '@/services/departments'
import { getCollaborators, type CollaboratorModel } from '@/services/sellers'
import { getCollaboratorGroups, type CollaboratorGroupModel } from '@/services/collaboratorGroups'
import {
  getWebdeskTickets,
  getTicketReplies,
  createWebdeskTicket,
  updateWebdeskTicket,
  addTicketReply,
  type WebdeskTicketModel,
  type WebdeskReplyModel,
  type TicketPriority,
  type TicketStatus,
  type TicketCategory,
} from '@/services/webdesk'

const PRIORITIES: TicketPriority[] = ['Baixa', 'Média', 'Alta', 'Urgente']
const CATEGORIES: TicketCategory[] = [
  'TI/Sistema',
  'Manutenção',
  'Administrativo',
  'Comercial',
  'Financeiro',
  'Produção',
  'Outros',
]
const STATUSES: TicketStatus[] = [
  'Aberto',
  'Em atendimento',
  'Aguardando solicitante',
  'Resolvido',
  'Fechado',
]

export default function Webdesk() {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const { toast } = useToast()
  const { canAdd, canUpdate } = useModulePermission('webdesk')

  const [tickets, setTickets] = useState<WebdeskTicketModel[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [search, setSearch] = useState('')

  // Filtros
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [filterPriority, setFilterPriority] = useState<string>('todos')
  const [filterMine, setFilterMine] = useState<'all' | 'created_by_me' | 'assigned_to_me'>('all')

  // Listas auxiliares para abertura de chamado
  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [groups, setGroups] = useState<CollaboratorGroupModel[]>([])

  // Modal Novo Chamado
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newPriority, setNewPriority] = useState<TicketPriority>('Média')
  const [newCategory, setNewCategory] = useState<TicketCategory>('TI/Sistema')
  const [targetType, setTargetType] = useState<'collaborator' | 'department' | 'group'>(
    'department',
  )
  const [targetCollaborator, setTargetCollaborator] = useState<string>('')
  const [targetDepartment, setTargetDepartment] = useState<string>('')
  const [targetGroup, setTargetGroup] = useState<string>('')

  // Modal Detalhes & Acompanhamento
  const [selectedTicket, setSelectedTicket] = useState<WebdeskTicketModel | null>(null)
  const [replies, setReplies] = useState<WebdeskReplyModel[]>([])
  const [loadingReplies, setLoadingReplies] = useState(false)
  const [newReplyMessage, setNewReplyMessage] = useState('')
  const [newReplyStatus, setNewReplyStatus] = useState<string>('')
  const [sendingReply, setSendingReply] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      const [ticketsList, depts, collabs, grps] = await Promise.all([
        getWebdeskTickets(),
        getDepartments(),
        getCollaborators(),
        getCollaboratorGroups(),
      ])
      setTickets(ticketsList)
      setDepartments(depts)
      setCollaborators(collabs)
      setGroups(grps)
      if (depts.length > 0) setTargetDepartment(depts[0].id)
      if (collabs.length > 0) setTargetCollaborator(collabs[0].id)
      if (grps.length > 0) setTargetGroup(grps[0].id)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar dados do Webdesk',
        description: err.message || 'Falha ao conectar com o servidor.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Carrega respostas ao abrir um chamado
  const handleOpenTicket = async (ticket: WebdeskTicketModel) => {
    setSelectedTicket(ticket)
    setNewReplyStatus(ticket.status)
    setNewReplyMessage('')
    setLoadingReplies(true)
    try {
      const repList = await getTicketReplies(ticket.id)
      setReplies(repList)
    } catch (_) {
      setReplies([])
    } finally {
      setLoadingReplies(false)
    }
  }

  // Filtragem dos chamados
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      // Busca texto
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const matches =
          t.ticket_number.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q)) ||
          (t.created_by_name && t.created_by_name.toLowerCase().includes(q))
        if (!matches) return false
      }

      // Filtro de status
      if (filterStatus !== 'todos' && t.status !== filterStatus) return false

      // Filtro de prioridade
      if (filterPriority !== 'todos' && t.priority !== filterPriority) return false

      // Filtro de propriedade (meus abertos / atribuídos a mim)
      if (filterMine === 'created_by_me') {
        const userEmail = user?.email?.toLowerCase() || ''
        const userName = user?.name?.toLowerCase() || ''
        if (
          t.created_by_email?.toLowerCase() !== userEmail &&
          !t.created_by_name?.toLowerCase().includes(userName)
        ) {
          return false
        }
      } else if (filterMine === 'assigned_to_me') {
        const userName = user?.name?.toLowerCase() || ''
        if (!t.assigned_name?.toLowerCase().includes(userName)) {
          return false
        }
      }

      return true
    })
  }, [tickets, search, filterStatus, filterPriority, filterMine, user])

  // Contagem para badges
  const myAssignedCount = useMemo(() => {
    const userName = user?.name?.toLowerCase() || ''
    if (!userName) return 0
    return tickets.filter(
      (t) =>
        t.status !== 'Fechado' &&
        t.status !== 'Resolvido' &&
        t.assigned_name?.toLowerCase().includes(userName),
    ).length
  }, [tickets, user])

  // Submeter novo chamado
  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) {
      toast({
        title: 'Título obrigatório',
        description: 'Informe o título do chamado.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSubmitting(true)
      let assignedName = ''
      if (targetType === 'collaborator') {
        const c = collaborators.find((col) => col.id === targetCollaborator)
        assignedName = c ? c.name : ''
      } else if (targetType === 'department') {
        const d = departments.find((dep) => dep.id === targetDepartment)
        assignedName = d ? `Depto ${d.name}` : ''
      } else if (targetType === 'group') {
        const g = groups.find((grp) => grp.id === targetGroup)
        assignedName = g ? `Grupo ${g.name}` : ''
      }

      const created = await createWebdeskTicket({
        title: newTitle.trim(),
        description: newDesc.trim(),
        priority: newPriority,
        category: newCategory,
        target_type: targetType,
        target_collaborator: targetType === 'collaborator' ? targetCollaborator : undefined,
        target_department: targetType === 'department' ? targetDepartment : undefined,
        target_group: targetType === 'group' ? targetGroup : undefined,
        assigned_name: assignedName,
        created_by_name: user?.name || user?.email || 'Colaborador',
        created_by_email: user?.email || '',
      })

      toast({
        title: 'Chamado aberto!',
        description: `Ticket ${created.ticket_number} registrado com sucesso.`,
      })
      setIsNewTicketOpen(false)
      setNewTitle('')
      setNewDesc('')
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar chamado',
        description: err.message || 'Falha ao salvar ticket.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  // Enviar resposta / atualizar status
  const handleSendReply = async () => {
    if (!selectedTicket) return
    if (!newReplyMessage.trim() && newReplyStatus === selectedTicket.status) {
      toast({
        title: 'Mensagem vazia',
        description: 'Digite uma resposta ou altere o status do chamado.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSendingReply(true)
      const authorName = user?.name || user?.email || 'Colaborador'
      await addTicketReply({
        ticket: selectedTicket.id,
        message: newReplyMessage.trim() || `Status alterado para "${newReplyStatus}".`,
        author_name: authorName,
        author_email: user?.email || '',
        status_changed_to: newReplyStatus !== selectedTicket.status ? newReplyStatus : undefined,
      })

      // Atualiza estado local
      const repList = await getTicketReplies(selectedTicket.id)
      setReplies(repList)
      setNewReplyMessage('')

      const updated = {
        ...selectedTicket,
        status: (newReplyStatus as TicketStatus) || selectedTicket.status,
      }
      setSelectedTicket(updated)

      toast({
        title: 'Interação registrada',
        description: 'Sua resposta foi enviada com sucesso.',
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao enviar resposta',
        description: err.message || 'Falha ao registrar comentário.',
        variant: 'destructive',
      })
    } finally {
      setSendingReply(false)
    }
  }

  const getPriorityBadgeClass = (p: TicketPriority) => {
    switch (p) {
      case 'Urgente':
        return 'bg-red-100 text-red-700 border-red-300 dark:bg-red-950/40 dark:text-red-400'
      case 'Alta':
        return 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400'
      case 'Média':
        return 'bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400'
      default:
        return 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400'
    }
  }

  const getStatusBadgeClass = (s: TicketStatus) => {
    switch (s) {
      case 'Aberto':
        return 'bg-[#FEF3D6] text-[#8F6306] border-[#F2D786]'
      case 'Em atendimento':
        return 'bg-[#E8EFFB] text-[#2952A3] border-[#B6D0F7]'
      case 'Aguardando solicitante':
        return 'bg-[#F2EDFB] text-[#6938B8] border-[#D4C3F3]'
      case 'Resolvido':
        return 'bg-[#E5F2E1] text-[#3F6B37] border-[#8FB887]'
      case 'Fechado':
        return 'bg-gray-100 text-gray-700 border-gray-300 dark:bg-zinc-800 dark:text-zinc-300'
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300'
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-[#161D15] rounded-3xl p-6 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.04)]">
        <div>
          <div className="flex items-center gap-2.5">
            <LifeBuoy className="h-6 w-6 text-[#5B8C51]" />
            <h1 className="font-serif italic font-bold text-2xl text-[#22301E] dark:text-[#E2ECE0]">
              Webdesk — Central de Chamados Internos
            </h1>
          </div>
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-1">
            Abra e acompanhe solicitações técnicas, de manutenção, faturamento, TI e suporte entre
            colaboradores, departamentos e grupos da fábrica.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {(isAdmin || canAdd) && (
            <Button
              onClick={() => setIsNewTicketOpen(true)}
              className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-2 shadow-[0_2px_8px_rgba(91,140,81,0.25)]"
            >
              <Plus className="h-4 w-4" />+ Novo Chamado
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Filtros & Busca */}
      <div className="bg-white dark:bg-[#161D15] rounded-2xl p-4 border border-[#DCE8D6] dark:border-[#2C3629] shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Campo Busca */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E7A68]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por número, título ou solicitante..."
            className="pl-10 h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E] text-xs"
          />
        </div>

        {/* Filtros em Linha */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Meus chamados vs Atribuídos */}
          <div className="flex items-center p-1 rounded-xl bg-[#EDF4E9] dark:bg-[#202C1E] border border-[#8FB887]/40 text-xs">
            <button
              type="button"
              onClick={() => setFilterMine('all')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                filterMine === 'all'
                  ? 'bg-[#5B8C51] text-white shadow-2xs'
                  : 'text-[#6E7A68] hover:text-[#22301E]'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFilterMine('created_by_me')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                filterMine === 'created_by_me'
                  ? 'bg-[#5B8C51] text-white shadow-2xs'
                  : 'text-[#6E7A68] hover:text-[#22301E]'
              }`}
            >
              Abertos por mim
            </button>
            <button
              type="button"
              onClick={() => setFilterMine('assigned_to_me')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                filterMine === 'assigned_to_me'
                  ? 'bg-[#5B8C51] text-white shadow-2xs'
                  : 'text-[#6E7A68] hover:text-[#22301E]'
              }`}
            >
              <span>Atribuídos a mim</span>
              {myAssignedCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-[#C76A5A] text-white font-bold">
                  {myAssignedCount}
                </span>
              )}
            </button>
          </div>

          {/* Filtro Status */}
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="h-9 w-36 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="todos">Status: Todos</SelectItem>
              {STATUSES.map((st) => (
                <SelectItem key={st} value={st}>
                  {st}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filtro Prioridade */}
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="h-9 w-36 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
              <SelectValue placeholder="Prioridade" />
            </SelectTrigger>
            <SelectContent className="rounded-xl border-[#DCE8D6]">
              <SelectItem value="todos">Prioridade: Todas</SelectItem>
              {PRIORITIES.map((pr) => (
                <SelectItem key={pr} value={pr}>
                  {pr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Lista de Chamados */}
      {loading ? (
        <div className="p-16 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-[#5B8C51]" />
          Carregando chamados...
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="bg-white dark:bg-[#161D15] rounded-3xl p-12 border border-[#DCE8D6] dark:border-[#2C3629] text-center space-y-3">
          <LifeBuoy className="h-10 w-10 text-[#8FB887] mx-auto" />
          <h3 className="font-semibold text-sm text-[#22301E] dark:text-[#E2ECE0]">
            Nenhum chamado encontrado
          </h3>
          <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] max-w-md mx-auto">
            {search || filterStatus !== 'todos' || filterPriority !== 'todos'
              ? 'Tente remover os filtros ou mudar os termos de busca.'
              : 'Clique em "+ Novo Chamado" para abrir uma solicitação interna.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTickets.map((ticket) => {
            const createdDate = ticket.created
              ? new Date(ticket.created).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : ''

            return (
              <div
                key={ticket.id}
                onClick={() => handleOpenTicket(ticket)}
                className="bg-white dark:bg-[#161D15] rounded-3xl p-5 border border-[#DCE8D6] dark:border-[#2C3629] shadow-[0_4px_20px_rgba(91,140,81,0.04)] hover:shadow-md hover:border-[#8FB887] cursor-pointer transition-all flex flex-col justify-between space-y-4 group"
              >
                <div>
                  {/* Cabeçalho do Card */}
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDF4E9] dark:border-[#232B21]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-lg bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#8FC982]">
                        {ticket.ticket_number}
                      </span>
                      <span className="text-[10px] font-semibold text-[#6E7A68] dark:text-[#9AAB96] truncate">
                        {ticket.category}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getPriorityBadgeClass(
                        ticket.priority,
                      )}`}
                    >
                      {ticket.priority}
                    </span>
                  </div>

                  {/* Título & Descrição */}
                  <div className="mt-3">
                    <h3
                      className="font-bold text-sm text-[#22301E] dark:text-[#E2ECE0] group-hover:text-[#3F6B37] transition-colors line-clamp-1"
                      title={ticket.title}
                    >
                      {ticket.title}
                    </h3>
                    <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] mt-1 line-clamp-2 min-h-[32px]">
                      {ticket.description || 'Sem descrição detalhada.'}
                    </p>
                  </div>

                  {/* Destinatário & Solicitante */}
                  <div className="mt-3 pt-3 border-t border-[#EDF4E9] dark:border-[#232B21] space-y-1 text-xs">
                    <div className="flex items-center justify-between text-[#6E7A68] dark:text-[#9AAB96]">
                      <span className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-[#5B8C51]" />
                        Solicitante:
                      </span>
                      <strong className="text-[#22301E] dark:text-[#E2ECE0] truncate max-w-[130px]">
                        {ticket.created_by_name || 'Desconhecido'}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between text-[#6E7A68] dark:text-[#9AAB96]">
                      <span className="flex items-center gap-1.5">
                        <ArrowRight className="h-3.5 w-3.5 text-[#2952A3]" />
                        Destinatário:
                      </span>
                      <span className="font-medium text-[#22301E] dark:text-[#E2ECE0] truncate max-w-[130px]">
                        {ticket.assigned_name || 'Geral'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rodapé: Status + Data */}
                <div className="pt-3 border-t border-[#EDF4E9] dark:border-[#232B21] flex items-center justify-between text-xs">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(
                      ticket.status,
                    )}`}
                  >
                    {ticket.status}
                  </span>

                  <span className="text-[10px] text-[#A0ACA0] dark:text-[#6E7A68] flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {createdDate}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Novo Chamado */}
      <Dialog open={isNewTicketOpen} onOpenChange={setIsNewTicketOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-[#DCE8D6] dark:border-[#2C3629]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-[#5B8C51]" />
              Abertura de Chamado Interno
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Preencha os detalhes da solicitação e direcione ao colaborador, departamento ou grupo
              responsável.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTicket} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Título da Solicitação *
              </Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ex.: Troca de consumíveis laser, liberação de crédito OS-102..."
                className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                  Categoria
                </Label>
                <Select
                  value={newCategory}
                  onValueChange={(val: TicketCategory) => setNewCategory(val)}
                >
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                  Prioridade
                </Label>
                <Select
                  value={newPriority}
                  onValueChange={(val: TicketPriority) => setNewPriority(val)}
                >
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Destinatário (Tipo + Seletor) */}
            <div className="space-y-2 pt-2 border-t border-[#EDF4E9] dark:border-[#232B21]">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Destinatário do Chamado
              </Label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('department')}
                  className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'department'
                      ? 'bg-[#EDF4E9] border-[#8FB887] text-[#3F6B37]'
                      : 'border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Departamento
                </button>

                <button
                  type="button"
                  onClick={() => setTargetType('collaborator')}
                  className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'collaborator'
                      ? 'bg-[#EDF4E9] border-[#8FB887] text-[#3F6B37]'
                      : 'border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Colaborador
                </button>

                <button
                  type="button"
                  onClick={() => setTargetType('group')}
                  className={`p-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'group'
                      ? 'bg-[#EDF4E9] border-[#8FB887] text-[#3F6B37]'
                      : 'border-[#DCE8D6] text-[#6E7A68] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <Users2 className="h-3.5 w-3.5" />
                  Grupo
                </button>
              </div>

              {/* Seletor específico com base no tipo */}
              {targetType === 'department' && (
                <Select value={targetDepartment} onValueChange={setTargetDepartment}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue placeholder="Selecione o departamento" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {targetType === 'collaborator' && (
                <Select value={targetCollaborator} onValueChange={setTargetCollaborator}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue placeholder="Selecione o colaborador" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {collaborators.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.department ? `(${c.department})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {targetType === 'group' && (
                <Select value={targetGroup} onValueChange={setTargetGroup}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] text-xs">
                    <SelectValue placeholder="Selecione o grupo" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-[#DCE8D6]">
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9] dark:border-[#232B21]">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Descrição Detalhada
              </Label>
              <Textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Descreva o problema, necessidade ou dúvida com o máximo de informações..."
                rows={4}
                className="rounded-xl border-[#DCE8D6] text-xs"
              />
            </div>

            <DialogFooter className="pt-3 border-t border-[#EDF4E9]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewTicketOpen(false)}
                className="h-9 px-4 rounded-xl text-xs"
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs"
                disabled={submitting}
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
                Abrir Chamado
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Detalhes & Timeline de Respostas */}
      <Dialog
        open={Boolean(selectedTicket)}
        onOpenChange={(open) => !open && setSelectedTicket(null)}
      >
        <DialogContent className="max-w-2xl rounded-3xl p-6 border-[#DCE8D6] dark:border-[#2C3629] max-h-[90vh] flex flex-col">
          {selectedTicket && (
            <>
              <DialogHeader className="pb-3 border-b border-[#EDF4E9] dark:border-[#232B21]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm px-2.5 py-0.5 rounded-lg bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#8FC982]">
                      {selectedTicket.ticket_number}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadgeClass(
                        selectedTicket.status,
                      )}`}
                    >
                      {selectedTicket.status}
                    </span>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getPriorityBadgeClass(
                      selectedTicket.priority,
                    )}`}
                  >
                    Prioridade {selectedTicket.priority}
                  </span>
                </div>

                <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0] text-left mt-2">
                  {selectedTicket.title}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#6E7A68] text-left">
                  Aberto em{' '}
                  {new Date(selectedTicket.created).toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  por <strong>{selectedTicket.created_by_name}</strong> · Destinatário:{' '}
                  <strong>{selectedTicket.assigned_name || 'Geral'}</strong>
                </DialogDescription>
              </DialogHeader>

              {/* Corpo de Mensagens & Timeline */}
              <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
                {/* Mensagem Inicial da Abertura */}
                <div className="p-4 rounded-2xl bg-[#F8FAF7] dark:bg-[#1E251C] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B8C51]">
                    Descrição Inicial do Solicitante:
                  </span>
                  <p className="text-xs text-[#22301E] dark:text-[#E2ECE0] whitespace-pre-wrap leading-relaxed">
                    {selectedTicket.description || 'Sem detalhes fornecidos na abertura.'}
                  </p>
                </div>

                {/* Respostas Anteriores */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-[#6E7A68] uppercase tracking-wider">
                    Histórico de Interações ({replies.length})
                  </h4>

                  {loadingReplies ? (
                    <div className="p-4 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                      Carregando histórico...
                    </div>
                  ) : replies.length === 0 ? (
                    <p className="text-xs text-[#A0ACA0] italic text-center py-2">
                      Nenhuma resposta registrada ainda.
                    </p>
                  ) : (
                    replies.map((rep) => (
                      <div
                        key={rep.id}
                        className="p-3.5 rounded-2xl bg-white dark:bg-[#182017] border border-[#DCE8D6] dark:border-[#2C3629] space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#22301E] dark:text-[#E2ECE0]">
                            {rep.author_name}
                          </span>
                          <span className="text-[#A0ACA0] text-[10px]">
                            {new Date(rep.created).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-[#556350] dark:text-[#A7B6A4] whitespace-pre-wrap leading-relaxed">
                          {rep.message}
                        </p>
                        {rep.status_changed_to && (
                          <span className="inline-block text-[10px] font-medium text-[#2952A3] bg-[#E8EFFB] px-2 py-0.5 rounded-md">
                            Alterou o status para: {rep.status_changed_to}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Formulário de Resposta / Mudança de Status */}
              <div className="pt-3 border-t border-[#EDF4E9] dark:border-[#232B21] space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                    Adicionar Resposta / Alterar Status
                  </Label>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#6E7A68]">Status do Chamado:</span>
                    <Select value={newReplyStatus} onValueChange={setNewReplyStatus}>
                      <SelectTrigger className="h-8 w-44 rounded-xl border-[#DCE8D6] text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#DCE8D6]">
                        {STATUSES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {st}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Textarea
                    value={newReplyMessage}
                    onChange={(e) => setNewReplyMessage(e.target.value)}
                    placeholder="Digite sua resposta ou atualização de atendimento..."
                    rows={2}
                    className="rounded-xl border-[#DCE8D6] text-xs flex-1"
                  />
                  <Button
                    type="button"
                    onClick={handleSendReply}
                    disabled={sendingReply}
                    className="h-auto px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex flex-col items-center justify-center gap-1"
                  >
                    {sendingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>Enviar</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
