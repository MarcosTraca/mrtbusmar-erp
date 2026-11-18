import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { MessageCircle, Mail, Copy, Check } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { openWhatsapp, openEmail, registrarEnvio } from '@/services/sendPosVenda'
import { filterRecipientOptions, type ClientRecipientOption } from '@/lib/clientRecipients'
import { ClientContactCombobox } from '@/components/ClientContactCombobox'

interface Props {
  open: boolean
  onClose: () => void
  /** destinatário sugerido (WhatsApp ou e-mail conforme canal) */
  destinatarioInicial: string
  assunto: string
  mensagem: string
  contexto: string
  /**
   * Contatos do cadastro do cliente (autopreenchimento 0.0.828): WhatsApp/e-mail
   * nascem com o contato do cadastro e, havendo MAIS DE UM contato no canal,
   * aparece lista suspensa filtrável (nome/departamento). Campos sempre editáveis.
   */
  clientRecipients?: ClientRecipientOption[]
}

/**
 * Modal de envio com revisão humana (nível 1): destinatário e mensagem editáveis,
 * WhatsApp abre direto no número e e-mail via cliente padrão. Assinatura só o nome.
 * Com clientRecipients, autopreenche o destinatário pelo cadastro e permite
 * escolher a pessoa (contato principal, Depto. Compras, Depto. Financeiro...).
 */
export function PosVendaSendModal({
  open,
  onClose,
  destinatarioInicial,
  assunto,
  mensagem,
  contexto,
  clientRecipients = [],
}: Props) {
  const { toast } = useToast()
  const { user } = useAuth()
  const isWhatsapp = contexto.startsWith('whatsapp:')
  const canal = isWhatsapp ? 'whatsapp' : 'email'
  const [destinatario, setDestinatario] = useState(destinatarioInicial)
  const [assuntoState, setAssunto] = useState(assunto)
  const [texto, setTexto] = useState(mensagem)
  const [enviado, setEnviado] = useState(false)

  // Contatos do cadastro do cliente para o canal ativo
  const contactOptions = useMemo(
    () =>
      clientRecipients.filter((o) =>
        canal === 'whatsapp' ? Boolean(o.whatsapp || o.phone) : Boolean(o.email),
      ),
    [clientRecipients, canal],
  )
  const autoDestino = useMemo(() => {
    if (destinatarioInicial.trim()) return destinatarioInicial
    if (contactOptions.length === 0) return ''
    const principal = contactOptions[contactOptions.length - 1]
    return canal === 'whatsapp'
      ? principal.whatsapp || principal.phone || ''
      : principal.email || ''
  }, [destinatarioInicial, contactOptions, canal])

  // Combobox de contatos (só com MAIS DE UM contato no canal)
  const [contactTerm, setContactTerm] = useState('')
  const [contactOpen, setContactOpen] = useState(false)
  const [selectedContact, setSelectedContact] = useState<ClientRecipientOption | null>(null)

  // Autopreenche ao abrir (ou quando o canal/contatos mudam) — campo segue editável
  useEffect(() => {
    if (!open) return
    setDestinatario(autoDestino)
    setAssunto(assunto)
    setTexto(mensagem)
    setContactTerm('')
    setContactOpen(false)
    setSelectedContact(contactOptions.length === 1 ? contactOptions[0] : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoDestino])

  /** Escolhe um contato da lista suspensa e preenche o destino. */
  const handlePickContact = (opt: ClientRecipientOption) => {
    setSelectedContact(opt)
    setDestinatario(canal === 'whatsapp' ? opt.whatsapp || opt.phone || '' : opt.email || '')
    setContactTerm('')
    setContactOpen(false)
  }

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
      openEmail(destinoFinal, assuntoState, texto)
    }
    setEnviado(true)
    registrarEnvio({
      canal,
      destinatario: destinoFinal,
      mensagem: texto,
      contexto: contexto.replace(/^\w+:/, ''),
      nomeUsuario: selectedContact ? `${selectedContact.name} / ${nome}` : nome,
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
            {contactOptions.length > 0 && (
              <ClientContactCombobox
                options={contactOptions}
                term={contactTerm}
                open={contactOpen}
                selected={selectedContact}
                channelLabel={isWhatsapp ? 'WhatsApp' : 'e-mail'}
                onTermChange={(v) => {
                  setContactTerm(v)
                  setContactOpen(true)
                }}
                onOpenChange={setContactOpen}
                onPick={handlePickContact}
              />
            )}
            {selectedContact && (
              <p className="text-[11px] text-[#2070A0] font-semibold uppercase">
                Enviando como: {selectedContact.name}
                {selectedContact.role ? ` — ${selectedContact.role}` : ''}
              </p>
            )}
          </div>
          {canal === 'email' && (
            <div className="space-y-1">
              <Label className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                Assunto
              </Label>
              <Input
                value={assuntoState}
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
