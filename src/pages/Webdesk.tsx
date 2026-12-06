import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  LifeBuoy,
  Plus,
  Search,
  Filter,
  Paperclip,
  Send,
  Loader2,
  ChevronLeft,
  X,
  Building2,
  User,
  Users2,
  Tag,
  Info,
  Check,
  CheckCheck,
  Edit2,
  Trash2,
  Reply,
  Forward,
  Copy,
  Download,
  Phone,
  MessageSquare,
  Sparkles,
  Mic,
  ListChecks,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useToast } from '@/hooks/use-toast'
import {
  getWebdeskTickets,
  createWebdeskTicket,
  getTicketReplies,
  addTicketReply,
  updateTicketReply,
  deleteTicketReply,
  getWebdeskAttachmentUrl,
  markTicketRepliesAsRead,
  getWebdeskStats,
  deleteAllWebdeskConversations,
  deleteSelectedWebdeskReplies,
  type WebdeskTicketModel,
  type WebdeskReplyModel,
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from '@/services/webdesk'
import { AudioRecorderButton } from '@/components/webdesk/AudioChat'
import { EmojiPickerPopover } from '@/components/webdesk/EmojiPickerPopover'
import { ForwardModal } from '@/components/webdesk/WhatsAppTransferModals'
import { WebdeskChatBubble, getAttachmentIcon } from '@/components/webdesk/WebdeskChatBubble'
import { getCollaborators, type CollaboratorModel } from '@/services/sellers'
import { isWebdeskAdminUser } from '@/services/webdesk'
import pb from '@/lib/pocketbase/client'

const STATUSES: TicketStatus[] = [
  'Aberto',
  'Em atendimento',
  'Aguardando solicitante',
  'Resolvido',
  'Fechado',
]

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

function getAvatarBgColor(name?: string) {
  if (!name) return 'bg-[#2070A0]'
  const colors = [
    'bg-[#2070A0]',
    'bg-emerald-600',
    'bg-indigo-600',
    'bg-violet-600',
    'bg-amber-600',
    'bg-rose-600',
    'bg-teal-600',
    'bg-cyan-700',
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash)
  }
  const idx = Math.abs(hash) % colors.length
  return colors[idx]
}

function getInitials(name?: string) {
  if (!name) return 'WB'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function formatChatTime(dateStr?: string) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function formatChatDayDivider(dateStr?: string) {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const now = new Date()
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()

  if (isToday) return 'Hoje'

  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear()

  if (isYesterday) return 'Ontem'

  return d.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  })
}

