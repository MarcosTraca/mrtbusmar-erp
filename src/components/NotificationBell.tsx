import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Bell,
  Check,
  ExternalLink,
  MessageCircle,
  Mail,
  Eye,
  Star,
  CheckCheck,
  Loader2,
  CheckCircle,
  XCircle,
  CreditCard,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { useRealtime } from '@/hooks/use-realtime'
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type NotificationModel,
} from '@/services/notifications'

export function NotificationBell() {
  const { user } = useAuth()
  const [notifications, setNotifications] = useState<NotificationModel[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const fetchNotifs = useCallback(async () => {
    if (!user) return
    try {
      const list = await getNotifications({
        userId: user.id,
        limit: 25,
      })
      setNotifications(list)
    } catch (err) {
      console.warn('Erro ao carregar notificações:', err)
    }
  }, [user])

  useEffect(() => {
    fetchNotifs()
  }, [fetchNotifs])

  // PocketBase realtime na coleção de notificações
  useRealtime('notifications', () => fetchNotifs(), Boolean(user))

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length
  }, [notifications])

  const handleOpenChange = async (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen && unreadCount > 0) {
      // Ao abrir o dropdown, atualiza contagem após visualizar ou permite marcar individual
    }
  }

  const handleMarkAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id)
    if (unreadIds.length === 0) return

    setLoading(true)
    await markAllNotificationsAsRead(unreadIds)
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    setLoading(false)
  }

  const handleItemClick = async (notif: NotificationModel) => {
    if (!notif.read) {
      markNotificationAsRead(notif.id)
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n)))
    }
  }

  const getIcon = (type: string) => {
    switch (type) {
      case 'proposal_approved':
        return <CheckCircle className="h-4 w-4 text-[#2E7D32] shrink-0" />
      case 'proposal_rejected':
        return <XCircle className="h-4 w-4 text-[#C76A5A] shrink-0" />
      case 'proposal_viewed':
        return <Eye className="h-4 w-4 text-[var(--mrt-theme-primary)] shrink-0" />
      case 'proposal_rated':
        return <Star className="h-4 w-4 text-[#F59E0B] fill-[#F59E0B] shrink-0" />
      case 'proposal_sent_whatsapp':
      case 'order_sent_whatsapp':
        return <MessageCircle className="h-4 w-4 text-[#25D366] shrink-0" />
      case 'proposal_sent_email':
      case 'order_sent_email':
        return <Mail className="h-4 w-4 text-[#3B82F6] shrink-0" />
      case 'credit_analysis_requested':
      case 'credit_release_requested':
        return <CreditCard className="h-4 w-4 text-[#B85D19] shrink-0" />
      case 'credit_analysis_completed':
        return <CheckCircle className="h-4 w-4 text-[#2E7D32] shrink-0" />
      default:
        return <Bell className="h-4 w-4 text-[var(--mrt-theme-primary)] shrink-0" />
    }
  }

  const formatRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr)
      const now = new Date()
      const diffMs = now.getTime() - date.getTime()
      const diffMin = Math.floor(diffMs / 60000)
      if (diffMin < 1) return 'Agora mesmo'
      if (diffMin < 60) return `Há ${diffMin} min`
      const diffHours = Math.floor(diffMin / 60)
      if (diffHours < 24) return `Há ${diffHours}h`
      const diffDays = Math.floor(diffHours / 24)
      if (diffDays === 1) return 'Ontem'
      if (diffDays < 7) return `Há ${diffDays} dias`
      return date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    } catch {
      return ''
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Notificações"
          className="relative p-2 rounded-xl bg-white dark:bg-[#1A2218] text-[#22301E] dark:text-[#E2ECE0] hover:bg-[#F4F8F2] dark:hover:bg-[#242D21] border border-[#DCE8D6] dark:border-[#2C3629] shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-[var(--mrt-theme-primary)]/40"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C76A5A] px-1 text-[10px] font-bold text-white shadow-sm animate-pulse">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 sm:w-96 p-0 rounded-2xl border border-[var(--mrt-theme-border)] shadow-xl bg-white dark:bg-[#182017] z-50 overflow-hidden"
      >
        <div className="p-3.5 border-b border-[var(--mrt-theme-border)] flex items-center justify-between bg-[var(--mrt-theme-soft)]">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--mrt-theme-primary)]" />
            <h3 className="font-serif italic font-bold text-sm text-[#22301E] dark:text-[#E2ECE0]">
              Notificações
            </h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C76A5A] text-white">
                {unreadCount} nova{unreadCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={loading || unreadCount === 0}
            className="h-7 px-2.5 text-[11px] font-semibold text-[var(--mrt-theme-primary)] hover:bg-white dark:hover:bg-[#20291F] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
            title="Marcar todas as notificações como lidas"
          >
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            Marcar como lida
          </Button>{' '}
        </div>

        <div className="max-h-[380px] overflow-y-auto divide-y divide-[var(--mrt-theme-border)]/40">
          {notifications.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-[#6E7A68] dark:text-[#9AAB96]">
              <Bell className="h-8 w-8 mx-auto mb-2 opacity-30 text-[var(--mrt-theme-primary)]" />
              <p className="font-medium">Nenhuma notificação recente</p>
              <p className="text-[11px] mt-1 text-[#6E7A68]/80">
                Você será avisado quando o cliente visualizar propostas, enviar avaliações ou quando
                houver envios.
              </p>
            </div>
          ) : (
            notifications.map((notif) => {
              const content = (
                <div
                  className={`w-full p-3 text-left transition-colors flex items-start gap-3 cursor-pointer ${
                    !notif.read
                      ? 'bg-[var(--mrt-theme-soft)]/60 hover:bg-[var(--mrt-theme-soft)]'
                      : 'hover:bg-[#F8FAF7] dark:hover:bg-[#1E261D]'
                  }`}
                  onClick={() => handleItemClick(notif)}
                >
                  <div className="mt-0.5 p-2 rounded-xl bg-white dark:bg-[#222B20] border border-[var(--mrt-theme-border)]/60 shadow-2xs">
                    {getIcon(notif.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-xs truncate ${
                          !notif.read
                            ? 'font-bold text-[#22301E] dark:text-[#E2ECE0]'
                            : 'font-semibold text-[#445240] dark:text-[#B2C2AF]'
                        }`}
                      >
                        {notif.title}
                      </p>
                      <span className="text-[10px] text-[#6E7A68] dark:text-[#8D9E89] shrink-0">
                        {formatRelativeTime(notif.created)}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#556350] dark:text-[#9FB19B] mt-0.5 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>

                    {notif.link && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--mrt-theme-primary)] mt-1.5 hover:underline">
                        Visualizar detalhes
                        <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </div>

                  {!notif.read && (
                    <span className="h-2 w-2 rounded-full bg-[var(--mrt-theme-primary)] shrink-0 mt-2" />
                  )}
                </div>
              )

              if (notif.link) {
                let viewLink = notif.link
                if (
                  (viewLink.startsWith('/propostas/') &&
                    !viewLink.includes('nova') &&
                    !viewLink.includes('novo')) ||
                  (viewLink.startsWith('/ordens-servico/') && !viewLink.includes('novo'))
                ) {
                  if (!viewLink.includes('view=1') && !viewLink.includes('readonly=1')) {
                    const sep = viewLink.includes('?') ? '&' : '?'
                    viewLink = `${viewLink}${sep}view=1`
                  }
                }
                return (
                  <DropdownMenuItem
                    key={notif.id}
                    asChild
                    className="p-0 focus:bg-transparent rounded-none"
                  >
                    <Link to={viewLink} onClick={() => setOpen(false)}>
                      {content}
                    </Link>
                  </DropdownMenuItem>
                )
              }

              return (
                <div key={notif.id} onClick={() => handleItemClick(notif)}>
                  {content}
                </div>
              )
            })
          )}
        </div>

        <DropdownMenuSeparator className="m-0 bg-[var(--mrt-theme-border)]" />
        <div className="p-2 text-center bg-[var(--mrt-theme-soft)]/50">
          <p className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
            MRT Busmar · Notificações do Vendedor & Pedidos
          </p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
