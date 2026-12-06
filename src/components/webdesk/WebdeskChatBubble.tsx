import React from 'react'
import {
  Download,
  Edit2,
  Trash2,
  Reply,
  Forward,
  Copy,
  FileText,
  FileImage,
  FileArchive,
  FileSpreadsheet,
  FileCode,
  MessageSquare,
  Sparkles,
} from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { AudioPlayer } from './AudioChat'
import { MessageStatusTicks } from './WhatsAppTransferModals'
import type { WebdeskReplyModel } from '@/services/webdesk'
import { getWebdeskAttachmentUrl } from '@/services/webdesk'

export const getAttachmentIcon = (filename: string) => {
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

export const getReplyAttachmentsList = (reply: WebdeskReplyModel): string[] => {
  const raw = reply.attachments
  if (!raw) return []
  if (Array.isArray(raw)) {
    return raw.map((a) => String(a || '')).filter(Boolean)
  }
  if (typeof raw === 'string') {
    const trimmed = String(raw).trim()
    if (!trimmed) return []
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed)
        if (Array.isArray(parsed)) {
          return parsed.map((a) => String(a || '')).filter(Boolean)
        }
      } catch {
        // fallback
      }
    }
    return [trimmed]
  }
  return []
}

interface WebdeskChatBubbleProps {
  reply: WebdeskReplyModel
  isMe: boolean
  isAdmin: boolean
  searchQuery?: string
  formatTime: (dateStr: string) => string
  onReplyQuote: (reply: WebdeskReplyModel) => void
  onForward: (reply: WebdeskReplyModel) => void
  onCopy: (reply: WebdeskReplyModel) => void
  onStartEdit: (reply: WebdeskReplyModel) => void
  onRequestDelete: (reply: WebdeskReplyModel) => void
  selectionMode: boolean
  isSelected: boolean
  onToggleSelect: (reply: WebdeskReplyModel) => void
}

