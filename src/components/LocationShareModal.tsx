import React, { useEffect, useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Navigation, Map, MessageCircle, Mail, MapPin, X, PencilLine, Send } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  normalizeWaNumber,
  isValidWaNumber,
  formatWaDisplay,
  isValidRecipientEmail,
} from '@/lib/recipientUtils'
import {
  collectClientRecipients,
  getCadastroWhatsApp,
  getCadastroEmail,
  type ClientRecipientOption,
} from '@/lib/clientRecipients'
import { ClientContactCombobox } from '@/components/ClientContactCombobox'
import { openEmailComposer } from '@/components/EmailClientChoiceModal'
import { buildLocationExtrasMessage } from '@/lib/sendPayloads'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'
import type { ProductionUnitModel } from '@/services/production'
import { type ClientModel } from '@/services/clients'

export type MapsAppOption = 'waze' | 'google_maps'
export type ShareChannel = 'whatsapp' | 'email'

/** Monta o endereço completo da unidade a partir dos campos existentes. */
export function buildUnitFullAddress(endereco?: string, cidade?: string, uf?: string): string {
  return [endereco, cidade, uf]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(', ')
}

export function buildMapsUrl(app: MapsAppOption, address: string): string {
  const q = encodeURIComponent(address)
  if (app === 'waze') {
    return `https://waze.com/ul?q=${q}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${q}`
}

interface LocationShareModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unitName: string
  fullAddress: string
  /**
   * Cliente do cadastro (autopreenchimento 0.0.828): o destino nasce com o
   * contato do cadastro; com MAIS DE UM contato no canal aparece lista suspensa
   * filtrável (nome/departamento). Campo sempre editável (0.0.860: WhatsApp × E-mail).
   */
  client?: ClientModel | null
}

/**
 * Modal de escolha do app de navegação (WAZE × GOOGLE MAPS) para abrir a
 * localização da unidade em nova aba, com opção de compartilhamento no padrão
 * dos dados bancários: canal WHATSAPP/E-MAIL, contato do cadastro via combobox
 * ou número/e-mail digitado avulso (0.0.860).
 */
