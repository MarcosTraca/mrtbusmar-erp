import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MessageCircle, Mail, Send, PencilLine } from 'lucide-react'
import {
  normalizeWaNumber,
  isValidWaNumber,
  isValidRecipientEmail,
  formatWaDisplay,
} from '@/lib/recipientUtils'

export type SendChannel = 'whatsapp' | 'email'

interface SendRecipientModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Título do modal (ex.: ENVIAR PROPOSTA / ENVIAR ORDEM DE SERVIÇO) */
  title: string
  /** Descrição curta exibida abaixo do título */
  description?: string
  /** Número de WhatsApp pré-preenchido a partir do cadastro (o campo continua digitável) */
  defaultPhone?: string
  /** E-mail pré-preenchido a partir do cadastro (o campo continua digitável) */
  defaultEmail?: string
  /** Pré-visualização da mensagem que será enviada (opcional) */
  messagePreview?: string
  /** Rótulo do canal WhatsApp (ex.: WHATSAPP) */
  whatsappLabel?: string
  /** Rótulo do canal E-mail */
  emailLabel?: string
  /** Chamado ao confirmar o envio — recebe o canal e o destinatário já validado */
  onSend: (channel: SendChannel, recipient: string) => void
}

/**
 * MODAL DE ENVIO RÁPIDO COM DESTINATÁRIO LIVRE (padrão dos modais de envio do sistema).
 * Usado pelo botão ENVIAR ao lado de HISTÓRICO na proposta e na OS.
 * Regra: o destinatário é sempre EDITÁVEL — o cadastro só pré-preenche o campo.
 */