export default function Webdesk() {
  const { user } = useAuth()
  const { toast } = useToast()
  const { canAdd, isAdmin } = useModulePermission('webdesk')

  // Estado dos chamados / conversas
  const [tickets, setTickets] = useState<WebdeskTicketModel[]>([])
  const [loadingTickets, setLoadingTickets] = useState(true)
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [activeTicket, setActiveTicket] = useState<WebdeskTicketModel | null>(null)

  // Mensagens do chat ativo
  const [chatReplies, setChatReplies] = useState<WebdeskReplyModel[]>([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [replyMessage, setReplyMessage] = useState('')
  const [sendingReply, setSendingReply] = useState(false)

  // Anexos selecionados para envio
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Resposta rápida / Quote
  const [replyingTo, setReplyingTo] = useState<WebdeskReplyModel | null>(null)

  // Busca dentro da conversa
  const [chatSearchOpen, setChatSearchOpen] = useState(false)
  const [chatSearchQuery, setChatSearchQuery] = useState('')

  // Modal de Encaminhar
  const [forwardModalOpen, setForwardModalOpen] = useState(false)
  const [replyToForward, setReplyToForward] = useState<WebdeskReplyModel | null>(null)

  // Filtros da barra lateral
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [filterPriority, setFilterPriority] = useState<string>('todos')
  const [filterMine, setFilterMine] = useState<'all' | 'created_by_me' | 'assigned_to_me'>('all')

  // Painel de informações do chamado (drawer)
  const [showTicketInfoPanel, setShowTicketInfoPanel] = useState(false)

  // Responsividade: no mobile alterna entre lista de conversas e conversa aberta
  const [mobileShowChat, setMobileShowChat] = useState(false)

  // Mapa de última mensagem de cada ticket para prévia rápida no card
  const [repliesMap, setRepliesMap] = useState<Record<string, WebdeskReplyModel>>({})

  // Modal de abertura de novo chamado
  const [isNewTicketOpen, setIsNewTicketOpen] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newPriority, setNewPriority] = useState<TicketPriority>('Média')
  const [newCategory, setNewCategory] = useState<TicketCategory>('TI/Sistema')
  const [targetType, setTargetType] = useState<'department' | 'collaborator' | 'group'>(
    'collaborator',
  )
  const [targetDepartment, setTargetDepartment] = useState<string>('')
  const [targetCollaborator, setTargetCollaborator] = useState<string>('')
  const [targetGroup, setTargetGroup] = useState<string>('')
  const [submittingNew, setSubmittingNew] = useState(false)

  // [0.0.1128] Admin vê todas as conversas; demais só as suas (participant_users)
  const isWebdeskAdmin = isWebdeskAdminUser(user as any)

  // Listas de colaboradores, departamentos e grupos para o modal
  const [collaborators, setCollaborators] = useState<
    Array<{
      id: string
      name: string
      department?: string
      whatsapp?: string
      user_account?: string
    }>
  >([])
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([])
  const [groups, setGroups] = useState<Array<{ id: string; name: string }>>([])

  // Modal de edição de mensagem
  const [editingReply, setEditingReply] = useState<WebdeskReplyModel | null>(null)
  const [editingText, setEditingText] = useState('')
  const [isEditingModalOpen, setIsEditingModalOpen] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)

  // Modal de exclusão de mensagem
  const [deletingReply, setDeletingReply] = useState<WebdeskReplyModel | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deletingLoading, setDeletingLoading] = useState(false)

  // Modal de apagar todas as conversas (dupla confirmação - Admin)
  const [isDeleteAllModalOpen, setIsDeleteAllModalOpen] = useState(false)
  const [deleteAllStep, setDeleteAllStep] = useState<1 | 2>(1)
  const [deleteAllConfirmText, setDeleteAllConfirmText] = useState('')
  const [deletingAllLoading, setDeletingAllLoading] = useState(false)
  const [loadingWebdeskStats, setLoadingWebdeskStats] = useState(false)
  const [webdeskStats, setWebdeskStats] = useState<{ ticketsCount: number; repliesCount: number }>({
    ticketsCount: 0,
    repliesCount: 0,
  })

  // [0.0.1225] Seleção de mensagens para exclusão em lote (Apenas Administrador)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedReplyIds, setSelectedReplyIds] = useState<string[]>([])
  const [isDeleteSelectedModalOpen, setIsDeleteSelectedModalOpen] = useState(false)
  const [deleteSelectedStep, setDeleteSelectedStep] = useState<1 | 2>(1)
  const [deleteSelectedConfirmText, setDeleteSelectedConfirmText] = useState('')
  const [deletingSelectedLoading, setDeletingSelectedLoading] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Scroll automático para a última mensagem
  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
        block: 'end',
      })
    }
  }, [])

  // Auto-resize do textarea (1 a 3 linhas)
  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setReplyMessage(e.target.value)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`
    }
  }

  const handleInsertEmoji = (emoji: string) => {
    setReplyMessage((prev) => `${prev}${emoji}`)
    if (textareaRef.current) {
      textareaRef.current.focus()
    }
  }

  // Carrega destinatários auxiliares (colaboradores, departamentos, grupos)
  useEffect(() => {
    async function loadAuxiliaryData() {
      try {
        const [collabsRes, deptsRes, groupsRes] = await Promise.allSettled([
          getCollaborators(),
          pb.collection('departments').getFullList({ sort: 'name' }),
          pb.collection('collaborator_groups').getFullList({ sort: 'name' }),
        ])

        if (collabsRes.status === 'fulfilled') {
          const list: CollaboratorModel[] = collabsRes.value || []
          setCollaborators(
            list.map((c) => ({
              id: c.id,
              name: c.name || c.email || 'Sem nome',
              department:
                c.expand?.department?.name ||
                (typeof c.department === 'string' ? c.department : '') ||
                '',
              whatsapp: c.whatsapp || c.phone,
              user_account: c.user_account || undefined,
            })),
          )
        }
        if (deptsRes.status === 'fulfilled') {
          setDepartments(deptsRes.value.map((d: any) => ({ id: d.id, name: d.name || 'Depto' })))
        }
        if (groupsRes.status === 'fulfilled') {
          setGroups(groupsRes.value.map((g: any) => ({ id: g.id, name: g.name || 'Grupo' })))
        }
      } catch {
        // falhas toleradas
      }
    }
    loadAuxiliaryData()
  }, [])

  // Carrega lista de chamados + última mensagem de cada um
  const loadTicketsAndLatestReplies = useCallback(
    async (quiet = false) => {
      try {
        if (!quiet) setLoadingTickets(true)
        // [0.0.1128] Privacidade: colaborador comum só recebe conversas em que
        // participa; administrador recebe todas
        const ticketList = await getWebdeskTickets(undefined, {
          currentUserId: user?.id,
          isAdmin: isWebdeskAdmin,
        })
        setTickets(ticketList)

        const map: Record<string, WebdeskReplyModel> = {}
        await Promise.allSettled(
          ticketList.slice(0, 30).map(async (t) => {
            try {
              const replies = await getTicketReplies(t.id)
              if (replies.length > 0) {
                map[t.id] = replies[replies.length - 1]
              }
            } catch {
              // ignora
            }
          }),
        )
        setRepliesMap(map)
      } catch (err: any) {
        toast({
          title: 'Erro ao carregar chamados',
          description: err.message || 'Falha ao buscar lista do Webdesk.',
          variant: 'destructive',
        })
      } finally {
        if (!quiet) setLoadingTickets(false)
      }
    },
    [toast, user?.id, isWebdeskAdmin],
  )

  useEffect(() => {
    loadTicketsAndLatestReplies()
  }, [loadTicketsAndLatestReplies])

  // Carrega mensagens do chamado selecionado e marca como lidas
  const loadChatReplies = useCallback(
    async (ticketId: string, quiet = false) => {
      try {
        if (!quiet) setLoadingChat(true)
        const replies = await getTicketReplies(ticketId)
        setChatReplies(replies)
        setTimeout(() => scrollToBottom(false), 50)

        // Marca como lidas se houver mensagens de outros
        if (user?.id) {
          markTicketRepliesAsRead(ticketId, user.email, user.id).catch(() => {})
        }
      } catch (err: any) {
        toast({
          title: 'Erro ao carregar mensagens',
          description: err.message || 'Não foi possível carregar a conversa.',
          variant: 'destructive',
        })
      } finally {
        if (!quiet) setLoadingChat(false)
      }
    },
    [scrollToBottom, toast, user?.id],
  )

  // Realtime subscription para o chat aberto
  useEffect(() => {
    if (!selectedTicketId) return
    loadChatReplies(selectedTicketId)

    const unsubscribe = pb.collection('webdesk_replies').subscribe('*', (e) => {
      if (e.action === 'create' && e.record.ticket === selectedTicketId) {
        setChatReplies((prev) => {
          if (prev.some((r) => r.id === e.record.id)) return prev
          return [...prev, e.record as unknown as WebdeskReplyModel]
        })
        setTimeout(() => scrollToBottom(true), 60)
        if (user?.id) {
          markTicketRepliesAsRead(selectedTicketId, user.id).catch(() => {})
        }
      } else if (e.action === 'update' && e.record.ticket === selectedTicketId) {
        setChatReplies((prev) =>
          prev.map((r) => (r.id === e.record.id ? (e.record as unknown as WebdeskReplyModel) : r)),
        )
      } else if (e.action === 'delete') {
        setChatReplies((prev) => prev.filter((r) => r.id !== e.record.id))
      }
    })

    return () => {
      unsubscribe.then((unsub) => unsub())
    }
  }, [selectedTicketId, loadChatReplies, scrollToBottom, user?.id])

  // Seleciona um chamado
  const handleSelectTicket = (ticket: WebdeskTicketModel) => {
    setSelectedTicketId(ticket.id)
    setActiveTicket(ticket)
    setSelectionMode(false)
    setSelectedReplyIds([])
    setMobileShowChat(true)
    setShowTicketInfoPanel(false)
    setReplyingTo(null)
    setChatSearchQuery('')
    setChatSearchOpen(false)
  }

  // Validação e seleção de anexos (máx 5 arquivos, 10MB cada)
  const handleFilesChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return

    const combined = [...selectedFiles, ...files]
    if (combined.length > 5) {
      toast({
        title: 'Limite de anexos',
        description: 'Você pode enviar no máximo 5 arquivos por mensagem.',
        variant: 'destructive',
      })
      e.target.value = ''
      return
    }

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

  // Enviar mensagem de texto/anexo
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
        reply_to_id: replyingTo?.id,
        reply_to_text: replyingTo?.message ? replyingTo.message.slice(0, 80) : undefined,
        reply_to_author: replyingTo?.author_name,
      })

      setChatReplies((prev) => [...prev, createdReply])
      setReplyMessage('')
      setSelectedFiles([])
      setReplyingTo(null)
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

  // Enviar mensagem de áudio gravada
  const handleSendAudio = async (audioFile: File, durationSeconds: number) => {
    if (!activeTicket) return
    try {
      setSendingReply(true)
      const authorName = user?.name || user?.email || 'Colaborador'
      const authorEmail = user?.email || ''
      const authorUser = user?.id

      const created = await addTicketReply({
        ticket: activeTicket.id,
        message: 'Mensagem de áudio',
        author_name: authorName,
        author_email: authorEmail,
        author_user: authorUser,
        reply_type: 'audio',
        message_type: 'audio',
        audio_duration: durationSeconds,
        audioFile,
        reply_to_id: replyingTo?.id,
        reply_to_text: replyingTo?.message ? replyingTo.message.slice(0, 80) : undefined,
        reply_to_author: replyingTo?.author_name,
      })

      setChatReplies((prev) => [...prev, created])
      setReplyingTo(null)
      setTimeout(() => scrollToBottom(true), 60)
      loadTicketsAndLatestReplies(true)
      toast({
        title: 'Áudio enviado!',
        description: `Gravação de ${Math.round(durationSeconds)}s enviada com sucesso.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao enviar áudio',
        description: err.message || 'Falha ao carregar arquivo de áudio.',
        variant: 'destructive',
      })
    } finally {
      setSendingReply(false)
    }
  }

  // Envio com Enter
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!sendingReply && (replyMessage.trim() || selectedFiles.length > 0)) {
        handleSendMessage()
      }
    }
  }

  // Copiar mensagem
  const handleCopyMessage = async (reply: WebdeskReplyModel) => {
    const text = reply.message || ''
    try {
      await navigator.clipboard.writeText(text)
      toast({
        title: 'Mensagem copiada!',
        description: 'Texto copiado para a área de transferência.',
      })
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      toast({
        title: 'Mensagem copiada!',
        description: 'Texto copiado para a área de transferência.',
      })
    }
  }

  // Encaminhar mensagem
  const handleOpenForward = (reply: WebdeskReplyModel) => {
    setReplyToForward(reply)
    setForwardModalOpen(true)
  }

  const handleConfirmForward = async (targetTicketId: string) => {
    if (!replyToForward) return
    const authorName = user?.name || user?.email || 'Colaborador'
    try {
      await addTicketReply({
        ticket: targetTicketId,
        message: replyToForward.message || 'Mensagem encaminhada',
        author_name: authorName,
        author_email: user?.email || '',
        author_user: user?.id,
        forwarded: true,
      })
      toast({
        title: 'Mensagem encaminhada com sucesso!',
        description: 'A mensagem foi replicada para o atendimento de destino.',
      })
      loadTicketsAndLatestReplies(true)
    } catch (err: any) {
      toast({
        title: 'Erro ao encaminhar',
        description: err.message || 'Falha ao encaminhar mensagem.',
        variant: 'destructive',
      })
    }
  }

  // Edição
  const handleStartEdit = (reply: WebdeskReplyModel) => {
    setEditingReply(reply)
    setEditingText(reply.message || '')
    setIsEditingModalOpen(true)
  }

  const handleSaveEdit = async () => {
    if (!editingReply) return
    const trimmed = editingText.trim()
    if (!trimmed) return

    try {
      setSavingEdit(true)
      const updated = await updateTicketReply(editingReply.id, { message: trimmed })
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

  // Exclusão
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

  // Abrir modal de apagar todas as conversas (Admin)
  const handleOpenDeleteAllModal = async () => {
    setDeleteAllStep(1)
    setDeleteAllConfirmText('')
    setIsDeleteAllModalOpen(true)
    setLoadingWebdeskStats(true)
    try {
      const stats = await getWebdeskStats()
      setWebdeskStats(stats)
    } catch {
      setWebdeskStats({
        ticketsCount: tickets.length,
        repliesCount: 0,
      })
    } finally {
      setLoadingWebdeskStats(false)
    }
  }

  // Executa exclusão de todas as conversas e mensagens
  const handleConfirmDeleteAll = async () => {
    if (deleteAllConfirmText.trim().toUpperCase() !== 'APAGAR') {
      toast({
        title: 'Palavra de confirmação incorreta',
        description: 'Digite exatamente APAGAR para confirmar.',
        variant: 'destructive',
      })
      return
    }

    try {
      setDeletingAllLoading(true)
      const result = await deleteAllWebdeskConversations()

      // Limpar estado local sem precisar de F5
      setTickets([])
      setRepliesMap({})
      setSelectedTicketId(null)
      setActiveTicket(null)
      setChatReplies([])
      setMobileShowChat(false)
      setIsDeleteAllModalOpen(false)
      setDeleteAllConfirmText('')
      setDeleteAllStep(1)

      toast({
        title: 'Todas as conversas foram apagadas!',
        description: `${result.deletedTickets} conversa(s) e ${result.deletedReplies} mensagem(ns) com anexos foram excluídas.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao apagar conversas',
        description: err.message || 'Falha ao excluir os registros do chat.',
        variant: 'destructive',
      })
    } finally {
      setDeletingAllLoading(false)
    }
  }

  // [0.0.1225] Seleção de mensagens para exclusão em lote (Apenas Administrador)
  const handleEnterSelectionMode = () => {
    setSelectionMode(true)
    setSelectedReplyIds([])
  }

  const handleExitSelectionMode = () => {
    setSelectionMode(false)
    setSelectedReplyIds([])
  }

  const handleToggleSelectReply = (reply: WebdeskReplyModel) => {
    setSelectedReplyIds((prev) =>
      prev.includes(reply.id) ? prev.filter((id) => id !== reply.id) : [...prev, reply.id],
    )
  }

  const allMessagesSelected =
    chatReplies.length > 0 && selectedReplyIds.length >= chatReplies.length

  const handleToggleSelectAllMessages = () => {
    setSelectedReplyIds(allMessagesSelected ? [] : chatReplies.map((r) => r.id))
  }

  const handleOpenDeleteSelectedModal = () => {
    if (selectedReplyIds.length === 0) return
    setDeleteSelectedStep(1)
    setDeleteSelectedConfirmText('')
    setIsDeleteSelectedModalOpen(true)
  }

  // Executa exclusão somente das mensagens selecionadas na conversa aberta
  const handleConfirmDeleteSelected = async () => {
    if (selectedReplyIds.length === 0) return
    if (deleteSelectedConfirmText.trim().toUpperCase() !== 'APAGAR') {
      toast({
        title: 'Palavra de confirmação incorreta',
        description: 'Digite exatamente APAGAR para confirmar.',
        variant: 'destructive',
      })
      return
    }

    const idsToDelete = [...selectedReplyIds]
    try {
      setDeletingSelectedLoading(true)
      const result = await deleteSelectedWebdeskReplies(idsToDelete)

      // Remove da lista apenas as mensagens apagadas; conversa e demais mensagens permanecem
      setChatReplies((prev) => prev.filter((r) => !idsToDelete.includes(r.id)))
      handleExitSelectionMode()
      setIsDeleteSelectedModalOpen(false)
      setDeleteSelectedConfirmText('')
      setDeleteSelectedStep(1)
      loadTicketsAndLatestReplies(true)

      toast({
        title: 'Mensagens apagadas!',
        description:
          result.failed > 0
            ? `${result.deleted} mensagem(ns) excluída(s). ${result.failed} não puderam ser excluídas.`
            : `${result.deleted} mensagem(ns) excluída(s) com anexos. As demais mensagens da conversa foram preservadas.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao apagar mensagens selecionadas',
        description: err.message || 'Falha ao excluir as mensagens marcadas.',
        variant: 'destructive',
      })
    } finally {
      setDeletingSelectedLoading(false)
    }
  }

  // Mudança rápida de status do chamado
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

  // Criar nova conversa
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
      let assignedUserAccountId: string | undefined
      if (targetType === 'collaborator') {
        const c = collaborators.find((col) => col.id === targetCollaborator)
        assignedName = c ? c.name : ''
        assignedCollabId = c ? c.id : undefined
        assignedUserAccountId = c?.user_account || undefined
      } else if (targetType === 'department') {
        const d = departments.find((dep) => dep.id === targetDepartment)
        assignedName = d ? `Depto ${d.name}` : ''
      } else if (targetType === 'group') {
        const g = groups.find((grp) => grp.id === targetGroup)
        assignedName = g ? `Grupo ${g.name}` : ''
      }

      // [0.0.1128] Privacidade: participantes da conversa individual = remetente
      // (quem criou) + destinatário (conta de usuário do colaborador escolhido)
      const participantUsers: string[] = []
      if (user?.id) participantUsers.push(user.id)
      if (assignedUserAccountId && assignedUserAccountId !== user?.id) {
        participantUsers.push(assignedUserAccountId)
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
        assigned_user: assignedUserAccountId,
        assigned_name: assignedName,
        created_by_user: user?.id,
        created_by_name: user?.name || user?.email || 'Colaborador',
        created_by_email: user?.email || '',
        participant_users: participantUsers,
      })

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

  // Filtragem dos chamados na coluna esquerda
  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const lastReply = repliesMap[t.id]?.message?.toLowerCase() || ''
        const matches =
          t.ticket_number.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q)) ||
          (t.created_by_name && t.created_by_name.toLowerCase().includes(q)) ||
          (t.assigned_name && t.assigned_name.toLowerCase().includes(q)) ||
          (t.whatsapp_contact_name && t.whatsapp_contact_name.toLowerCase().includes(q)) ||
          lastReply.includes(q)
        if (!matches) return false
      }

      if (filterStatus !== 'todos' && t.status !== filterStatus) return false
      if (filterPriority !== 'todos' && t.priority !== filterPriority) return false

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

  // Auto-seleciona primeiro chamado em desktop
  useEffect(() => {
    if (!selectedTicketId && filteredTickets.length > 0 && window.innerWidth >= 768) {
      handleSelectTicket(filteredTickets[0])
    }
  }, [filteredTickets.length, selectedTicketId])

  // Verifica se mensagem é do usuário atual
  const isMessageFromCurrentUser = (rep: WebdeskReplyModel) => {
    if (user?.id && rep.author_user && rep.author_user === user.id) return true
    if (
      user?.email &&
      rep.author_email &&
      rep.author_email.toLowerCase() === user.email.toLowerCase()
    )
      return true
    if (
      user?.name &&
      rep.author_name &&
      rep.author_name.trim().toLowerCase() === user.name.trim().toLowerCase()
    )
      return true
    return false
  }

  // Timeline com divisores de data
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
        return 'bg-red-100 text-red-700 border-red-300 dark:bg-red-950/50 dark:text-red-300'
      case 'Alta':
        return 'bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300'
      case 'Média':
        return 'bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950/50 dark:text-blue-300'
      default:
        return 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300'
    }
  }

  const getStatusBadgeClass = (s: TicketStatus) => {
    switch (s) {
      case 'Aberto':
        return 'bg-amber-50 text-amber-800 border-amber-200'
      case 'Em atendimento':
        return 'bg-sky-50 text-sky-800 border-sky-200'
      case 'Aguardando solicitante':
        return 'bg-purple-50 text-purple-800 border-purple-200'
      case 'Resolvido':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200'
      case 'Fechado':
        return 'bg-slate-100 text-slate-700 border-slate-200'
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200'
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] max-h-[920px] bg-white dark:bg-[#151B14] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
      {/* ========================================================
          LAYOUT ESTILO WHATSAPP:
          Coluna Esquerda: Lista de Conversas / Colaboradores
          Coluna Direita: Conversa Aberta + Cabeçalho do Contato
      ======================================================== */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* ====================================================
            PAINEL ESQUERDO: CONVERSAS / COLABORADORES
        ==================================================== */}
        <div
          className={`w-full md:w-[380px] lg:w-[420px] flex flex-col border-r border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#11161B] shrink-0 transition-all ${
            mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Topo do Painel Esquerdo */}
          <div className="p-3 bg-white dark:bg-[#171D22] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#2070A0] text-white flex items-center justify-center font-bold shadow-xs">
                <LifeBuoy className="h-5 w-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-sm text-slate-800 dark:text-slate-100 leading-tight">
                  Webchat / Atendimento
                </span>
                <span className="text-[11px] text-slate-500">Comunicação Interna</span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Botão de Exclusão: Selecionadas / Tudo (Apenas Administrador) */}
              {isAdmin && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2 rounded-lg border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold flex items-center gap-1 shadow-xs"
                      title="Opções de exclusão do chat: mensagens selecionadas ou tudo (Ação de Administrador)"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline text-[11px]">Apagar</span>
                      <ChevronLeft className="h-3 w-3 -rotate-90 opacity-60" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="text-xs w-60">
                    <DropdownMenuLabel className="text-[10px] uppercase font-bold text-slate-500">
                      Exclusão de Mensagens
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={handleEnterSelectionMode}
                      className="flex items-center gap-2.5 text-xs cursor-pointer"
                    >
                      <ListChecks className="h-4 w-4 text-[#2070A0]" />
                      <span>Selecionar mensagens para apagar</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={handleOpenDeleteAllModal}
                      className="flex items-center gap-2.5 text-xs cursor-pointer text-red-600 dark:text-red-400 focus:text-red-600 dark:focus:text-red-400 focus:bg-red-50 dark:focus:bg-red-950/30"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Apagar tudo</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {/* Botão Nova Conversa */}
              {(isAdmin || canAdd) && (
                <Button
                  size="sm"
                  onClick={() => setIsNewTicketOpen(true)}
                  className="h-8 px-2.5 rounded-lg bg-[#2070A0] hover:bg-[#1a5b82] text-white text-xs font-semibold flex items-center gap-1 shadow-xs"
                  title="Abrir nova conversa interna"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Nova</span>
                </Button>
              )}
            </div>
          </div>

          {/* Campo de Busca no Painel Esquerdo */}
          <div className="p-2.5 bg-white/80 dark:bg-[#171D22]/80 border-b border-slate-200 dark:border-slate-800">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pesquisar conversa ou mensagem..."
                className="h-8 pl-8 pr-7 text-xs bg-slate-100 dark:bg-slate-800/80 border-transparent rounded-lg"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Abas Rápidas: Todos / Meus */}
            <div className="flex items-center gap-1 mt-2">
              <button
                type="button"
                onClick={() => setFilterMine('all')}
                className={`flex-1 py-1 rounded text-[11px] font-medium transition-all ${
                  filterMine === 'all'
                    ? 'bg-[#2070A0] text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60'
                }`}
              >
                Todas ({tickets.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMine('assigned_to_me')}
                className={`flex-1 py-1 rounded text-[11px] font-medium transition-all ${
                  filterMine === 'assigned_to_me'
                    ? 'bg-[#2070A0] text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60'
                }`}
              >
                Para mim
              </button>
              <button
                type="button"
                onClick={() => setFilterMine('created_by_me')}
                className={`flex-1 py-1 rounded text-[11px] font-medium transition-all ${
                  filterMine === 'created_by_me'
                    ? 'bg-[#2070A0] text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/60'
                }`}
              >
                Criadas por mim
              </button>
            </div>
          </div>

          {/* Lista de Conversas / Colaboradores */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {loadingTickets ? (
              <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                Carregando conversas...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 space-y-2">
                <MessageSquare className="h-8 w-8 mx-auto opacity-40 text-[#2070A0]" />
                <p>Nenhuma conversa encontrada com os filtros aplicados.</p>
              </div>
            ) : (
              filteredTickets.map((ticket) => {
                const isSelected = ticket.id === selectedTicketId
                const lastReply = repliesMap[ticket.id]
                const contactDisplayName =
                  ticket.whatsapp_contact_name ||
                  ticket.assigned_name ||
                  ticket.created_by_name ||
                  'Geral'
                const isResolved = ticket.status === 'Resolvido' || ticket.status === 'Fechado'
                const hasUnread = ticket.unread_count && ticket.unread_count > 0

                return (
                  <div
                    key={ticket.id}
                    onClick={() => handleSelectTicket(ticket)}
                    className={`p-3 flex items-start gap-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#2070A0]/10 border-l-4 border-l-[#2070A0]'
                        : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    {/* Avatar do Contato */}
                    <div className="relative shrink-0">
                      <div
                        className={`h-11 w-11 rounded-full ${getAvatarBgColor(
                          contactDisplayName,
                        )} text-white flex items-center justify-center font-bold text-xs shadow-xs`}
                      >
                        {getInitials(contactDisplayName)}
                      </div>
                      {ticket.origin === 'whatsapp' && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[9px] font-bold border-2 border-white dark:border-[#11161B]"
                          title="Atendimento originado no WhatsApp"
                        >
                          W
                        </span>
                      )}
                    </div>

                    {/* Dados da Conversa */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate">
                          {contactDisplayName}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                          {lastReply
                            ? formatChatTime(lastReply.created)
                            : formatChatTime(ticket.created)}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-slate-300 font-medium truncate mb-1">
                        <span className="text-[#2070A0] font-mono mr-1">
                          #{ticket.ticket_number}
                        </span>
                        {ticket.title}
                      </div>

                      {/* Prévia da última mensagem */}
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-[11px] text-slate-500 truncate flex-1">
                          {lastReply ? (
                            <>
                              <span className="font-semibold text-slate-600 dark:text-slate-400 mr-1">
                                {lastReply.author_name?.split(' ')[0]}:
                              </span>
                              {lastReply.message_type === 'audio'
                                ? '🎤 Áudio'
                                : lastReply.message || 'Anexo enviado'}
                            </>
                          ) : (
                            ticket.description || 'Conversa iniciada'
                          )}
                        </p>

                        <div className="flex items-center gap-1 shrink-0">
                          {hasUnread && (
                            <span className="h-4 min-w-[16px] px-1 rounded-full bg-[#2070A0] text-white text-[10px] font-bold flex items-center justify-center">
                              {ticket.unread_count}
                            </span>
                          )}
                          <span
                            className={`text-[9px] font-semibold px-1.5 py-0.2 rounded border ${getStatusBadgeClass(
                              ticket.status,
                            )}`}
                          >
                            {ticket.status}
                          </span>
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
            PAINEL DIREITO: CONVERSA ABERTA ESTILO WHATSAPP
        ==================================================== */}
        <div
          className={`flex-1 flex flex-col bg-[#EFEAE2] dark:bg-[#0D1318] relative overflow-hidden ${
            !mobileShowChat ? 'hidden md:flex' : 'flex'
          }`}
          style={{
            backgroundImage: `radial-gradient(currentColor 0.75px, transparent 0.75px)`,
            backgroundSize: '18px 18px',
            color: 'rgba(32, 112, 160, 0.08)',
          }}
        >
          {activeTicket ? (
            <>
              {/* Cabeçalho do Contato (Barra Superior WhatsApp) */}
              <div className="h-16 px-4 bg-white dark:bg-[#161D22] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 z-10 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Botão Voltar Mobile */}
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="p-1.5 -ml-1 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 md:hidden"
                    title="Voltar para conversas"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  {/* Avatar do Contato */}
                  <div
                    className={`h-10 w-10 rounded-full ${getAvatarBgColor(
                      activeTicket.whatsapp_contact_name ||
                        activeTicket.assigned_name ||
                        activeTicket.created_by_name,
                    )} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs`}
                  >
                    {getInitials(
                      activeTicket.whatsapp_contact_name ||
                        activeTicket.assigned_name ||
                        activeTicket.created_by_name,
                    )}
                  </div>

                  {/* Nome e Dados do Contato / Chamado */}
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 truncate">
                        {activeTicket.whatsapp_contact_name ||
                          activeTicket.assigned_name ||
                          activeTicket.created_by_name ||
                          'Atendimento Geral'}
                      </span>
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[#2070A0]">
                        #{activeTicket.ticket_number}
                      </span>
                      {activeTicket.origin === 'whatsapp' && (
                        <span className="text-[9px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full border border-emerald-200">
                          Via WhatsApp
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 truncate">
                      <span className="truncate">
                        Assunto: <strong>{activeTicket.title}</strong>
                      </span>
                      <span>•</span>
                      <span>Por: {activeTicket.created_by_name}</span>
                    </div>
                  </div>
                </div>

                {/* Ações da Conversa no Cabeçalho */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Busca dentro da conversa */}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setChatSearchOpen((prev) => !prev)}
                    className="h-8 w-8 text-slate-600 hover:text-[#2070A0]"
                    title="Buscar mensagens nesta conversa"
                  >
                    <Search className="h-4 w-4" />
                  </Button>

                  {/* Mudança Rápida de Status */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className={`text-xs font-semibold px-2.5 py-1 rounded-lg border flex items-center gap-1 transition-all ${getStatusBadgeClass(
                          activeTicket.status,
                        )} hover:opacity-90`}
                      >
                        <span>{activeTicket.status}</span>
                        <ChevronLeft className="h-3 w-3 -rotate-90 opacity-60" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="text-xs w-48">
                      <DropdownMenuLabel className="text-[10px] uppercase font-bold text-slate-500">
                        Alterar Status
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
                            <Check className="h-3.5 w-3.5 text-[#2070A0]" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>

                  {/* Detalhes do chamado */}
                  <button
                    type="button"
                    onClick={() => setShowTicketInfoPanel(!showTicketInfoPanel)}
                    title="Detalhes do Chamado"
                    className={`p-2 rounded-lg border transition-all ${
                      showTicketInfoPanel
                        ? 'bg-[#2070A0] text-white border-[#2070A0]'
                        : 'bg-white dark:bg-slate-800 text-slate-600'
                    }`}
                  >
                    <Info className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* [0.0.1225] Barra de seleção de mensagens (Apenas Administrador) */}
              {selectionMode && (
                <div className="p-2 bg-[#2070A0]/10 dark:bg-[#2070A0]/20 border-b border-[#2070A0]/30 flex flex-wrap items-center justify-between gap-2 z-10 animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      checked={allMessagesSelected}
                      onCheckedChange={handleToggleSelectAllMessages}
                      aria-label="Selecionar todas as mensagens da conversa"
                      className="bg-white dark:bg-slate-900 border-slate-400 dark:border-slate-600"
                    />
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {allMessagesSelected ? 'Desmarcar todas' : 'Selecionar todas'} (
                      {selectedReplyIds.length} selecionada
                      {selectedReplyIds.length === 1 ? '' : 's'})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={handleOpenDeleteSelectedModal}
                      disabled={selectedReplyIds.length === 0}
                      className="h-7 px-2.5 text-[11px] font-semibold"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" />
                      Apagar selecionadas
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={handleExitSelectionMode}
                      className="h-7 px-2.5 text-[11px] text-slate-600 dark:text-slate-300"
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}

              {/* Barra de Busca dentro da Conversa */}
              {chatSearchOpen && (
                <div className="p-2.5 bg-white dark:bg-[#161D22] border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 z-10 animate-in fade-in">
                  <Search className="w-4 h-4 text-slate-400" />
                  <Input
                    value={chatSearchQuery}
                    onChange={(e) => setChatSearchQuery(e.target.value)}
                    placeholder="Pesquisar mensagens na conversa..."
                    className="h-8 text-xs bg-slate-50 dark:bg-slate-800/80 border-transparent"
                    autoFocus
                  />
                  {chatSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setChatSearchQuery('')}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setChatSearchOpen(false)
                      setChatSearchQuery('')
                    }}
                    className="h-8 text-xs text-slate-500"
                  >
                    Fechar
                  </Button>
                </div>
              )}

              {/* Drawer retrátil de detalhes */}
              {showTicketInfoPanel && (
                <div className="bg-white dark:bg-[#161D22] border-b p-4 text-xs z-10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs uppercase text-[#2070A0] flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" /> Detalhes do Atendimento
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowTicketInfoPanel(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-800">
                      <span className="text-[10px] text-slate-500 block">Categoria</span>
                      <strong>{activeTicket.category}</strong>
                    </div>
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-800">
                      <span className="text-[10px] text-slate-500 block">Prioridade</span>
                      <strong>{activeTicket.priority}</strong>
                    </div>
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-800">
                      <span className="text-[10px] text-slate-500 block">Aberto em</span>
                      <strong>{new Date(activeTicket.created).toLocaleDateString('pt-BR')}</strong>
                    </div>
                    <div className="p-2 rounded bg-slate-50 dark:bg-slate-800">
                      <span className="text-[10px] text-slate-500 block">Contato WhatsApp</span>
                      <strong>{activeTicket.whatsapp_contact_phone || 'Não vinculado'}</strong>
                    </div>
                  </div>

                  {activeTicket.description && (
                    <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      <span className="text-[10px] font-bold uppercase text-[#2070A0] block mb-0.5">
                        Descrição Inicial:
                      </span>
                      <p className="whitespace-pre-wrap">{activeTicket.description}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Área das Mensagens (Bolhas) */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                <div className="flex justify-center my-2">
                  <div className="bg-amber-50 text-amber-800 text-[11px] px-3.5 py-1.5 rounded-xl border border-amber-200 text-center max-w-md shadow-2xs">
                    🔒 Conversa interna registrada para{' '}
                    <strong>#{activeTicket.ticket_number}</strong>. Pressione o botão direito numa
                    mensagem para responder, encaminhar ou copiar.
                  </div>
                </div>

                {loadingChat ? (
                  <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-[#2070A0]" />
                    Carregando mensagens...
                  </div>
                ) : (
                  timelineWithDividers.map((item) => {
                    if (item.type === 'divider') {
                      return (
                        <div key={item.key} className="flex justify-center my-3">
                          <span className="bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 text-[10px] font-semibold px-3 py-1 rounded-full uppercase tracking-wider shadow-2xs border">
                            {item.label}
                          </span>
                        </div>
                      )
                    }

                    if (item.type === 'system') {
                      return (
                        <div key={item.key} className="flex justify-center my-2">
                          <div className="bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 text-[11px] px-3.5 py-1 rounded-full border border-sky-200 text-center flex items-center gap-1.5 shadow-2xs">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span>{item.reply.message}</span>
                            <span className="text-[9px] opacity-70 ml-1">
                              {formatChatTime(item.reply.created)}
                            </span>
                          </div>
                        </div>
                      )
                    }

                    return (
                      <WebdeskChatBubble
                        key={item.key}
                        reply={item.reply}
                        isMe={item.isMe}
                        isAdmin={isAdmin}
                        searchQuery={chatSearchQuery}
                        formatTime={formatChatTime}
                        selectionMode={selectionMode}
                        isSelected={selectedReplyIds.includes(item.reply.id)}
                        onToggleSelect={handleToggleSelectReply}
                        onReplyQuote={(rep) => {
                          setReplyingTo(rep)
                          if (textareaRef.current) textareaRef.current.focus()
                        }}
                        onForward={handleOpenForward}
                        onCopy={handleCopyMessage}
                        onStartEdit={handleStartEdit}
                        onRequestDelete={handleRequestDelete}
                      />
                    )
                  })
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Barra Inferior Estilo WhatsApp (Campo de Mensagem + Emojis + Clipe + Áudio) */}
              <div className="p-3 bg-white/95 dark:bg-[#161D22]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shrink-0 z-10 space-y-2">
                {/* Banner de Quote / Respondendo a */}
                {replyingTo && (
                  <div className="max-w-5xl mx-auto flex items-center justify-between p-2 bg-slate-100 dark:bg-slate-800 rounded-xl border-l-4 border-[#2070A0] text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[#2070A0] flex items-center gap-1.5">
                        <Reply className="w-3.5 h-3.5" />
                        <span>Respondendo a {replyingTo.author_name}:</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 truncate italic">
                        {replyingTo.message || '(anexo)'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      className="text-slate-400 hover:text-slate-600 p-1"
                      title="Cancelar resposta"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Preview de arquivos selecionados */}
                {selectedFiles.length > 0 && (
                  <div className="max-w-5xl mx-auto flex flex-wrap gap-2 p-2 bg-slate-50 dark:bg-slate-800/80 rounded-xl border">
                    {selectedFiles.map((file, idx) => (
                      <div
                        key={`sel-${idx}-${file.name}`}
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-slate-900 rounded-lg border text-xs max-w-xs shadow-2xs"
                      >
                        {getAttachmentIcon(file.name)}
                        <span className="truncate max-w-[150px] font-medium text-slate-800 dark:text-slate-200">
                          {file.name}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          ({(file.size / 1024).toFixed(0)}KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSelectedFile(idx)}
                          className="text-slate-400 hover:text-red-500 ml-1 p-0.5"
                          title="Remover anexo"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-end gap-2 max-w-5xl mx-auto">
                  {/* Seletor de Emojis */}
                  <EmojiPickerPopover onSelectEmoji={handleInsertEmoji} disabled={sendingReply} />

                  {/* Botão Clipe de Anexos */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar,.dxf,.dwg"
                    className="hidden"
                    onChange={handleFilesChosen}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sendingReply || selectedFiles.length >= 5}
                    className="h-10 w-10 sm:h-11 sm:w-11 rounded-full text-[#2070A0] hover:bg-[#2070A0]/10 shrink-0"
                    title={
                      selectedFiles.length >= 5
                        ? 'Limite de 5 anexos atingido'
                        : 'Anexar arquivos (PDF, imagens, planilhas, DXF, DWG... máx 5 arquivos, 10MB cada)'
                    }
                  >
                    <Paperclip className="h-5 w-5" />
                  </Button>

                  {/* Textarea que cresce */}
                  <div className="flex-1 relative bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 focus-within:border-[#2070A0] focus-within:ring-2 focus-within:ring-[#2070A0]/20 transition-all p-1.5 flex items-end">
                    <textarea
                      ref={textareaRef}
                      value={replyMessage}
                      onChange={handleTextareaChange}
                      onKeyDown={handleKeyDown}
                      placeholder={
                        selectedFiles.length > 0
                          ? 'Adicione uma legenda ou envie os arquivos (Enter)...'
                          : 'Mensagem (Enter para enviar, Shift+Enter quebra linha)...'
                      }
                      rows={1}
                      disabled={sendingReply}
                      className="w-full bg-transparent border-none focus:outline-none resize-none text-xs sm:text-[13px] text-slate-800 dark:text-slate-100 max-h-28 px-2 py-1 leading-relaxed placeholder:text-slate-400"
                    />
                  </div>

                  {/* Gravação de Áudio OU Botão de Enviar */}
                  {replyMessage.trim() || selectedFiles.length > 0 ? (
                    <Button
                      type="button"
                      onClick={() => handleSendMessage()}
                      disabled={sendingReply}
                      className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-[#2070A0] hover:bg-[#1a5b82] text-white flex items-center justify-center shrink-0 shadow-md transition-all disabled:opacity-40"
                      title="Enviar mensagem (Enter)"
                    >
                      {sendingReply ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 fill-white" />
                      )}
                    </Button>
                  ) : (
                    <AudioRecorderButton onSendAudio={handleSendAudio} disabled={sendingReply} />
                  )}
                </div>
              </div>
            </>
          ) : (
            // Placeholder de boas-vindas estilo WhatsApp Web
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="h-20 w-20 rounded-full bg-[#2070A0]/15 text-[#2070A0] flex items-center justify-center shadow-inner">
                <LifeBuoy className="h-10 w-10 stroke-[1.75]" />
              </div>
              <div className="max-w-md space-y-1">
                <h2 className="font-bold text-xl text-slate-800 dark:text-slate-100">
                  Webchat MRT — Atendimento Interno
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Selecione uma conversa ou colaborador no painel esquerdo para abrir o chat, ou
                  inicie uma nova conversa para atendimento.
                </p>
              </div>

              {(isAdmin || canAdd) && (
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => setIsNewTicketOpen(true)}
                    className="rounded-xl bg-[#2070A0] hover:bg-[#1a5b82] text-white text-xs font-semibold flex items-center gap-2"
                  >
                    <Plus className="h-4 w-4" /> Iniciar Conversa
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ========================================================
          MODAIS AUXILIARES
      ======================================================== */}
      {/* Modal 1: Nova Conversa / Chamado */}
      <Dialog open={isNewTicketOpen} onOpenChange={setIsNewTicketOpen}>
        <DialogContent className="max-w-lg rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="font-bold text-lg text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-[#2070A0]" />
              Nova Conversa / Atendimento
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Escolha para quem deseja direcionar a conversa, defina o assunto e abra o chat.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateTicket} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Para quem é esta conversa?</Label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('collaborator')}
                  className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'collaborator'
                      ? 'bg-[#2070A0]/10 border-[#2070A0] text-[#2070A0]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="h-3.5 w-3.5" /> Colaborador
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('department')}
                  className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'department'
                      ? 'bg-[#2070A0]/10 border-[#2070A0] text-[#2070A0]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" /> Departamento
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('group')}
                  className={`p-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${
                    targetType === 'group'
                      ? 'bg-[#2070A0]/10 border-[#2070A0] text-[#2070A0]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Users2 className="h-3.5 w-3.5" /> Grupo
                </button>
              </div>

              {targetType === 'collaborator' && (
                <Select value={targetCollaborator} onValueChange={setTargetCollaborator}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Selecione o colaborador" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {collaborators.length === 0 ? (
                      <div className="p-2 text-center text-xs text-slate-400">
                        Nenhum colaborador encontrado
                      </div>
                    ) : (
                      collaborators.map((c) => (
                        <SelectItem
                          key={c.id}
                          value={c.id}
                          className="text-xs text-slate-800 dark:text-slate-100 font-medium cursor-pointer py-2 focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <div className="flex items-center justify-between w-full gap-2">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {c.name}
                            </span>
                            {c.department && (
                              <span className="text-[10px] text-slate-500 font-normal">
                                ({c.department})
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}

              {targetType === 'department' && (
                <Select value={targetDepartment} onValueChange={setTargetDepartment}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Selecione o departamento" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {departments.length === 0 ? (
                      <div className="p-2 text-center text-xs text-slate-400">
                        Nenhum departamento encontrado
                      </div>
                    ) : (
                      departments.map((d) => (
                        <SelectItem
                          key={d.id}
                          value={d.id}
                          className="text-xs text-slate-800 dark:text-slate-100 font-medium cursor-pointer py-2 focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {d.name}
                          </span>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}

              {targetType === 'group' && (
                <Select value={targetGroup} onValueChange={setTargetGroup}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Selecione o grupo" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    {groups.length === 0 ? (
                      <div className="p-2 text-center text-xs text-slate-400">
                        Nenhum grupo encontrado
                      </div>
                    ) : (
                      groups.map((g) => (
                        <SelectItem
                          key={g.id}
                          value={g.id}
                          className="text-xs text-slate-800 dark:text-slate-100 font-medium cursor-pointer py-2 focus:bg-slate-100 dark:focus:bg-slate-800"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-100">
                            {g.name}
                          </span>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Assunto da Conversa *</Label>
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ex.: Liberação de crédito OS-104, Manutenção de bico laser..."
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Categoria</Label>
                <Select
                  value={newCategory}
                  onValueChange={(val: TicketCategory) => setNewCategory(val)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} className="text-xs">
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Prioridade</Label>
                <Select
                  value={newPriority}
                  onValueChange={(val: TicketPriority) => setNewPriority(val)}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p} className="text-xs">
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Primeira Mensagem (opcional)</Label>
              <Textarea
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Mensagem inicial da conversa..."
                rows={3}
                className="text-xs resize-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsNewTicketOpen(false)}
                disabled={submittingNew}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-[#2070A0] hover:bg-[#1a5b82] text-white"
                disabled={submittingNew}
              >
                {submittingNew ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                ) : (
                  <Send className="h-3.5 w-3.5 mr-1" />
                )}
                Iniciar Conversa
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Encaminhar Mensagem */}
      <ForwardModal
        open={forwardModalOpen}
        onOpenChange={setForwardModalOpen}
        tickets={tickets}
        currentTicketId={activeTicket?.id}
        replyToForward={replyToForward}
        onConfirmForward={handleConfirmForward}
      />

      {/* Modal 5: Edição de Mensagem */}
      <Dialog open={isEditingModalOpen} onOpenChange={setIsEditingModalOpen}>
        <DialogContent className="max-w-md rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="font-bold text-base text-slate-800 dark:text-slate-100 flex items-center gap-2">
              <Edit2 className="h-4 w-4 text-[#2070A0]" />
              Editar Mensagem
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <Textarea
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              rows={4}
              className="text-xs resize-none"
              autoFocus
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditingModalOpen(false)}
              disabled={savingEdit}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSaveEdit}
              className="bg-[#2070A0] hover:bg-[#1a5b82] text-white"
              disabled={savingEdit || !editingText.trim()}
            >
              {savingEdit ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 6: Exclusão de Mensagem */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-md rounded-2xl p-6">
          <DialogHeader>
            <DialogTitle className="font-bold text-base text-red-600 flex items-center gap-2">
              <Trash2 className="h-4 w-4" />
              Excluir Mensagem?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Tem certeza de que deseja remover esta mensagem da conversa? Esta ação não pode ser
              desfeita.
            </DialogDescription>
          </DialogHeader>

          {deletingReply && (
            <div className="my-2 p-3 bg-slate-50 rounded text-xs text-slate-700 italic border">
              &ldquo;{deletingReply.message || 'Arquivo anexado'}&rdquo;
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={deletingLoading}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleConfirmDelete}
              variant="destructive"
              disabled={deletingLoading}
            >
              {deletingLoading ? 'Excluindo...' : 'Sim, Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 7: Apagar Todas as Conversas (Dupla Confirmação - Administrador) */}
      <Dialog
        open={isDeleteAllModalOpen}
        onOpenChange={(open) => {
          if (!deletingAllLoading) {
            setIsDeleteAllModalOpen(open)
            if (!open) {
              setDeleteAllStep(1)
              setDeleteAllConfirmText('')
            }
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl p-6">
          {deleteAllStep === 1 ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2.5 mb-1 text-red-600">
                  <div className="p-2 rounded-xl bg-red-100 dark:bg-red-950/50">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="font-bold text-base text-red-600">
                      Apagar Todas as Conversas?
                    </DialogTitle>
                    <span className="text-[11px] font-semibold tracking-wider text-red-500 uppercase">
                      Passo 1 de 2 • Confirmação de Administrador
                    </span>
                  </div>
                </div>
                <DialogDescription className="text-xs text-slate-600 dark:text-slate-400 pt-1 leading-relaxed">
                  Esta ação é{' '}
                  <strong className="text-red-600 dark:text-red-400">IRREVERSÍVEL</strong> e
                  excluirá definitivamente do banco de dados:
                </DialogDescription>
              </DialogHeader>

              <div className="my-3 p-3.5 bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl space-y-2 text-xs text-red-900 dark:text-red-200">
                <div className="flex items-center justify-between font-semibold border-b border-red-200/60 dark:border-red-900/40 pb-2">
                  <span>Conversas / Chamados:</span>
                  <span className="font-bold text-sm">
                    {loadingWebdeskStats ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin inline" />
                    ) : (
                      webdeskStats.ticketsCount
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between font-semibold border-b border-red-200/60 dark:border-red-900/40 pb-2">
                  <span>Mensagens no Histórico:</span>
                  <span className="font-bold text-sm">
                    {loadingWebdeskStats ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin inline" />
                    ) : (
                      webdeskStats.repliesCount
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-red-700 dark:text-red-300 pt-1">
                  • Todos os anexos (áudios, imagens, PDFs, DXF/DWG e arquivos) serão excluídos
                  fisicamente.
                  <br />• Nenhum outro dado do ERP (clientes, leads, propostas, OS ou financeiro)
                  será afetado.
                </p>
              </div>

              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsDeleteAllModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setDeleteAllStep(2)}
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  Continuar para Confirmação
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2.5 mb-1 text-red-600">
                  <div className="p-2 rounded-xl bg-red-100 dark:bg-red-950/50">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="font-bold text-base text-red-600">
                      Confirmação Final de Exclusão
                    </DialogTitle>
                    <span className="text-[11px] font-semibold tracking-wider text-red-500 uppercase">
                      Passo 2 de 2 • Digite para Confirmar
                    </span>
                  </div>
                </div>
                <DialogDescription className="text-xs text-slate-600 dark:text-slate-400 pt-1 leading-relaxed">
                  Para autorizar a exclusão permanente de todas as conversas e mensagens do chat,
                  digite{' '}
                  <strong className="text-red-600 dark:text-red-400 font-bold select-all">
                    APAGAR
                  </strong>{' '}
                  no campo abaixo:
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2 py-3">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Palavra de confirmação:
                </Label>
                <Input
                  value={deleteAllConfirmText}
                  onChange={(e) => setDeleteAllConfirmText(e.target.value)}
                  placeholder="Digite APAGAR"
                  className="text-center font-bold tracking-widest text-sm uppercase border-red-300 dark:border-red-900 focus-visible:ring-red-500"
                  autoFocus
                  disabled={deletingAllLoading}
                />
              </div>

              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteAllStep(1)}
                  disabled={deletingAllLoading}
                >
                  Voltar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleConfirmDeleteAll}
                  disabled={
                    deletingAllLoading || deleteAllConfirmText.trim().toUpperCase() !== 'APAGAR'
                  }
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  {deletingAllLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      Apagando Conversas...
                    </>
                  ) : (
                    'CONFIRMAR E APAGAR TUDO'
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal 8: Apagar Mensagens Selecionadas (Dupla Confirmação - Administrador) */}
      <Dialog
        open={isDeleteSelectedModalOpen}
        onOpenChange={(open) => {
          if (!deletingSelectedLoading) {
            setIsDeleteSelectedModalOpen(open)
            if (!open) {
              setDeleteSelectedStep(1)
              setDeleteSelectedConfirmText('')
            }
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl p-6">
          {deleteSelectedStep === 1 ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2.5 mb-1 text-red-600">
                  <div className="p-2 rounded-xl bg-red-100 dark:bg-red-950/50">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="font-bold text-base text-red-600">
                      Apagar Mensagens Selecionadas?
                    </DialogTitle>
                    <span className="text-[11px] font-semibold tracking-wider text-red-500 uppercase">
                      Passo 1 de 2 • Confirmação de Administrador
                    </span>
                  </div>
                </div>
                <DialogDescription className="text-xs text-slate-600 dark:text-slate-400 pt-1 leading-relaxed">
                  Esta ação é{' '}
                  <strong className="text-red-600 dark:text-red-400">IRREVERSÍVEL</strong> e
                  excluirá definitivamente do banco de dados apenas as mensagens marcadas:
                </DialogDescription>
              </DialogHeader>

              <div className="my-3 p-3.5 bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-xl space-y-2 text-xs text-red-900 dark:text-red-200">
                <div className="flex items-center justify-between font-semibold border-b border-red-200/60 dark:border-red-900/40 pb-2">
                  <span>Mensagens selecionadas nesta conversa:</span>
                  <span className="font-bold text-sm">{selectedReplyIds.length}</span>
                </div>
                <p className="text-[11px] text-red-700 dark:text-red-300 pt-1">
                  • Somente as mensagens marcadas serão apagadas — as demais mensagens e a conversa
                  serão preservadas.
                  <br />• Os anexos das mensagens apagadas (áudios, imagens, PDFs, DXF/DWG) serão
                  excluídos fisicamente.
                  <br />• Nenhuma outra conversa do chat será afetada.
                </p>
              </div>

              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsDeleteSelectedModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setDeleteSelectedStep(2)}
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  Continuar para Confirmação
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2.5 mb-1 text-red-600">
                  <div className="p-2 rounded-xl bg-red-100 dark:bg-red-950/50">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <DialogTitle className="font-bold text-base text-red-600">
                      Confirmação Final de Exclusão
                    </DialogTitle>
                    <span className="text-[11px] font-semibold tracking-wider text-red-500 uppercase">
                      Passo 2 de 2 • Digite para Confirmar
                    </span>
                  </div>
                </div>
                <DialogDescription className="text-xs text-slate-600 dark:text-slate-400 pt-1 leading-relaxed">
                  Para autorizar a exclusão permanente das {selectedReplyIds.length} mensagem(ns)
                  selecionada(s), digite{' '}
                  <strong className="text-red-600 dark:text-red-400 font-bold select-all">
                    APAGAR
                  </strong>{' '}
                  no campo abaixo:
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-2 py-3">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Palavra de confirmação:
                </Label>
                <Input
                  value={deleteSelectedConfirmText}
                  onChange={(e) => setDeleteSelectedConfirmText(e.target.value)}
                  placeholder="Digite APAGAR"
                  className="text-center font-bold tracking-widest text-sm uppercase border-red-300 dark:border-red-900 focus-visible:ring-red-500"
                  autoFocus
                  disabled={deletingSelectedLoading}
                />
              </div>

              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteSelectedStep(1)}
                  disabled={deletingSelectedLoading}
                >
                  Voltar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleConfirmDeleteSelected}
                  disabled={
                    deletingSelectedLoading ||
                    selectedReplyIds.length === 0 ||
                    deleteSelectedConfirmText.trim().toUpperCase() !== 'APAGAR'
                  }
                  className="bg-red-600 hover:bg-red-700 text-white font-semibold"
                >
                  {deletingSelectedLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                      Apagando Mensagens...
                    </>
                  ) : (
                    `CONFIRMAR E APAGAR (${selectedReplyIds.length})`
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
