import { useEffect, useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Send, MessageCircle, Mail, Landmark, MapPin, FileText, Loader2 } from 'lucide-react'
import {
  isValidRecipientEmail,
  isValidWaNumber,
  formatWaDisplay,
  normalizeWaNumber,
} from '@/lib/recipientUtils'

export type SendChannel = 'whatsapp' | 'email'

/** Formato do documento compartilhado no envio rápido: PDF anexado ou LINK público */
export type SendDocFormat = 'pdf' | 'link'
/** Padrão do seletor: LINK (página pública da proposta/OS) */
export const DEFAULT_SEND_DOC_FORMAT: SendDocFormat = 'link'

/**
 * Extras opcionais anexados ao envio (além da mensagem base da proposta/OS):
 * - bank: dados bancários/PIX do banco padrão em /bancos
 * - unit: localização MATRIZ/FILIAL (links Waze/Maps)
 */
export interface SendExtrasPayload {
  bank?: unknown
  unit?: unknown
  /** Formato escolhido no seletor PDF/LINK (padrão LINK) */
  docFormat?: SendDocFormat
}

interface SendRecipientModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  defaultPhone?: string
  defaultEmail?: string
  whatsappLabel?: string
  emailLabel?: string
  /** Habilita os blocos opcionais DADOS BANCÁRIOS e LOCALIZAÇÃO (proposta/OS) */
  enableExtras?: boolean
  /** Lista de bancos (do cadastro /bancos) para o bloco DADOS BANCÁRIOS */
  banks?: { id: string; name: string; pix_key?: string; pix_qrcode?: string }[]
  /** ID do banco pré-selecionado (padrão do cadastro) */
  defaultBankId?: string
  /** Lista de unidades (MATRIZ/FILIAL) para o bloco LOCALIZAÇÃO */
  units?: { id: string; nome: string; tipo?: string }[]
  /** ID da unidade pré-selecionada (MATRIZ por padrão) */
  defaultUnitId?: string
  /** Formato do documento: PDF anexado ou LINK público (padrão: LINK) */
  docFormat?: SendDocFormat
  onSend: (channel: SendChannel, recipient: string, extras: SendExtrasPayload) => void
}

