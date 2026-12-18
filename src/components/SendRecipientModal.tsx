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
import {
  Send,
  MessageCircle,
  Mail,
  Landmark,
  MapPin,
  FileText,
  Loader2,
  Clock,
  PackageCheck,
  Users,
  ChevronDown,
  History,
  Link2,
} from 'lucide-react'
import {
  isValidRecipientEmail,
  isValidWaNumber,
  formatWaDisplay,
  normalizeWaNumber,
} from '@/lib/recipientUtils'
import { filterRecipientOptions, type ClientRecipientOption } from '@/lib/clientRecipients'
import { ClientContactCombobox } from '@/components/ClientContactCombobox'

export type SendChannel = 'whatsapp' | 'email'

/** Formato do documento compartilhado no envio rápido: PDF anexado ou LINK público */
export type SendDocFormat = 'pdf' | 'link'
/** Padrão do seletor: LINK (página pública da proposta/OS) */
export const DEFAULT_SEND_DOC_FORMAT: SendDocFormat = 'link'

/**
 * Extras opcionais anexados ao envio (além da mensagem base da proposta/OS).
 * Cada bloco é independente: a mensagem final só leva o que está marcado.
 * - bank: dados bancários/PIX do banco padrão em /bancos
 * - unit: localização MATRIZ/FILIAL (links Waze/Maps)
 * - includeProposal: proposta/OS (LINK ou PDF) — marcado por padrão
 * - includeOperatingHours: horário de funcionamento do cadastro da empresa
 * - includePickupHoursText: horário de entrega/retirada de Minha Empresa (flag; o texto em si
 *   vem de pickupHoursText e vira extras.pickupHoursText no formulário)
 *
 * Autopreenchimento (0.0.826, revisto na 0.0.1048): WhatsApp/e-mail nascem VAZIOS
 * e só vêm preenchidos automaticamente quando o cliente tem APENAS UM contato
 * elegível no canal (cards 3/4/5 ou destinatário padrão). Havendo MAIS DE UM
 * contato, aparece lista suspensa que filtra ao digitar; escolher um contato
 * preenche o campo e remete a mensagem com o NOME da pessoa escolhida — ou o
 * usuário marca uma pessoa em ENVIAR TAMBÉM PARA para trazer o contato dela.
 * Campos seguem sempre editáveis.
 */
