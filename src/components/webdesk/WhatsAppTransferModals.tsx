import React, { useState } from 'react'
import { Check, CheckCheck, Clock } from 'lucide-react'
import type { DeliveryStatus } from '@/services/webdesk'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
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
import { convertWhatsAppMessageToTicket, sendToWhatsApp } from '@/services/webdeskWhatsApp'
import type { WebdeskTicketModel, WebdeskReplyModel } from '@/services/webdesk'

interface MessageStatusTicksProps {
  status?: DeliveryStatus
  className?: string
}

export const MessageStatusTicks: React.FC<MessageStatusTicksProps> = ({
  status,
  className = '',
}) => {
  if (!status || status === 'sending') {
    return (
      <span title="Enviando...">
        <Clock className={`w-3 h-3 text-white/70 animate-pulse ${className}`} />
      </span>
    )
  }
  if (status === 'sent') {
    return (
      <span title="Enviada ao servidor">
        <Check className={`w-3.5 h-3.5 text-white/70 ${className}`} />
      </span>
    )
  }
  if (status === 'delivered') {
    return (
      <span title="Entregue">
        <CheckCheck className={`w-3.5 h-3.5 text-white/80 ${className}`} />
      </span>
    )
  }
  if (status === 'read') {
    return (
      <span title="Lida">
        <CheckCheck className={`w-3.5 h-3.5 text-sky-200 fill-sky-200/20 ${className}`} />
      </span>
    )
  }
  return <CheckCheck className={`w-3.5 h-3.5 text-white/80 ${className}`} />
}

interface ForwardModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tickets: WebdeskTicketModel[]
  currentTicketId?: string
  replyToForward: WebdeskReplyModel | null
  onConfirmForward: (targetTicketId: string) => Promise<void>
}

