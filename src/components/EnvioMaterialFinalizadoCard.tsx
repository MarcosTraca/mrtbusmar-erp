import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  PackageCheck,
  Send,
  User,
  Mail,
  MessageCircle,
  Loader2,
  CheckCircle2,
  ChevronDown,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import {
  getServiceOrders,
  getOrderPublicUrl,
  buildOrderFinishedWhatsAppUrl,
  buildOrderFinishedMailtoUrl,
} from '@/services/serviceOrders'
import type { ServiceOrderModel } from '@/services/serviceOrders'
import { getDocumentTextByKey } from '@/services/documentTexts'
import { getClientById, type ClientModel } from '@/services/clients'
import { toUnifiedOrderStatus, getUnifiedOrderStatusLabel } from '@/lib/executionUnitStatus'
import {
  collectClientRecipients,
  getCadastroWhatsApp,
  getCadastroEmail,
} from '@/lib/clientRecipients'
import { recordOrderHistory } from '@/services/orderHistory'
import { preloadCompanyPickupHours } from '@/services/serviceOrders'
// [0.0.1399] Assinatura textual do colaborador logado nos envios da OS
import { getLoggedCollaboratorSignature } from '@/services/documentTexts'

interface EnvioMaterialFinalizadoCardProps {
  className?: string
}

type Channel = 'whatsapp' | 'email'

/**
 * [0.0.1294] Cartão MATERIAL FINALIZADO da central /envios (PARTE B do fluxo).
 * O usuário define: a OS (preferencialmente com material PRONTO), o canal
 * (WhatsApp ou e-mail), o destinatário (contatos do cliente — mesmo padrão dos
 * envios existentes) e QUANDO enviar (botão manual, sem automação).
 * Dizeres: document_texts key 'os_finalizada_notificacao' (página /dizeres).
 * A mensagem leva o link público da OS ({origin}/os/<token>).
 *
 * [0.0.1301] Apresentação: o cartão fica FECHADO por padrão, no mesmo padrão
 * visual dos demais cartões da central (ícone + título + descrição, dentro do
 * grid). Ao clicar, o formulário expande inline (span 2 colunas) e pode ser
 * recolhido de novo pelo cabeçalho ou pelo X. Nada do envio muda.
 *
 * [0.0.1399] O corpo dos envios (WhatsApp e e-mail) termina com a assinatura
 * textual do colaborador logado (nome, ramal, celular + dados da empresa),
 * carregada no ato do envio junto com o preload dos horários.
 */