export interface SendExtrasPayload {
  bank?: unknown
  unit?: unknown
  /** Formato escolhido no seletor PDF/LINK (padrão LINK) */
  docFormat?: SendDocFormat
  /** Proposta/OS (link público ou PDF) — marcado por padrão no modal */
  includeProposal?: boolean
  /** Horário de funcionamento (texto do cadastro /minha-empresa) */
  includeOperatingHours?: boolean
  /** Horário de entrega/retirada de Minha Empresa marcado no modal (flag; texto via pickupHoursText) */
  includePickupHoursText?: boolean
  /**
   * Contato selecionado na lista suspensa (0.0.835): nome+cargo do contato do
   * cadastro do cliente, para a mensagem saudar pelo nome ("Olá, {nome},").
   */
  contact?: { name: string; role?: string } | null
  /**
   * [0.0.1044] Pessoas marcadas nos cards 3/4/5 do cadastro do cliente para
   * receber CÓPIA do envio (nome + cargo + canal). Vazio = só o destinatário
   * principal. WhatsApp: cada cópia abre um wa.me próprio; E-mail: vão em CC.
   */
  copyRecipients?: { name: string; role?: string; whatsapp?: string; email?: string }[]
  /**
   * [0.0.1066] COM/SEM VALORES das tags de serviço. SEM VALORES por padrão ao
   * abrir o modal (pedido do usuário); o usuário pode trocar para COM VALORES.
   */
  hidePrices?: boolean
  /**
   * [0.0.1266] HISTÓRICO DE RETIRADA da OS (só consumidores da OS): a mensagem
   * leva a linha "*HISTÓRICO DE RETIRADA:* segue em anexo…" e o PDF do histórico
   * é gerado pelo consumidor (withdrawalHistoryPdf) e anexado ao envio.
   */
  includeWithdrawalHistory?: boolean
  /**
   * [0.0.1297] AVISO DE MATERIAL FINALIZADO (antes "Incluir link público"): a
   * mensagem sai com o rodapé "🔗 Acompanhe sua OS: {link}". Consumidores
   * resolvem getOrderPublicUrl apenas quando marcado (o gate de status PRONTO
   * é server-side).
   */
  includePublicLink?: boolean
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
  /** Habilita os blocos opcionais "O QUE ENVIAR" (proposta/OS) */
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
  /** [0.0.1066] Estado inicial do toggle COM/SEM VALORES (padrão: SEM VALORES) */
  defaultHidePrices?: boolean
  /** Texto do horário de funcionamento (company_profile.operating_hours). Vazio = bloco indisponível */
  operatingHoursText?: string
  /**
   * [0.0.1356] Texto de entrega/retirada de Minha Empresa (company_profile.pickup_hours
   * via resolvePickupHoursText, que cai no padrão quando o campo está vazio).
   * Vazio = bloco indisponível.
   */
  pickupHoursText?: string
  /**
   * [0.0.1266] Contexto OS: habilita o bloco INCLUIR HISTÓRICO DE RETIRADA
   * (PDF com as retiradas registradas da OS). Só os consumidores da OS passam true.
   */
  enableWithdrawalHistory?: boolean
  /** Quantidade de retiradas registradas na OS — 0 desabilita o bloco. */
  withdrawalHistoryCount?: number
  /**
   * [0.0.1270] Modo DEDICADO do histórico de retirada (botão de envio no Card 10):
   * o envio é SOMENTE o histórico — sem proposta/OS, sem formato PDF/LINK, sem
   * COM/SEM VALORES e sem os blocos de banco/localização/horários. A mensagem sai
   * como resumo do histórico (nº da OS, retiradas, peças) e o consumidor anexa o
   * PDF de withdrawalHistoryPdf.
   */
  dedicatedWithdrawalHistory?: boolean
  /** [0.0.1270] Título/descrição próprios do modo dedicado (ex.: "HISTÓRICO DE RETIRADA"). */
  dedicatedTitle?: string
  dedicatedDescription?: string
  /** Contatos do cadastro do cliente (autopreenchimento + lista suspensa quando >1) */
  clientRecipients?: ClientRecipientOption[]
  /**
   * [0.0.1044] Pessoas dos cards 3/4/5 do cadastro do cliente (compradores,
   * contatos financeiros e contatos da empresa) que podem ser marcadas para
   * receber uma CÓPIA do envio (checkbox por pessoa, nome + cargo + canal).
   * O destinatário principal continua no campo editável/combobox acima.
   */
  copyRecipients?: ClientRecipientOption[]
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
  defaultHidePrices = true,
  docFormat: docFormatProp,
  operatingHoursText = '',
  pickupHoursText = '',
  enableWithdrawalHistory = false,
  withdrawalHistoryCount = 0,
  dedicatedWithdrawalHistory = false,
  dedicatedTitle,
  dedicatedDescription,
  clientRecipients = [],
  copyRecipients = [],
  onSend,
}: SendRecipientModalProps) {
  const [channel, setChannel] = useState<SendChannel>('whatsapp')
  const [docFormat, setDocFormat] = useState<SendDocFormat>(
    docFormatProp ?? DEFAULT_SEND_DOC_FORMAT,
  )
  // [0.0.1066] COM/SEM VALORES das tags de serviço — SEM VALORES vem marcado por
  // padrão em TODAS as aberturas do modal (PS, OS e reenvio de link).
  const [hidePrices, setHidePrices] = useState(defaultHidePrices)
  const [phone, setPhone] = useState(defaultPhone)
  const [email, setEmail] = useState(defaultEmail)
  const [touchedPhone, setTouchedPhone] = useState(false)
  const [touchedEmail, setTouchedEmail] = useState(false)
  const [sending, setSending] = useState(false)

  // Blocos independentes "O QUE ENVIAR" (proposta/OS marcada por padrão)
  const [includeProposal, setIncludeProposal] = useState(true)
  const [includeBank, setIncludeBank] = useState(false)
  const [includeLocation, setIncludeLocation] = useState(false)
  const [includeOperatingHours, setIncludeOperatingHours] = useState(false)
  const [includePickupHoursText, setIncludePickupHoursText] = useState(false)
  // [0.0.1266] Histórico de retirada da OS (bloco só exibido em contexto OS)
  const [includeWithdrawalHistory, setIncludeWithdrawalHistory] = useState(false)
  // [0.0.1297] Link público da OS no rodapé da mensagem
  const [includePublicLink, setIncludePublicLink] = useState(false)
  const [selectedBankId, setSelectedBankId] = useState(defaultBankId)
  const [selectedUnitId, setSelectedUnitId] = useState(defaultUnitId)
  const [bankTouched, setBankTouched] = useState(false)
  const [unitTouched, setUnitTouched] = useState(false)

  // Contatos do cadastro do cliente, separados por canal
  const waRecipients = useMemo(
    () => clientRecipients.filter((o) => o.whatsapp || o.phone),
    [clientRecipients],
  )
  const emailRecipients = useMemo(() => clientRecipients.filter((o) => o.email), [clientRecipients])

  // [0.0.1048] Autopreenchimento SÓ quando existe APENAS UM contato elegível no
  // canal (pedido do usuário): com mais de um, o campo nasce em branco e só
  // ganha valor quando o usuário marca alguém em ENVIAR TAMBÉM PARA, escolhe
  // alguém na lista suspensa ou digita. defaultPhone/defaultEmail participam
  // apenas quando são o ÚNICO contato possível (ou a lista vem vazia).
  const autoPhone = useMemo(() => {
    if (waRecipients.length === 1) {
      return defaultPhone || waRecipients[0].whatsapp || waRecipients[0].phone || ''
    }
    if (!waRecipients.length) return defaultPhone || ''
    return ''
  }, [defaultPhone, waRecipients])
  const autoEmail = useMemo(() => {
    if (emailRecipients.length === 1) {
      return defaultEmail || emailRecipients[0].email || ''
    }
    if (!emailRecipients.length) return defaultEmail || ''
    return ''
  }, [defaultEmail, emailRecipients])

  // Combobox de contatos (só aparece quando o cliente tem MAIS DE UM contato no canal)
  const [contactTerm, setContactTerm] = useState('')
  const [contactOpen, setContactOpen] = useState(false)
  const [selectedContact, setSelectedContact] = useState<ClientRecipientOption | null>(null)

  // [0.0.1044] Cópias: pessoas dos cards 3/4/5 do cadastro do cliente (compradores,
  // financeiro e contatos da empresa), por canal. Ao abrir, NINGUÉM vem marcado.
  const copyOptions = useMemo(
    () => (channel === 'whatsapp' ? waRecipients : emailRecipients),
    [channel, waRecipients, emailRecipients],
  )
  const [selectedCopies, setSelectedCopies] = useState<string[]>([])
  // [0.0.1046] Controle de "campo já espelhado pela seleção de cópia" por canal:
  // enquanto ativo, o campo segue a última pessoa marcada; o usuário recupera o
  // controle ao digitar no campo ou escolher alguém na lista suspensa.
  // [0.0.1047] O espelho passa a valer para os DOIS canais: marcar pessoa no
  // WhatsApp e trocar para E-MAIL (ou o contrário) também troca o campo — antes,
  // copySyncedEmail só nascia true marcando já no canal e-mail e a troca de canal
  // devolvia o autopreenchimento antigo em vez do e-mail da pessoa marcada.
  const [copySyncedPhone, setCopySyncedPhone] = useState(false)
  const [copySyncedEmail, setCopySyncedEmail] = useState(false)

  /** Espelha no canal alvo o contato da última pessoa marcada (da última para a
   *  primeira, até achar alguém com valor no canal). Devolve true se aplicou. */
  const applyCopyMirror = (targetChannel: SendChannel, copies: string[]) => {
    const list = targetChannel === 'whatsapp' ? waRecipients : emailRecipients
    for (let i = copies.length - 1; i >= 0; i--) {
      const opt = list.find((o) => o.key === copies[i])
      if (!opt) continue
      if (targetChannel === 'whatsapp') {
        const wa = formatWaDisplay(opt.whatsapp || opt.phone || '')
        if (wa) {
          setPhone(wa)
          setTouchedPhone(true)
          setCopySyncedPhone(true)
          return true
        }
      } else {
        if (opt.email) {
          setEmail(opt.email)
          setTouchedEmail(true)
          setCopySyncedEmail(true)
          return true
        }
      }
    }
    return false
  }

  // O campo editável do canal ativo espelha a última pessoa marcada em
  // ENVIAR TAMBÉM PARA: marcar preenche o campo com o contato dela; desmarcar
  // tudo LIMPA o campo (fica em branco — 0.0.1048). Ao trocar de canal com
  // pessoas marcadas, o campo do novo canal recebe o contato (do outro canal)
  // da última marcada. O envio usa o valor do campo no momento da confirmação.
  const toggleCopy = (key: string) => {
    const next = selectedCopies.includes(key)
      ? selectedCopies.filter((k) => k !== key)
      : [...selectedCopies, key]
    setSelectedCopies(next)
    if (next.length > selectedCopies.length) {
      applyCopyMirror(channel, [key])
    } else if (next.length === 0) {
      if (channel === 'whatsapp') {
        setPhone('')
        setTouchedPhone(false)
        setCopySyncedPhone(false)
      } else {
        setEmail('')
        setTouchedEmail(false)
        setCopySyncedEmail(false)
      }
    }
  }
  /** Pessoas marcadas, já com o destino resolvido no canal ativo. */
  const resolvedCopies = useMemo(
    () =>
      selectedCopies
        .map((k) => copyOptions.find((o) => o.key === k))
        .filter((o): o is ClientRecipientOption => Boolean(o))
        .map((o) => ({
          name: o.name,
          role: o.role,
          whatsapp: normalizeWaNumber(o.whatsapp || o.phone || ''),
          email: o.email,
        })),
    [copyOptions, selectedCopies],
  )
  const contactOptions = useMemo(
    () =>
      filterRecipientOptions(channel === 'whatsapp' ? waRecipients : emailRecipients, contactTerm),
    [channel, waRecipients, emailRecipients, contactTerm],
  )

  useEffect(() => {
    if (open) {
      setChannel('whatsapp')
      setDocFormat(docFormatProp ?? DEFAULT_SEND_DOC_FORMAT)
      setHidePrices(defaultHidePrices)
      setPhone(autoPhone)
      setEmail(autoEmail)
      setTouchedPhone(false)
      setTouchedEmail(false)
      setSending(false)
      setIncludeProposal(true)
      setIncludeBank(false)
      setIncludeLocation(false)
      setIncludeOperatingHours(false)
      setIncludePickupHoursText(false)
      setIncludeWithdrawalHistory(dedicatedWithdrawalHistory)
      setIncludePublicLink(false)
      setSelectedBankId(defaultBankId)
      setSelectedUnitId(defaultUnitId)
      setBankTouched(false)
      setUnitTouched(false)
      setContactTerm('')
      setContactOpen(false)
      setSelectedContact(null)
      setSelectedCopies([])
      setCopySyncedPhone(false)
      setCopySyncedEmail(false)
    }
  }, [
    open,
    autoPhone,
    autoEmail,
    defaultBankId,
    defaultUnitId,
    docFormatProp,
    defaultHidePrices,
    dedicatedWithdrawalHistory,
  ])

  /** Ao trocar de canal, autopreenche o campo do canal se ainda não foi editado
   *  (0.0.1048: autopreenchimento só quando há APENAS UM contato no canal).
   *  [0.0.1047] Havendo pessoas marcadas (espelho ativo), o campo do novo canal
   *  recebe o contato DA ÚLTIMA MARCADA naquele canal — mesmo que a pessoa não
   *  tenha o outro canal (bug da 0.0.1046: marcar no WhatsApp e trocar para
   *  E-MAIL devolvia o autopreenchimento antigo em vez do e-mail da pessoa). */
  const handleChannelChange = (next: SendChannel) => {
    setChannel(next)
    if (selectedCopies.length > 0) {
      const applied = applyCopyMirror(next, selectedCopies)
      if (!applied) {
        // Nenhuma marcada tem contato no novo canal: volta ao padrão do canal
        if (next === 'email') {
          setEmail(autoEmail)
          setTouchedEmail(false)
          setCopySyncedEmail(false)
        } else {
          setPhone(autoPhone)
          setTouchedPhone(false)
          setCopySyncedPhone(false)
        }
      }
      setContactTerm('')
      setContactOpen(false)
      return
    }
    if (next === 'email') {
      if (!touchedEmail) setEmail(autoEmail)
      setContactTerm('')
      setContactOpen(false)
    } else {
      if (!touchedPhone) setPhone(autoPhone)
      setContactTerm('')
      setContactOpen(false)
    }
  }

  /** Escolhe um contato da lista suspensa e preenche o campo do canal ativo.
   *  [0.0.1046] Escolha manual devolve o controle do campo ao usuário: o espelho
   *  da seleção de cópia (copySynced) deixa de sobrepor o que foi digitado.
   *  [0.0.1048] Sem autopreenchimento de fallback — vale o valor escolhido. */
  const handlePickContact = (opt: ClientRecipientOption) => {
    setSelectedContact(opt)
    if (channel === 'whatsapp') {
      setPhone(opt.whatsapp || opt.phone || '')
      setTouchedPhone(true)
      setCopySyncedPhone(false)
    } else {
      setEmail(opt.email || '')
      setTouchedEmail(true)
      setCopySyncedEmail(false)
    }
    setContactTerm('')
    setContactOpen(false)
  }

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
  const hasOperatingHours = Boolean(operatingHoursText.trim())
  const hasPickupHours = Boolean(pickupHoursText.trim())
  // [0.0.1266] Histórico de retirada: só existe em contexto OS e com retiradas registradas
  const hasWithdrawalHistory = enableWithdrawalHistory && withdrawalHistoryCount > 0

  // [0.0.1270] Modo dedicado: o histórico de retirada é o ÚNICO conteúdo — válido
  // só com retiradas registradas (nada de PDF vazio).
  const someBlockSelected = dedicatedWithdrawalHistory
    ? hasWithdrawalHistory
    : enableExtras
      ? includeProposal ||
        includeBank ||
        includeLocation ||
        includeOperatingHours ||
        includePickupHoursText ||
        (includeWithdrawalHistory && hasWithdrawalHistory)
      : true

  const canConfirm =
    someBlockSelected &&
    (channel === 'whatsapp'
      ? isValidWaNumber(phone.trim()) &&
        (dedicatedWithdrawalHistory ||
          ((!includeBank || bankHasPix) &&
            (!includeLocation || unitHasAddress) &&
            (!includeOperatingHours || hasOperatingHours) &&
            (!includePickupHoursText || hasPickupHours) &&
            (!includeWithdrawalHistory || hasWithdrawalHistory)))
      : isValidRecipientEmail(email.trim()) &&
        (dedicatedWithdrawalHistory ||
          ((!includeBank || bankHasPix) &&
            (!includeLocation || unitHasAddress) &&
            (!includeOperatingHours || hasOperatingHours) &&
            (!includePickupHoursText || hasPickupHours) &&
            (!includeWithdrawalHistory || hasWithdrawalHistory))))

  const handleSubmit = async () => {
    setTouchedPhone(true)
    setTouchedEmail(true)
    if (!canConfirm) {
      return
    }
    const extras: SendExtrasPayload = {
      docFormat,
      hidePrices,
      includeProposal: dedicatedWithdrawalHistory ? false : enableExtras ? includeProposal : true,
      includeOperatingHours:
        !dedicatedWithdrawalHistory && includeOperatingHours && hasOperatingHours,
      includePickupHoursText:
        !dedicatedWithdrawalHistory && includePickupHoursText && hasPickupHours,
      includeWithdrawalHistory:
        (dedicatedWithdrawalHistory || includeWithdrawalHistory) && hasWithdrawalHistory,
      includePublicLink: !dedicatedWithdrawalHistory && includePublicLink,
      contact: selectedContact
        ? { name: selectedContact.name, role: selectedContact.role || '' }
        : null,
      copyRecipients: resolvedCopies,
    }
    if (channel === 'whatsapp') {
      const clean = normalizeWaNumber(phone.trim())
      if (!clean) {
        return
      }
      setSending(true)
      try {
        await onSend('whatsapp', clean, {
          ...extras,
          bank: includeBank && !dedicatedWithdrawalHistory ? selectedBank : undefined,
          unit: includeLocation && !dedicatedWithdrawalHistory ? selectedUnit : undefined,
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
          ...extras,
          bank: includeBank && !dedicatedWithdrawalHistory ? selectedBank : undefined,
          unit: includeLocation && !dedicatedWithdrawalHistory ? selectedUnit : undefined,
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
          <DialogTitle className="uppercase tracking-wide text-[#2070A0]">
            {dedicatedWithdrawalHistory && dedicatedTitle ? dedicatedTitle : title}
          </DialogTitle>
          <DialogDescription className="uppercase text-xs">
            {dedicatedWithdrawalHistory && dedicatedDescription
              ? dedicatedDescription
              : description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* CANAL */}
          <div className="space-y-2">
            <Label className="text-xs uppercase font-bold text-[#2070A0]">Canal de envio</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleChannelChange('whatsapp')}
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
                onClick={() => handleChannelChange('email')}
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

          {/* DESTINATÁRIO LIVRE (editável) + lista suspensa de contatos do cadastro */}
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
                  setCopySyncedPhone(false)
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
              <ClientContactCombobox
                options={waRecipients}
                term={contactTerm}
                open={contactOpen}
                selected={selectedContact}
                channelLabel="WhatsApp"
                onTermChange={(v) => {
                  setContactTerm(v)
                  setContactOpen(true)
                }}
                onOpenChange={setContactOpen}
                onPick={handlePickContact}
              />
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
                  setCopySyncedEmail(false)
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
              <ClientContactCombobox
                options={emailRecipients}
                term={contactTerm}
                open={contactOpen}
                selected={selectedContact}
                channelLabel="e-mail"
                onTermChange={(v) => {
                  setContactTerm(v)
                  setContactOpen(true)
                }}
                onOpenChange={setContactOpen}
                onPick={handlePickContact}
              />
            </div>
          )}
          {selectedContact && (
            <p className="text-[11px] text-[#2070A0] font-semibold uppercase">
              Enviando como: {selectedContact.name}
              {selectedContact.role ? ` — ${selectedContact.role}` : ''}
            </p>
          )}

          {/* [0.0.1044] PESSOAS DO CADASTRO (cards 3/4/5): marcar quem recebe CÓPIA.
              Aparece sempre que o cliente tem pessoas com canal — sem pessoas,
              nada é exibido e o fluxo segue como era. */}
          {copyOptions.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
              <p className="text-xs uppercase font-bold text-[#2070A0]">
                Enviar também para (cards 3, 4 e 5 do cliente)
              </p>
              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {copyOptions.map((opt) => {
                  const checked = selectedCopies.includes(opt.key)
                  return (
                    <div key={opt.key} className="flex items-start gap-2">
                      <Checkbox
                        id={`send-copy-${channel}-${opt.key.replace(/[^a-zA-Z0-9]/g, '-')}`}
                        checked={checked}
                        onCheckedChange={() => toggleCopy(opt.key)}
                        className="mt-0.5"
                      />
                      <label
                        htmlFor={`send-copy-${channel}-${opt.key.replace(/[^a-zA-Z0-9]/g, '-')}`}
                        className="flex-1 cursor-pointer"
                      >
                        <span className="block text-xs font-bold uppercase text-[#22301E]">
                          {opt.name}
                        </span>
                        <span className="block text-[11px] text-[#64748B]">
                          {opt.role}
                          {' — '}
                          {channel === 'whatsapp'
                            ? formatWaDisplay(opt.whatsapp || opt.phone || '')
                            : opt.email}
                        </span>
                      </label>
                    </div>
                  )
                })}
              </div>
              {selectedCopies.length > 0 && (
                <p className="text-[11px] font-semibold text-[#2070A0]">
                  {selectedCopies.length} pessoa(s) selecionada(s) —{' '}
                  {channel === 'whatsapp'
                    ? 'cada uma abrirá um WhatsApp próprio com a mesma mensagem.'
                    : 'os e-mails irão em cópia (CC).'}
                </p>
              )}
            </div>
          )}

          {/* FORMATO DO DOCUMENTO: PDF anexado ou LINK público (LINK padrão).
              [0.0.1270] Oculto no modo DEDICADO do histórico de retirada — o envio
              sai sempre com o PDF do histórico anexado. */}
          {!dedicatedWithdrawalHistory && (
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
          )}

          {/* [0.0.1066] VALORES: SEM VALORES por padrão (tags de serviço sem R$) —
              [0.0.1270] oculto no modo DEDICADO (histórico não tem valores). */}
          {!dedicatedWithdrawalHistory && (
            <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
              <Label className="text-xs uppercase font-bold text-[#2070A0]">
                Valores das tags de serviço
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setHidePrices(false)}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition-colors ${
                    !hidePrices
                      ? 'border-[#2070A0] bg-[#2070A0]/10 text-[#2070A0]'
                      : 'border-[#2070A0]/25 text-[#2070A0] hover:bg-[#2070A0]/5'
                  }`}
                >
                  COM VALORES
                </button>
                <button
                  type="button"
                  onClick={() => setHidePrices(true)}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold uppercase transition-colors ${
                    hidePrices
                      ? 'border-[#2070A0] bg-[#2070A0]/10 text-[#2070A0]'
                      : 'border-[#2070A0]/25 text-[#2070A0] hover:bg-[#2070A0]/5'
                  }`}
                >
                  SEM VALORES
                </button>
              </div>
              <p className="text-[11px] text-[#64748B]">
                {hidePrices
                  ? 'As tags de serviço saem SEM os valores (R$) — quantidade e totais permanecem.'
                  : 'O envio sai COM os valores (R$) das tags de serviço.'}
              </p>
            </div>
          )}

          {/* O QUE ENVIAR — blocos independentes (proposta/OS) */}
          {enableExtras && (
            <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
              <p className="text-xs uppercase font-bold text-[#2070A0]">O que enviar</p>

              {/* BLOCO: PROPOSTA/LINK OU OS */}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-proposal"
                  checked={includeProposal}
                  onCheckedChange={(v) => setIncludeProposal(v === true)}
                  className="mt-0.5"
                />
                <label
                  htmlFor="send-include-proposal"
                  className="flex cursor-pointer items-center gap-1.5 text-xs font-bold uppercase text-[#22301E]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#2070A0]" />
                  {title?.toUpperCase().includes('ORDEM') ? 'Ordem de Serviço' : 'Proposta / Link'}
                </label>
              </div>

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

              {/* BLOCO: HORÁRIO DE FUNCIONAMENTO (cadastro da empresa) */}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-operating-hours"
                  checked={includeOperatingHours}
                  disabled={!hasOperatingHours}
                  onCheckedChange={(v) => setIncludeOperatingHours(v === true)}
                  className="mt-0.5"
                />
                <label
                  htmlFor="send-include-operating-hours"
                  className={`flex items-center gap-1.5 text-xs font-bold uppercase ${
                    hasOperatingHours ? 'cursor-pointer text-[#22301E]' : 'text-[#94A3B8]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 text-[#2070A0]" />
                  Horário de funcionamento
                </label>
              </div>
              {!hasOperatingHours && (
                <p className="ml-6 text-[10px] text-[#64748B]">
                  Sem horário cadastrado — preencha em /minha-empresa.
                </p>
              )}

              {/* BLOCO: HORÁRIO DE ENTREGA/RETIRADA (Minha Empresa — pickup_hours) */}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-pickup-hours"
                  checked={includePickupHoursText}
                  disabled={!hasPickupHours}
                  onCheckedChange={(v) => setIncludePickupHoursText(v === true)}
                  className="mt-0.5"
                />
                <label
                  htmlFor="send-include-pickup-hours"
                  className={`flex items-center gap-1.5 text-xs font-bold uppercase ${
                    hasPickupHours ? 'cursor-pointer text-[#22301E]' : 'text-[#94A3B8]'
                  }`}
                >
                  <PackageCheck className="h-3.5 w-3.5 text-[#2070A0]" />
                  Horário de entrega / retirada
                </label>
              </div>
              {includePickupHoursText && hasPickupHours && (
                <p className="ml-6 whitespace-pre-line text-[10px] text-[#64748B]">
                  {pickupHoursText}
                </p>
              )}
              {!hasPickupHours && (
                <p className="ml-6 text-[10px] text-[#64748B]">
                  Sem horário cadastrado — preencha em /minha-empresa.
                </p>
              )}

              <p className="text-[11px] text-[#64748B]">
                {someBlockSelected
                  ? 'A mensagem sai apenas com os blocos marcados.'
                  : 'MARQUE PELO MENOS UM ITEM PARA ENVIAR.'}
              </p>
            </div>
          )}

          {/* BLOCO: HISTÓRICO DE RETIRADA (só OS — 0.0.1267) — FORA do gate
          enableExtras para o REENVIAR da listagem (enableExtras=false)
          também exibir o checkbox. Gate próprio: enableWithdrawalHistory.
          [0.0.1270] Modo DEDICADO: bloco informativo (checkbox não é renderizado,
          o histórico é o único conteúdo do envio). */}
          {enableWithdrawalHistory && !dedicatedWithdrawalHistory && (
            <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-withdrawal-history"
                  checked={includeWithdrawalHistory}
                  disabled={!hasWithdrawalHistory}
                  onCheckedChange={(v) => setIncludeWithdrawalHistory(v === true)}
                  className="mt-0.5"
                />
                <label
                  htmlFor="send-include-withdrawal-history"
                  className={`flex items-center gap-1.5 text-xs font-bold uppercase ${
                    hasWithdrawalHistory ? 'cursor-pointer text-[#22301E]' : 'text-[#94A3B8]'
                  }`}
                >
                  <History className="h-3.5 w-3.5 text-[#2070A0]" />
                  Incluir histórico de retirada
                </label>
              </div>

              {/* [0.0.1300] BLOCO: AVISO DE MATERIAL FINALIZADO — logo abaixo do histórico */}
              <div className="flex items-start gap-2">
                <Checkbox
                  id="send-include-public-link"
                  checked={includePublicLink}
                  onCheckedChange={(v) => setIncludePublicLink(v === true)}
                  className="mt-0.5"
                />
                <label
                  htmlFor="send-include-public-link"
                  className="flex cursor-pointer items-center gap-1.5 text-xs font-bold uppercase text-[#22301E]"
                >
                  <Link2 className="h-3.5 w-3.5 text-[#2070A0]" />
                  Aviso de material finalizado
                </label>
              </div>
              {includePublicLink && (
                <p className="ml-6 text-[10px] text-[#64748B]">
                  A mensagem sai com o rodapé "🔗 Acompanhe sua OS" + o link público da OS (ao
                  abrir, o status vira CLIENTE AVISADO).
                </p>
              )}
              {includeWithdrawalHistory && hasWithdrawalHistory && (
                <p className="ml-6 text-[10px] text-[#64748B]">
                  O PDF do histórico de retirada sai como anexo ({withdrawalHistoryCount}{' '}
                  retirada(s) registrada(s)).
                </p>
              )}
              {!hasWithdrawalHistory && (
                <p className="ml-6 text-[10px] text-[#64748B]">
                  Sem retiradas registradas nesta OS.
                </p>
              )}
            </div>
          )}
          {enableWithdrawalHistory && dedicatedWithdrawalHistory && (
            <div className="space-y-2 rounded-xl border border-[#2070A0]/20 bg-[#2070A0]/[0.03] p-3">
              {hasWithdrawalHistory ? (
                <>
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#22301E]">
                    <History className="h-3.5 w-3.5 text-[#2070A0]" />
                    Conteúdo: histórico de retirada (PDF anexado)
                  </p>
                  <p className="ml-6 text-[10px] text-[#64748B]">
                    {withdrawalHistoryCount} retirada(s) registrada(s) nesta OS — sai apenas o
                    histórico (sem a OS completa: sem itens, valores ou link).
                  </p>
                </>
              ) : (
                <p className="text-[11px] font-bold text-red-600">
                  ESTA OS NÃO POSSUI RETIRADAS REGISTRADAS.
                </p>
              )}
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
