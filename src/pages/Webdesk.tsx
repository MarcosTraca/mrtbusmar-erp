import React, { useEffect, useState, useMemo, useRef } from 'react'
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
  ChevronLeft,
  Filter,
  Check,
  CheckCheck,
  MoreVertical,
  Paperclip,
  Info,
  Layers,
  Sparkles,
  ArrowDownCircle,
  HelpCircle,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import { isUserAdmin } from '@/services/menuPermissions'
import { useModulePermission } from '@/hooks/use-module-permission'
import { getDepartments, type DepartmentModel } from '@/services/departments'
import { getCollaborators, type CollaboratorModel } from '@/services/sellers'
import { getCollaboratorGroups, type CollaboratorGroupModel } from '@/services/collaboratorGroups'
import {
  getWebdeskTickets,
  getTicketReplies,
  getAllRecentReplies,
  createWebdeskTicket,
  updateWebdeskTicket,
  addTicketReply,
  updateTicketReply,
  deleteTicketReply,
  getWebdeskAttachmentUrl,
  type WebdeskTicketModel,
  type WebdeskReplyModel,
  type TicketPriority,
  type TicketStatus,
  type TicketCategory,
} from '@/services/webdesk'
import {
  FileText,
  FileImage,
  FileArchive,
  FileSpreadsheet,
  FileCode,
  Download,
  Edit2,
  Share2,
  Trash2,
} from 'lucide-react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'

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

// Formata data amigável estilo chat: "Hoje", "Ontem" ou data completa
function formatChatDayDivider(dateStr: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)

  const isSameDay = (d1: Date, d2: Date) =>
    d1.getDate() === d2.getDate() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getFullYear() === d2.getFullYear()

  if (isSameDay(date, today)) return 'Hoje'
  if (isSameDay(date, yesterday)) return 'Ontem'

  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
  })
}

