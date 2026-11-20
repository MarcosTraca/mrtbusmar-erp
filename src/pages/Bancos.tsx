import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  Landmark,
  Plus,
  Search,
  Upload,
  Edit2,
  Trash2,
  PowerOff,
  Power,
  Image as ImageIcon,
  Loader2,
  Check,
  Building2,
  CreditCard,
  QrCode,
  X,
  ShieldAlert,
  Star,
  CheckCircle2,
  AlertCircle,
  Copy,
  Maximize2,
  Send,
  ClipboardCopy,
  Mail,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { useModulePermission } from '@/hooks/use-module-permission'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import {
  getBanks,
  createBank,
  updateBank,
  deleteBank,
  setDefaultBank,
  setBankActive,
  getBankLogoUrl,
  getBankPixQrUrl,
  type BankModel,
  type PixKeyType,
} from '@/services/banks'
import { formatCpf, formatCnpj, formatPhone } from '@/services/externalLookup'
import {
  isValidRecipientEmail,
  isValidWaNumber,
  formatWaDisplay,
  normalizeWaNumber,
} from '@/lib/recipientUtils'
import {
  searchBrazilianBanks,
  validatePixKey,
  type BrazilianBankOption,
} from '@/services/bankDirectory'
import { getClients, type ClientModel } from '@/services/clients'
import {
  collectClientRecipients,
  getCadastroEmail,
  getCadastroWhatsApp,
  type ClientRecipientOption,
} from '@/lib/clientRecipients'
import { ClientContactCombobox } from '@/components/ClientContactCombobox'
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'
import { buildGreeting } from '@/lib/sendPayloads'
import {
  EmailClientChoiceModal,
  getPreferredEmailClient,
  setPreferredEmailClient,
  openEmailComposer,
} from '@/components/EmailClientChoiceModal'
import type { EmailClientOption } from '@/components/EmailClientChoiceModal'

const PIX_KEY_TYPES: PixKeyType[] = ['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Aleatória']

/**
 * Cliente "livre" (destinatário digitado fora do cadastro) para o fluxo de envio:
 * só carrega id vazio e nome — os demais campos são acessados com segurança nos helpers.
 */
function makeFallbackClient(displayName: string): ClientModel {
  return {
    id: '',
    name: displayName || 'CLIENTE',
  } as unknown as ClientModel
}