export function EnvioMaterialFinalizadoCard({ className }: EnvioMaterialFinalizadoCardProps) {
  const { toast } = useToast()
  const [open, setOpen] = useState(false)

  const [orders, setOrders] = useState<ServiceOrderModel[]>([])
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [orderId, setOrderId] = useState('')
  const [channel, setChannel] = useState<Channel>('whatsapp')
  const [recipients, setRecipients] = useState<string[]>([])
  const [recipientIndex, setRecipientIndex] = useState<string>('')
  const [customRecipient, setCustomRecipient] = useState('')
  const [template, setTemplate] = useState('')
  const [collaboratorName, setCollaboratorName] = useState('Equipe MRT Busmar')
  const [sending, setSending] = useState(false)

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === orderId) || null,
    [orders, orderId],
  )

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true)
    try {
      // Lista com client expandido; ordena PRONTA/PRONTO primeiro (material finalizado)
      const list = await getServiceOrders()
      const normalized = (list || []).map((o: any) => ({
        ...o,
        _canon: toUnifiedOrderStatus(o.status),
      }))
      normalized.sort((a: any, b: any) => {
        const readyA = a._canon === 'pronta' ? 0 : 1
        const readyB = b._canon === 'pronta' ? 0 : 1
        if (readyA !== readyB) return readyA - readyB
        return String(b.number || '').localeCompare(String(a.number || ''), 'pt-BR', {
          numeric: true,
        })
      })
      setOrders(normalized)
    } catch (err) {
      console.warn('Falha ao carregar OS para MATERIAL FINALIZADO:', err)
      toast({
        title: 'Erro ao carregar ordens de serviço',
        description: 'Tente atualizar a página.',
        variant: 'destructive',
      })
    } finally {
      setLoadingOrders(false)
    }
  }, [toast])

  // Dizeres da página /dizeres (document_texts 'os_finalizada_notificacao')
  useEffect(() => {
    let alive = true
    getDocumentTextByKey('os_finalizada_notificacao')
      .then((t) => {
        if (alive && t && t.trim()) setTemplate(t.trim())
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  // [0.0.1301] A lista de OS só carrega quando o usuário ABRE o cartão
  // (cartão fechado = página leve, mesmo padrão dos demais cards do hub).
  useEffect(() => {
    if (open) loadOrders()
  }, [open, loadOrders])

  // Nome do usuário logado como assinatura padrão
  useEffect(() => {
    try {
      const auth = (pb.authStore as any)?.model
      const nm = String(auth?.name || auth?.full_name || '').trim()
      if (nm) setCollaboratorName(nm)
    } catch {
      /* intentionally ignored */
    }
  }, [])

  // Destinatários = contatos do cliente da OS (mesmo padrão dos envios existentes)
  useEffect(() => {
    let alive = true
    setRecipients([])
    setRecipientIndex('')
    setCustomRecipient('')
    const clientId = String(
      (selectedOrder as any)?.client || (selectedOrder as any)?.expand?.client?.id || '',
    )
    if (!clientId) return
    ;(async () => {
      try {
        const client = (await getClientById(clientId)) as ClientModel
        if (!alive || !client) return
        const list = collectClientRecipients(client).map((r) => ({
          value: channel === 'whatsapp' ? r.whatsapp || r.phone : r.email,
          label: r.name || r.role || 'Contato',
        }))
        const valid = list.filter((r) => !!r.value)
        setRecipients(valid.map((r) => r.value))
        // [0.0.1298] Pré-seleção = CONTATO PRINCIPAL do cadastro (getCadastro*),
        // não o primeiro contato de lista. Continua editável no Input (customRecipient).
        const cadastroValue =
          channel === 'whatsapp' ? getCadastroWhatsApp(client) : getCadastroEmail(client)
        if (cadastroValue) setRecipientIndex(cadastroValue)
        else if (valid.length > 0) setRecipientIndex(valid[0].value)
        else setRecipientIndex('')
      } catch (err) {
        console.warn('Falha ao carregar contatos do cliente da OS:', err)
      }
    })()
    return () => {
      alive = false
    }
  }, [selectedOrder, channel])

  const effectiveRecipient = customRecipient.trim() || recipientIndex

  const handleSend = useCallback(async () => {
    if (!selectedOrder) {
      toast({
        title: 'Selecione a OS',
        description: 'Escolha a ordem de serviço com material finalizado.',
        variant: 'destructive',
      })
      return
    }
    if (!effectiveRecipient) {
      toast({
        title: 'Informe o destinatário',
        description:
          channel === 'whatsapp'
            ? 'Selecione um contato do cliente ou digite um número.'
            : 'Selecione um contato do cliente ou digite um e-mail.',
        variant: 'destructive',
      })
      return
    }

    setSending(true)
    try {
      const client = (selectedOrder as any)?.expand?.client || undefined
      // [0.0.1355] Garante o perfil da empresa carregado ANTES do builder — o
      // horário de entrega/retirada sai do cadastro de Minha Empresa
      await preloadCompanyPickupHours()
      const publicLink = await getOrderPublicUrl(selectedOrder.id)
      // [0.0.1399] Assinatura textual do colaborador logado (nome, ramal, celular,
      // empresa) carregada no ato do envio, no mesmo padrão dos envios da PS
      let signatureText: string | undefined
      try {
        const auth = (pb.authStore as any)?.model
        const sig = await getLoggedCollaboratorSignature(auth)
        if (sig?.trim()) signatureText = sig.trim()
      } catch {
        /* sem assinatura: envio segue sem o bloco */
      }
      // [0.0.1414] O template cru (dizeres de /dizeres, SEM interpolar nada aqui) vai
      // inteiro para o builder: é buildOrderFinishedMessageBody que resolve TODOS os
      // marcadores ({CLIENTE}, {NUMERO_PS}, {NUMERO}, {COLABORADOR}, {link} — case-
      // insensitive), converte para letras mistas, injeta a assinatura e os horários.
      // A pré-interpolação local antiga só fazia {cliente}/{numero}/{link} e deixava
      // {NUMERO_PS}/{COLABORADOR} crus na mensagem (WhatsApp da OS 1229/26).
      if (channel === 'whatsapp') {
        const url = buildOrderFinishedWhatsAppUrl(selectedOrder, client, {
          collaboratorName,
          customTemplate: template || undefined,
          publicLink,
          overridePhone: effectiveRecipient,
          signatureText,
        })
        if (!url) throw new Error('Falha ao montar a mensagem do WhatsApp')
        window.open(url, '_blank', 'noopener,noreferrer')
      } else {
        const url = buildOrderFinishedMailtoUrl(
          selectedOrder,
          client,
          collaboratorName,
          template || undefined,
          undefined,
          undefined,
          publicLink,
          signatureText,
        )
        if (!url) throw new Error('Cliente sem e-mail cadastrado e nenhum e-mail digitado')
        window.location.href = url
      }

      // [0.0.1298] Histórico do envio do MATERIAL FINALIZADO (canal + destinatário
      // + link público) — mesmo padrão recordOrderHistory dos envios da OS.
      try {
        await recordOrderHistory({
          order_id: selectedOrder.id,
          usuario: collaboratorName || 'Equipe MRT Busmar',
          acao: channel === 'whatsapp' ? 'ENVIO DA OS POR WHATSAPP' : 'ENVIO DA OS POR E-MAIL',
          detalhe: `MATERIAL FINALIZADO ENVIADO AO DESTINATÁRIO ${effectiveRecipient} INCLUINDO O LINK PÚBLICO DA OS.`,
        })
      } catch (histErr) {
        console.warn('Erro ao gravar histórico do envio do material finalizado:', histErr)
      }

      toast({
        title: 'Envio preparado!',
        description: 'Mensagem de MATERIAL FINALIZADO aberta no canal escolhido.',
      })
    } catch (err: any) {
      toast({
        title: 'Erro no envio',
        description: String(err?.message || err || 'Tente novamente.'),
        variant: 'destructive',
      })
    } finally {
      setSending(false)
    }
  }, [selectedOrder, channel, effectiveRecipient, template, collaboratorName, toast])

  return (
    <div
      className={
        className ||
        `rounded-2xl bg-white dark:bg-[#111A24] transition-all ${
          open
            ? 'sm:col-span-2 border-2 border-emerald-500/60 shadow-md'
            : 'border border-[#D6E3EE] dark:border-[#203144] hover:border-[#2070A0] hover:shadow-md'
        }`
      }
      data-testid="envio-material-finalizado-card"
    >
      {/* Cabeçalho-clicável: mesmo padrão visual dos demais cards do hub */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full text-left p-5 flex items-start gap-4 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2070A0] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#111A24]"
      >
        <div className="p-3 rounded-xl bg-[#E3EEF7] dark:bg-[#1B2A3A] text-[#2070A0] dark:text-[#6DB8E8] shrink-0">
          <PackageCheck className="h-6 w-6" />
        </div>
        <div className="space-y-1 min-w-0 flex-1">
          <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase">
            MATERIAL FINALIZADO
          </span>
          <p className="text-[11px] text-[#5A6D80] dark:text-[#8EABC0] leading-snug uppercase">
            AVISE O CLIENTE QUE O MATERIAL ESTÁ PRONTO — VOCÊ DEFINE A OS, O CANAL, O DESTINATÁRIO E
            QUANDO ENVIAR. OS DIZERES SAEM DA PÁGINA DIZERES (OS FINALIZADA) E A MENSAGEM LEVA O
            LINK PÚBLICO DA OS.
          </p>
        </div>
        <span
          aria-hidden="true"
          className="p-1.5 rounded-lg text-[#5A6D80] dark:text-[#8EABC0] shrink-0"
        >
          {open ? <X className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 pt-4 space-y-4 border-t border-[#D6E3EE] dark:border-[#203144]">
          {/* OS */}
          <div className="space-y-1.5">
            <Label className="text-[11px] uppercase font-semibold text-[#1B2A38] dark:text-white">
              Ordem de Serviço
            </Label>
            <Select
              value={orderId}
              onValueChange={setOrderId}
              disabled={loadingOrders || orders.length === 0}
            >
              <SelectTrigger className="w-full" aria-label="Selecionar ordem de serviço">
                <SelectValue placeholder={loadingOrders ? 'Carregando OS…' : 'Selecione a OS'} />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {orders.map((o: any) => {
                  const canon = (o as any)._canon || toUnifiedOrderStatus(o.status)
                  return (
                    <SelectItem key={o.id} value={o.id}>
                      OS nº {o.number || o.id} —{' '}
                      {o.client_name || o.expand?.client?.name || 'Cliente'} ·{' '}
                      {getUnifiedOrderStatusLabel(canon)}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
            {loadingOrders && (
              <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Carregando ordens de serviço…
              </p>
            )}
          </div>

          {/* Canal */}
          <div className="space-y-1.5">
            <Label className="text-[11px] uppercase font-semibold text-[#1B2A38] dark:text-white">
              Canal
            </Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={channel === 'whatsapp' ? 'default' : 'outline'}
                onClick={() => setChannel('whatsapp')}
                className={
                  channel === 'whatsapp'
                    ? 'flex-1 bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'flex-1'
                }
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </Button>
              <Button
                type="button"
                variant={channel === 'email' ? 'default' : 'outline'}
                onClick={() => setChannel('email')}
                className={
                  channel === 'email'
                    ? 'flex-1 bg-[#2070A0] hover:bg-[#18608C] text-white'
                    : 'flex-1'
                }
              >
                <Mail className="h-4 w-4" /> E-mail
              </Button>
            </div>
          </div>

          {/* Destinatário */}
          <div className="space-y-1.5">
            <Label
              htmlFor="mf-recipient"
              className="text-[11px] uppercase font-semibold text-[#1B2A38] dark:text-white"
            >
              Destinatário
            </Label>
            {recipients.length > 0 && !customRecipient && (
              <Select value={recipientIndex} onValueChange={setRecipientIndex}>
                <SelectTrigger className="w-full" aria-label="Selecionar destinatário">
                  <SelectValue placeholder="Selecione o contato do cliente" />
                </SelectTrigger>
                <SelectContent>
                  {recipients.map((r, i) => (
                    <SelectItem key={i} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Input
              id="mf-recipient"
              type={channel === 'email' ? 'email' : 'tel'}
              inputMode={channel === 'whatsapp' ? 'tel' : 'email'}
              autoComplete="off"
              placeholder={
                channel === 'whatsapp'
                  ? 'Ou digite o número (ex.: 2199999-9999)'
                  : 'Ou digite o e-mail do destinatário'
              }
              value={customRecipient || recipientIndex}
              onChange={(e) => setCustomRecipient(e.target.value)}
            />
            <p className="text-[10px] text-[#5A6D80] dark:text-[#8EABC0] flex items-center gap-1">
              <User className="h-3 w-3" />
              PRÉ-PREENCHIDO COM O CONTATO PRINCIPAL DO CADASTRO DO CLIENTE — EDITÁVEL.
            </p>
          </div>

          {/* Prévia da mensagem */}
          {selectedOrder && (
            <div className="rounded-xl bg-[#F4F8FB] dark:bg-[#0D141D] border border-[#D6E3EE] dark:border-[#203144] p-3">
              <p className="text-[10px] font-bold uppercase text-[#5A6D80] dark:text-[#8EABC0] mb-1">
                Prévia da mensagem (dizeres de /dizeres + link público)
              </p>
              <p className="text-xs text-[#1B2A38] dark:text-white whitespace-pre-wrap break-words">
                {(template || 'Sem dizeres cadastrados em /dizeres (chave: OS FINALIZADA)').slice(
                  0,
                  400,
                )}
                {(template || '').length > 400 ? '…' : ''}
              </p>
            </div>
          )}

          <Button
            type="button"
            onClick={handleSend}
            disabled={sending || !selectedOrder || !effectiveRecipient}
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white uppercase font-bold"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {sending ? 'PREPARANDO…' : 'ENVIAR MATERIAL FINALIZADO'}
          </Button>
        </div>
      )}
    </div>
  )
}

export default EnvioMaterialFinalizadoCard