export function SendRecipientModal({
  open,
  onOpenChange,
  title = 'ENVIAR DOCUMENTO',
  description = 'ESCOLHA O CANAL E O DESTINATÁRIO — CAMPOS EDITÁVEIS',
  defaultPhone = '',
  defaultEmail = '',
  whatsappLabel = 'WHATSAPP',
  emailLabel = 'E-MAIL',
  enableExtras = false,
  banks = [],
  defaultBankId = '',
  units = [],
  defaultUnitId = '',
  docFormat: docFormatProp,
  onSend,
}: SendRecipientModalProps) {
  const [channel, setChannel] = useState<SendChannel>('whatsapp')
  const [docFormat, setDocFormat] = useState<SendDocFormat>(
    docFormatProp ?? DEFAULT_SEND_DOC_FORMAT,
  )
  const [phone, setPhone] = useState(defaultPhone)
  const [email, setEmail] = useState(defaultEmail)
  const [touchedPhone, setTouchedPhone] = useState(false)
  const [touchedEmail, setTouchedEmail] = useState(false)
  const [sending, setSending] = useState(false)

  // Extras (blocos opcionais anexados à mensagem)
  const [includeBank, setIncludeBank] = useState(false)
  const [includeLocation, setIncludeLocation] = useState(false)
  const [selectedBankId, setSelectedBankId] = useState(defaultBankId)
  const [selectedUnitId, setSelectedUnitId] = useState(defaultUnitId)
  const [bankTouched, setBankTouched] = useState(false)
  const [unitTouched, setUnitTouched] = useState(false)

  useEffect(() => {
    if (open) {
      setChannel('whatsapp')
      setDocFormat(docFormatProp ?? DEFAULT_SEND_DOC_FORMAT)
      setPhone(defaultPhone)
      setEmail(defaultEmail)
      setTouchedPhone(false)
      setTouchedEmail(false)
      setSending(false)
      setIncludeBank(false)
      setIncludeLocation(false)
      setSelectedBankId(defaultBankId)
      setSelectedUnitId(defaultUnitId)
      setBankTouched(false)
      setUnitTouched(false)
    }
  }, [open, defaultPhone, defaultEmail, defaultBankId, defaultUnitId, docFormatProp])

  const phoneError =
    channel === 'whatsapp' && touchedPhone && phone.trim() !== '' && !isValidWaNumber(phone.trim())
  const emailError =
    channel === 'email' &&
    touchedEmail &&
    email.trim() !== '' &&
    !isValidRecipientEmail(email.trim())
  const missingPhone = channel === 'whatsapp' && touchedPhone && phone.trim() === ''
  const missingEmail = channel === 'email' && touchedEmail && email.trim() === ''

  // Validação dos blocos extras: precisa de banco com PIX e unidade com endereço
  const selectedBank = useMemo(
    () => banks.find((b) => b.id === selectedBankId) || null,
    [banks, selectedBankId],
  )
  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) || null,
    [units, selectedUnitId],
  )
  const bankHasPix = Boolean(selectedBank && (selectedBank.pix_key || selectedBank.pix_qrcode))
  const unitHasAddress = Boolean(selectedUnit)

  const canConfirm =
    channel === 'whatsapp'
      ? isValidWaNumber(phone.trim()) &&
        (!includeBank || bankHasPix) &&
        (!includeLocation || unitHasAddress)
      : isValidRecipientEmail(email.trim()) &&
        (!includeBank || bankHasPix) &&
        (!includeLocation || unitHasAddress)

  const handleSubmit = async () => {
    setTouchedPhone(true)
    setTouchedEmail(true)
    if (channel === 'whatsapp') {
      const clean = normalizeWaNumber(phone.trim())
      if (!clean) {
        return
      }
      setSending(true)
      try {
        await onSend('whatsapp', clean, {
          bank: includeBank ? selectedBank : undefined,
          unit: includeLocation ? selectedUnit : undefined,
          docFormat,
        })
      } finally {
        setSending(false)
        onOpenChange(false)
      }
    } else {
      const cleanEmail = email.trim()
      if (!isValidRecipientEmail(cleanEmail)) {
        return
      }
      setSending(true)
      try {
        await onSend('email', cleanEmail, {
          bank: includeBank ? selectedBank : undefined,
          unit: includeLocation ? selectedUnit : undefined,
          docFormat,
        })
      } finally {
        setSending(false)
        onOpenChange(false)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-xl border-[#2070A0]/30 bg-white max-w-lg">
        <DialogHeader>
          <DialogTitle className="uppercase tracking-wide text-[#2070A0]">{title}</DialogTitle>
          <DialogDescription className="uppercase text-xs">{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* CANAL */}
          <div className="space-y-2">
            <Label className="text-xs uppercase font-bold text-[#2070A0]">Canal de envio</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setChannel('whatsapp')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition-colors ${
                  channel === 'whatsapp'
                    ? 'border-[#25D366] bg-[#25D366]/10 text-[#128C4A]'
                    : 'border-[#2070A0]/25 text-[#2070A0] hover:bg-[#2070A0]/5'
                }`}
              >
                <MessageCircle className="h-4 w-4" />
                {whatsappLabel}
              </button>
              <button
                type="button"
                onClick={() => setChannel('email')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition-colors ${
                  channel === 'email'
                    ? 'border-[#2070A0] bg-[#2070A0]/10 text-[#2070A0]'
                    : 'border-[#2070A0]/25 text-[#2070A0] hover:bg-[#2070A0]/5'
                }`}
              >
                <Mail className="h-4 w-4" />
                {emailLabel}
              </button>
            </div>
          </div>

          {/* DESTINATÁRIO LIVRE (editável) */}
          {channel === 'whatsapp' ? (
            <div className="space-y-1">
              <Label
                htmlFor="send-recipient-phone"
                className="text-xs uppercase font-bold text-[#2070A0]"
              >
                {whatsappLabel} (editável)
              </Label>
              <Input
                id="send-recipient-phone"
                type="tel"
                value={phone}
                onFocus={() => setTouchedPhone(true)}
                onChange={(e) => {
                  setTouchedPhone(true)
                  setPhone(formatWaDisplay(e.target.value))
                }}
                placeholder="5511999999999"
                className="rounded-xl"
              />
              {phoneError && (
                <p className="text-[11px] text-red-600">Número inválido — verifique DDD/DDI.</p>
              )}
              {missingPhone && (
                <p className="text-[11px] text-red-600">Informe o número de WhatsApp.</p>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <Label
                htmlFor="send-recipient-email"
                className="text-xs uppercase font-bold text-[#2070A0]"
              >
                {emailLabel} (editável)
              </Label>
              <Input
                id="send-recipient-email"
                type="email"
                value={email}
                onFocus={() => setTouchedEmail(true)}
                onChange={(e) => {
                  setTouchedEmail(true)
                  setEmail(e.target.value)
                }}
                placeholder="destinatario@empresa.com.br"
                className="rounded-xl"
              />
              {emailError && (
                <p className="text-[11px] text-red-600">E-mail inválido — verifique o endereço.</p>
              )}
              {missingEmail && (
                <p className="text-[11px] text-red-600">Informe o e-mail do destinatário.</p>
              )}
            </div>
          )}

          {/* FORMATO DO DOCUMENTO: PDF anexado ou LINK público (LINK padrão) */}
          <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
            <Label className="text-xs uppercase font-bold text-[#2070A0]">Formato do envio</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDocFormat('pdf')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition-colors ${
                  docFormat === 'pdf'
                    ? 'border-[#2070A0] bg-[#2070A0]/10 text-[#2070A0]'
                    : 'border-[#2070A0]/25 text-[#2070A0] hover:bg-[#2070A0]/5'
                }`}
              >
                <FileText className="h-4 w-4" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => setDocFormat('link')}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition-colors ${
                  docFormat === 'link'
                    ? 'border-[#2070A0] bg-[#2070A0]/10 text-[#2070A0]'
                    : 'border-[#2070A0]/25 text-[#2070A0] hover:bg-[#2070A0]/5'
                }`}
              >
                <Send className="h-4 w-4" />
                LINK
              </button>
            </div>
            <p className="text-[11px] text-[#64748B]">
              {docFormat === 'pdf'
                ? 'Gera o PDF da proposta e envia como anexo / download.'
                : 'Envia o link público da proposta — o cliente abre no navegador.'}
            </p>
          </div>

          {/* O QUE ENVIAR — blocos opcionais (proposta/OS) */}
          {enableExtras && (
            <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
              <p className="text-xs uppercase font-bold text-[#2070A0]">O que enviar</p>

              {/* BLOCO: DADOS BANCÁRIOS/PIX */}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-bank"
                  checked={includeBank}
                  onCheckedChange={(v) => {
                    setIncludeBank(v === true)
                    setBankTouched(true)
                  }}
                  className="mt-0.5"
                />
                <div className="flex-1 space-y-1.5">
                  <label
                    htmlFor="send-include-bank"
                    className="flex cursor-pointer items-center gap-1.5 text-xs font-bold uppercase text-[#22301E]"
                  >
                    <Landmark className="h-3.5 w-3.5 text-[#2070A0]" />
                    Dados bancários / PIX
                  </label>
                  {includeBank && (
                    <div className="space-y-1">
                      <Select
                        value={selectedBankId}
                        onValueChange={(v) => {
                          setSelectedBankId(v)
                          setBankTouched(true)
                        }}
                      >
                        <SelectTrigger className="h-9 rounded-xl text-xs">
                          <SelectValue placeholder="Selecione o banco" />
                        </SelectTrigger>
                        <SelectContent>
                          {banks.length === 0 && (
                            <div className="px-3 py-2 text-xs text-[#64748B]">
                              Nenhum banco cadastrado em /bancos.
                            </div>
                          )}
                          {banks.map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.name}
                              {b.pix_key || b.pix_qrcode ? ' (PIX)' : ' (sem PIX)'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {bankTouched && includeBank && !bankHasPix && (
                        <p className="text-[11px] text-red-600">
                          O banco selecionado não possui chave PIX nem QR Code.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* BLOCO: LOCALIZAÇÃO MATRIZ/FILIAL */}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-location"
                  checked={includeLocation}
                  onCheckedChange={(v) => {
                    setIncludeLocation(v === true)
                    setUnitTouched(true)
                  }}
                  className="mt-0.5"
                />
                <div className="flex-1 space-y-1.5">
                  <label
                    htmlFor="send-include-location"
                    className="flex cursor-pointer items-center gap-1.5 text-xs font-bold uppercase text-[#22301E]"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#2070A0]" />
                    Localização (MATRIZ/FILIAL)
                  </label>
                  {includeLocation && (
                    <div className="space-y-1">
                      <Select
                        value={selectedUnitId}
                        onValueChange={(v) => {
                          setSelectedUnitId(v)
                          setUnitTouched(true)
                        }}
                      >
                        <SelectTrigger className="h-9 rounded-xl text-xs">
                          <SelectValue placeholder="Selecione a unidade" />
                        </SelectTrigger>
                        <SelectContent>
                          {units.length === 0 && (
                            <div className="px-3 py-2 text-xs text-[#64748B]">
                              Nenhuma unidade cadastrada.
                            </div>
                          )}
                          {units.map((u) => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.nome}
                              {u.tipo ? ` (${u.tipo})` : ''}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {unitTouched && includeLocation && !unitHasAddress && (
                        <p className="text-[11px] text-red-600">
                          Selecione a unidade para compartilhar a localização.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-[#64748B]">
                Os blocos marcados são anexados à mensagem (proposta/OS) no canal escolhido.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-[#2070A0]/30 text-[#2070A0]"
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!canConfirm || sending}
            onClick={handleSubmit}
            style={{ backgroundColor: '#2070A0' }}
            className="rounded-xl text-white hover:bg-[#1A5C82]"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sending ? 'ABRINDO...' : 'ENVIAR'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Reexporta o tipo de bloco para os formulários (compatibilidade de import)
export type { SendWhatChoice } from '@/lib/sendPayloads'
export { FileText }