export function Bancos() {
  const { toast } = useToast()
  const { user } = useAuth()
  const { canAdd, canUpdate, canDelete, canSend, canDeactivate, isAdmin } =
    useModulePermission('bancos')
  const canSendMessages = useMessagingPermission()
  // Envio de dados bancários: role rule can_send OU permissão de mensagens (ex.: COMERCIAL)
  const canSendBankData = isAdmin || canSend || canSendMessages
  // Desativar/reativar: controlado pela coluna DESATIVAR da matriz /permissoes
  const canToggleActive = isAdmin || canDeactivate

  const [loading, setLoading] = useState(true)
  const [banks, setBanks] = useState<BankModel[]>([])
  const [search, setSearch] = useState('')

  // Modal formulário (Criar / Editar)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingBank, setEditingBank] = useState<BankModel | null>(null)
  const [saving, setSaving] = useState(false)

  // Campos do formulário
  const [name, setName] = useState('')
  const [bankNumber, setBankNumber] = useState('')
  const [agency, setAgency] = useState('')
  const [account, setAccount] = useState('')
  const [pixKeyType, setPixKeyType] = useState<PixKeyType>('CNPJ')
  const [pixKey, setPixKey] = useState('')
  const [isDefault, setIsDefault] = useState(false)

  // Autocomplete do Nome do Banco
  const [suggestions, setSuggestions] = useState<BrazilianBankOption[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const autocompleteRef = useRef<HTMLDivElement>(null)

  // Validação inline da Chave Pix
  const [pixError, setPixError] = useState<string | null>(null)
  const [pixTouched, setPixTouched] = useState(false)

  // Estado para definir banco padrão a partir do card
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null)

  // Estado para desativar/reativar banco a partir do card
  const [togglingActiveId, setTogglingActiveId] = useState<string | null>(null)

  // ===== Tarefa 2: Envio de dados bancários ao cliente =====
  const [sendModalOpen, setSendModalOpen] = useState(false)
  const [sendBank, setSendBank] = useState<BankModel | null>(null)
  const [clients, setClients] = useState<ClientModel[]>([])
  const [clientsLoading, setClientsLoading] = useState(false)
  const [sendClientId, setSendClientId] = useState('')
  const [sendChannel, setSendChannel] = useState<'whatsapp' | 'email'>('whatsapp')
  const [sending, setSending] = useState(false)
  const [sendingLabel, setSendingLabel] = useState('')
  // Destinatário livre: WhatsApp e e-mail digitáveis (não presos ao cadastro do cliente)
  const [sendPhone, setSendPhone] = useState('')
  const [sendPhoneTouched, setSendPhoneTouched] = useState(false)
  const [sendEmail, setSendEmail] = useState('')
  const [sendEmailTouched, setSendEmailTouched] = useState(false)
  // Nome livre do destinatário (quando não escolher cliente da lista)
  const [sendRecipientName, setSendRecipientName] = useState('')

  // ===== Lista suspensa de contatos do cliente (autopreenchimento por nome/departamento) =====
  const [sendContactTerm, setSendContactTerm] = useState('')
  const [sendContactOpen, setSendContactOpen] = useState(false)
  const [selectedSendContact, setSelectedSendContact] = useState<ClientRecipientOption | null>(null)
  const sendSendContactOptions = useMemo<ClientRecipientOption[]>(
    () => collectClientRecipients(clients.find((c) => c.id === sendClientId) || null),
    [clients, sendClientId],
  )
  // Autopreenche o campo de destino ao escolher um contato da lista (nome sai no envio)
  const handlePickSendContact = (opt: ClientRecipientOption) => {
    setSelectedSendContact(opt)
    setSendRecipientName(opt.name)
    if (sendChannel === 'whatsapp') {
      setSendPhoneTouched(true)
      setSendPhone(formatWaDisplay(opt.whatsapp || opt.phone || ''))
    } else {
      setSendEmailTouched(true)
      setSendEmail(opt.email || '')
    }
    setSendContactOpen(false)
  }
  // Autopreenchimento do canal (WhatsApp/e-mail do cadastro) ao trocar canal ou cliente
  useEffect(() => {
    if (sendSendContactOptions.length === 1) {
      const only = sendSendContactOptions[0]
      setSelectedSendContact(only)
      setSendRecipientName(only.name)
    }
    if (sendChannel === 'whatsapp') {
      const wa = getCadastroWhatsApp(clients.find((c) => c.id === sendClientId) || null)
      setSendPhoneTouched(true)
      setSendPhone(wa ? formatWaDisplay(wa) : '')
    } else {
      const em = getCadastroEmail(clients.find((c) => c.id === sendClientId) || null)
      setSendEmailTouched(true)
      setSendEmail(em)
    }
  }, [sendChannel, sendClientId])
  // Limpa seleção de contato quando o cliente muda
  useEffect(() => {
    setSelectedSendContact(null)
    setSendContactTerm('')
    setSendContactOpen(false)
  }, [sendClientId])

  // Modal de escolha de cliente de e-mail (padrão proposta/OS)
  const [emailChoiceOpen, setEmailChoiceOpen] = useState(false)
  const [pendingEmailContext, setPendingEmailContext] = useState<{
    client: ClientModel
    bank: BankModel
    email?: string
  } | null>(null)
  const [sendingPreview, setSendingPreview] = useState('')
  const [copiedPreview, setCopiedPreview] = useState(false)
  const [collaboratorSignature, setCollaboratorSignature] = useState('Equipe MRT Busmar')

  // Drag and drop do logotipo
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)

  // QR Code PIX (imagem anexa)
  const [pixQrFile, setPixQrFile] = useState<File | null>(null)
  const [pixQrPreview, setPixQrPreview] = useState<string | null>(null)
  const [removeExistingPixQr, setRemoveExistingPixQr] = useState(false)
  const [isDraggingPixQr, setIsDraggingPixQr] = useState(false)
  const pixQrInputRef = useRef<HTMLInputElement>(null)

  // Visualização ampliada do QR Code
  const [qrViewerUrl, setQrViewerUrl] = useState<string | null>(null)

  // Copiar chave PIX (feedback "copiado")
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Modal exclusão
  const [deleteModalOpen, setDeleteModalOpen] = useState(false)
  const [bankToDelete, setBankToDelete] = useState<BankModel | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = async (query = '') => {
    try {
      setLoading(true)
      const data = await getBanks(query)
      setBanks(data)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao carregar bancos',
        description: err?.message || 'Falha ao buscar os registros bancários.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Busca com debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      loadData(search)
    }, 250)
    return () => clearTimeout(timer)
  }, [search])

  // Fecha sugestões ao clicar fora
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Carrega assinatura do colaborador logado (para a mensagem de envio)
  useEffect(() => {
    getLoggedCollaboratorSignature(user)
      .then((sig) => setCollaboratorSignature(sig || 'Equipe MRT Busmar'))
      .catch(() => setCollaboratorSignature('Equipe MRT Busmar'))
  }, [user])

  // Valida chave Pix sempre que muda tipo ou valor
  useEffect(() => {
    if (!pixKey.trim()) {
      setPixError(null)
      return
    }
    const res = validatePixKey(pixKeyType, pixKey)
    if (!res.isValid) {
      setPixError(res.errorMessage || 'Chave Pix inválida.')
    } else {
      setPixError(null)
    }
  }, [pixKey, pixKeyType])

  const openCreateModal = () => {
    if (!canAdd && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para cadastrar bancos.',
        variant: 'destructive',
      })
      return
    }
    setEditingBank(null)
    setName('')
    setBankNumber('')
    setAgency('')
    setAccount('')
    setPixKeyType('CNPJ')
    setPixKey('')
    setIsDefault(banks.length === 0) // Se for o primeiro, sugere marcado
    setPixError(null)
    setPixTouched(false)
    setSuggestions([])
    setShowSuggestions(false)
    setLogoFile(null)
    setLogoPreview(null)
    setRemoveExistingLogo(false)
    setPixQrFile(null)
    setPixQrPreview(null)
    setRemoveExistingPixQr(false)
    setModalOpen(true)
  }

  const openEditModal = (bank: BankModel) => {
    if (!canUpdate && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para editar bancos.',
        variant: 'destructive',
      })
      return
    }
    setEditingBank(bank)
    setName(bank.name || '')
    setBankNumber(bank.bank_number || '')
    setAgency(bank.agency || '')
    setAccount(bank.account || '')
    setPixKeyType((bank.pix_key_type as PixKeyType) || 'CNPJ')
    setPixKey(bank.pix_key || '')
    setIsDefault(Boolean(bank.is_default))
    setPixError(null)
    setPixTouched(false)
    setSuggestions([])
    setShowSuggestions(false)
    setLogoFile(null)
    setLogoPreview(getBankLogoUrl(bank))
    setRemoveExistingLogo(false)
    setPixQrFile(null)
    setPixQrPreview(getBankPixQrUrl(bank))
    setRemoveExistingPixQr(false)
    setModalOpen(true)
  }

  // Manipulação de arquivos / Drag and drop
  const handleLogoFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Arquivo inválido',
        description: 'Por favor, selecione uma imagem válida (PNG, JPG, WEBP ou SVG).',
        variant: 'destructive',
      })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'Arquivo muito grande',
        description: 'O logotipo deve ter no máximo 5MB.',
        variant: 'destructive',
      })
      return
    }
    setLogoFile(file)
    setRemoveExistingLogo(false)
    const previewUrl = URL.createObjectURL(file)
    setLogoPreview(previewUrl)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleLogoFile(e.dataTransfer.files[0])
    }
  }

  const handleRemoveLogo = () => {
    setLogoFile(null)
    setLogoPreview(null)
    setRemoveExistingLogo(true)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Manipulação do QR Code PIX (upload / drag and drop)
  const handlePixQrFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Arquivo inválido',
        description: 'Por favor, selecione uma imagem válida (PNG, JPG, WEBP ou SVG).',
        variant: 'destructive',
      })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'Arquivo muito grande',
        description: 'A imagem do QR Code deve ter no máximo 5MB.',
        variant: 'destructive',
      })
      return
    }
    setPixQrFile(file)
    setRemoveExistingPixQr(false)
    setPixQrPreview(URL.createObjectURL(file))
  }

  const handlePixQrDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDraggingPixQr(true)
  }

  const handlePixQrDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDraggingPixQr(false)
  }

  const handlePixQrDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDraggingPixQr(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handlePixQrFile(e.dataTransfer.files[0])
    }
  }

  const handleRemovePixQr = () => {
    setPixQrFile(null)
    setPixQrPreview(null)
    setRemoveExistingPixQr(true)
    if (pixQrInputRef.current) pixQrInputRef.current.value = ''
  }

  // Copia a chave PIX para a área de transferência com feedback visual
  const handleCopyPixKey = async (bank: BankModel) => {
    if (!bank.pix_key) return
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(bank.pix_key)
      } else {
        const ta = document.createElement('textarea')
        ta.value = bank.pix_key
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopiedId(bank.id)
      toast({
        title: 'Chave PIX copiada!',
        description: `A chave PIX do banco "${bank.name}" foi copiada para a área de transferência.`,
      })
      setTimeout(() => setCopiedId((cur) => (cur === bank.id ? null : cur)), 2500)
    } catch (err) {
      console.error(err)
      toast({
        title: 'Não foi possível copiar',
        description: 'Copie manualmente selecionando o texto da chave.',
        variant: 'destructive',
      })
    }
  }

  // ===== Tarefa 2: Envio de dados bancários ao cliente =====

  // Monta a mensagem de dados bancários (whatsapp com asteriscos, e-mail sem)
  const buildBankDataMessage = (
    bank: BankModel,
    client: ClientModel,
    channel: 'whatsapp' | 'email',
  ) => {
    const cleanKey = (bank.pix_key || '').trim()
    const cleanAgency = (bank.agency || '').trim()
    const cleanAccount = (bank.account || '').trim()
    const bankNumber = (bank.bank_number || '').trim()
    // [0.0.862] Saudação com o nome do CONTATO escolhido no modal (sendRecipientName);
    // sem contato, cai no nome do cliente e, sem nenhum, sai "Olá!" — nunca 'CLIENTE'.
    const contactName = client.id ? sendRecipientName : ''

    let msg = ''
    msg +=
      channel === 'whatsapp'
        ? '*DADOS BANCÁRIOS PARA PAGAMENTO*\n\n'
        : 'DADOS BANCÁRIOS PARA PAGAMENTO\n\n'
    msg += `${buildGreeting(client, contactName)}\n\nSeguem os dados bancários da MRT Busmar para pagamento:\n\n`
    msg += `*Banco:* ${bank.name}${bankNumber ? ` (${bankNumber})` : ''}\n`
    if (cleanAgency) msg += `*Agência:* ${cleanAgency}\n`
    if (cleanAccount) msg += `*Conta:* ${cleanAccount}\n`
    if (cleanKey) msg += `*Chave PIX (${bank.pix_key_type || 'CNPJ'}):* ${cleanKey}\n`
    if (cleanKey) msg += `\n_chave PIX copiável_ (toque para copiar):\n${cleanKey}\n`
    if (getBankPixQrUrl(bank)) {
      msg += `\nO QR Code PIX está anexado a esta mensagem / disponível no sistema.\n`
    }
    msg += `\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,\n${collaboratorSignature}`
    return channel === 'whatsapp' ? msg : msg.replace(/\*/g, '')
  }

  const openSendModal = async (bank: BankModel) => {
    if (!bank.pix_key && !getBankPixQrUrl(bank)) {
      toast({
        title: 'Banco sem dados PIX',
        description: `O banco "${bank.name}" não possui chave PIX nem QR Code cadastrados. Edite o cadastro antes de enviar.`,
        variant: 'destructive',
      })
      return
    }
    setSendBank(bank)
    setSendClientId('')
    setSendChannel('whatsapp')
    setSendPhone('')
    setSendPhoneTouched(false)
    setSendEmail('')
    setSendEmailTouched(false)
    setSendRecipientName('')
    setSendModalOpen(true)
    setSendingPreview('')

    if (clients.length === 0) {
      setClientsLoading(true)
      try {
        const list = await getClients()
        setClients(list)
      } catch (err) {
        console.error(err)
        toast({
          title: 'Erro ao carregar clientes',
          description: 'Não foi possível carregar a lista de clientes.',
          variant: 'destructive',
        })
      } finally {
        setClientsLoading(false)
      }
    }
  }

  const closeSendModal = () => {
    setSendModalOpen(false)
    setSendBank(null)
    setSendClientId('')
    setSendPhone('')
    setSendEmail('')
    setSendRecipientName('')
    setSending(false)
    setSendingLabel('')
  }

  const getSendTargetPhone = (client: ClientModel): string => {
    const raw = client.purchase_whatsapp || client.finance_whatsapp || client.whatsapp || ''
    const clean = raw.replace(/\D/g, '')
    return clean ? (clean.length <= 11 ? `55${clean}` : clean) : ''
  }

  const getSendTargetEmail = (client: ClientModel): string => {
    return client.finance_email || client.invoice_email || client.email || ''
  }

  const executeSend = async (
    client: ClientModel,
    bank: BankModel,
    channel: 'whatsapp' | 'email',
    freePhone?: string,
    freeEmail?: string,
  ) => {
    setSending(true)
    setSendingLabel(channel === 'whatsapp' ? 'WHATSAPP' : 'E-MAIL')
    try {
      const msg = buildBankDataMessage(bank, client, channel)
      if (channel === 'whatsapp') {
        const phone = freePhone || getSendTargetPhone(client)
        const waUrl = phone
          ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
          : `https://wa.me/?text=${encodeURIComponent(msg)}`
        window.open(waUrl, '_blank')
        toast({
          title: 'WhatsApp aberto!',
          description: `Dados bancários do banco "${bank.name}" prontos para envio (número: ${phone || 'a escolher'}).`,
        })
      } else {
        openEmailComposer(
          'desktop',
          freeEmail || getSendTargetEmail(client),
          `Dados Bancários MRT Busmar — ${bank.name}`,
          msg,
        )
        toast({
          title: 'E-mail preparado!',
          description: `Dados bancários do banco "${bank.name}" prontos para envio a ${freeEmail || getSendTargetEmail(client)}.`,
        })
      }
      closeSendModal()
    } catch (err) {
      console.error(err)
      toast({
        title: 'Erro ao preparar envio',
        description: 'Tente novamente ou copie os dados manualmente.',
        variant: 'destructive',
      })
    } finally {
      setSending(false)
      setSendingLabel('')
    }
  }

  const handleSendPhoneChange = (val: string) => {
    setSendPhoneTouched(true)
    setSendPhone(formatWaDisplay(val))
  }

  const handleSendConfirm = async () => {
    const bank = sendBank
    if (!bank) return
    const client = clients.find((c) => c.id === sendClientId)
    const freeName = sendRecipientName.trim()

    if (sendChannel === 'whatsapp') {
      // Destinatário livre: usa o número digitado; se nada digitado, tenta o do cliente
      const phone = normalizeWaNumber(sendPhone) || (client ? getSendTargetPhone(client) : '')
      if (!phone) {
        toast({
          title: 'Informe o número de WhatsApp',
          description:
            'Digite o número com DDD (e DDI 55 opcional) ou selecione um cliente cadastrado.',
          variant: 'destructive',
        })
        return
      }
      const effectiveClient: ClientModel = client || makeFallbackClient(freeName)
      await executeSend(effectiveClient, bank, 'whatsapp', phone)
    } else {
      // E-mail: destinatário livre digitado tem prioridade; senão, o do cliente
      const freeEmail = sendEmail.trim()
      const email = freeEmail || (client ? getSendTargetEmail(client) : '')
      if (!email || !isValidRecipientEmail(email)) {
        toast({
          title: 'Informe um e-mail válido',
          description:
            'Digite o e-mail do destinatário (pode ser um que não esteja no cadastro) ou selecione um cliente.',
          variant: 'destructive',
        })
        return
      }
      const effectiveClient: ClientModel = client || makeFallbackClient(freeName)

      // E-mail: usa o mesmo modal de escolha de cliente de e-mail usado na proposta/OS
      if (getPreferredEmailClient()) {
        await executeSend(effectiveClient, bank, 'email', undefined, email)
      } else {
        setPendingEmailContext({ client: effectiveClient, bank, email })
        setEmailChoiceOpen(true)
      }
    }
  }

  // Callback do modal de escolha de cliente de e-mail (padrão proposta/OS)
  const handleEmailChoice = async (option: EmailClientOption, remember: boolean) => {
    if (remember) setPreferredEmailClient(option)
    const ctx = pendingEmailContext
    setPendingEmailContext(null)
    if (!ctx) return
    const msg = buildBankDataMessage(ctx.bank, ctx.client, 'email')
    openEmailComposer(
      option,
      ctx.email || getSendTargetEmail(ctx.client),
      `Dados Bancários MRT Busmar — ${ctx.bank.name}`,
      msg,
    )
    toast({
      title: 'E-mail preparado!',
      description: `Dados bancários do banco "${ctx.bank.name}" prontos para envio a ${ctx.email || getSendTargetEmail(ctx.client)}.`,
    })
    closeSendModal()
  }

  // Copia a pré-visualização da mensagem para a área de transferência
  const handleCopyPreview = async () => {
    if (!sendingPreview) return
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(sendingPreview)
      } else {
        const ta = document.createElement('textarea')
        ta.value = sendingPreview
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
      }
      setCopiedPreview(true)
      setTimeout(() => setCopiedPreview(false), 2000)
    } catch (err) {
      console.error(err)
    }
  }

  // Manipulação da digitação do Nome do Banco com busca de sugestões
  const handleNameChange = (val: string) => {
    setName(val)
    if (val.trim().length >= 2) {
      const found = searchBrazilianBanks(val, 8)
      setSuggestions(found)
      setShowSuggestions(found.length > 0)
    } else {
      setSuggestions([])
      setShowSuggestions(false)
    }
  }

  // Ao selecionar uma sugestão do dropdown
  const handleSelectBankSuggestion = (item: BrazilianBankOption) => {
    const chosenName = item.shortName || item.name
    setName(chosenName)
    setBankNumber(item.code)
    setShowSuggestions(false)
    toast({
      title: 'Banco selecionado',
      description: `Código FEBRABAN preenchido automaticamente: ${item.code}`,
    })
  }

  // Formatação dinâmica da chave Pix conforme o tipo selecionado
  const handlePixKeyChange = (val: string) => {
    setPixTouched(true)
    let formatted = val
    if (pixKeyType === 'CPF') {
      formatted = formatCpf(val)
    } else if (pixKeyType === 'CNPJ') {
      formatted = formatCnpj(val)
    } else if (pixKeyType === 'Telefone') {
      // Se não começa com +, aplica formatação brasileira
      if (!val.startsWith('+')) {
        formatted = formatPhone(val)
      }
    } else if (pixKeyType === 'E-mail') {
      formatted = val // mantém letras minúsculas e formato de e-mail original
    }
    setPixKey(formatted)
  }

  const handlePixKeyTypeChange = (newType: PixKeyType) => {
    setPixKeyType(newType)
    // Se a chave existente já estava preenchida, revalida
    if (pixKey.trim()) {
      setPixTouched(true)
    }
  }

  const getPixPlaceholder = () => {
    switch (pixKeyType) {
      case 'CPF':
        return '000.000.000-00'
      case 'CNPJ':
        return '00.000.000/0000-00'
      case 'Telefone':
        return '(21) 97993-0116 ou +5521979930116'
      case 'E-mail':
        return 'financeiro@empresa.com.br'
      case 'Aleatória':
        return '123e4567-e89b-12d3-a456-426614174000'
      default:
        return '00.000.000/0000-00'
    }
  }

  // Ação rápida: definir como padrão direto no card
  const handleSetDefaultFromCard = async (bank: BankModel) => {
    if (!canUpdate && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para alterar o banco padrão.',
        variant: 'destructive',
      })
      return
    }

    if (bank.is_default) {
      // Já é o padrão
      return
    }

    setSettingDefaultId(bank.id)
    try {
      await setDefaultBank(bank.id)
      toast({
        title: 'Banco padrão definido!',
        description: `"${bank.name}" agora é a conta bancária padrão da empresa para recebimentos.`,
      })
      await loadData(search)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao definir banco padrão',
        description: err?.message || 'Falha ao atualizar o banco padrão.',
        variant: 'destructive',
      })
    } finally {
      setSettingDefaultId(null)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast({
        title: 'Nome obrigatório',
        description: 'Informe o nome da instituição bancária.',
        variant: 'destructive',
      })
      return
    }

    // Validação da Chave Pix se preenchida
    if (pixKey.trim()) {
      const validation = validatePixKey(pixKeyType, pixKey)
      if (!validation.isValid) {
        setPixTouched(true)
        setPixError(validation.errorMessage || 'Chave Pix inválida.')
        toast({
          title: 'Chave Pix inválida',
          description: validation.errorMessage || 'Corrija a chave Pix antes de salvar.',
          variant: 'destructive',
        })
        return
      }
    }

    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        bank_number: bankNumber.trim() || undefined,
        agency: agency.trim() || undefined,
        account: account.trim() || undefined,
        pix_key_type: pixKeyType,
        pix_key: pixKey.trim() || undefined,
        is_default: isDefault,
      }

      if (editingBank) {
        await updateBank(
          editingBank.id,
          payload,
          logoFile,
          removeExistingLogo,
          pixQrFile,
          removeExistingPixQr,
        )
        toast({
          title: 'Banco atualizado com sucesso!',
          description: `Os dados de "${name}" foram salvos.${isDefault ? ' Definido como padrão.' : ''}`,
        })
      } else {
        await createBank(payload, logoFile, pixQrFile)
        toast({
          title: 'Banco cadastrado com sucesso!',
          description: `"${name}" foi adicionado ao sistema.${isDefault ? ' Definido como padrão.' : ''}`,
        })
      }

      setModalOpen(false)
      loadData(search)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao salvar banco',
        description: err?.message || 'Falha ao salvar o registro no banco de dados.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // Ação rápida: desativar/reativar direto no card (soft disable)
  const handleToggleActiveFromCard = async (bank: BankModel) => {
    if (!canToggleActive) {
      toast({
        title: 'Permissão negada',
        description: 'Você não tem permissão para desativar bancos.',
        variant: 'destructive',
      })
      return
    }

    const novoStatus = !bank.ativo
    setTogglingActiveId(bank.id)
    try {
      await setBankActive(bank.id, novoStatus)
      toast({
        title: novoStatus ? 'Banco reativado!' : 'Banco desativado!',
        description: novoStatus
          ? `"${bank.name}" voltou a ficar disponível para seleção em envios.`
          : `"${bank.name}" segue na listagem, mas não aparece mais nos seletores de envio.`,
      })
      await loadData(search)
    } catch (err: any) {
      console.error(err)
      toast({
        title: 'Erro ao alterar status do banco',
        description: err?.message || 'Falha ao atualizar o status do banco.',
        variant: 'destructive',
      })
    } finally {
      setTogglingActiveId(null)
    }
  }

  const confirmDelete = (bank: BankModel) => {
    if (!canDelete && !isAdmin) {
      toast({
        title: 'Permissão negada',
        description: 'Apenas administradores podem excluir cadastros bancários.',
        variant: 'destructive',
      })
      return
    }
    setBankToDelete(bank)
    setDeleteModalOpen(true)
  }

  const handleDelete = async () => {
    if (!bankToDelete) return
    setDeleting(true)
    try {
      await deleteBank(bankToDelete.id)
      toast({
        title: 'Banco excluído',
        description: `O banco "${bankToDelete.name}" foi removido do sistema.`,
      })
      setDeleteModalOpen(false)
      setBankToDelete(null)
      loadData(search)
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir banco',
        description: err?.message || 'Falha ao remover o registro.',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto animate-fade-in pb-12">
      {/* Cabeçalho / Banner Superior — Padrão Azul MRT Busmar (#2070A0) (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-4 sm:p-5 text-white shadow-[0_6px_24px_rgba(32,112,160,0.2)] border border-[#2070A0]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-white border border-white/30 uppercase">
              MÓDULO FINANCEIRO & CONTAS
            </span>
            <span className="text-[11px] text-white/80 uppercase font-semibold">MRT BUSMAR RJ</span>
          </div>
          <h1 className="font-serif italic font-bold text-xl sm:text-2xl text-white mt-0.5 uppercase">
            CADASTRO DE BANCOS
          </h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5 max-w-2xl uppercase">
            GERENCIE AS CONTAS BANCÁRIAS OFICIAIS, AGÊNCIAS, CONTAS CORRENTES E CHAVES PIX DA
            EMPRESA PARA RECEBIMENTOS, EMISSÃO DE BOLETOS E DADOS DE FATURAMENTO.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(canAdd || isAdmin) && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-9 px-3.5 rounded-xl bg-white hover:bg-[#E5EFF6] text-[#2070A0] text-xs font-bold flex items-center gap-1.5 shadow-md uppercase"
            >
              <Plus className="h-4 w-4" /> NOVO BANCO
            </Button>
          )}
        </div>
      </div>

      {/* Barra de Busca e Filtros — Padrão Azul MRT Busmar (Compacto) */}
      <div className="bg-gradient-to-r from-[#2070A0] via-[#1B5E86] to-[#154C6D] rounded-2xl p-3 sm:p-3.5 text-white shadow-[0_4px_18px_rgba(32,112,160,0.18)] border border-[#2070A0]/40 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-white/80 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            placeholder="BUSCAR POR NOME DO BANCO, NÚMERO, AGÊNCIA, CONTA OU CHAVE PIX..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 pl-10 rounded-xl bg-white/10 border-white/20 text-white placeholder:text-white/60 text-xs uppercase"
          />
        </div>
        <span className="text-xs text-white/90 font-semibold whitespace-nowrap hidden sm:inline uppercase">
          {banks.length} {banks.length === 1 ? 'BANCO CADASTRADO' : 'BANCOS CADASTRADOS'}
        </span>
      </div>

      {/* Grid de Bancos */}
      {loading ? (
        <div className="py-24 text-center">
          <Loader2 className="h-8 w-8 animate-spin rounded-full text-[#2070A0] mx-auto mb-2" />
          <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
            CARREGANDO BANCOS...
          </p>
        </div>
      ) : banks.length === 0 ? (
        <div className="bg-white dark:bg-[#141E2B] rounded-3xl p-12 text-center border border-[#D6E3EE] dark:border-[#203144] space-y-3">
          <Landmark className="h-12 w-12 text-[#8EABC0] mx-auto stroke-[1.5]" />
          <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-white uppercase">
            NENHUM BANCO ENCONTRADO
          </h3>
          <p className="text-xs text-[#5A6D80] dark:text-[#8EABC0] max-w-md mx-auto uppercase">
            {search
              ? 'Nenhum registro coincide com sua pesquisa. Tente outros termos.'
              : 'Nenhuma conta bancária foi cadastrada ainda. Clique no botão acima para adicionar a primeira conta da empresa.'}
          </p>
          {(canAdd || isAdmin) && !search && (
            <Button
              type="button"
              onClick={openCreateModal}
              className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white text-xs font-semibold uppercase"
            >
              <Plus className="h-4 w-4 mr-1.5" /> CADASTRAR PRIMEIRO BANCO
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {banks.map((bank) => {
            const logoUrl = getBankLogoUrl(bank)
            const isThisDefault = Boolean(bank.is_default)
            // Bancos criados antes da migração do campo ativo: undefined = ativo
            const isActive = bank.ativo !== false
            return (
              <div
                key={bank.id}
                className={`bg-white dark:bg-[#141E2B] rounded-3xl p-6 border transition-all flex flex-col justify-between space-y-4 relative ${
                  isThisDefault
                    ? 'border-[#2070A0] dark:border-[#6DB8E8] shadow-[0_6px_24px_rgba(32,112,160,0.18)] ring-2 ring-[#2070A0]/30'
                    : 'border-[#D6E3EE] dark:border-[#203144] shadow-[0_4px_20px_rgba(32,112,160,0.05)] hover:shadow-md'
                }`}
              >
                <div className="space-y-4">
                  {/* Banner interno do Card com Logo, Dados e Barra de Ações Bem Posicionada */}
                  <div
                    className={`flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#D6E3EE]/70 dark:border-[#203144] ${
                      isActive ? '' : 'opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="h-14 w-14 rounded-2xl bg-[#F2F7FA] dark:bg-[#1B2838] border border-[#D6E3EE] dark:border-[#203144] flex items-center justify-center p-2 shrink-0 overflow-hidden shadow-2xs">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={bank.name}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <Landmark className="h-6 w-6 text-[#2070A0]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-white leading-tight uppercase truncate">
                            {bank.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="text-[11px] font-mono font-semibold text-[#1B5E86] dark:text-[#6DB8E8] bg-[#E5EFF6] dark:bg-[#1B2838] px-2 py-0.5 rounded inline-block uppercase">
                            Nº {bank.bank_number || '000'}
                          </span>
                          {isThisDefault && (
                            <Badge className="bg-[#2070A0] hover:bg-[#1B5E86] text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs uppercase">
                              <Star className="h-2.5 w-2.5 fill-current" /> PADRÃO
                            </Badge>
                          )}
                          {!isActive && (
                            <Badge className="bg-[#C76A5A] hover:bg-[#A85244] text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs uppercase">
                              <PowerOff className="h-2.5 w-2.5" /> INATIVO
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Barra de Ações dentro do banner do card: Desativar, Favoritar, Editar e Excluir (somente ícones) */}
                    <div className="flex items-center gap-1 self-end sm:self-start shrink-0 bg-[#F2F7FA] dark:bg-[#1B2838] p-1 rounded-xl border border-[#D6E3EE] dark:border-[#203144]">
                      {canToggleActive && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={togglingActiveId === bank.id}
                          onClick={() => handleToggleActiveFromCard(bank)}
                          className={`h-8 w-8 p-0 rounded-lg transition-colors flex items-center justify-center ${
                            isActive
                              ? 'text-[#5A6D80] dark:text-[#8EABC0] hover:text-[#C76A5A] hover:bg-white dark:hover:bg-[#141E2B]'
                              : 'text-[#2070A0] dark:text-[#6DB8E8] hover:bg-white dark:hover:bg-[#141E2B]'
                          }`}
                          title={
                            isActive
                              ? 'DESATIVAR BANCO (SAI DOS SELETORES DE ENVIO)'
                              : 'REATIVAR BANCO'
                          }
                          aria-label={
                            isActive
                              ? 'DESATIVAR BANCO (SAI DOS SELETORES DE ENVIO)'
                              : 'REATIVAR BANCO'
                          }
                        >
                          {togglingActiveId === bank.id ? (
                            <Loader2 className="h-4 w-4 animate-spin text-current" />
                          ) : isActive ? (
                            <PowerOff className="h-4 w-4" />
                          ) : (
                            <Power className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      {canSendBankData && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openSendModal(bank)}
                          className="h-8 w-8 p-0 rounded-lg text-[#1B5E86] dark:text-[#6DB8E8] hover:text-[#2070A0] hover:bg-white dark:hover:bg-[#141E2B] transition-colors flex items-center justify-center"
                          title="ENVIAR DADOS BANCÁRIOS AO CLIENTE"
                          aria-label="ENVIAR DADOS BANCÁRIOS AO CLIENTE"
                        >
                          <Send className="h-4 w-4" />
                        </Button>
                      )}
                      {(canUpdate || isAdmin) && (
                        <>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={settingDefaultId === bank.id}
                            onClick={() => handleSetDefaultFromCard(bank)}
                            className={`h-8 w-8 p-0 rounded-lg transition-colors flex items-center justify-center ${
                              isThisDefault
                                ? 'text-white bg-[#2070A0] hover:bg-[#1B5E86] border border-[#2070A0] shadow-2xs'
                                : 'text-[#5A6D80] dark:text-[#8EABC0] hover:text-[#2070A0] dark:hover:text-[#6DB8E8] hover:bg-white dark:hover:bg-[#141E2B]'
                            }`}
                            title={
                              isThisDefault
                                ? 'CONTA BANCÁRIA PADRÃO (FAVORITA)'
                                : 'DEFINIR COMO BANCO PADRÃO (FAVORITAR)'
                            }
                            aria-label={
                              isThisDefault
                                ? 'CONTA BANCÁRIA PADRÃO (FAVORITA)'
                                : 'DEFINIR COMO BANCO PADRÃO (FAVORITAR)'
                            }
                          >
                            {settingDefaultId === bank.id ? (
                              <Loader2 className="h-4 w-4 animate-spin text-current" />
                            ) : (
                              <Star
                                className={`h-4 w-4 ${
                                  isThisDefault
                                    ? 'fill-white text-white drop-shadow-xs'
                                    : 'text-current'
                                }`}
                              />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(bank)}
                            className="h-8 w-8 p-0 rounded-lg text-[#1B5E86] dark:text-[#6DB8E8] hover:text-[#2070A0] hover:bg-white dark:hover:bg-[#141E2B] transition-colors flex items-center justify-center"
                            title="EDITAR CADASTRO DO BANCO"
                            aria-label="EDITAR CADASTRO DO BANCO"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      {(canDelete || isAdmin) && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => confirmDelete(bank)}
                          className="h-8 w-8 p-0 rounded-lg text-[#C76A5A] hover:text-[#A84B3D] hover:bg-[#FDF0EE] dark:hover:bg-[#2F1F1D] transition-colors flex items-center justify-center"
                          title="EXCLUIR BANCO"
                          aria-label="EXCLUIR BANCO"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Informações Bancárias */}
                  <div className="p-3.5 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE]/80 dark:border-[#203144] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A6D80] dark:text-[#8EABC0] uppercase font-semibold">
                        AGÊNCIA:
                      </span>
                      <strong className="text-[#1B2A38] dark:text-white font-mono">
                        {bank.agency || '0000'}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#5A6D80] dark:text-[#8EABC0] uppercase font-semibold">
                        CONTA BANCÁRIA:
                      </span>
                      <strong className="text-[#1B2A38] dark:text-white font-mono">
                        {bank.account || '00000-0'}
                      </strong>
                    </div>
                  </div>

                  {/* Chave Pix (com botão COPIAR e QR Code salvo) */}
                  {(bank.pix_key || getBankPixQrUrl(bank)) && (
                    <div className="p-3 rounded-2xl bg-[#E5EFF6]/60 dark:bg-[#1B2838]/60 border border-[#D6E3EE] dark:border-[#203144] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-[#1B5E86] dark:text-[#6DB8E8] uppercase tracking-wider flex items-center gap-1">
                          <QrCode className="h-3 w-3" /> CHAVE PIX ({bank.pix_key_type || 'CNPJ'})
                        </span>
                        {bank.pix_key && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopyPixKey(bank)}
                            title="COPIAR CHAVE PIX"
                            aria-label="COPIAR CHAVE PIX"
                            className="h-6 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors bg-[#2070A0] hover:bg-[#1B5E86] text-white shadow-2xs"
                          >
                            {copiedId === bank.id ? (
                              <>
                                <Check className="h-3 w-3" /> COPIADO
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> COPIAR
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                      {bank.pix_key && (
                        <p className="text-xs font-mono font-bold text-[#1B2A38] dark:text-white break-all select-all">
                          <span
                            className={bank.pix_key_type === 'E-mail' ? 'normal-case' : 'uppercase'}
                          >
                            {bank.pix_key}
                          </span>
                        </p>
                      )}
                      {getBankPixQrUrl(bank) && (
                        <div className="flex items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setQrViewerUrl(getBankPixQrUrl(bank))}
                            title="AMPLIAR QR CODE PIX"
                            aria-label="AMPLIAR QR CODE PIX"
                            className="h-16 w-16 rounded-xl bg-white dark:bg-[#141E2B] border border-[#D6E3EE] dark:border-[#203144] p-1.5 shadow-2xs hover:border-[#2070A0] hover:shadow-md transition-all cursor-zoom-in flex items-center justify-center overflow-hidden shrink-0"
                          >
                            <img
                              src={getBankPixQrUrl(bank) || undefined}
                              alt={`QR Code PIX ${bank.name}`}
                              className="max-h-full max-w-full object-contain"
                            />
                          </button>
                          <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase leading-tight">
                            QR CODE PIX SALVO
                            <br />
                            CLIQUE PARA AMPLIAR
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-[#D6E3EE] dark:border-[#203144] text-[10px] text-[#5A6D80] dark:text-[#8EABC0] flex items-center justify-between uppercase">
                  <span className="flex items-center gap-1 font-medium">
                    {isThisDefault ? (
                      <span className="text-[#1B5E86] dark:text-[#6DB8E8] font-semibold flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> CONTA PRINCIPAL DA EMPRESA
                      </span>
                    ) : (
                      'MRT BUSMAR FATURAMENTO'
                    )}
                  </span>
                  <span className="font-mono">{bank.created ? bank.created.slice(0, 10) : ''}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL CRIAR / EDITAR BANCO */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border-[#D6E3EE] dark:border-[#203144] dark:bg-[#141E2B]">
          <form onSubmit={handleSave} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="font-serif italic font-bold text-xl text-[#1B2A38] dark:text-white flex items-center gap-2 uppercase">
                <Landmark className="h-5 w-5 text-[#2070A0]" />
                {editingBank ? 'EDITAR CADASTRO DE BANCO' : 'NOVO CADASTRO DE BANCO'}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                INFORME O LOGOTIPO DA INSTITUIÇÃO, AGÊNCIA, CONTA E CHAVE PIX DA EMPRESA.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 text-xs">
              {/* UPLOAD DO LOGOTIPO COM ARRASTAR E SOLTAR (Mesmo padrão de Minha Empresa) */}
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                  LOGOTIPO DO BANCO (ARRASTAR E SOLTAR OU PROCURAR)
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`sm:col-span-8 border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                      isDragging
                        ? 'border-[#2070A0] bg-[#E5EFF6] dark:bg-[#1B2838]'
                        : 'border-[#D6E3EE] dark:border-[#203144] bg-[#F2F7FA] dark:bg-[#111A24] hover:bg-[#E5EFF6]/50 dark:hover:bg-[#1B2838]'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleLogoFile(e.target.files[0])
                        }
                      }}
                    />
                    <div className="flex flex-col items-center justify-center space-y-1.5">
                      <div className="h-9 w-9 rounded-xl bg-white dark:bg-[#141E2B] border border-[#D6E3EE] dark:border-[#203144] flex items-center justify-center text-[#2070A0] shadow-2xs">
                        <Upload className="h-4 w-4" />
                      </div>
                      <p className="font-semibold text-xs text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                        ARRASTE A LOGO AQUI, OU{' '}
                        <span className="text-[#1B5E86] dark:text-[#6DB8E8] underline">
                          CLIQUE PARA PROCURAR
                        </span>
                      </p>
                      <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                        FORMATOS: PNG, JPG, WEBP OU SVG (MÁX. 5MB)
                      </p>
                    </div>
                  </div>

                  {/* Pré-visualização da Logo */}
                  <div className="sm:col-span-4 flex flex-col items-center justify-center p-3 bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144] min-h-[110px]">
                    <span className="text-[10px] font-bold text-[#5A6D80] dark:text-[#8EABC0] uppercase tracking-wider mb-1">
                      PRÉ-VISUALIZAÇÃO
                    </span>
                    {logoPreview ? (
                      <div className="flex flex-col items-center">
                        <div className="h-14 w-28 flex items-center justify-center p-1.5 bg-white dark:bg-[#141E2B] rounded-xl border border-[#D6E3EE] dark:border-[#203144] shadow-2xs overflow-hidden">
                          <img
                            src={logoPreview}
                            alt="Logo banco"
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleRemoveLogo}
                          className="h-6 px-2 text-[10px] text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#2F1F1D] rounded-lg mt-1 uppercase"
                        >
                          <Trash2 className="h-3 w-3 mr-1" /> REMOVER
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center text-[#8EABC0]">
                        <ImageIcon className="h-7 w-7 stroke-[1.5] mb-0.5" />
                        <span className="text-[10px] uppercase">SEM LOGO</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Nome do Banco com Autocomplete */}
              <div className="space-y-1.5 relative" ref={autocompleteRef}>
                <Label
                  htmlFor="bank_name"
                  className="font-semibold text-[#1B2A38] dark:text-white flex items-center justify-between uppercase"
                >
                  <span>NOME DO BANCO *</span>
                  <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] font-normal uppercase">
                    SUGESTÕES AUTOMÁTICAS POR NOME OU CÓDIGO
                  </span>
                </Label>
                <div className="relative">
                  <Input
                    id="bank_name"
                    type="text"
                    autoComplete="off"
                    placeholder="EX: BANCO ITAÚ, BRADESCO, BANCO DO BRASIL, SANTANDER, NUBANK, CAIXA..."
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    onFocus={() => {
                      if (name.trim().length >= 2) {
                        const found = searchBrazilianBanks(name, 8)
                        setSuggestions(found)
                        setShowSuggestions(found.length > 0)
                      }
                    }}
                    className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] font-medium uppercase"
                    required
                  />
                  {name && (
                    <button
                      type="button"
                      onClick={() => {
                        setName('')
                        setSuggestions([])
                        setShowSuggestions(false)
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8EABC0] hover:text-[#2070A0] p-1"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Dropdown de sugestões do Autocomplete */}
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-[#141E2B] border border-[#D6E3EE] dark:border-[#203144] rounded-2xl shadow-xl max-h-56 overflow-y-auto divide-y divide-[#D6E3EE] dark:divide-[#203144]">
                    <div className="p-2 text-[10px] font-bold text-[#5A6D80] dark:text-[#8EABC0] uppercase tracking-wider bg-[#F2F7FA] dark:bg-[#111A24]">
                      BANCOS BRASILEIROS (PREENCHE O Nº BANCO AUTOMATICAMENTE)
                    </div>
                    {suggestions.map((item) => (
                      <button
                        key={item.code + item.name}
                        type="button"
                        onClick={() => handleSelectBankSuggestion(item)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838] transition-colors flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex flex-col">
                          <span className="font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                            {item.shortName || item.name}
                          </span>
                          {item.shortName && item.name !== item.shortName && (
                            <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] truncate max-w-sm uppercase">
                              {item.name}
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-bold text-[#1B5E86] dark:text-[#6DB8E8] bg-[#E5EFF6] dark:bg-[#1B2838] px-2 py-0.5 rounded text-[11px] shrink-0 border border-[#2070A0]/30">
                          {item.code}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Nº do Banco, Agência e Conta Bancária (com placeholders padronizados) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="bank_number"
                      className="font-semibold text-[#1B2A38] dark:text-white uppercase"
                    >
                      Nº BANCO (FEBRABAN)
                    </Label>
                    <span className="text-[10px] text-[#2070A0] font-mono uppercase">
                      AUTO / LIVRE
                    </span>
                  </div>
                  <Input
                    id="bank_number"
                    type="text"
                    placeholder="000"
                    value={bankNumber}
                    onChange={(e) => setBankNumber(e.target.value)}
                    className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] font-mono uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="agency"
                    className="font-semibold text-[#1B2A38] dark:text-white uppercase"
                  >
                    Nº AGÊNCIA
                  </Label>
                  <Input
                    id="agency"
                    type="text"
                    placeholder="0000"
                    value={agency}
                    onChange={(e) => setAgency(e.target.value)}
                    className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] font-mono uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="account"
                    className="font-semibold text-[#1B2A38] dark:text-white uppercase"
                  >
                    Nº CONTA BANCÁRIA
                  </Label>
                  <Input
                    id="account"
                    type="text"
                    placeholder="00000-0"
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] font-mono uppercase"
                  />
                </div>
              </div>

              {/* BLOCO PIX: TIPO E CHAVE COM VALIDAÇÃO INLINE */}
              <div className="p-4 rounded-2xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#1B5E86] dark:text-[#6DB8E8] uppercase tracking-wider flex items-center gap-1.5">
                    <QrCode className="h-3.5 w-3.5" /> INFORMAÇÕES DE RECEBIMENTO PIX
                  </span>
                  <span className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                    VALIDAÇÃO ALGORÍTMICA ATIVA
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5 space-y-1.5">
                    <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase">
                      TIPO DE CHAVE PIX
                    </Label>
                    <Select
                      value={pixKeyType}
                      onValueChange={(val: PixKeyType) => handlePixKeyTypeChange(val)}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] text-xs uppercase">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl border-[#D6E3EE] dark:border-[#203144]">
                        {PIX_KEY_TYPES.map((t) => (
                          <SelectItem key={t} value={t} className="text-xs uppercase">
                            {t.toUpperCase()}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="sm:col-span-7 space-y-1.5">
                    <Label
                      htmlFor="pix_key"
                      className="font-semibold text-[#1B2A38] dark:text-white flex items-center justify-between uppercase"
                    >
                      <span>CHAVE PIX</span>
                      {pixKey.trim() && !pixError && (
                        <span className="text-[10px] text-[#2070A0] font-medium flex items-center gap-0.5 uppercase">
                          <CheckCircle2 className="h-3 w-3" /> VÁLIDA
                        </span>
                      )}
                    </Label>
                    <Input
                      id="pix_key"
                      type={pixKeyType === 'E-mail' ? 'email' : 'text'}
                      placeholder={getPixPlaceholder()}
                      value={pixKey}
                      onChange={(e) => handlePixKeyChange(e.target.value)}
                      onBlur={() => setPixTouched(true)}
                      className={`h-10 rounded-xl bg-white dark:bg-[#111A24] font-mono text-xs transition-colors ${pixKeyType === 'E-mail' ? 'normal-case' : 'uppercase'} ${
                        pixTouched && pixError
                          ? 'border-[#C76A5A] focus-visible:ring-[#C76A5A]'
                          : 'border-[#D6E3EE] dark:border-[#203144]'
                      }`}
                    />
                  </div>
                </div>

                {/* Mensagem de erro inline da validação Pix */}
                {pixTouched && pixError && (
                  <div className="p-2.5 rounded-xl bg-[#FDF0EE] dark:bg-[#2F1F1D] border border-[#F5C2BC] dark:border-[#522923] flex items-start gap-2 text-xs text-[#C76A5A] uppercase">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{pixError}</span>
                  </div>
                )}

                {/* UPLOAD DO QR CODE PIX (ARRASTAR E SOLTAR OU PROCURAR) — MESMO PADRÃO DO LOGOTIPO */}
                <div className="space-y-1.5">
                  <Label className="font-semibold text-[#1B2A38] dark:text-[#E1EAF2] uppercase flex items-center gap-1.5">
                    <QrCode className="h-3.5 w-3.5 text-[#2070A0]" />
                    IMAGEM DO QR CODE PIX (ARRASTAR E SOLTAR OU PROCURAR)
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div
                      onDragOver={handlePixQrDragOver}
                      onDragLeave={handlePixQrDragLeave}
                      onDrop={handlePixQrDrop}
                      onClick={() => pixQrInputRef.current?.click()}
                      className={`sm:col-span-8 border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                        isDraggingPixQr
                          ? 'border-[#2070A0] bg-[#E5EFF6] dark:bg-[#1B2838]'
                          : 'border-[#D6E3EE] dark:border-[#203144] bg-[#F2F7FA] dark:bg-[#111A24] hover:bg-[#E5EFF6]/50 dark:hover:bg-[#1B2838]'
                      }`}
                    >
                      <input
                        ref={pixQrInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            handlePixQrFile(e.target.files[0])
                          }
                        }}
                      />
                      <div className="flex flex-col items-center justify-center space-y-1.5">
                        <div className="h-9 w-9 rounded-xl bg-white dark:bg-[#141E2B] border border-[#D6E3EE] dark:border-[#203144] flex items-center justify-center text-[#2070A0] shadow-2xs">
                          <Upload className="h-4 w-4" />
                        </div>
                        <p className="font-semibold text-xs text-[#1B2A38] dark:text-[#E1EAF2] uppercase">
                          ARRASTE O QR CODE AQUI, OU{' '}
                          <span className="text-[#1B5E86] dark:text-[#6DB8E8] underline">
                            CLIQUE PARA PROCURAR
                          </span>
                        </p>
                        <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                          FORMATOS: PNG, JPG, WEBP OU SVG (MÁX. 5MB)
                        </p>
                      </div>
                    </div>

                    {/* Pré-visualização do QR Code */}
                    <div className="sm:col-span-4 flex flex-col items-center justify-center p-3 bg-[#F2F7FA] dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144] min-h-[110px]">
                      <span className="text-[10px] font-bold text-[#5A6D80] dark:text-[#8EABC0] uppercase tracking-wider mb-1">
                        PRÉ-VISUALIZAÇÃO
                      </span>
                      {pixQrPreview ? (
                        <div className="flex flex-col items-center">
                          <div className="h-16 w-16 flex items-center justify-center p-1.5 bg-white dark:bg-[#141E2B] rounded-xl border border-[#D6E3EE] dark:border-[#203144] shadow-2xs overflow-hidden">
                            <img
                              src={pixQrPreview}
                              alt="QR Code PIX"
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={handleRemovePixQr}
                            className="h-6 px-2 text-[10px] text-[#C76A5A] hover:bg-[#FDF0EE] dark:hover:bg-[#2F1F1D] rounded-lg mt-1 uppercase"
                          >
                            <Trash2 className="h-3 w-3 mr-1" /> REMOVER
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center text-[#8EABC0]">
                          <QrCode className="h-7 w-7 stroke-[1.5] mb-0.5" />
                          <span className="text-[10px] uppercase">SEM QR CODE</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* OPÇÃO DE MARCAR COMO BANCO PADRÃO */}
              <div className="p-3.5 rounded-2xl bg-[#E5EFF6]/50 dark:bg-[#1B2838]/60 border border-[#D6E3EE] dark:border-[#203144] flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="is_default"
                    checked={isDefault}
                    onCheckedChange={(checked) => setIsDefault(Boolean(checked))}
                    className="border-[#2070A0]/60 data-[state=checked]:bg-[#2070A0] data-[state=checked]:border-[#2070A0]"
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="is_default"
                      className="font-bold text-xs text-[#1B2A38] dark:text-white cursor-pointer flex items-center gap-1.5 uppercase"
                    >
                      <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                      DEFINIR COMO BANCO PADRÃO DA EMPRESA
                    </Label>
                    <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      APENAS UM BANCO PODE SER PADRÃO. AO MARCAR ESTE, O ANTERIOR PERDE O DESTAQUE
                      AUTOMATICAMENTE.
                    </p>
                  </div>
                </div>
                {isDefault && (
                  <Badge className="bg-[#2070A0] text-white text-[10px] shrink-0 uppercase">
                    PADRÃO
                  </Badge>
                )}
              </div>
            </div>

            <DialogFooter className="pt-3 border-t border-[#D6E3EE] dark:border-[#203144] gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="h-9 rounded-xl border-[#D6E3EE] dark:border-[#203144] uppercase"
              >
                CANCELAR
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-xl bg-[#2070A0] hover:bg-[#1B5E86] text-white font-semibold flex items-center gap-1.5 shadow-sm uppercase"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> SALVANDO...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" /> SALVAR BANCO
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL VISUALIZAÇÃO AMPLIADA DO QR CODE PIX */}
      <Dialog open={Boolean(qrViewerUrl)} onOpenChange={(open) => !open && setQrViewerUrl(null)}>
        <DialogContent className="sm:max-w-sm rounded-3xl border-[#D6E3EE] dark:border-[#203144] dark:bg-[#141E2B]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#1B2A38] dark:text-white flex items-center gap-2 uppercase">
              <QrCode className="h-5 w-5 text-[#2070A0]" />
              QR CODE PIX
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
              IMAGEM AMPLIADA DO QR CODE PIX SALVO NO CADASTRO DO BANCO.
            </DialogDescription>
          </DialogHeader>
          {qrViewerUrl && (
            <div className="flex items-center justify-center p-3 bg-white dark:bg-[#111A24] rounded-2xl border border-[#D6E3EE] dark:border-[#203144]">
              <img
                src={qrViewerUrl}
                alt="QR Code PIX ampliado"
                className="max-h-[60vh] max-w-full object-contain"
              />
            </div>
          )}
          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setQrViewerUrl(null)}
              className="h-9 rounded-xl border-[#D6E3EE] dark:border-[#203144] uppercase"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl border-[#D6E3EE] dark:border-[#203144] dark:bg-[#141E2B]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#C76A5A] flex items-center gap-2 uppercase">
              <Trash2 className="h-5 w-5" />
              EXCLUIR CADASTRO DE BANCO
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
              TEM CERTEZA QUE DESEJA REMOVER O BANCO{' '}
              <strong className="text-[#1B2A38] dark:text-white">{bankToDelete?.name}</strong>? ESTA
              AÇÃO É RESTRITA AO ADMINISTRADOR.
            </DialogDescription>
          </DialogHeader>

          {bankToDelete && (
            <div className="p-3 rounded-xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#5A6D80] dark:text-[#8EABC0] uppercase">INSTITUIÇÃO:</span>
                <strong className="text-[#1B2A38] dark:text-white uppercase">
                  {bankToDelete.name}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                  AGÊNCIA / CONTA:
                </span>
                <span className="text-[#1B2A38] dark:text-white font-mono uppercase">
                  AG. {bankToDelete.agency || '—'} / CC. {bankToDelete.account || '—'}
                </span>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
              className="h-9 rounded-xl border-[#D6E3EE] dark:border-[#203144] uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
              className="h-9 px-4 rounded-xl font-semibold bg-[#C76A5A] hover:bg-[#A85244] uppercase"
            >
              {deleting ? 'EXCLUINDO...' : 'SIM, EXCLUIR BANCO'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL ENVIO DE DADOS BANCÁRIOS AO CLIENTE (Tarefa 2) */}
      <Dialog open={sendModalOpen} onOpenChange={(open) => !open && closeSendModal()}>
        <DialogContent className="sm:max-w-lg rounded-3xl border-[#D6E3EE] dark:border-[#203144] dark:bg-[#141E2B]">
          <DialogHeader>
            <DialogTitle className="font-serif italic font-bold text-lg text-[#2070A0] dark:text-[#6DB8E8] flex items-center gap-2 uppercase">
              <Send className="h-5 w-5" /> ENVIAR DADOS BANCÁRIOS
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
              ESCOLHA O CLIENTE OU PREENCHA O DESTINATÁRIO LIVREMENTE. OS DADOS SERÃO MONTADOS COM
              CHAVE PIX COPIÁVEL
              {sendBank && getBankPixQrUrl(sendBank) ? ' E QR CODE ANEXADO' : ''}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {/* Cliente */}
            <div className="space-y-1.5">
              <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase text-xs">
                CLIENTE *
              </Label>
              {clientsLoading ? (
                <div className="h-10 rounded-xl border border-[#D6E3EE] dark:border-[#203144] flex items-center px-3 text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> CARREGANDO CLIENTES...
                </div>
              ) : (
                <Select value={sendClientId} onValueChange={setSendClientId}>
                  <SelectTrigger className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] text-xs uppercase">
                    <SelectValue placeholder="SELECIONE O CLIENTE" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs uppercase">
                        {c.trade_name || c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Nome livre do destinatário (opcional) */}
            <div className="space-y-1.5">
              <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase text-xs">
                NOME DO DESTINATÁRIO (OPCIONAL)
              </Label>
              <Input
                value={sendRecipientName}
                onChange={(e) => setSendRecipientName(e.target.value)}
                placeholder="SE NÃO ESTIVER NO CADASTRO, DIGITE O NOME"
                className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] text-xs uppercase"
              />
            </div>

            {/* Lista suspensa de contatos do cliente (só com >1 contato no canal) */}
            {sendClientId && (
              <ClientContactCombobox
                options={sendSendContactOptions}
                term={sendContactTerm}
                open={sendContactOpen}
                selected={selectedSendContact}
                channelLabel={sendChannel === 'whatsapp' ? 'WhatsApp' : 'E-mail'}
                onTermChange={setSendContactTerm}
                onOpenChange={setSendContactOpen}
                onPick={handlePickSendContact}
              />
            )}

            {/* Canal */}
            <div className="space-y-1.5">
              <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase text-xs">
                CANAL DE ENVIO *
              </Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSendChannel('whatsapp')}
                  className={`h-10 rounded-xl text-xs font-bold uppercase border ${
                    sendChannel === 'whatsapp'
                      ? 'bg-[#2070A0] text-white border-[#2070A0] hover:bg-[#1B5E86]'
                      : 'bg-white dark:bg-[#111A24] text-[#1B2A38] dark:text-white border-[#D6E3EE] dark:border-[#203144]'
                  }`}
                >
                  <Send className="h-4 w-4 mr-1.5" /> WHATSAPP
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSendChannel('email')}
                  className={`h-10 rounded-xl text-xs font-bold uppercase border ${
                    sendChannel === 'email'
                      ? 'bg-[#2070A0] text-white border-[#2070A0] hover:bg-[#1B5E86]'
                      : 'bg-white dark:bg-[#111A24] text-[#1B2A38] dark:text-white border-[#D6E3EE] dark:border-[#203144]'
                  }`}
                >
                  <Mail className="h-4 w-4 mr-1.5" /> E-MAIL
                </Button>
              </div>
            </div>

            {/* Destinatário livre: WhatsApp (digitável) */}
            {sendChannel === 'whatsapp' && (
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase text-xs">
                  NÚMERO DE WHATSAPP (EDITÁVEL)
                </Label>
                <Input
                  value={sendPhone}
                  onChange={(e) => handleSendPhoneChange(e.target.value)}
                  placeholder="(21) 97993-0116 OU +55 21 97993-0116"
                  className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] text-xs"
                />
                {sendPhoneTouched && sendPhone.trim() && !isValidWaNumber(sendPhone) && (
                  <p className="text-[10px] text-red-600 dark:text-red-400 font-semibold uppercase">
                    NÚMERO INVÁLIDO: INFORME DDD + NÚMERO (DDI 55 OPCIONAL)
                  </p>
                )}
                {(() => {
                  const sel = clients.find((c) => c.id === sendClientId)
                  const cliPhone = sel ? getSendTargetPhone(sel) : ''
                  return cliPhone ? (
                    <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      NÚMERO DO CADASTRO: {formatWaDisplay(cliPhone)} — PODE DIGITAR OUTRO ACIMA
                    </p>
                  ) : null
                })()}
              </div>
            )}

            {/* Destinatário livre: E-mail (digitável) */}
            {sendChannel === 'email' && (
              <div className="space-y-1.5">
                <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase text-xs">
                  E-MAIL DO DESTINATÁRIO (EDITÁVEL)
                </Label>
                <Input
                  type="email"
                  value={sendEmail}
                  onChange={(e) => {
                    setSendEmailTouched(true)
                    setSendEmail(e.target.value)
                  }}
                  placeholder="financeiro@empresa.com.br"
                  className="h-10 rounded-xl border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24] text-xs"
                />
                {sendEmailTouched && sendEmail.trim() && !isValidRecipientEmail(sendEmail) && (
                  <p className="text-[10px] text-red-600 dark:text-red-400 font-semibold uppercase">
                    E-MAIL INVÁLIDO
                  </p>
                )}
                {(() => {
                  const sel = clients.find((c) => c.id === sendClientId)
                  const cliEmail = sel ? getSendTargetEmail(sel) : ''
                  return cliEmail ? (
                    <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                      E-MAIL DO CADASTRO: {cliEmail} — PODE DIGITAR OUTRO ACIMA
                    </p>
                  ) : null
                })()}
              </div>
            )}

            {/* Pré-visualização da mensagem */}
            {sendBank &&
              (sendClientId || sendRecipientName.trim() || sendPhone.trim() || sendEmail.trim()) &&
              (() => {
                const selectedClient =
                  clients.find((c) => c.id === sendClientId) ||
                  ({
                    id: '',
                    name: sendRecipientName.trim() || 'CLIENTE',
                  } as unknown as ClientModel)
                // [0.0.862] Pré-visualização saúda pelo CONTATO escolhido (não pelo nome digitado)
                const previewClient = selectedClient.id
                  ? selectedClient
                  : ({
                      ...selectedClient,
                      name: sendRecipientName.trim() || selectedClient.name,
                    } as unknown as ClientModel)
                const preview = buildBankDataMessage(sendBank, previewClient, sendChannel)
                if (preview !== sendingPreview) {
                  // Atualiza sem disparar re-render infinito (setState durante render controlado)
                  setTimeout(() => setSendingPreview(preview), 0)
                }
                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="font-semibold text-[#1B2A38] dark:text-white uppercase text-xs">
                        PRÉ-VISUALIZAÇÃO DA MENSAGEM
                      </Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleCopyPreview}
                        className="h-6 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-[#2070A0] hover:bg-[#1B5E86] text-white"
                      >
                        {copiedPreview ? (
                          <>
                            <Check className="h-3 w-3 mr-1" /> COPIADO
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3 w-3 mr-1" /> COPIAR
                          </>
                        )}
                      </Button>
                    </div>
                    <pre className="p-3 rounded-xl bg-[#F2F7FA] dark:bg-[#111A24] border border-[#D6E3EE] dark:border-[#203144] text-[10px] whitespace-pre-wrap text-[#1B2A38] dark:text-white font-mono max-h-40 overflow-y-auto">
                      {preview}
                    </pre>
                  </div>
                )
              })()}
          </div>

          <DialogFooter className="pt-3 border-t border-[#D6E3EE] dark:border-[#203144] gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeSendModal}
              disabled={sending}
              className="h-9 rounded-xl border-[#D6E3EE] dark:border-[#203144] uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              onClick={handleSendConfirm}
              disabled={sending || clientsLoading}
              className="h-9 px-4 rounded-xl font-semibold bg-[#2070A0] hover:bg-[#1B5E86] text-white uppercase"
            >
              {sending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> {sendingLabel}...
                </>
              ) : sendChannel === 'whatsapp' ? (
                <>
                  <Send className="h-4 w-4 mr-1.5" /> ENVIAR POR WHATSAPP
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4 mr-1.5" /> ENVIAR POR E-MAIL
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL ESCOLHA DO CLIENTE DE E-MAIL (padrão proposta/OS) */}
      <EmailClientChoiceModal
        open={emailChoiceOpen}
        onOpenChange={(open) => {
          setEmailChoiceOpen(open)
          if (!open) setPendingEmailContext(null)
        }}
        onSelect={handleEmailChoice}
      />
    </div>
  )
}

export default Bancos