// Formata hora no estilo HH:MM
function formatChatTime(dateStr: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

// Formatação para lista de conversas: "14:32", "Ontem", ou "16/04"
function formatConversationListTime(dateStr?: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  const now = new Date()

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()

  if (isToday) {
    return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  }

  const yesterday = new Date()
  yesterday.setDate(now.getDate() - 1)
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()

  if (isYesterday) return 'Ontem'

  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

// Obter iniciais / monograma
function getInitials(name?: string, fallback = 'WD'): string {
  if (!name) return fallback
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// Cor consistente do avatar por nome
function getAvatarBgColor(str?: string): string {
  if (!str) return 'bg-[#5B8C51]'
  const colors = [
    'bg-[#5B8C51]',
    'bg-[#3F6B37]',
    'bg-[#2A6F97]',
    'bg-[#8F5B34]',
    'bg-[#6B4E71]',
    'bg-[#406E8E]',
    'bg-[#4F772D]',
    'bg-[#7F4F24]',
  ]
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash + str.charCodeAt(i)) % colors.length
  }
  return colors[hash]
}

export default function Webdesk() {
  const { user } = useAuth()
  const isAdmin = isUserAdmin(user)
  const { toast } = useToast()
  const { canAdd, canUpdate } = useModulePermission('webdesk')

  const [tickets, setTickets] = useState<WebdeskTicketModel[]>([])
  const [repliesMap, setRepliesMap] = useState<Record<string, WebdeskReplyModel>>({}) // último reply de cada ticket
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  // Filtros
  const [filterMine, setFilterMine] = useState<'all' | 'created_by_me' | 'assigned_to_me'>('all')
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [filterPriority, setFilterPriority] = useState<string>('todos')

  // Chat ativo
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [activeTicket, setActiveTicket] = useState<WebdeskTicketModel | null>(null)
  const [chatReplies, setChatReplies] = useState<WebdeskReplyModel[]>([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [replyMessage, setReplyMessage] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [sendingReply, setSendingReply] = useState(false)
  const [mobileShowChat, setMobileShowChat] = useState(false)
  const [showTicketInfoPanel, setShowTicketInfoPanel] = useState(false)

  // Estados para edição e exclusão de mensagens
  const [editingReply, setEditingReply] = useState<WebdeskReplyModel | null>(null)
  const [editingText, setEditingText] = useState('')
  const [isEditingModalOpen, setIsEditingModalOpen] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  const [deletingReply, setDeletingReply] = useState<WebdeskReplyModel | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deletingLoading, setDeletingLoading] = useState(false)

  // Modal Novo Chamado (Nova Conversa)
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
  const [submittingNew, setSubmittingNew] = useState(false)

  // Dados auxiliares de destinatários
  const [departments, setDepartments] = useState<DepartmentModel[]>([])
  const [collaborators, setCollaborators] = useState<CollaboratorModel[]>([])
  const [groups, setGroups] = useState<CollaboratorGroupModel[]>([])

  // Ref para auto-scroll no chat
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
  }

  // Carrega listagem principal e último reply de cada ticket
  const loadTicketsAndLatestReplies = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const [ticketsList, allReplies] = await Promise.all([
        getWebdeskTickets(),
        getAllRecentReplies(),
      ])
      setTickets(ticketsList)

      // Monta mapa do último reply por ticket
      const map: Record<string, WebdeskReplyModel> = {}
      for (const rep of allReplies) {
        if (!map[rep.ticket]) {
          map[rep.ticket] = rep // ordenados por -created, o primeiro é o mais recente
        }
      }
      setRepliesMap(map)

      // Mantém activeTicket sincronizado se já houver um selecionado
      if (selectedTicketId) {
        const found = ticketsList.find((t) => t.id === selectedTicketId)
        if (found) {
          setActiveTicket(found)
        }
      }
    } catch (err: any) {
      if (!silent) {
        toast({
          title: 'Erro ao carregar chamados',
          description: err.message || 'Falha ao buscar dados do Webchat MRT.',
          variant: 'destructive',
        })
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }

  // Carrega departamentos, colaboradores e grupos para a abertura
  const loadAuxData = async () => {
    try {
      const [depts, collabs, grps] = await Promise.all([
        getDepartments(),
        getCollaborators(),
        getCollaboratorGroups(),
      ])
      setDepartments(depts)
      setCollaborators(collabs)
      setGroups(grps)
      if (depts.length > 0 && !targetDepartment) setTargetDepartment(depts[0].id)
      if (collabs.length > 0 && !targetCollaborator) setTargetCollaborator(collabs[0].id)
      if (grps.length > 0 && !targetGroup) setTargetGroup(grps[0].id)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    loadTicketsAndLatestReplies()
    loadAuxData()
  }, [])

  // Inscrições Realtime no PocketBase
  useRealtime('webdesk_tickets', () => {
    loadTicketsAndLatestReplies(true)
  })

  useRealtime('webdesk_replies', (event) => {
    loadTicketsAndLatestReplies(true)
    if (selectedTicketId && (event.record as any)?.ticket === selectedTicketId) {
      loadChatReplies(selectedTicketId, true)
    }
  })

  // Polling leve a cada 10s como fallback de segurança
  useEffect(() => {
    const timer = setInterval(() => {
      loadTicketsAndLatestReplies(true)
      if (selectedTicketId) {
        loadChatReplies(selectedTicketId, true)
      }
    }, 10000)
    return () => clearInterval(timer)
  }, [selectedTicketId])

  // Carrega mensagens do chamado selecionado
  const loadChatReplies = async (ticketId: string, silent = false) => {
    if (!silent) setLoadingChat(true)
    try {
      const list = await getTicketReplies(ticketId)
      setChatReplies(list)
      setTimeout(() => scrollToBottom(!silent), 80)
    } catch (err) {
      console.error('Erro ao buscar mensagens do chat:', err)
    } finally {
      if (!silent) setLoadingChat(false)
    }
  }

  // Seleciona chamado para abrir no chat
  const handleSelectTicket = (ticket: WebdeskTicketModel) => {
    setSelectedTicketId(ticket.id)
    setActiveTicket(ticket)
    setMobileShowChat(true)
    loadChatReplies(ticket.id)

    // Se o usuário atual for o destinatário e o chamado estiver "Aberto",
    // sugerir/atualizar transição sutil para "Em atendimento"
    const userName = (user?.name || '').toLowerCase()
    const isAssignedToUser =
      ticket.assigned_name && userName && ticket.assigned_name.toLowerCase().includes(userName)
    if (isAssignedToUser && ticket.status === 'Aberto') {
      updateWebdeskTicket(ticket.id, {
        status: 'Em atendimento',
        updated_by_name: user?.name || user?.email || 'Colaborador',
      })
        .then(() => {
          loadTicketsAndLatestReplies(true)
        })
        .catch(() => {})
    }
  }

  // Ajusta altura do textarea dinamicamente (1 a 3 linhas)
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setReplyMessage(e.target.value)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`
    }
  }

  // Lista de extensões suportadas (inclui DXF e DWG para desenhos CAD)
  const ALLOWED_EXTENSIONS = [
    '.pdf',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.gif',
    '.doc',
    '.docx',
    '.xls',
    '.xlsx',
    '.txt',
    '.zip',
    '.rar',
    '.dxf',
    '.dwg',
  ]

  // Manipulação de arquivos anexos para envio no chat
  const handleFilesChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return

    const combined = [...selectedFiles, ...files]
    if (combined.length > 5) {
      toast({
        title: 'Limite de anexos excedido',
        description: 'Você pode anexar no máximo 5 arquivos por mensagem.',
        variant: 'destructive',
      })
      e.target.value = ''
      return
    }

    // Valida extensões e tamanho individual de 10MB
    const maxSizeBytes = 10 * 1024 * 1024
    for (const file of files) {
      const lower = file.name.toLowerCase()
      const isAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
      if (!isAllowedExt) {
        toast({
          title: 'Formato de arquivo não suportado',
          description: `O arquivo "${file.name}" não é suportado. Formatos aceitos: imagens, PDF, Word, Excel, ZIP/RAR, texto e desenhos CAD (DXF, DWG).`,
          variant: 'destructive',
        })
        e.target.value = ''
        return
      }

      if (file.size > maxSizeBytes) {
        toast({
          title: 'Arquivo muito grande',
          description: `O arquivo "${file.name}" excede o limite máximo de 10MB.`,
          variant: 'destructive',
        })
        e.target.value = ''
        return
      }
    }

    setSelectedFiles(combined.slice(0, 5))
    e.target.value = ''
  }

  const handleRemoveSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  // Helper para identificar ícone do anexo por extensão
  const getAttachmentIcon = (filename: string) => {
    const lower = String(filename || '').toLowerCase()
    if (lower.endsWith('.pdf')) {
      return <FileText className="h-4 w-4 text-red-500 shrink-0" />
    }
    if (
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp') ||
      lower.endsWith('.gif')
    ) {
      return <FileImage className="h-4 w-4 text-blue-500 shrink-0" />
    }
    if (lower.endsWith('.zip') || lower.endsWith('.rar')) {
      return <FileArchive className="h-4 w-4 text-amber-500 shrink-0" />
    }
    if (lower.endsWith('.xls') || lower.endsWith('.xlsx') || lower.endsWith('.csv')) {
      return <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
    }
    if (lower.endsWith('.dxf') || lower.endsWith('.dwg')) {
      return <FileCode className="h-4 w-4 text-violet-600 shrink-0" />
    }
    return <FileText className="h-4 w-4 text-gray-500 shrink-0" />
  }

  // Normaliza lista de anexos (string única ou array de strings) vinda do PocketBase
  const getReplyAttachmentsList = (reply: WebdeskReplyModel): string[] => {
    const raw = reply.attachments
    if (!raw) return []
    if (Array.isArray(raw)) {
      return raw.map((a) => String(a || '')).filter(Boolean)
    }
    if (typeof raw === 'string') {
      const trimmed = String(raw).trim()
      if (!trimmed) return []
      // Se for JSON array serializado em string
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed)
          if (Array.isArray(parsed)) {
            return parsed.map((a) => String(a || '')).filter(Boolean)
          }
        } catch {
          // fallback string única
        }
      }
      return [trimmed]
    }
    return []
  }

  // Enviar mensagem no chat (com ou sem arquivos)
  const handleSendMessage = async (customMessage?: string, statusChange?: string) => {
    const textToSend = (customMessage !== undefined ? customMessage : replyMessage).trim()
    if (!activeTicket) return

    const hasFiles = selectedFiles.length > 0
    if (!textToSend && !statusChange && !hasFiles) return

    try {
      setSendingReply(true)
      const authorName = user?.name || user?.email || 'Colaborador'
      const authorEmail = user?.email || ''
      const authorUser = user?.id

      const finalMessage =
        textToSend ||
        (statusChange
          ? `Status alterado para "${statusChange}".`
          : hasFiles
            ? 'Arquivo(s) anexado(s).'
            : '')

      const createdReply = await addTicketReply({
        ticket: activeTicket.id,
        message: finalMessage,
        author_name: authorName,
        author_email: authorEmail,
        author_user: authorUser,
        status_changed_to: statusChange,
        files: selectedFiles.length > 0 ? selectedFiles : undefined,
      })

      // Atualização otimista imediata na conversa
      setChatReplies((prev) => [...prev, createdReply])
      setReplyMessage('')
      setSelectedFiles([])
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }

      if (statusChange) {
        setActiveTicket((prev) => (prev ? { ...prev, status: statusChange as TicketStatus } : null))
      }

      setTimeout(() => scrollToBottom(true), 60)
      loadTicketsAndLatestReplies(true)
    } catch (err: any) {
      toast({
        title: 'Erro ao enviar mensagem',
        description: err.message || 'Falha ao registrar mensagem no chat.',
        variant: 'destructive',
      })
    } finally {
      setSendingReply(false)
    }
  }

  // Envio com tecla Enter (Shift+Enter quebra linha)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!sendingReply && (replyMessage.trim() || selectedFiles.length > 0)) {
        handleSendMessage()
      }
    }
  }

  // Ações de Context Menu da Mensagem: EDITAR, COMPARTILHAR, EXCLUIR
  const handleStartEdit = (reply: WebdeskReplyModel) => {
    setEditingReply(reply)
    setEditingText(reply.message || '')
    setIsEditingModalOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editingReply) return
    const trimmed = editingText.trim()
    if (!trimmed) {
      toast({
        title: 'Mensagem vazia',
        description: 'O texto da mensagem não pode ficar vazio.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSavingEdit(true)
      const updated = await updateTicketReply(editingReply.id, {
        message: trimmed,
      })

      setChatReplies((prev) =>
        prev.map((r) => (r.id === editingReply.id ? { ...r, message: updated.message } : r)),
      )
      loadTicketsAndLatestReplies(true)
      setIsEditingModalOpen(false)
      setEditingReply(null)
      toast({
        title: 'Mensagem atualizada',
        description: 'A alteração foi salva com sucesso.',
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao editar mensagem',
        description: err.message || 'Falha ao salvar a alteração.',
        variant: 'destructive',
      })
    } finally {
      setSavingEdit(false)
    }
  }

  const handleShareMessage = async (reply: WebdeskReplyModel) => {
    const textToShare = reply.message || ''
    if (!textToShare) {
      toast({
        title: 'Sem conteúdo para compartilhar',
        description: 'Esta mensagem não contém texto.',
      })
      return
    }

    // Tenta navigator.share (mobile/suportado) ou copia para clipboard
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Mensagem de ${reply.author_name || 'Webchat'}`,
          text: textToShare,
        })
        return
      } catch {
        // Se o usuário cancelar ou o browser recusar, faz fallback para cópia
      }
    }

    try {
      await navigator.clipboard.writeText(textToShare)
      toast({
        title: 'Mensagem copiada!',
        description: 'O texto foi copiado para a área de transferência.',
      })
    } catch {
      // Fallback manual se clipboard falhar
      const textarea = document.createElement('textarea')
      textarea.value = textToShare
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      toast({
        title: 'Mensagem copiada!',
        description: 'O texto foi copiado para a área de transferência.',
      })
    }
  }

  const handleRequestDelete = (reply: WebdeskReplyModel) => {
    setDeletingReply(reply)
    setIsDeleteModalOpen(true)
  }

  const handleConfirmDelete = async () => {
    if (!deletingReply) return
    try {
      setDeletingLoading(true)
      await deleteTicketReply(deletingReply.id)
      setChatReplies((prev) => prev.filter((r) => r.id !== deletingReply.id))
      loadTicketsAndLatestReplies(true)
      setIsDeleteModalOpen(false)
      setDeletingReply(null)
      toast({
        title: 'Mensagem excluída',
        description: 'A mensagem foi removida da conversa.',
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir mensagem',
        description: err.message || 'Falha ao remover do histórico.',
        variant: 'destructive',
      })
    } finally {
      setDeletingLoading(false)
    }
  }

  // Mudança rápida de status do chamado no header do chat
  const handleQuickStatusChange = async (newStatus: TicketStatus) => {
    if (!activeTicket || activeTicket.status === newStatus) return
    const authorName = user?.name || user?.email || 'Colaborador'
    try {
      await addTicketReply({
        ticket: activeTicket.id,
        message: `Status do chamado alterado para "${newStatus}".`,
        author_name: authorName,
        author_email: user?.email || '',
        author_user: user?.id,
        status_changed_to: newStatus,
      })
      setActiveTicket({ ...activeTicket, status: newStatus })
      loadChatReplies(activeTicket.id, true)
      loadTicketsAndLatestReplies(true)
      toast({
        title: 'Status atualizado',
        description: `Chamado ${activeTicket.ticket_number} agora está como "${newStatus}".`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao alterar status',
        description: err.message || 'Não foi possível atualizar o status.',
        variant: 'destructive',
      })
    }
  }

  // Criar nova conversa (novo chamado) e entrar no chat imediatamente
  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) {
      toast({
        title: 'Assunto obrigatório',
        description: 'Informe o assunto / título da conversa.',
        variant: 'destructive',
      })
      return
    }

    try {
      setSubmittingNew(true)
      let assignedName = ''
      let assignedCollabId: string | undefined
      if (targetType === 'collaborator') {
        const c = collaborators.find((col) => col.id === targetCollaborator)
        assignedName = c ? c.name : ''
        assignedCollabId = c ? c.id : undefined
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
        assigned_collaborator: assignedCollabId,
        assigned_name: assignedName,
        created_by_user: user?.id,
        created_by_name: user?.name || user?.email || 'Colaborador',
        created_by_email: user?.email || '',
      })

      // Se havia mensagem inicial, cria como primeiro reply ou usa a descrição
      if (newDesc.trim()) {
        await addTicketReply({
          ticket: created.id,
          message: newDesc.trim(),
          author_name: user?.name || user?.email || 'Colaborador',
          author_email: user?.email || '',
          author_user: user?.id,
        })
      }

      toast({
        title: 'Conversa iniciada!',
        description: `Chamado ${created.ticket_number} criado com sucesso.`,
      })

      setIsNewTicketOpen(false)
      setNewTitle('')
      setNewDesc('')

      // Recarrega lista e entra no chat imediatamente
      await loadTicketsAndLatestReplies(true)
      handleSelectTicket(created)
    } catch (err: any) {
      toast({
        title: 'Erro ao abrir conversa',
        description: err.message || 'Falha ao registrar chamado.',
        variant: 'destructive',
      })
    } finally {
      setSubmittingNew(false)
    }
  }

  // Filtragem dos chamados / conversas
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      // Busca textual
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const lastReply = repliesMap[t.id]?.message?.toLowerCase() || ''
        const matches =
          t.ticket_number.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q)) ||
          (t.created_by_name && t.created_by_name.toLowerCase().includes(q)) ||
          (t.assigned_name && t.assigned_name.toLowerCase().includes(q)) ||
          lastReply.includes(q)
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
  }, [tickets, search, filterStatus, filterPriority, filterMine, user, repliesMap])

  // Contadores para as abas rápidas
  const countMine = useMemo(() => {
    const userEmail = user?.email?.toLowerCase() || ''
    const userName = user?.name?.toLowerCase() || ''
    return tickets.filter(
      (t) =>
        t.status !== 'Fechado' &&
        t.status !== 'Resolvido' &&
        (t.created_by_email?.toLowerCase() === userEmail ||
          t.created_by_name?.toLowerCase().includes(userName)),
    ).length
  }, [tickets, user])

  const countAssigned = useMemo(() => {
    const userName = user?.name?.toLowerCase() || ''
    if (!userName) return 0
    return tickets.filter(
      (t) =>
        t.status !== 'Fechado' &&
        t.status !== 'Resolvido' &&
        t.assigned_name?.toLowerCase().includes(userName),
    ).length
  }, [tickets, user])

  // Se nada foi selecionado e estamos em desktop, auto-seleciona a primeira conversa
  useEffect(() => {
    if (!selectedTicketId && filteredTickets.length > 0 && window.innerWidth >= 768) {
      handleSelectTicket(filteredTickets[0])
    }
  }, [filteredTickets.length, selectedTicketId])

  // Verifica se a mensagem foi enviada pelo usuário logado
  const isMessageFromCurrentUser = (rep: WebdeskReplyModel) => {
    if (user?.id && rep.author_user && rep.author_user === user.id) return true
    if (
      user?.email &&
      rep.author_email &&
      rep.author_email.toLowerCase() === user.email.toLowerCase()
    ) {
      return true
    }
    if (
      user?.name &&
      rep.author_name &&
      rep.author_name.trim().toLowerCase() === user.name.trim().toLowerCase()
    ) {
      return true
    }
    return false
  }

  // Agrupa mensagens com divisores de dia estilo WhatsApp
  const timelineWithDividers = useMemo(() => {
    const items: Array<
      | { type: 'divider'; label: string; key: string }
      | { type: 'system'; reply: WebdeskReplyModel; key: string }
      | { type: 'message'; reply: WebdeskReplyModel; isMe: boolean; key: string }
    > = []

    let lastDay = ''

    chatReplies.forEach((rep, index) => {
      const day = formatChatDayDivider(rep.created)
      if (day && day !== lastDay) {
        items.push({
          type: 'divider',
          label: day,
          key: `div-${day}-${index}`,
        })
        lastDay = day
      }

      // Se a mensagem for puramente alteração de status ou nota de sistema
      const isSystemStatusMessage =
        Boolean(rep.status_changed_to) &&
        (rep.message.startsWith('Status alterado para') ||
          rep.message.startsWith('Status do chamado alterado') ||
          rep.message.includes('alterou o status para'))

      if (isSystemStatusMessage) {
        items.push({
          type: 'system',
          reply: rep,
          key: rep.id,
        })
      } else {
        items.push({
          type: 'message',
          reply: rep,
          isMe: isMessageFromCurrentUser(rep),
          key: rep.id,
        })
      }
    })

    return items
  }, [chatReplies, user])

  const getPriorityBadgeClass = (p: TicketPriority) => {
    switch (p) {
      case 'Urgente':
        return 'bg-red-100 text-red-700 border-red-300 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800'
      case 'Alta':
        return 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
      case 'Média':
        return 'bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800'
      default:
        return 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
    }
  }

  const getStatusBadgeClass = (s: TicketStatus) => {
    switch (s) {
      case 'Aberto':
        return 'bg-[#FEF3D6] text-[#8F6306] border-[#F2D786] dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700'
      case 'Em atendimento':
        return 'bg-[#E8EFFB] text-[#2952A3] border-[#B6D0F7] dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-700'
      case 'Aguardando solicitante':
        return 'bg-[#F2EDFB] text-[#6938B8] border-[#D4C3F3] dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-700'
      case 'Resolvido':
        return 'bg-[#E5F2E1] text-[#3F6B37] border-[#8FB887] dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700'
      case 'Fechado':
        return 'bg-gray-100 text-gray-700 border-gray-300 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
      default:
        return 'bg-gray-100 text-gray-700 border-gray-300'
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] max-h-[920px] bg-white dark:bg-[#151B14] rounded-3xl border border-[#DCE8D6] dark:border-[#2C3629] overflow-hidden shadow-[0_8px_30px_rgba(91,140,81,0.06)]">
      {/* ========================================================
          LAYOUT DE 2 COLUNAS (ESTILO WHATSAPP WEB)
          Coluna Esquerda: Lista de Conversas
          Coluna Direita: Área de Chat
      ======================================================== */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* ====================================================
            COLUNA ESQUERDA: LISTA DE CONVERSAS (CHATS)
        ==================================================== */}
        <div
          className={`w-full md:w-[380px] lg:w-[420px] flex flex-col border-r border-[#DCE8D6] dark:border-[#2C3629] bg-[#F9FAF8] dark:bg-[#161D15] shrink-0 transition-all ${
            mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Header da Lista de Conversas */}
          <div className="p-3.5 bg-white dark:bg-[#1A2218] border-b border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[#5B8C51] text-white flex items-center justify-center font-bold shadow-xs">
                <LifeBuoy className="h-5 w-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-serif italic font-bold text-base text-[#22301E] dark:text-[#E2ECE0] leading-tight">
                  Webchat MRT
                </span>
                <span className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                  Central de Chamadas Internas
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {(isAdmin || canAdd) && (
                <Button
                  size="sm"
                  onClick={() => setIsNewTicketOpen(true)}
                  className="h-8 px-3 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
                  title="Abrir nova conversa ou chamado interno"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Nova Conversa</span>
                </Button>
              )}
            </div>
          </div>

          {/* Campo de Busca */}
          <div className="p-2.5 bg-white/70 dark:bg-[#1A2218]/70 border-b border-[#DCE8D6] dark:border-[#2C3629]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#6E7A68] dark:text-[#9AAB96]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar conversa ou mensagem..."
                className="pl-9 h-9 text-xs rounded-xl border-[#DCE8D6] dark:border-[#2C3629] bg-white dark:bg-[#20271E]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E7A68] hover:text-[#22301E]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Abas Rápidas estilo WhatsApp (Todos / Meus / Atribuídos) */}
            <div className="flex items-center gap-1 mt-2 overflow-x-auto pb-0.5 no-scrollbar">
              <button
                type="button"
                onClick={() => setFilterMine('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                  filterMine === 'all'
                    ? 'bg-[#5B8C51] text-white shadow-2xs'
                    : 'bg-[#EDF4E9] dark:bg-[#202C1E] text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E]'
                }`}
              >
                Todas ({tickets.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMine('created_by_me')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all ${
                  filterMine === 'created_by_me'
                    ? 'bg-[#5B8C51] text-white shadow-2xs'
                    : 'bg-[#EDF4E9] dark:bg-[#202C1E] text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E]'
                }`}
              >
                Abertas por mim {countMine > 0 && `(${countMine})`}
              </button>
              <button
                type="button"
                onClick={() => setFilterMine('assigned_to_me')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-all flex items-center gap-1 ${
                  filterMine === 'assigned_to_me'
                    ? 'bg-[#5B8C51] text-white shadow-2xs'
                    : 'bg-[#EDF4E9] dark:bg-[#202C1E] text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#22301E]'
                }`}
              >
                <span>Para mim</span>
                {countAssigned > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-[#C76A5A] text-white font-bold">
                    {countAssigned}
                  </span>
                )}
              </button>
            </div>

            {/* Filtros compactos adicionais (Status e Prioridade) */}
            <div className="flex items-center gap-1.5 mt-2">
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="h-7 rounded-lg border-[#DCE8D6] dark:border-[#2C3629] text-[10px] bg-white dark:bg-[#20271E] flex-1">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] text-xs">
                  <SelectItem value="todos">Status: Todos</SelectItem>
                  {STATUSES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={filterPriority} onValueChange={setFilterPriority}>
                <SelectTrigger className="h-7 rounded-lg border-[#DCE8D6] dark:border-[#2C3629] text-[10px] bg-white dark:bg-[#20271E] flex-1">
                  <SelectValue placeholder="Prioridade" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-[#DCE8D6] text-xs">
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

          {/* Lista de Chamados / Conversas */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#EDF4E9] dark:divide-[#20271E]">
            {loading ? (
              <div className="p-8 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                Carregando conversas...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="h-8 w-8 text-[#8FB887] mx-auto opacity-70" />
                <p className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                  Nenhuma conversa encontrada
                </p>
                <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                  {search
                    ? 'Tente outros termos de busca.'
                    : 'Inicie uma nova conversa clicando acima.'}
                </p>
              </div>
            ) : (
              filteredTickets.map((ticket) => {
                const isSelected = selectedTicketId === ticket.id
                const latestReply = repliesMap[ticket.id]
                const lastTime = formatConversationListTime(latestReply?.created || ticket.created)
                const lastPreview =
                  latestReply?.message || ticket.description || 'Nenhuma mensagem recente'

                // Destinatário ou Solicitante para avatar
                const displayName = ticket.assigned_name || ticket.created_by_name || 'MRT'
                const initials = getInitials(displayName)
                const avatarBg = getAvatarBgColor(displayName)

                const isResolved = ticket.status === 'Resolvido' || ticket.status === 'Fechado'

                return (
                  <div
                    key={ticket.id}
                    onClick={() => handleSelectTicket(ticket)}
                    className={`p-3.5 flex items-start gap-3 cursor-pointer transition-colors relative ${
                      isSelected
                        ? 'bg-[#EBF4E7] dark:bg-[#1E291B] border-l-4 border-l-[#5B8C51]'
                        : 'hover:bg-white/80 dark:hover:bg-[#1A2218]'
                    }`}
                  >
                    {/* Monograma / Foto de Perfil */}
                    <div
                      className={`h-11 w-11 rounded-full ${avatarBg} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs ring-2 ring-white dark:ring-[#161D15]`}
                    >
                      {initials}
                    </div>

                    {/* Conteúdo do Card estilo WhatsApp */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-black/5 dark:bg-white/10 text-[#3F6B37] dark:text-[#8FC982] shrink-0">
                            {ticket.ticket_number}
                          </span>
                          <span className="text-xs font-bold text-[#22301E] dark:text-[#E2ECE0] truncate">
                            {ticket.title}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#8C9888] dark:text-[#7A8A77] shrink-0 whitespace-nowrap">
                          {lastTime}
                        </span>
                      </div>

                      {/* Destinatário & Categoria */}
                      <div className="flex items-center gap-1 text-[11px] text-[#6E7A68] dark:text-[#9AAB96] truncate mb-1">
                        <span className="font-medium text-[#22301E] dark:text-[#E2ECE0] truncate">
                          {ticket.assigned_name || 'Geral'}
                        </span>
                        <span>•</span>
                        <span className="truncate">{ticket.category}</span>
                      </div>

                      {/* Prévia da última mensagem com ícone de status */}
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] text-[#7A8874] dark:text-[#9AAB96] truncate flex items-center gap-1">
                          {latestReply && isMessageFromCurrentUser(latestReply) && (
                            <CheckCheck className="h-3 w-3 text-[#5B8C51] shrink-0 inline" />
                          )}
                          <span className="truncate">{lastPreview}</span>
                        </p>

                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${getStatusBadgeClass(
                              ticket.status,
                            )}`}
                          >
                            {ticket.status}
                          </span>
                          {!isResolved && (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border ${getPriorityBadgeClass(
                                ticket.priority,
                              )}`}
                            >
                              {ticket.priority[0]}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* ====================================================
            COLUNA DIREITA: TELA DE CONVERSA (CHAT ATIVO)
        ==================================================== */}
        <div
          className={`flex-1 flex flex-col bg-[#EFEAE2] dark:bg-[#0D130C] relative overflow-hidden ${
            !mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
          style={{
            // Padrão de fundo estilo WhatsApp sutil
            backgroundImage: `radial-gradient(currentColor 0.75px, transparent 0.75px)`,
            backgroundSize: '16px 16px',
            color: 'rgba(91, 140, 81, 0.08)',
          }}
        >
          {activeTicket ? (
            <>
              {/* Header do Chat (Barra de Topo com Contato, Status e Ações) */}
              <div className="h-16 px-4 bg-white/95 dark:bg-[#161D15]/95 backdrop-blur-md border-b border-[#DCE8D6] dark:border-[#2C3629] flex items-center justify-between gap-3 shrink-0 z-10 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Botão Voltar no Mobile */}
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="p-1.5 -ml-1 rounded-xl text-[#22301E] dark:text-[#E2ECE0] hover:bg-[#EDF4E9] dark:hover:bg-[#202C1E] md:hidden"
                    aria-label="Voltar para lista de conversas"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  {/* Avatar do Chamado / Destinatário */}
                  <div
                    className={`h-10 w-10 rounded-full ${getAvatarBgColor(
                      activeTicket.assigned_name || activeTicket.created_by_name,
                    )} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}
                  >
                    {getInitials(activeTicket.assigned_name || activeTicket.created_by_name)}
                  </div>

                  {/* Informações Principais */}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-[#22301E] dark:text-[#E2ECE0] truncate">
                        {activeTicket.title}
                      </span>
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#EDF4E9] dark:bg-[#202C1E] text-[#3F6B37] dark:text-[#8FC982] shrink-0">
                        {activeTicket.ticket_number}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#6E7A68] dark:text-[#9AAB96] truncate">
                      <span>Destinatário: </span>
                      <strong className="text-[#22301E] dark:text-[#E2ECE0] truncate font-medium">
                        {activeTicket.assigned_name || 'Geral'}
                      </strong>
                      <span>•</span>
                      <span>Solicitado por: {activeTicket.created_by_name}</span>
                    </div>
                  </div>
                </div>

                {/* Status + Ações Rápidas */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Dropdown de Mudança Rápida de Status */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={`text-xs font-bold px-2.5 py-1 rounded-xl border flex items-center gap-1.5 transition-all ${getStatusBadgeClass(
                          activeTicket.status,
                        )} hover:opacity-90`}
                      >
                        <span>{activeTicket.status}</span>
                        <ChevronLeft className="h-3 w-3 -rotate-90 opacity-60" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs w-48"
                    >
                      <DropdownMenuLabel className="text-[10px] uppercase font-bold text-[#6E7A68]">
                        Mudar Status do Chamado
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {STATUSES.map((st) => (
                        <DropdownMenuItem
                          key={st}
                          onClick={() => handleQuickStatusChange(st)}
                          className="flex items-center justify-between text-xs cursor-pointer"
                        >
                          <span>{st}</span>
                          {activeTicket.status === st && (
                            <Check className="h-3.5 w-3.5 text-[#5B8C51]" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Botão de Informações do Chamado */}
                  <button
                    type="button"
                    onClick={() => setShowTicketInfoPanel(!showTicketInfoPanel)}
                    title="Detalhes do Chamado"
                    className={`p-2 rounded-xl border transition-all ${
                      showTicketInfoPanel
                        ? 'bg-[#5B8C51] text-white border-[#5B8C51]'
                        : 'bg-white dark:bg-[#20271E] border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] hover:text-[#22301E]'
                    }`}
                  >
                    <Info className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Painel Retrátil de Detalhes do Chamado (Drawer no topo da conversa) */}
              {showTicketInfoPanel && (
                <div className="bg-white/95 dark:bg-[#1A2218]/95 border-b border-[#DCE8D6] dark:border-[#2C3629] p-4 text-xs animate-fade-in z-10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs uppercase text-[#5B8C51] tracking-wider flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" /> Detalhes da Solicitação
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTicketInfoPanel(false)}
                      className="text-[#6E7A68] hover:text-[#22301E]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    <div className="p-2 rounded-xl bg-[#F8FAF7] dark:bg-[#20271E] border border-[#DCE8D6] dark:border-[#2C3629]">
                      <span className="text-[10px] text-[#6E7A68] block">Categoria</span>
                      <strong className="text-xs text-[#22301E] dark:text-[#E2ECE0]">
                        {activeTicket.category}
                      </strong>
                    </div>

                    <div className="p-2 rounded-xl bg-[#F8FAF7] dark:bg-[#20271E] border border-[#DCE8D6] dark:border-[#2C3629]">
                      <span className="text-[10px] text-[#6E7A68] block">Prioridade</span>
                      <strong className="text-xs text-[#22301E] dark:text-[#E2ECE0]">
                        {activeTicket.priority}
                      </strong>
                    </div>

                    <div className="p-2 rounded-xl bg-[#F8FAF7] dark:bg-[#20271E] border border-[#DCE8D6] dark:border-[#2C3629]">
                      <span className="text-[10px] text-[#6E7A68] block">Aberto em</span>
                      <strong className="text-xs text-[#22301E] dark:text-[#E2ECE0]">
                        {new Date(activeTicket.created).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </strong>
                    </div>

                    <div className="p-2 rounded-xl bg-[#F8FAF7] dark:bg-[#20271E] border border-[#DCE8D6] dark:border-[#2C3629]">
                      <span className="text-[10px] text-[#6E7A68] block">Destinatário</span>
                      <strong className="text-xs text-[#22301E] dark:text-[#E2ECE0] truncate block">
                        {activeTicket.assigned_name || 'Geral'}
                      </strong>
                    </div>
                  </div>

                  {activeTicket.description && (
                    <div className="p-2.5 rounded-xl bg-[#F8FAF7] dark:bg-[#20271E] border border-[#DCE8D6] dark:border-[#2C3629]">
                      <span className="text-[10px] font-bold uppercase text-[#5B8C51] block mb-0.5">
                        Descrição Inicial:
                      </span>
                      <p className="text-xs text-[#22301E] dark:text-[#E2ECE0] whitespace-pre-wrap leading-relaxed">
                        {activeTicket.description}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* ====================================================
                  ÁREA DE MENSAGENS / BOLHAS DE CHAT
              ==================================================== */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                {/* Banner de início do chamado */}
                <div className="flex justify-center my-2">
                  <div className="bg-[#FFF4D4] dark:bg-[#2A2315] text-[#855B09] dark:text-[#E6C687] text-[11px] px-3.5 py-1.5 rounded-xl border border-[#F2DE9C] dark:border-[#4A3B20] text-center shadow-2xs max-w-md">
                    🔒 Conversa interna iniciada para <strong>{activeTicket.ticket_number}</strong>.
                    Todas as mensagens ficam registradas no histórico de atendimento da fábrica.
                  </div>
                </div>

                {/* Descrição inicial como mensagem pinada caso não haja replies */}
                {chatReplies.length === 0 && activeTicket.description && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] sm:max-w-[70%] bg-white dark:bg-[#1E251C] text-[#22301E] dark:text-[#E2ECE0] rounded-2xl rounded-tl-xs p-3.5 shadow-xs border border-[#DCE8D6] dark:border-[#2C3629] space-y-1">
                      <div className="flex items-center justify-between gap-3 text-[11px]">
                        <span className="font-bold text-[#5B8C51]">
                          {activeTicket.created_by_name || 'Solicitante'}
                        </span>
                        <span className="text-[10px] text-[#8C9888]">
                          {formatChatTime(activeTicket.created)}
                        </span>
                      </div>
                      <p className="text-xs whitespace-pre-wrap leading-relaxed">
                        {activeTicket.description}
                      </p>
                    </div>
                  </div>
                )}

                {/* Linha do Tempo com Divisores e Mensagens */}
                {loadingChat ? (
                  <div className="p-8 text-center text-xs text-[#6E7A68] flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#5B8C51]" />
                    Carregando mensagens...
                  </div>
                ) : (
                  timelineWithDividers.map((item) => {
                    // Divisor de Dia estilo WhatsApp ("Hoje", "Ontem", "15 de abril")
                    if (item.type === 'divider') {
                      return (
                        <div key={item.key} className="flex justify-center my-3">
                          <span className="bg-white/90 dark:bg-[#20271E]/90 text-[#6E7A68] dark:text-[#9AAB96] text-[10px] font-semibold px-3 py-1 rounded-full uppercase tracking-wider shadow-2xs border border-[#DCE8D6]/60 dark:border-[#2C3629]/60">
                            {item.label}
                          </span>
                        </div>
                      )
                    }

                    // Mensagem de Sistema Centralizada (ex.: Status alterado para Em atendimento)
                    if (item.type === 'system') {
                      return (
                        <div key={item.key} className="flex justify-center my-2">
                          <ContextMenu>
                            <ContextMenuTrigger asChild>
                              <div
                                className="bg-[#E8EFFB] dark:bg-[#1B2533] text-[#2952A3] dark:text-[#9EC0F7] text-[11px] px-3.5 py-1 rounded-full border border-[#B6D0F7] dark:border-[#2C3E5A] text-center shadow-2xs flex items-center gap-1.5 cursor-context-menu"
                                title="Clique com o botão direito para opções"
                              >
                                <Sparkles className="h-3 w-3 shrink-0" />
                                <span>{item.reply.message}</span>
                                <span className="text-[9px] opacity-70 ml-1">
                                  {formatChatTime(item.reply.created)}
                                </span>
                              </div>
                            </ContextMenuTrigger>
                            <ContextMenuContent className="w-48 bg-white dark:bg-[#1E251C] border border-[#DCE8D6] dark:border-[#2C3629] shadow-lg rounded-xl text-xs py-1">
                              <ContextMenuItem
                                onClick={() => handleShareMessage(item.reply)}
                                className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-[#F4F8F2] dark:hover:bg-[#2A3428] text-[#22301E] dark:text-[#E2ECE0]"
                              >
                                <Share2 className="h-4 w-4 text-[#5B8C51]" />
                                <span>Compartilhar</span>
                              </ContextMenuItem>
                              {isAdmin && (
                                <>
                                  <ContextMenuSeparator className="bg-[#E5EFE2] dark:bg-[#2C3629] my-1" />
                                  <ContextMenuItem
                                    onClick={() => handleRequestDelete(item.reply)}
                                    className="flex items-center gap-2 px-3 py-2 cursor-pointer text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    <span>Excluir</span>
                                  </ContextMenuItem>
                                </>
                              )}
                            </ContextMenuContent>
                          </ContextMenu>
                        </div>
                      )
                    }

                    // Bolha de Mensagem Padrão
                    const { reply, isMe } = item
                    const canEdit = isMe || isAdmin
                    const canDelete = isMe || isAdmin

                    return (
                      <div
                        key={item.key}
                        className={`flex w-full ${isMe ? 'justify-end' : 'justify-start'}`}
                      >
                        <ContextMenu>
                          <ContextMenuTrigger asChild>
                            <div
                              className={`max-w-[85%] sm:max-w-[70%] rounded-2xl p-3 shadow-xs transition-all relative cursor-context-menu select-text ${
                                isMe
                                  ? 'bg-[#5B8C51] text-white rounded-tr-xs shadow-[0_2px_8px_rgba(91,140,81,0.2)]'
                                  : 'bg-white dark:bg-[#1E251C] text-[#22301E] dark:text-[#E2ECE0] rounded-tl-xs border border-[#DCE8D6] dark:border-[#2C3629]'
                              }`}
                              title="Clique com o botão direito para opções (Editar, Compartilhar, Excluir)"
                            >
                              {/* Autor da mensagem (exibe para outros usuários ou em grupo) */}
                              {!isMe && (
                                <div className="text-[11px] font-bold text-[#5B8C51] dark:text-[#8FC982] mb-0.5">
                                  {reply.author_name}
                                </div>
                              )}

                              {/* Conteúdo da mensagem */}
                              {reply.message && (
                                <p className="text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed break-words">
                                  {reply.message}
                                </p>
                              )}

                              {/* Se houver arquivos anexados na resposta */}
                              {(() => {
                                const atts = getReplyAttachmentsList(reply)
                                if (!atts.length) return null

                                return (
                                  <div className="mt-2 space-y-1.5 pt-1.5 border-t border-black/10 dark:border-white/10">
                                    {atts.map((filename, attIdx) => {
                                      const fileUrl = getWebdeskAttachmentUrl(reply, filename)
                                      const displayName =
                                        String(filename || '')
                                          .split('/')
                                          .pop() || 'Anexo'

                                      return (
                                        <a
                                          key={`${reply.id}-att-${attIdx}`}
                                          href={fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          download
                                          className={`flex items-center gap-2 p-2 rounded-xl text-xs transition-all ${
                                            isMe
                                              ? 'bg-black/15 hover:bg-black/25 text-white'
                                              : 'bg-[#F4F8F2] dark:bg-[#252E22] hover:bg-[#E8F0E4] text-[#22301E] dark:text-[#E2ECE0] border border-[#DCE8D6] dark:border-[#2C3629]'
                                          }`}
                                          title={`Baixar ${displayName}`}
                                        >
                                          {getAttachmentIcon(displayName)}
                                          <span className="truncate flex-1 font-medium break-all">
                                            {displayName}
                                          </span>
                                          <Download className="h-3.5 w-3.5 shrink-0 opacity-80" />
                                        </a>
                                      )
                                    })}
                                  </div>
                                )
                              })()}

                              {/* Se houve mudança de status associada */}
                              {reply.status_changed_to && (
                                <div
                                  className={`mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-md inline-block ${
                                    isMe
                                      ? 'bg-black/15 text-white/90'
                                      : 'bg-[#EDF4E9] dark:bg-[#253022] text-[#3F6B37] dark:text-[#8FC982]'
                                  }`}
                                >
                                  Status: {reply.status_changed_to}
                                </div>
                              )}

                              {/* Rodapé da bolha: Hora + Ticks estilo WhatsApp */}
                              <div
                                className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                                  isMe ? 'text-white/80' : 'text-[#8C9888] dark:text-[#7A8A77]'
                                }`}
                              >
                                <span>{formatChatTime(reply.created)}</span>
                                {isMe && (
                                  <CheckCheck className="h-3.5 w-3.5 text-white/90 inline" />
                                )}
                              </div>
                            </div>
                          </ContextMenuTrigger>
                          <ContextMenuContent className="w-52 bg-white dark:bg-[#1E251C] border border-[#DCE8D6] dark:border-[#2C3629] shadow-xl rounded-xl text-xs py-1.5 z-50">
                            {canEdit && (
                              <ContextMenuItem
                                onClick={() => handleStartEdit(reply)}
                                className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-[#F4F8F2] dark:hover:bg-[#2A3428] text-[#22301E] dark:text-[#E2ECE0] font-medium"
                              >
                                <Edit2 className="h-4 w-4 text-[#5B8C51]" />
                                <span>Editar mensagem</span>
                              </ContextMenuItem>
                            )}
                            <ContextMenuItem
                              onClick={() => handleShareMessage(reply)}
                              className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-[#F4F8F2] dark:hover:bg-[#2A3428] text-[#22301E] dark:text-[#E2ECE0] font-medium"
                            >
                              <Share2 className="h-4 w-4 text-[#5B8C51]" />
                              <span>Compartilhar / Copiar</span>
                            </ContextMenuItem>
                            {canDelete && (
                              <>
                                <ContextMenuSeparator className="bg-[#E5EFE2] dark:bg-[#2C3629] my-1" />
                                <ContextMenuItem
                                  onClick={() => handleRequestDelete(reply)}
                                  className="flex items-center gap-2.5 px-3 py-2 cursor-pointer text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
                                >
                                  <Trash2 className="h-4 w-4" />
                                  <span>Excluir mensagem</span>
                                </ContextMenuItem>
                              </>
                            )}
                          </ContextMenuContent>
                        </ContextMenu>
                      </div>
                    )
                  })
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* ====================================================
                  BARRA FIXA EMBAIXO: CAMPO DE MENSAGEM ESTILO WHATSAPP
              ==================================================== */}
              <div className="p-3 bg-white/95 dark:bg-[#161D15]/95 backdrop-blur-md border-t border-[#DCE8D6] dark:border-[#2C3629] shrink-0 z-10 space-y-2">
                {/* Preview de arquivos selecionados antes do envio */}
                {selectedFiles.length > 0 && (
                  <div className="max-w-5xl mx-auto flex flex-wrap gap-2 p-2 bg-[#F4F8F2] dark:bg-[#20271E] rounded-xl border border-[#DCE8D6] dark:border-[#2C3629]">
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={`sel-${idx}-${file.name}`}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-[#2A3428] rounded-lg border border-[#DCE8D6] dark:border-[#384635] text-xs max-w-xs shadow-2xs"
                      >
                        {getAttachmentIcon(file.name)}
                        <span className="truncate max-w-[150px] font-medium text-[#22301E] dark:text-[#E2ECE0]">
                          {file.name}
                        </span>
                        <span className="text-[10px] text-gray-500 font-mono">
                          ({(file.size / 1024).toFixed(0)}KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSelectedFile(idx)}
                          className="text-gray-400 hover:text-red-500 ml-1 p-0.5"
                          title="Remover anexo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2 max-w-5xl mx-auto">
                  {/* Input de arquivo invisível ativado pelo botão de clipe */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar,.dxf,.dwg"
                    className="hidden"
                    onChange={handleFilesChosen}
                  />

                  {/* Botão Clipe para Anexar Arquivos */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sendingReply || selectedFiles.length >= 5}
                    className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl text-[#5B8C51] hover:text-[#3F6B37] hover:bg-[#EDF4E9] dark:hover:bg-[#253022] shrink-0"
                    title={
                      selectedFiles.length >= 5
                        ? 'Limite de 5 anexos atingido'
                        : 'Anexar arquivos (PDF, imagens, planilhas, DXF, DWG... máx 5 arquivos, 10MB cada)'
                    }
                  >
                    <Paperclip className="h-5 w-5" />
                  </Button>

                  {/* Textarea que cresce de 1 a 3 linhas */}
                  <div className="flex-1 relative bg-[#F4F8F2] dark:bg-[#20271E] rounded-2xl border border-[#DCE8D6] dark:border-[#2C3629] focus-within:border-[#5B8C51] focus-within:ring-2 focus-within:ring-[#5B8C51]/20 transition-all p-1.5 flex items-end">
                    <textarea
                      ref={textareaRef}
                      value={replyMessage}
                      onChange={handleTextareaChange}
                      onKeyDown={handleKeyDown}
                      placeholder={
                        selectedFiles.length > 0
                          ? 'Adicione uma legenda ou envie os arquivos (Enter para enviar)...'
                          : 'Mensagem (Enter para enviar, Shift+Enter quebra linha)...'
                      }
                      rows={1}
                      disabled={sendingReply}
                      className="w-full bg-transparent border-none focus:outline-none resize-none text-xs sm:text-[13px] text-[#22301E] dark:text-[#E2ECE0] max-h-28 px-2 py-1 leading-relaxed placeholder:text-[#8C9888]"
                    />
                  </div>

                  {/* Botão de Enviar com Ícone de Avião / Paper Plane */}
                  <Button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={sendingReply || (!replyMessage.trim() && selectedFiles.length === 0)}
                    className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white flex items-center justify-center shrink-0 shadow-[0_2px_10px_rgba(91,140,81,0.3)] transition-all disabled:opacity-40 disabled:shadow-none"
                    title="Enviar mensagem (Enter)"
                  >
                    {sendingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4 fill-white" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          ) : (
            // Nenhum chamado selecionado (Placeholder de boas-vindas estilo WhatsApp Web)
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="h-20 w-20 rounded-full bg-[#5B8C51]/15 text-[#5B8C51] flex items-center justify-center shadow-inner">
                <LifeBuoy className="h-10 w-10 stroke-[1.75]" />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0]">
                  Webchat MRT — Central de Chamadas Internas
                </h2>
                <p className="text-xs text-[#6E7A68] dark:text-[#9AAB96] leading-relaxed">
                  Envie mensagens instantâneas e acompanhe chamados técnicos, manutenção,
                  faturamento e demandas operacionais com colaboradores e departamentos.
                </p>
              </div>

              {(isAdmin || canAdd) && (
                <Button
                  onClick={() => setIsNewTicketOpen(true)}
                  className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2 shadow-xs"
                >
                  <Plus className="h-4 w-4" /> Iniciar Nova Conversa
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================
          MODAL DE NOVA CONVERSA / ABERTURA DE CHAMADO
      ======================================================== */}
      <Dialog open={isNewTicketOpen} onOpenChange={setIsNewTicketOpen}>
        <DialogContent className="max-w-lg rounded-3xl p-6 border-[#DCE8D6] dark:border-[#2C3629]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-xl text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-[#5B8C51]" />
              Nova Conversa / Chamado Interno
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Escolha para quem deseja direcionar a conversa, defina o assunto e já entre no chat.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTicket} className="space-y-4 pt-2">
            {/* Destinatário (Tipo + Seletor) */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Para quem é esta conversa?
              </Label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('department')}
                  className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'department'
                      ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#8FC982]'
                      : 'border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  Departamento
                </button>

                <button
                  type="button"
                  onClick={() => setTargetType('collaborator')}
                  className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'collaborator'
                      ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#8FC982]'
                      : 'border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <User className="h-3.5 w-3.5" />
                  Colaborador
                </button>

                <button
                  type="button"
                  onClick={() => setTargetType('group')}
                  className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'group'
                      ? 'bg-[#EDF4E9] dark:bg-[#202C1E] border-[#5B8C51] text-[#3F6B37] dark:text-[#8FC982]'
                      : 'border-[#DCE8D6] dark:border-[#2C3629] text-[#6E7A68] hover:bg-[#F8FAF7]'
                  }`}
                >
                  <Users2 className="h-3.5 w-3.5" />
                  Grupo
                </button>
              </div>

              {/* Seletor do destinatário */}
              {targetType === 'department' && (
                <Select value={targetDepartment} onValueChange={setTargetDepartment}>
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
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
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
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
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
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

            {/* Assunto / Título */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Assunto da Conversa *
              </Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ex.: Liberação de crédito OS-104, troca de bico laser, manutenção..."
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
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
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
                  <SelectTrigger className="h-10 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs">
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

            {/* Primeira mensagem da conversa */}
            <div className="space-y-1.5 pt-2 border-t border-[#EDF4E9] dark:border-[#232B21]">
              <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
                Primeira Mensagem / Descrição
              </Label>
              <Textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Digite a mensagem inicial para já abrir a conversa..."
                rows={3}
                className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs"
              />
            </div>

            <DialogFooter className="pt-3 border-t border-[#EDF4E9] dark:border-[#232B21]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewTicketOpen(false)}
                className="h-9 px-4 rounded-xl text-xs"
                disabled={submittingNew}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-1.5"
                disabled={submittingNew}
              >
                {submittingNew ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Iniciar Conversa
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================
          MODAL DE EDIÇÃO DE MENSAGEM DO CHAT
      ======================================================== */}
      <Dialog open={isEditingModalOpen} onOpenChange={setIsEditingModalOpen}>
        <DialogContent className="max-w-md rounded-2xl p-6 border-[#DCE8D6] dark:border-[#2C3629]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#22301E] dark:text-[#E2ECE0] flex items-center gap-2">
              <Edit2 className="h-4 w-4 text-[#5B8C51]" />
              Editar Mensagem
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Altere o conteúdo do texto da mensagem selecionada no histórico da conversa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Label className="text-xs font-semibold text-[#22301E] dark:text-[#E2ECE0]">
              Texto da mensagem
            </Label>
            <Textarea
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              rows={4}
              placeholder="Digite a mensagem..."
              className="rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-xs resize-none"
              autoFocus
            />
          </div>

          <DialogFooter className="pt-2 border-t border-[#EDF4E9] dark:border-[#232B21] flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditingModalOpen(false)}
              className="h-8 px-3 rounded-xl text-xs"
              disabled={savingEdit}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSaveEdit}
              className="h-8 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white font-semibold text-xs flex items-center gap-1.5"
              disabled={savingEdit || !editingText.trim()}
            >
              {savingEdit ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Salvar Alteração
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================
          MODAL DE CONFIRMAÇÃO DE EXCLUSÃO DE MENSAGEM
      ======================================================== */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-md rounded-2xl p-6 border-[#DCE8D6] dark:border-[#2C3629]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-red-600 dark:text-red-400 flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              Excluir Mensagem?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              Tem certeza de que deseja remover esta mensagem da conversa? Esta ação não pode ser
              desfeita.
            </DialogDescription>
          </DialogHeader>

          {deletingReply && (
            <div className="my-2 p-3 bg-[#F4F8F2] dark:bg-[#20271E] rounded-xl border border-[#DCE8D6] dark:border-[#2C3629] text-xs text-[#22301E] dark:text-[#E2ECE0] max-h-32 overflow-y-auto italic">
              &ldquo;{deletingReply.message || 'Arquivo anexado'}&rdquo;
            </div>
          )}

          <DialogFooter className="pt-2 border-t border-[#EDF4E9] dark:border-[#232B21] flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              className="h-8 px-3 rounded-xl text-xs"
              disabled={deletingLoading}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleConfirmDelete}
              variant="destructive"
              className="h-8 px-4 rounded-xl font-semibold text-xs flex items-center gap-1.5"
              disabled={deletingLoading}
            >
              {deletingLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Sim, Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
