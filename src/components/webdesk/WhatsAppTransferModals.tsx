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
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
