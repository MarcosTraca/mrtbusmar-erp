import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Monitor, Mail, Globe } from 'lucide-react'

export type EmailClientOption = 'desktop' | 'gmail' | 'outlook'

export const EMAIL_PREFERENCE_STORAGE_KEY = 'mrt_preferred_email_client'

export function getPreferredEmailClient(): EmailClientOption | null {
  if (typeof window === 'undefined') return null
  try {
    const val = localStorage.getItem(EMAIL_PREFERENCE_STORAGE_KEY)
    if (val === 'desktop' || val === 'gmail' || val === 'outlook') {
      return val
    }
  } catch {
    /* ignore */
  }
  return null
}

export function setPreferredEmailClient(client: EmailClientOption | null) {
  if (typeof window === 'undefined') return
  try {
    if (!client) {
      localStorage.removeItem(EMAIL_PREFERENCE_STORAGE_KEY)
    } else {
      localStorage.setItem(EMAIL_PREFERENCE_STORAGE_KEY, client)
    }
  } catch {
    /* ignore */
  }
}

export function openEmailComposer(
  clientType: EmailClientOption,
  recipient: string,
  subject: string,
  body: string,
) {
  const encTo = encodeURIComponent(recipient || '')
  const encSub = encodeURIComponent(subject || '')
  const encBody = encodeURIComponent(body || '')

  if (clientType === 'gmail') {
    // Gmail web composer
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encTo}&su=${encSub}&body=${encBody}`
    window.open(gmailUrl, '_blank', 'noopener,noreferrer')
  } else if (clientType === 'outlook') {
    // Outlook / Hotmail web composer
    const outlookUrl = `https://outlook.live.com/mail/0/deeplink/compose?to=${encTo}&subject=${encSub}&body=${encBody}`
    window.open(outlookUrl, '_blank', 'noopener,noreferrer')
  } else {
    // 'desktop' -> mailto: aciona o cliente padrão do sistema (Outlook, Thunderbird, Apple Mail, etc.)
    const mailtoUrl = `mailto:${encTo}?subject=${encSub}&body=${encBody}`
    window.location.href = mailtoUrl
  }
}

interface EmailClientChoiceModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (option: EmailClientOption, remember: boolean) => void
  currentPreference?: EmailClientOption | null
}

export const EmailClientChoiceModal: React.FC<EmailClientChoiceModalProps> = ({
  open,
  onOpenChange,
  onSelect,
  currentPreference = null,
}) => {
  const [selectedOption, setSelectedOption] = useState<EmailClientOption>(
    currentPreference || 'desktop',
  )
  const [rememberChoice, setRememberChoice] = useState(false)

  const handleConfirm = () => {
    onSelect(selectedOption, rememberChoice)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md p-6 bg-white shadow-2xl">
        <DialogHeader className="space-y-2 text-left">
          <div className="flex items-center gap-2.5 text-[#245D9E]">
            <div className="p-2.5 rounded-2xl bg-[#EFF5FC] border border-[#BFD9F5] shrink-0">
              <Mail className="h-5 w-5 text-[#245D9E]" />
            </div>
            <div>
              <DialogTitle className="font-serif italic text-xl text-[#22301E]">
                Como deseja abrir o e-mail?
              </DialogTitle>
              <p className="text-[11px] font-mono font-bold text-[#6E7A68]">
                Selecione o programa ou serviço de e-mail
              </p>
            </div>
          </div>
          <DialogDescription className="text-xs text-[#556350] leading-relaxed pt-1">
            Escolha por onde prefere redigir a mensagem com os dados e links dos anexos da proposta:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 py-3">
          {/* Opção 1: Cliente padrão do computador */}
          <button
            type="button"
            onClick={() => setSelectedOption('desktop')}
            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3.5 ${
              selectedOption === 'desktop'
                ? 'bg-[#F4F9F2] border-[#5B8C51] ring-2 ring-[#5B8C51]/20 shadow-xs'
                : 'bg-white border-[#DCE8D6] hover:bg-[#F8FAF7]'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                selectedOption === 'desktop'
                  ? 'bg-[#E8F5E9] text-[#2E7D32]'
                  : 'bg-[#F0F4EF] text-[#6E7A68]'
              }`}
            >
              <Monitor className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#22301E]">
                  Cliente de e-mail padrão do computador
                </span>
                <span className="text-[10px] font-semibold text-[#5B8C51] bg-[#E8F5E9] px-2 py-0.5 rounded-full">
                  Padrão
                </span>
              </div>
              <p className="text-[11px] text-[#6E7A68] leading-tight">
                Abre o aplicativo configurado no seu sistema operacional (Outlook, Thunderbird, Mail
                do Windows/Mac via mailto:).
              </p>
            </div>
          </button>

          {/* Opção 2: Gmail no navegador */}
          <button
            type="button"
            onClick={() => setSelectedOption('gmail')}
            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3.5 ${
              selectedOption === 'gmail'
                ? 'bg-[#EFF5FC] border-[#245D9E] ring-2 ring-[#245D9E]/20 shadow-xs'
                : 'bg-white border-[#DCE8D6] hover:bg-[#F8FAF7]'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                selectedOption === 'gmail'
                  ? 'bg-[#DCEBFB] text-[#245D9E]'
                  : 'bg-[#F0F4EF] text-[#6E7A68]'
              }`}
            >
              <Globe className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-[#22301E]">Gmail no navegador</span>
              <p className="text-[11px] text-[#6E7A68] leading-tight">
                Abre uma nova aba direto na tela de redação do Google Workspace / Gmail Web.
              </p>
            </div>
          </button>

          {/* Opção 3: Outlook/Hotmail na web */}
          <button
            type="button"
            onClick={() => setSelectedOption('outlook')}
            className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3.5 ${
              selectedOption === 'outlook'
                ? 'bg-[#EFF5FC] border-[#245D9E] ring-2 ring-[#245D9E]/20 shadow-xs'
                : 'bg-white border-[#DCE8D6] hover:bg-[#F8FAF7]'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                selectedOption === 'outlook'
                  ? 'bg-[#DCEBFB] text-[#245D9E]'
                  : 'bg-[#F0F4EF] text-[#6E7A68]'
              }`}
            >
              <Mail className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-[#22301E]">Outlook / Hotmail na web</span>
              <p className="text-[11px] text-[#6E7A68] leading-tight">
                Abre uma nova aba direto na tela de composição do Outlook Online / Microsoft 365.
              </p>
            </div>
          </button>

          {/* Checkbox: Lembrar minha escolha */}
          <div className="pt-2 flex items-center space-x-2 px-1">
            <Checkbox
              id="remember_email_choice"
              checked={rememberChoice}
              onCheckedChange={(checked) => setRememberChoice(Boolean(checked))}
              className="data-[state=checked]:bg-[#5B8C51] data-[state=checked]:border-[#5B8C51]"
            />
            <label
              htmlFor="remember_email_choice"
              className="text-xs font-medium text-[#556350] cursor-pointer select-none leading-none"
            >
              Lembrar minha escolha e não perguntar novamente
            </label>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0 mt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-[#DCE8D6] text-xs h-10 px-4 text-[#6E7A68] hover:text-[#22301E]"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            className="rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold h-10 px-5 shadow-sm"
          >
            Continuar para o E-mail
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
