import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { MessageCircle, Mail, Copy, Check } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { openWhatsapp, openEmail, registrarEnvio } from '@/services/sendPosVenda'

interface Props {
  open: boolean
  onClose: () => void
  /** destinatário sugerido (WhatsApp ou e-mail conforme canal) */
  destinatarioInicial: string
  assunto: string
  mensagem: string
  contexto: string
}

/**
 * Modal de envio com revisão humana (nível 1): destinatário e mensagem editáveis,
 * WhatsApp abre direto no número e e-mail via cliente padrão. Assinatura só o nome.
 */
export function PosVendaSendModal({
  open,
  onClose,
  destinatarioInicial,
  assunto,
  mensagem,
  contexto,
}: Props) {
  const { toast } = useToast()
  const { user } = useAuth()
  const isWhatsapp = contexto.startsWith('whatsapp:')
  const canal = isWhatsapp ? 'whatsapp' : 'email'
  const [destinatario, setDestinatario] = useState(destinatarioInicial)
  const [assuntoState, setAssunto] = useState(assunto)
  const [texto, setTexto] = useState(mensagem)
  const [enviado, setEnviado] = useState(false)

  const nome = formatDisplayName(user)

  const handleSend = () => {
    const destinoFinal = destinatario.trim()
    if (!destinoFinal) {
      toast({ title: 'Informe o destinatário', variant: 'destructive' })
      return
    }
    if (canal === 'whatsapp') {
      openWhatsapp(destinoFinal, texto)
    } else {
      openEmail(destinoFinal, assunto, texto)
    }
    setEnviado(true)
    registrarEnvio({
      canal,
      destinatario: destinoFinal,
      mensagem: texto,
      contexto: contexto.replace(/^\w+:/, ''),
      nomeUsuario: nome,
    })
    toast({
      title: 'Envio acionado',
      description:
        'Mensagem entregue ao aplicativo de ' +
        (canal === 'whatsapp' ? 'WhatsApp' : 'e-mail') +
        '.',
    })
    onClose()
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setEnviado(true)
      toast({ title: 'Mensagem copiada' })
    } catch {
      toast({ title: 'Não foi possível copiar', variant: 'destructive' })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-w-xl bg-white dark:bg-[#111A24] border-[#D6E3EE] dark:border-[#203144]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1B2A38] dark:text-[#E1EAF2] uppercase text-sm">
            {isWhatsapp ? (
              <MessageCircle className="h-4 w-4 text-[#2070A0]" />
            ) : (
              <Mail className="h-4 w-4 text-[#2070A0]" />
            )}
            {isWhatsapp ? 'ENVIAR POR WHATSAPP' : 'ENVIAR POR E-MAIL'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
              {isWhatsapp ? 'Número do WhatsApp (editável)' : 'E-mail (editável)'}
            </Label>
            <Input
              value={destinatario}
              onChange={(e) => setDestinatario(e.target.value)}
              placeholder={isWhatsapp ? '(00) 00000-0000' : 'cliente@empresa.com'}
              className="bg-white dark:bg-[#0D141D] border-[#D6E3EE] dark:border-[#203144]"
            />
          </div>
          {canal === 'email' && (
            <div className="space-y-1">
              <Label className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                Assunto
              </Label>
              <Input
                value={assunto}
                onChange={(e) => setAssunto(e.target.value)}
                className="bg-white dark:bg-[#0D141D] border-[#D6E3EE] dark:border-[#203144]"
              />
            </div>
          )}
          <div className="space-y-1">
            <Label className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
              Mensagem (editável — assinatura: {nome || '—'})
            </Label>
            <Textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={12}
              className="bg-white dark:bg-[#0D141D] border-[#D6E3EE] dark:border-[#203144] text-sm"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="gap-1.5"
            >
              {enviado ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              COPIAR
            </Button>
            <Button
              type="button"
              onClick={handleSend}
              className="gap-1.5 bg-[#2070A0] hover:bg-[#1B5E86] text-white"
            >
              {isWhatsapp ? (
                <MessageCircle className="h-3.5 w-3.5" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              ENVIAR
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