export const ForwardModal: React.FC<ForwardModalProps> = ({
  open,
  onOpenChange,
  tickets,
  currentTicketId,
  replyToForward,
  onConfirmForward,
}) => {
  const [selectedTicketId, setSelectedTicketId] = useState<string>('')
  const [loading, setLoading] = useState(false)

  const otherTickets = tickets.filter((t) => t.id !== currentTicketId)

  const handleForward = async () => {
    if (!selectedTicketId) return
    setLoading(true)
    try {
      await onConfirmForward(selectedTicketId)
      onOpenChange(false)
      setSelectedTicketId('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold text-[#2070A0]">
            Encaminhar mensagem
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {replyToForward && (
            <div className="p-3 bg-slate-50 border-l-4 border-[#2070A0] rounded text-xs text-slate-700 italic">
              <span className="font-semibold text-[#2070A0] block not-italic">
                {replyToForward.author_name}:
              </span>
              {replyToForward.message || '(anexo)'}
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-xs uppercase text-slate-600 font-semibold">
              Selecione o atendimento de destino:
            </Label>
            <Select value={selectedTicketId} onValueChange={setSelectedTicketId}>
              <SelectTrigger className="w-full text-xs">
                <SelectValue placeholder="Escolha a conversa..." />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {otherTickets.map((t) => (
                  <SelectItem key={t.id} value={t.id} className="text-xs">
                    {t.ticket_number} - {t.title.slice(0, 45)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleForward}
            disabled={!selectedTicketId || loading}
            className="bg-[#2070A0] hover:bg-[#1a5b82] text-white"
          >
            {loading ? 'Encaminhando...' : 'Encaminhar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface WhatsAppTransferModalsProps {
  importOpen: boolean
  onImportOpenChange: (open: boolean) => void
  onImportSuccess: (ticket: WebdeskTicketModel) => void

  sendOpen: boolean
  onSendOpenChange: (open: boolean) => void
  activeTicket: WebdeskTicketModel | null
  chatReplies: WebdeskReplyModel[]
  singleReplyToSend?: WebdeskReplyModel | null
}

export const WhatsAppTransferModals: React.FC<WhatsAppTransferModalsProps> = ({
  importOpen,
  onImportOpenChange,
  onImportSuccess,
  sendOpen,
  onSendOpenChange,
  activeTicket,
  chatReplies,
  singleReplyToSend,
}) => {
  // Estado para importar mensagem recebida do WhatsApp
  const [waName, setWaName] = useState('')
  const [waPhone, setWaPhone] = useState('')
  const [waMessage, setWaMessage] = useState('')
  const [importing, setImporting] = useState(false)

  // Estado para enviar conversa para WhatsApp
  const defaultPhone =
    activeTicket?.whatsapp_contact_phone ||
    (activeTicket?.expand?.target_collaborator as any)?.whatsapp ||
    (activeTicket?.expand?.target_collaborator as any)?.phone ||
    ''
  const [sendPhone, setSendPhone] = useState(defaultPhone)

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!waPhone.trim() || !waMessage.trim()) return
    setImporting(true)
    try {
      const { ticket } = await convertWhatsAppMessageToTicket({
        senderName: waName || 'Contato WhatsApp',
        senderPhone: waPhone,
        message: waMessage,
      })
      onImportOpenChange(false)
      setWaName('')
      setWaPhone('')
      setWaMessage('')
      onImportSuccess(ticket)
    } finally {
      setImporting(false)
    }
  }

  const handleSendToWhatsApp = () => {
    if (!activeTicket || !sendPhone.trim()) return
    sendToWhatsApp(sendPhone, activeTicket, chatReplies, singleReplyToSend || undefined)
    onSendOpenChange(false)
  }

  return (
    <>
      {/* Modal 1: Mensagem recebida do WhatsApp vira atendimento */}
      <Dialog open={importOpen} onOpenChange={onImportOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-[#2070A0] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              WhatsApp → Webdesk (Novo Atendimento)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleImportSubmit} className="space-y-3 py-2 text-xs">
            <p className="text-muted-foreground leading-relaxed">
              Transfira uma mensagem recebida de um cliente ou colaborador no WhatsApp diretamente
              para um atendimento rastreado no Webdesk.
            </p>

            <div className="space-y-1">
              <Label className="uppercase font-semibold text-slate-600">Nome do Contato:</Label>
              <Input
                placeholder="Ex: João da Silva (Viação Modelo)"
                value={waName}
                onChange={(e) => setWaName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="uppercase font-semibold text-slate-600">
                Número do WhatsApp (DDD + Número): *
              </Label>
              <Input
                placeholder="Ex: 11987654321"
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                required
                className="h-8 text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <Label className="uppercase font-semibold text-slate-600">
                Mensagem recebida no WhatsApp: *
              </Label>
              <Textarea
                placeholder="Cole ou digite aqui a mensagem do WhatsApp..."
                rows={4}
                value={waMessage}
                onChange={(e) => setWaMessage(e.target.value)}
                required
                className="text-xs resize-none"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onImportOpenChange(false)}
                disabled={importing}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={importing || !waPhone || !waMessage}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {importing ? 'Gerando Atendimento...' : 'Criar Atendimento Webdesk'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Conversa do Webdesk sai para o WhatsApp */}
      <Dialog open={sendOpen} onOpenChange={onSendOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold text-emerald-700 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Webdesk → WhatsApp (Enviar pelo nº cadastrado)
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <p className="text-muted-foreground leading-relaxed">
              {singleReplyToSend
                ? 'Esta mensagem específica será transferida e aberta diretamente no WhatsApp do contato.'
                : 'O resumo formatado deste atendimento será aberto no WhatsApp para envio imediato pelo número cadastrado.'}
            </p>

            <div className="space-y-1">
              <Label className="uppercase font-semibold text-slate-600">
                Número do WhatsApp do Destinatário: *
              </Label>
              <Input
                placeholder="Ex: 11987654321"
                value={sendPhone}
                onChange={(e) => setSendPhone(e.target.value)}
                className="h-8 text-xs font-mono"
              />
            </div>

            <div className="p-2.5 bg-slate-50 border rounded text-[11px] text-slate-600 max-h-32 overflow-y-auto">
              <span className="font-semibold text-slate-700 block mb-1">Prévia do envio:</span>
              {singleReplyToSend ? (
                <span>
                  <strong>{singleReplyToSend.author_name}:</strong>{' '}
                  {singleReplyToSend.message || '(anexo)'}
                </span>
              ) : (
                <span>
                  Atendimento {activeTicket?.ticket_number}: {activeTicket?.title} (
                  {chatReplies.length} mensagens)
                </span>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onSendOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSendToWhatsApp}
                disabled={!sendPhone.trim()}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Abrir e Enviar no WhatsApp
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
