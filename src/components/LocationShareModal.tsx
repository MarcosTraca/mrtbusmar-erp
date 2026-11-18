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
import { Navigation, Map, MessageCircle, MapPin, X, PencilLine } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { normalizeWaNumber, isValidWaNumber, formatWaDisplay } from '@/lib/recipientUtils'
import {
  collectClientRecipients,
  getCadastroWhatsApp,
  filterRecipientOptions,
  type ClientRecipientOption,
} from '@/lib/clientRecipients'
import { ClientContactCombobox } from '@/components/ClientContactCombobox'
import { type ClientModel } from '@/services/clients'

export type MapsAppOption = 'waze' | 'google_maps'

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
   * Cliente do cadastro (autopreenchimento 0.0.828): o WhatsApp de destino nasce
   * com o WhatsApp do cadastro; com MAIS DE UM contato no canal WhatsApp aparece
   * lista suspensa filtrável (nome/departamento). Campo sempre editável.
   */
  client?: ClientModel | null
}

/**
 * Modal de escolha do app de navegação (WAZE × GOOGLE MAPS) para abrir a
 * localização da unidade em nova aba, com opção de compartilhar por WhatsApp.
 */
export const LocationShareModal: React.FC<LocationShareModalProps> = ({
  open,
  onOpenChange,
  unitName,
  fullAddress,
  client = null,
}) => {
  // Número de WhatsApp EDITÁVEL (pré-preenchido pelo chamador, digitável livremente)
  const [waPhone, setWaPhone] = useState('')
  const [waPhoneTouched, setWaPhoneTouched] = useState(false)
  // APP ESCOLHIDO (usado no compartilhamento por WhatsApp pelo rodapé)
  const [chosenApp, setChosenApp] = useState<MapsAppOption>('google_maps')
  const hasWaDestination = Boolean(normalizeWaNumber(waPhone))

  // ===== Lista suspensa de contatos do cliente (autopreenchimento por nome/departamento) =====
  const waOptions = useMemo(
    () =>
      client ? collectClientRecipients(client).filter((o) => Boolean(o.whatsapp || o.phone)) : [],
    [client],
  )
  const [contactTerm, setContactTerm] = useState('')
  const [contactOpen, setContactOpen] = useState(false)
  const [selectedContact, setSelectedContact] = useState<ClientRecipientOption | null>(null)

  // Autopreenchimento: um único WhatsApp no cadastro → traz direto (sem lista);
  // nenhum → campo vazio editável
  useEffect(() => {
    if (!open) return
    const wa = getCadastroWhatsApp(client)
    setWaPhoneTouched(true)
    setWaPhone(wa ? formatWaDisplay(wa) : '')
    setContactTerm('')
    setContactOpen(false)
    setSelectedContact(waOptions.length === 1 ? waOptions[0] : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, client?.id])

  /** Escolhe um contato da lista suspensa e preenche o destino. */
  const handlePickContact = (opt: ClientRecipientOption) => {
    setSelectedContact(opt)
    setWaPhoneTouched(true)
    setWaPhone(formatWaDisplay(opt.whatsapp || opt.phone || ''))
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

  const handleShareWhatsApp = (app: MapsAppOption) => {
    // O link compartilhado respeita o APP ESCOLHIDO (Waze abre Waze, Maps abre Maps)
    const mapsUrl = buildMapsUrl(app, fullAddress)
    const text = `Localização da unidade ${unitName}: ${fullAddress} — ${mapsUrl}`
    const digits = normalizeWaNumber(waPhone)
    openInNewTab(
      digits
        ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`,
    )
    onOpenChange(false)
  }

  // Ação do cartão do app: com número digitado → compartilha por WhatsApp com o
  // link do app escolhido; sem número → abre o app escolhido em nova aba
  const handleAppAction = (app: MapsAppOption) => {
    setChosenApp(app)
    if (hasWaDestination) {
      handleShareWhatsApp(app)
    } else {
      handleSelectApp(app)
    }
  }

  // Botão do rodapé: compartilha com o link do app ESCOLHIDO (default: Google Maps)
  const handleFooterShareWhatsApp = () => {
    handleShareWhatsApp(chosenApp)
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

          {/* Número de WhatsApp editável para o compartilhamento */}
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
            {waOptions.length > 0 && (
              <ClientContactCombobox
                options={waOptions}
                term={contactTerm}
                open={contactOpen}
                selected={selectedContact}
                channelLabel="WhatsApp"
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
            {waPhoneTouched && waPhone.trim() && !isValidWaNumber(waPhone) && (
              <p className="text-[10px] text-red-600 font-semibold uppercase">
                NÚMERO INVÁLIDO: INFORME DDD + NÚMERO (DDI 55 OPCIONAL)
              </p>
            )}
          </div>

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
                {hasWaDestination
                  ? 'COMPARTILHAR A LOCALIZAÇÃO POR WHATSAPP COM O LINK DO WAZE'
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
                {hasWaDestination
                  ? 'COMPARTILHAR A LOCALIZAÇÃO POR WHATSAPP COM O LINK DO GOOGLE MAPS'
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
          {hasWaDestination && (
            <Button
              type="button"
              onClick={handleFooterShareWhatsApp}
              className="h-10 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-bold uppercase flex items-center gap-1.5"
            >
              <MessageCircle className="h-4 w-4" />
              COMPARTILHAR NO WHATSAPP
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
