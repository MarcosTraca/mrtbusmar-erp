import { CheckCircle2, MessageCircle, Phone, UserSearch } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

export interface WhatsAppSendChoiceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Número cadastrado no cliente/contato — quando vazio, a opção de cadastro fica desabilitada */
  registeredPhone: string
  /** Nome do cliente/contato para exibição (opcional) */
  clientName?: string
  /** Segue o fluxo direto atual com o número cadastrado */
  onUseRegisteredNumber: () => void
  /** Abre o seletor ESCOLHER DESTINATÁRIO */
  onChooseOtherNumber: () => void
}

/**
 * MODAL DE ESCOLHA DO DESTINO DO ENVIO POR WHATSAPP
 * -------------------------------------------------
 * Usado em PROPOSTA DE SERVIÇO e ORDEM DE SERVIÇO (formulário e listagem).
 * Pergunta se o envio será para o Nº DE CADASTRO ou para OUTRO NÚMERO:
 * - Nº DE CADASTRO (havendo número cadastrado): segue o fluxo direto atual.
 * - OUTRO NÚMERO: abre o seletor ESCOLHER DESTINATÁRIO (contatos de clientes e
 *   transportadoras) e o envio parte para o contato escolhido.
 * - Sem número cadastrado o chamador abre direto o seletor, sem este modal.
 */
export function WhatsAppSendChoiceModal({
  open,
  onOpenChange,
  registeredPhone,
  clientName,
  onUseRegisteredNumber,
  onChooseOtherNumber,
}: WhatsAppSendChoiceModalProps) {
  const displayPhone = registeredPhone || ''
  const displayLabel = clientName ? clientName.toUpperCase() : 'NÚMERO DE CADASTRO'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-md rounded-3xl border-[#DCE8D6] p-4 sm:p-6 shadow-2xl bg-white">
        <DialogHeader className="space-y-2">
          <DialogTitle className="font-serif italic text-xl text-[#2070A0] flex items-center gap-2 uppercase">
            <MessageCircle className="h-5 w-5 text-[#25D366]" />
            ENVIAR POR WHATSAPP
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6E7A68] leading-relaxed uppercase">
            PARA QUAL NÚMERO ESTE DOCUMENTO SERÁ ENVIADO?
          </DialogDescription>
          {displayPhone ? (
            <div className="rounded-xl bg-[#F1F7FB] border border-[#A5CBE3] p-2.5 text-xs text-[#2070A0]">
              <div className="flex items-center gap-1.5 font-bold">
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {displayLabel} — {displayPhone}
                </span>
              </div>
            </div>
          ) : null}
        </DialogHeader>

        <div className="grid grid-cols-1 gap-2.5 py-2">
          <Button
            type="button"
            variant="outline"
            disabled={!displayPhone}
            onClick={onUseRegisteredNumber}
            className="h-11 justify-start px-4 rounded-xl border-[#A5CBE3] hover:bg-[#EFF6FA] text-xs font-semibold text-[#2070A0] flex items-center gap-2.5 uppercase disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4 text-[#2070A0] shrink-0" />
            <span className="text-left">
              ENVIAR PARA O Nº DE CADASTRO
              {displayPhone ? (
                <span className="block text-[10px] font-mono opacity-80">{displayPhone}</span>
              ) : (
                <span className="block text-[10px] opacity-70">SEM NÚMERO CADASTRADO</span>
              )}
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onChooseOtherNumber}
            className="h-11 justify-start px-4 rounded-xl border-[#A5CBE3] hover:bg-[#EFF6FA] text-xs font-semibold text-[#2070A0] flex items-center gap-2.5 uppercase"
          >
            <UserSearch className="h-4 w-4 text-[#2070A0] shrink-0" />
            <span className="text-left">
              ENVIAR PARA OUTRO NÚMERO
              <span className="block text-[10px] opacity-70">
                ABRIR WHATSAPP WEB E COLAR NO CONTATO DESEJADO
              </span>
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