export const SendRecipientModal: React.FC<SendRecipientModalProps> = ({
  open,
  onOpenChange,
  title,
  description,
  defaultPhone = '',
  defaultEmail = '',
  messagePreview,
  whatsappLabel = 'WHATSAPP',
  emailLabel = 'E-MAIL',
  onSend,
}) => {
  const [channel, setChannel] = useState<SendChannel>('whatsapp')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)

  // Pré-preenche (cadastro só sugere — o usuário pode digitar qualquer outro destinatário)
  useEffect(() => {
    if (open) {
      setChannel('whatsapp')
      setPhone(defaultPhone ? formatWaDisplay(defaultPhone) : '')
      setEmail(defaultEmail)
      setTouched(false)
    }
  }, [open, defaultPhone, defaultEmail])

  const normalizedPhone = normalizeWaNumber(phone)
  const isPhoneValid = !phone.trim() || isValidWaNumber(phone)
  const isEmailValid = !email.trim() || isValidRecipientEmail(email)

  const canConfirm =
    channel === 'whatsapp'
      ? Boolean(normalizedPhone) && isPhoneValid
      : Boolean(email.trim()) && isEmailValid

  const handleConfirm = () => {
    if (!canConfirm) {
      setTouched(true)
      return
    }
    onSend(channel, channel === 'whatsapp' ? normalizedPhone : email.trim())
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-0 bg-white shadow-2xl overflow-hidden">
        {/* Cabeçalho azul padrão do sistema */}
        <DialogHeader className="bg-[#2070A0] px-5 py-4 space-y-1 text-left relative">
          <DialogTitle className="font-serif italic font-bold text-lg text-white uppercase flex items-center gap-2">
            <Send className="h-5 w-5 text-white" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-[11px] text-white/90 uppercase font-mono">
            {description || 'ESCOLHA O CANAL E O DESTINATÁRIO DO ENVIO'}
          </DialogDescription>
        </DialogHeader>

        <div className="px-5 py-4 space-y-4">
          {/* Canal de envio */}
          <div className="space-y-1.5">
            <Label className="text-[10px] font-bold text-[#6E7A68] uppercase">CANAL DE ENVIO</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setChannel('whatsapp')}
                className={`h-10 rounded-xl text-xs font-bold uppercase border ${
                  channel === 'whatsapp'
                    ? 'bg-[#2070A0] text-white border-[#2070A0] hover:bg-[#1B5E86]'
                    : 'bg-white text-[#22301E] border-[#DCE8D6] hover:bg-[#F8FAF7]'
                }`}
              >
                <MessageCircle className="h-4 w-4 mr-1.5" /> {whatsappLabel}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setChannel('email')}
                className={`h-10 rounded-xl text-xs font-bold uppercase border ${
                  channel === 'email'
                    ? 'bg-[#2070A0] text-white border-[#2070A0] hover:bg-[#1B5E86]'
                    : 'bg-white text-[#22301E] border-[#DCE8D6] hover:bg-[#F8FAF7]'
                }`}
              >
                <Mail className="h-4 w-4 mr-1.5" /> {emailLabel}
              </Button>
            </div>
          </div>

          {/* Destinatário livre: WhatsApp */}
          {channel === 'whatsapp' && (
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold text-[#6E7A68] uppercase flex items-center gap-1.5">
                <PencilLine className="h-3 w-3" />
                NÚMERO DE WHATSAPP (EDITÁVEL)
              </Label>
              <Input
                value={phone}
                onChange={(e) => {
                  setTouched(true)
                  setPhone(formatWaDisplay(e.target.value))
                }}
                placeholder="(21) 97993-0116 OU +55 21 97993-0116"
                className="h-9 rounded-xl border-[#DCE8D6] text-xs"
              />
              {touched && phone.trim() && !isPhoneValid && (
                <p className="text-[10px] text-red-600 font-semibold uppercase">
                  NÚMERO INVÁLIDO: INFORME DDD + NÚMERO (DDI 55 OPCIONAL)
                </p>
              )}
              {defaultPhone && (
                <p className="text-[10px] text-[#5A6D80] uppercase">
                  NÚMERO DO CADASTRO: {formatWaDisplay(defaultPhone)} — PODE DIGITAR OUTRO ACIMA
                </p>
              )}
            </div>
          )}

          {/* Destinatário livre: E-mail */}
          {channel === 'email' && (
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold text-[#6E7A68] uppercase flex items-center gap-1.5">
                <PencilLine className="h-3 w-3" />
                E-MAIL DO DESTINATÁRIO (EDITÁVEL)
              </Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => {
                  setTouched(true)
                  setEmail(e.target.value)
                }}
                placeholder="financeiro@empresa.com.br"
                className="h-9 rounded-xl border-[#DCE8D6] text-xs"
              />
              {touched && email.trim() && !isEmailValid && (
                <p className="text-[10px] text-red-600 font-semibold uppercase">E-MAIL INVÁLIDO</p>
              )}
              {defaultEmail && (
                <p className="text-[10px] text-[#5A6D80] uppercase">
                  E-MAIL DO CADASTRO: {defaultEmail} — PODE DIGITAR OUTRO ACIMA
                </p>
              )}
            </div>
          )}

          {/* Pré-visualização da mensagem */}
          {messagePreview && (
            <div className="space-y-1.5">
              <Label className="text-[10px] font-bold text-[#6E7A68] uppercase">
                PRÉ-VISUALIZAÇÃO DA MENSAGEM
              </Label>
              <pre className="p-3 rounded-xl bg-[#F2F7FA] border border-[#DCE8D6] text-[10px] whitespace-pre-wrap text-[#22301E] font-mono max-h-40 overflow-y-auto">
                {messagePreview}
              </pre>
            </div>
          )}
        </div>

        <DialogFooter className="px-5 pb-5 pt-1 gap-2 sm:gap-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 rounded-xl border-[#DCE8D6] text-xs uppercase text-[#6E7A68]"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!canConfirm}
            className="h-10 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-bold uppercase flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {channel === 'whatsapp' ? 'ENVIAR POR WHATSAPP' : 'ENVIAR POR E-MAIL'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default SendRecipientModal