export const LocationShareModal: React.FC<LocationShareModalProps> = ({
  open,
  onOpenChange,
  unitName,
  fullAddress,
  client = null,
}) => {
  // CANAL de envio (padrão dados bancários) e destinos EDITÁVEIS
  const [channel, setChannel] = useState<ShareChannel>('whatsapp')
  const [waPhone, setWaPhone] = useState('')
  const [waPhoneTouched, setWaPhoneTouched] = useState(false)
  const [emailDest, setEmailDest] = useState('')
  const [emailTouched, setEmailTouched] = useState(false)
  // APP ESCOLHIDO (usado no compartilhamento pelo rodapé)
  const [chosenApp, setChosenApp] = useState<MapsAppOption>('google_maps')
  const hasWaDestination = Boolean(normalizeWaNumber(waPhone))
  const hasEmailDestination = isValidRecipientEmail(emailDest.trim())
  const hasDestination = channel === 'whatsapp' ? hasWaDestination : hasEmailDestination

  // ===== Lista suspensa de contatos do cliente (autopreenchimento por nome/departamento) =====
  const contactOptions = useMemo(() => {
    if (!client) return []
    const all = collectClientRecipients(client)
    return channel === 'whatsapp'
      ? all.filter((o) => Boolean(o.whatsapp || o.phone))
      : all.filter((o) => Boolean(o.email))
  }, [client, channel])
  const [contactTerm, setContactTerm] = useState('')
  const [contactOpen, setContactOpen] = useState(false)
  const [selectedContact, setSelectedContact] = useState<ClientRecipientOption | null>(null)

  // Autopreenchimento do canal: um único contato no cadastro → traz direto (sem lista);
  // nenhum → campo vazio editável (mesmo comportamento do modal de bancos)
  useEffect(() => {
    if (!open) return
    if (channel === 'whatsapp') {
      const wa = getCadastroWhatsApp(client)
      setWaPhoneTouched(true)
      setWaPhone(wa ? formatWaDisplay(wa) : '')
    } else {
      const em = getCadastroEmail(client)
      setEmailTouched(true)
      setEmailDest(em)
    }
    setContactTerm('')
    setContactOpen(false)
    setSelectedContact(contactOptions.length === 1 ? contactOptions[0] : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client?.id, channel])

  /** Escolhe um contato da lista suspensa e preenche o destino. */
  const handlePickContact = (opt: ClientRecipientOption) => {
    setSelectedContact(opt)
    if (channel === 'whatsapp') {
      setWaPhoneTouched(true)
      setWaPhone(formatWaDisplay(opt.whatsapp || opt.phone || ''))
    } else {
      setEmailTouched(true)
      setEmailDest(opt.email || '')
    }
    setContactTerm('')
    setContactOpen(false)
  }

  const openInNewTab = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  const handleSelectApp = (app: MapsAppOption) => {
    openInNewTab(buildMapsUrl(app, fullAddress))
    onOpenChange(false)
  }

  /** Unidade mínima para reaproveitar a mensagem padrão (buildLocationExtrasMessage). */
  const unitForMessage = {
    nome: unitName,
    tipo: unitName,
    endereco: fullAddress,
    cidade: '',
    uf: '',
  } as unknown as ProductionUnitModel

  const buildShareMessage = (stripAsterisks: boolean): string => {
    const raw = buildLocationExtrasMessage(
      unitForMessage,
      client,
      'Equipe MRT Busmar',
      selectedContact?.name || '',
    )
    return stripAsterisks ? raw.replace(/\*/g, '') : raw
  }

  const handleShareWhatsApp = (app: MapsAppOption) => {
    // O link compartilhado respeita o APP ESCOLHIDO (Waze abre Waze, Maps abre Maps)
    const mapsUrl = buildMapsUrl(app, fullAddress)
    const text = sanitizeWhatsAppBody(`${buildShareMessage(false)}\n\nAbrir no app: ${mapsUrl}`)
    const digits = normalizeWaNumber(waPhone)
    openInNewTab(
      digits
        ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`,
    )
    onOpenChange(false)
  }

  const handleShareEmail = (app: MapsAppOption) => {
    const email = emailDest.trim()
    if (!isValidRecipientEmail(email)) return
    const mapsUrl = buildMapsUrl(app, fullAddress)
    openEmailComposer(
      'desktop',
      email,
      `Localização MRT Busmar — ${unitName}`,
      `${buildShareMessage(true)}\n\nAbrir no app: ${mapsUrl}`,
    )
    onOpenChange(false)
  }

  // Ação do cartão do app: com destino preenchido → compartilha pelo canal escolhido
  // com o link do app escolhido; sem destino → abre o app escolhido em nova aba
  const handleAppAction = (app: MapsAppOption) => {
    setChosenApp(app)
    if (hasDestination) {
      if (channel === 'whatsapp') handleShareWhatsApp(app)
      else handleShareEmail(app)
    } else {
      handleSelectApp(app)
    }
  }

  // Botão do rodapé: compartilha com o link do app ESCOLHIDO (default: Google Maps)
  const handleFooterShare = () => {
    if (channel === 'whatsapp') handleShareWhatsApp(chosenApp)
    else handleShareEmail(chosenApp)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-[#DCE8D6] sm:max-w-md p-0 bg-white shadow-2xl overflow-hidden">
        {/* Cabeçalho azul padrão do sistema */}
        <DialogHeader className="bg-[#2070A0] px-5 py-4 space-y-1 text-left relative">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute top-3 right-3 h-8 w-8 rounded-xl bg-transparent border border-white text-white flex items-center justify-center hover:bg-[rgba(255,255,255,0.12)]"
            title="FECHAR"
            aria-label="FECHAR"
          >
            <X className="h-4 w-4" />
          </button>
          <DialogTitle className="font-serif italic font-bold text-lg text-white uppercase flex items-center gap-2">
            <MapPin className="h-5 w-5 text-white" />
            COMPARTILHAR LOCALIZAÇÃO
          </DialogTitle>
          <DialogDescription className="text-[11px] text-white/90 uppercase font-mono">
            {unitName} — ESCOLHA POR QUAL APP ABRIR
          </DialogDescription>
        </DialogHeader>

        <div className="px-5 py-4 space-y-2.5">
          {/* Endereço que será aberto */}
          <div className="p-3 rounded-xl bg-[#EDF4E9] border border-[#C5DEC0] text-[11px] uppercase text-[#2D5A27] flex items-start gap-2">
            <MapPin className="h-4 w-4 text-[#3F6B37] shrink-0 mt-0.5" />
            <span className="font-semibold leading-snug">{fullAddress}</span>
          </div>

          {/* Canal de envio (padrão dados bancários): WHATSAPP × E-MAIL */}
          <div className="space-y-1">
            <Label className="text-[10px] font-bold text-[#6E7A68] uppercase flex items-center gap-1.5">
              <Send className="h-3 w-3" />
              CANAL DE ENVIO
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setChannel('whatsapp')}
                className={`h-9 rounded-xl text-xs font-bold uppercase border ${
                  channel === 'whatsapp'
                    ? 'bg-[#2070A0] text-white border-[#2070A0] hover:bg-[#1B5E86]'
                    : 'bg-white text-[#22301E] border-[#DCE8D6]'
                }`}
              >
                <MessageCircle className="h-4 w-4 mr-1.5" /> WHATSAPP
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setChannel('email')}
                className={`h-9 rounded-xl text-xs font-bold uppercase border ${
                  channel === 'email'
                    ? 'bg-[#2070A0] text-white border-[#2070A0] hover:bg-[#1B5E86]'
                    : 'bg-white text-[#22301E] border-[#DCE8D6]'
                }`}
              >
                <Mail className="h-4 w-4 mr-1.5" /> E-MAIL
              </Button>
            </div>
          </div>

          {/* Destino editável: número de WhatsApp ou e-mail avulso */}
          {channel === 'whatsapp' ? (
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-[#6E7A68] uppercase flex items-center gap-1.5">
                <PencilLine className="h-3 w-3" />
                WHATSAPP DE DESTINO (OPCIONAL — DIGITE PARA ESCOLHER A QUEM ENVIAR)
              </label>
              <Input
                value={waPhone}
                onChange={(e) => {
                  setWaPhoneTouched(true)
                  setWaPhone(formatWaDisplay(e.target.value))
                }}
                placeholder="(21) 97993-0116 OU +55 21 97993-0116"
                className="h-9 rounded-xl border-[#DCE8D6] text-xs"
              />
              {waPhoneTouched && waPhone.trim() && !isValidWaNumber(waPhone) && (
                <p className="text-[10px] text-red-600 font-semibold uppercase">
                  NÚMERO INVÁLIDO: INFORME DDD + NÚMERO (DDI 55 OPCIONAL)
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-[#6E7A68] uppercase flex items-center gap-1.5">
                <PencilLine className="h-3 w-3" />
                E-MAIL DE DESTINO (OPCIONAL — DIGITE PARA ESCOLHER A QUEM ENVIAR)
              </label>
              <Input
                type="email"
                value={emailDest}
                onChange={(e) => {
                  setEmailTouched(true)
                  setEmailDest(e.target.value)
                }}
                placeholder="financeiro@empresa.com.br"
                className="h-9 rounded-xl border-[#DCE8D6] text-xs"
              />
              {emailTouched && emailDest.trim() && !isValidRecipientEmail(emailDest) && (
                <p className="text-[10px] text-red-600 font-semibold uppercase">E-MAIL INVÁLIDO</p>
              )}
            </div>
          )}

          {contactOptions.length > 0 && (
            <ClientContactCombobox
              options={contactOptions}
              term={contactTerm}
              open={contactOpen}
              selected={selectedContact}
              channelLabel={channel === 'whatsapp' ? 'WhatsApp' : 'E-mail'}
              onTermChange={setContactTerm}
              onOpenChange={setContactOpen}
              onPick={handlePickContact}
            />
          )}
          {selectedContact && (
            <p className="text-[10px] font-semibold uppercase text-[#3F6B37]">
              ENVIANDO PARA: {selectedContact.name}
              {selectedContact.role ? ` — ${selectedContact.role}` : ''}
            </p>
          )}

          {/* Opção: Waze */}
          <button
            type="button"
            onClick={() => handleAppAction('waze')}
            className="w-full text-left p-3.5 rounded-2xl border border-[#DCE8D6] bg-white hover:bg-[#F4F9F2] hover:border-[#5B8C51] transition-all flex items-center gap-3.5"
          >
            <div className="p-2 rounded-xl bg-[#E8F5E9] text-[#2E7D32] shrink-0">
              <Navigation className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-[#22301E] uppercase">WAZE</span>
              <p className="text-[11px] text-[#6E7A68] leading-tight uppercase">
                {hasDestination
                  ? channel === 'whatsapp'
                    ? 'COMPARTILHAR A LOCALIZAÇÃO POR WHATSAPP COM O LINK DO WAZE'
                    : 'ENVIAR A LOCALIZAÇÃO POR E-MAIL COM O LINK DO WAZE'
                  : 'ABRIR A LOCALIZAÇÃO DA UNIDADE NO WAZE (NOVA ABA)'}
              </p>
            </div>
          </button>

          {/* Opção: Google Maps */}
          <button
            type="button"
            onClick={() => handleAppAction('google_maps')}
            className="w-full text-left p-3.5 rounded-2xl border border-[#DCE8D6] bg-white hover:bg-[#F4F9F2] hover:border-[#5B8C51] transition-all flex items-center gap-3.5"
          >
            <div className="p-2 rounded-xl bg-[#E8F5E9] text-[#2E7D32] shrink-0">
              <Map className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-[#22301E] uppercase">GOOGLE MAPS</span>
              <p className="text-[11px] text-[#6E7A68] leading-tight uppercase">
                {hasDestination
                  ? channel === 'whatsapp'
                    ? 'COMPARTILHAR A LOCALIZAÇÃO POR WHATSAPP COM O LINK DO GOOGLE MAPS'
                    : 'ENVIAR A LOCALIZAÇÃO POR E-MAIL COM O LINK DO GOOGLE MAPS'
                  : 'ABRIR A LOCALIZAÇÃO DA UNIDADE NO GOOGLE MAPS (NOVA ABA)'}
              </p>
            </div>
          </button>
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
          {hasDestination && (
            <Button
              type="button"
              onClick={handleFooterShare}
              className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-1.5"
            >
              {channel === 'whatsapp' ? (
                <>
                  <MessageCircle className="h-4 w-4" />
                  COMPARTILHAR NO WHATSAPP
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4" />
                  ENVIAR POR E-MAIL
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