export const WebdeskChatBubble: React.FC<WebdeskChatBubbleProps> = ({
  reply,
  isMe,
  isAdmin,
  searchQuery = '',
  formatTime,
  onReplyQuote,
  onForward,
  onCopy,
  onStartEdit,
  onRequestDelete,
  selectionMode,
  isSelected,
  onToggleSelect,
}) => {
  const canEdit = isMe || isAdmin
  const canDelete = isMe || isAdmin

  const atts = getReplyAttachmentsList(reply)
  const isAudio = reply.message_type === 'audio' || (reply as any).audio_duration

  // Destaque de busca dentro da mensagem
  const renderMessageContent = () => {
    const text = reply.message || ''
    if (!text) return null
    if (!searchQuery.trim()) {
      return (
        <p className="text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed break-words font-normal select-text">
          {text}
        </p>
      )
    }

    const q = searchQuery.trim().toLowerCase()
    const lower = text.toLowerCase()
    const matchIndex = lower.indexOf(q)
    if (matchIndex === -1) {
      return (
        <p className="text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed break-words font-normal select-text">
          {text}
        </p>
      )
    }

    const before = text.slice(0, matchIndex)
    const matched = text.slice(matchIndex, matchIndex + q.length)
    const after = text.slice(matchIndex + q.length)

    return (
      <p className="text-xs sm:text-[13px] whitespace-pre-wrap leading-relaxed break-words font-normal select-text">
        {before}
        <mark className="bg-amber-300 text-slate-900 rounded px-0.5 font-semibold">{matched}</mark>
        {after}
      </p>
    )
  }

  return (
    <div
      className={`flex w-full items-center gap-2 ${
        isSelected ? 'bg-[#2070A0]/10 rounded-xl transition-colors' : ''
      } ${isMe ? 'justify-end' : 'justify-start'}`}
    >
      {/* [0.0.1225] Checkbox de seleção para exclusão em lote (apenas Administrador) */}
      {selectionMode && (
        <Checkbox
          checked={isSelected}
          onCheckedChange={() => onToggleSelect(reply)}
          aria-label={`Selecionar mensagem de ${reply.author_name} para exclusão`}
          className="bg-white dark:bg-slate-900 border-slate-400 dark:border-slate-600"
        />
      )}
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            className={`max-w-[85%] sm:max-w-[72%] rounded-2xl p-3 shadow-xs transition-all relative cursor-context-menu select-text group ${
              isMe
                ? 'bg-[#2070A0] text-white rounded-tr-xs shadow-[0_2px_10px_rgba(32,112,160,0.25)]'
                : 'bg-white dark:bg-[#1E251C] text-[#22301E] dark:text-[#E2ECE0] rounded-tl-xs border border-slate-200 dark:border-slate-800'
            }`}
            title="Botão direito para: Responder, Encaminhar, Copiar, Editar, Excluir"
          >
            {/* Aviso de Mensagem Encaminhada */}
            {reply.forwarded && (
              <div
                className={`flex items-center gap-1 text-[10px] italic mb-1.5 ${
                  isMe ? 'text-white/80' : 'text-slate-500'
                }`}
              >
                <Forward className="w-3 h-3" />
                <span>Encaminhada</span>
              </div>
            )}

            {/* Quote de Mensagem Respondida */}
            {reply.reply_to_id && (
              <div
                className={`mb-2 p-2 rounded-lg text-[11px] border-l-4 ${
                  isMe
                    ? 'bg-black/20 border-white/80 text-white/95'
                    : 'bg-slate-100 dark:bg-slate-800 border-[#2070A0] text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="font-semibold text-[10px] opacity-90">
                  {reply.reply_to_author || 'Mensagem anterior'}
                </div>
                <div className="truncate italic line-clamp-1">{reply.reply_to_text || 'Anexo'}</div>
              </div>
            )}

            {/* Autor (quando não é do usuário atual) */}
            {!isMe && (
              <div className="text-[11px] font-bold text-[#2070A0] mb-1 flex items-center justify-between gap-2">
                <span>{reply.author_name}</span>
                {reply.origin === 'whatsapp' && (
                  <span className="text-[9px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full border border-emerald-200">
                    WhatsApp
                  </span>
                )}
              </div>
            )}

            {/* Player de Áudio ou Texto */}
            {isAudio ? (
              <div className="py-1">
                <AudioPlayer
                  src={
                    reply.audio_file
                      ? getWebdeskAttachmentUrl(reply, reply.audio_file)
                      : atts.length
                        ? getWebdeskAttachmentUrl(reply, atts[0])
                        : ''
                  }
                  duration={reply.audio_duration}
                  isMe={isMe}
                  authorName={reply.author_name}
                />
                {reply.message && reply.message !== 'Mensagem de áudio' && (
                  <div className="mt-1 text-xs opacity-90">{renderMessageContent()}</div>
                )}
              </div>
            ) : (
              renderMessageContent()
            )}

            {/* Anexos de Arquivo (Download na bolha) */}
            {!isAudio && atts.length > 0 && (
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
                          : 'bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                      }`}
                      title={`Baixar ${displayName}`}
                    >
                      {getAttachmentIcon(displayName)}
                      <span className="truncate flex-1 font-medium break-all">{displayName}</span>
                      <Download className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    </a>
                  )
                })}
              </div>
            )}

            {/* Mudança de Status do Chamado associada */}
            {reply.status_changed_to && (
              <div
                className={`mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-md inline-block ${
                  isMe
                    ? 'bg-black/15 text-white/90'
                    : 'bg-blue-50 dark:bg-blue-950/40 text-[#2070A0]'
                }`}
              >
                Status: {reply.status_changed_to}
              </div>
            )}

            {/* Rodapé: Hora + Indicador Enviada/Lida (Ticks WhatsApp) */}
            <div
              className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                isMe ? 'text-white/80' : 'text-slate-400'
              }`}
            >
              <span>{formatTime(reply.created)}</span>
              {isMe && <MessageStatusTicks status={reply.delivery_status || 'delivered'} />}
            </div>
          </div>
        </ContextMenuTrigger>

        {/* Menu de Contexto Completo Estilo WhatsApp */}
        <ContextMenuContent className="w-56 bg-white dark:bg-slate-900 border shadow-xl rounded-xl text-xs py-1.5 z-50">
          <ContextMenuItem
            onClick={() => onReplyQuote(reply)}
            className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium"
          >
            <Reply className="h-4 w-4 text-[#2070A0]" />
            <span>Responder</span>
          </ContextMenuItem>

          <ContextMenuItem
            onClick={() => onForward(reply)}
            className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium"
          >
            <Forward className="h-4 w-4 text-[#2070A0]" />
            <span>Encaminhar</span>
          </ContextMenuItem>

          <ContextMenuItem
            onClick={() => onCopy(reply)}
            className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium"
          >
            <Copy className="h-4 w-4 text-[#2070A0]" />
            <span>Copiar mensagem</span>
          </ContextMenuItem>

          {canEdit && !isAudio && (
            <ContextMenuItem
              onClick={() => onStartEdit(reply)}
              className="flex items-center gap-2.5 px-3 py-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-medium"
            >
              <Edit2 className="h-4 w-4 text-amber-600" />
              <span>Editar mensagem</span>
            </ContextMenuItem>
          )}

          {canDelete && (
            <>
              <ContextMenuSeparator className="my-1" />
              <ContextMenuItem
                onClick={() => onRequestDelete(reply)}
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
}
