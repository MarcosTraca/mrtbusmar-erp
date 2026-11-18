import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Handshake,
  Landmark,
  MessageCircle,
  Mail,
  Loader2,
  AlertCircle,
  PhoneOff,
  Clock,
  UserRound,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { useAuth, formatDisplayName } from '@/hooks/use-auth'
import { useMessagingPermission } from '@/hooks/use-messaging-permission'
import {
  fetchOSAguardandoPosVenda,
  fetchCobranca,
  type PosVendaOS,
  type TituloCobranca,
} from '@/services/posVendas'
import { fetchBancoPrincipal, type BankInfo } from '@/services/posVendaBancos'
import { buildMensagemPosVenda, buildMensagemCobranca, dataBR } from '@/services/posVendaMensagens'
import { PosVendaSendModal } from '@/components/PosVendaSendModal'
import { cn } from '@/lib/utils'
import pb from '@/lib/pocketbase/client'
import { collectClientRecipients, type ClientRecipientOption } from '@/lib/clientRecipients'
import { type ClientModel } from '@/services/clients'

interface SendState {
  open: boolean
  canal: 'whatsapp' | 'email'
  destinatario: string
  assunto: string
  mensagem: string
  contexto: string
}

const EMPTY_SEND: SendState = {
  open: false,
  canal: 'whatsapp',
  destinatario: '',
  assunto: '',
  mensagem: '',
  contexto: '',
}

export function PosVendaCobranca() {
  const { toast } = useToast()
  const { user } = useAuth()
  const canSend = useMessagingPermission()
  const [aba, setAba] = useState<'pos-venda' | 'financeiro'>('pos-venda')
  const [loading, setLoading] = useState(true)
  const [osList, setOsList] = useState<PosVendaOS[]>([])
  const [vencidos, setVencidos] = useState<TituloCobranca[]>([])
  const [aVencer, setAVencer] = useState<TituloCobranca[]>([])
  const [banco, setBanco] = useState<BankInfo | null>(null)
  const [send, setSend] = useState<SendState>(EMPTY_SEND)
  const [error, setError] = useState('')
  const [sendContacts, setSendContacts] = useState<ClientRecipientOption[]>([])

  const nomeUsuario = formatDisplayName(user)

  const carregar = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [osPend, cobranca, bancoPrincipal] = await Promise.all([
        fetchOSAguardandoPosVenda(),
        fetchCobranca(),
        fetchBancoPrincipal(),
      ])
      setOsList(osPend)
      setVencidos(cobranca.vencidos)
      setAVencer(cobranca.aVencer)
      setBanco(bancoPrincipal)
    } catch (err: any) {
      console.error('[pos-venda] falha ao carregar:', err)
      setError('Falha ao carregar os dados. Verifique a conexão e tente novamente.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  const abrirEnvio = (s: Partial<SendState>) => setSend({ ...EMPTY_SEND, ...s, open: true })

  const enviarPosVenda = (os: PosVendaOS, canal: 'whatsapp' | 'email') => {
    const mensagem = buildMensagemPosVenda(os, nomeUsuario)
    const destino = canal === 'whatsapp' ? os.clientWhatsapp || os.clientPhone : os.clientEmail
    if (!destino) {
      toast({
        title: 'Sem contato cadastrado',
        description: `${os.clientName} não possui ${canal === 'whatsapp' ? 'WhatsApp/telefone' : 'e-mail'} — digite o destinatário.`,
        variant: 'destructive',
      })
    }
    abrirEnvio({
      canal,
      destinatario: destino || '',
      assunto: `Pós-venda — OS nº ${os.number}`,
      mensagem,
      contexto: `${canal}:pós-venda OS ${os.number} — ${os.clientName}`,
    })
    carregarContatosEnvio(os.clientId || '')
  }

  /** Busca o cadastro do cliente da pendência para os contatos do autopreenchimento. */
  const carregarContatosEnvio = async (clientId: string) => {
    setSendContacts([])
    if (!clientId) return
    try {
      const c = await pb.collection('clients').getOne(clientId, { requestKey: null })
      setSendContacts(collectClientRecipients(c as unknown as ClientModel))
    } catch {
      /* cliente removido — modal segue com campo livre editável */
    }
  }

  const enviarCobranca = (t: TituloCobranca, canal: 'whatsapp' | 'email') => {
    const mensagem = buildMensagemCobranca(t, nomeUsuario, banco)
    const ref = [
      t.invoiceNumber ? `NF ${t.invoiceNumber}` : '',
      t.orderNumber ? `OS ${t.orderNumber}` : '',
    ]
      .filter(Boolean)
      .join(' — ')
    const destino = canal === 'whatsapp' ? t.clientWhatsapp || t.clientPhone : t.clientEmail
    if (!destino) {
      toast({
        title: 'Sem contato cadastrado',
        description: `${t.clientName} não possui ${canal === 'whatsapp' ? 'WhatsApp/telefone' : 'e-mail'} — digite o destinatário.`,
        variant: 'destructive',
      })
    }
    abrirEnvio({
      canal,
      destinatario: destino || '',
      assunto: `Cobrança${ref ? ` — ${ref}` : ''} — vencimento ${dataBR(t.dueDate)}`,
      mensagem,
      contexto: `${canal}:cobrança ${ref || t.descricao} — ${t.clientName}`,
    })
    carregarContatosEnvio(t.clientId || '')
  }

  const totalPendencias = osList.length + vencidos.length + aVencer.length

  const header = (
    <div className="bg-[#2070A0] px-4 sm:px-6 py-5">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-2xl bg-[rgba(255,255,255,0.12)] border border-white/40">
          <Handshake className="h-6 w-6 text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-serif italic font-bold text-white uppercase">
            PÓS-VENDA &amp; COBRANÇA
          </h1>
          <p className="text-xs text-white/90 uppercase">
            ASSISTENTE MRT — LISTAS PARA REVISÃO HUMANA ANTES DO ENVIO
          </p>
        </div>
      </div>
    </div>
  )

  if (!canSend) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400">
          <UserRound className="h-10 w-10" />
        </div>
        <h1 className="text-xl font-bold uppercase text-[#1B2A38] dark:text-white text-center">
          ACESSO RESTRITO
        </h1>
        <p className="text-sm text-[#5A6D80] dark:text-[#8EABC0] text-center max-w-md uppercase">
          ESTA TELA ESTÁ DISPONÍVEL APENAS PARA OS DEPARTAMENTOS COMERCIAL, FINANCEIRO, GERÊNCIA E
          ADMINISTRADOR.
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F8FB] dark:bg-[#0D141D]">
      {header}
      <div className="px-4 sm:px-6 py-6 max-w-6xl mx-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24">
            <Loader2 className="h-8 w-8 animate-spin text-[#2070A0]" />
            <span className="text-sm uppercase text-[#5A6D80] dark:text-[#8EABC0]">
              CARREGANDO PENDÊNCIAS...
            </span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 py-24 text-center">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <p className="text-sm uppercase text-[#5A6D80] dark:text-[#8EABC0]">{error}</p>
            <Button onClick={carregar} className="bg-[#2070A0] hover:bg-[#1B5E86] text-white">
              TENTAR NOVAMENTE
            </Button>
          </div>
        ) : (
          <Tabs value={aba} onValueChange={(v) => setAba(v as 'pos-venda' | 'financeiro')}>
            <TabsList className="bg-[#E3EEF7] dark:bg-[#1B2A3A] p-1 rounded-xl h-auto">
              <TabsTrigger
                value="pos-venda"
                className="uppercase text-xs data-[state=active]:bg-white dark:data-[state=active]:bg-[#111A24] data-[state=active]:text-[#2070A0] px-4 py-2 gap-1.5"
              >
                PÓS-VENDA
                {osList.length > 0 && (
                  <Badge className="bg-[#2070A0] text-white text-[10px] px-1.5 h-4">
                    {osList.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger
                value="financeiro"
                className="uppercase text-xs data-[state=active]:bg-white dark:data-[state=active]:bg-[#111A24] data-[state=active]:text-[#2070A0] px-4 py-2 gap-1.5"
              >
                FINANCEIRO
                {vencidos.length + aVencer.length > 0 && (
                  <Badge className="bg-[#2070A0] text-white text-[10px] px-1.5 h-4">
                    {vencidos.length + aVencer.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* ===================== ABA PÓS-VENDA ===================== */}
            <TabsContent value="pos-venda" className="mt-4">
              {osList.length === 0 ? (
                <p className="text-sm uppercase text-[#5A6D80] dark:text-[#8EABC0] py-12 text-center">
                  NENHUMA OS AGUARDANDO CONTATO DE PÓS-VENDA (7+ DIAS DA ENTREGA SEM RETORNO).
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                    OS ENTREGUE/RETIRADA HÁ 7 DIAS OU MAIS SEM REGISTRO DE RETORNO — REVISE A
                    MENSAGEM E ENVIE POR WHATSAPP OU E-MAIL.
                  </p>
                  {osList.map((os) => (
                    <div
                      key={os.id}
                      className="p-4 rounded-2xl border border-[#D6E3EE] dark:border-[#203144] bg-white dark:bg-[#111A24]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase truncate">
                            {os.clientName}
                          </span>
                          <span className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
                            OS Nº {os.number} — ENTREGUE EM {dataBR(os.deliveredAt)} (
                            {os.diasDesdeEntrega} DIAS)
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            onClick={() => enviarPosVenda(os, 'whatsapp')}
                            className="gap-1.5 bg-[#25D366] hover:bg-[#1DA851] text-white"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> WHATSAPP
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => enviarPosVenda(os, 'email')}
                            className="gap-1.5 border-[#2070A0] text-[#2070A0] hover:bg-[#E3EEF7] dark:hover:bg-[#1B2A3A]"
                          >
                            <Mail className="h-3.5 w-3.5" /> E-MAIL
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* ===================== ABA FINANCEIRO ===================== */}
            <TabsContent value="financeiro" className="mt-4">
              <div className="space-y-5">
                {vencidos.length === 0 && aVencer.length === 0 ? (
                  <p className="text-sm uppercase text-[#5A6D80] dark:text-[#8EABC0] py-12 text-center">
                    NENHUM TÍTULO A VENCER EM 3 DIAS OU VENCIDO.
                  </p>
                ) : (
                  <>
                    <section className="space-y-3">
                      <h2 className="text-sm font-bold uppercase text-red-600 dark:text-red-400 flex items-center gap-2">
                        <Clock className="h-4 w-4" /> VENCIDOS ({vencidos.length})
                      </h2>
                      {vencidos.length === 0 ? (
                        <p className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                          NENHUM TÍTULO VENCIDO.
                        </p>
                      ) : (
                        vencidos.map((t) => (
                          <TituloRow
                            key={t.id}
                            titulo={t}
                            banco={banco}
                            onEnviar={enviarCobranca}
                          />
                        ))
                      )}
                    </section>
                    <section className="space-y-3">
                      <h2 className="text-sm font-bold uppercase text-[#2070A0] flex items-center gap-2">
                        <Clock className="h-4 w-4" /> A VENCER NOS PRÓXIMOS 3 DIAS ({aVencer.length}
                        )
                      </h2>
                      {aVencer.length === 0 ? (
                        <p className="text-xs uppercase text-[#5A6D80] dark:text-[#8EABC0]">
                          NENHUM TÍTULO A VENCER NO PERÍODO.
                        </p>
                      ) : (
                        aVencer.map((t) => (
                          <TituloRow
                            key={t.id}
                            titulo={t}
                            banco={banco}
                            onEnviar={enviarCobranca}
                          />
                        ))
                      )}
                    </section>
                  </>
                )}
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>

      <PosVendaSendModal
        open={send.open}
        onClose={() => setSend(EMPTY_SEND)}
        destinatarioInicial={send.destinatario}
        assunto={send.assunto}
        mensagem={send.mensagem}
        contexto={send.contexto}
        clientRecipients={sendContacts}
      />
    </div>
  )
}

function TituloRow({
  titulo,
  banco,
  onEnviar,
}: {
  titulo: TituloCobranca
  banco: BankInfo | null
  onEnviar: (t: TituloCobranca, canal: 'whatsapp' | 'email') => void
}) {
  const ref = [
    titulo.invoiceNumber ? `NF ${titulo.invoiceNumber}` : '',
    titulo.orderNumber ? `OS ${titulo.orderNumber}` : '',
  ]
    .filter(Boolean)
    .join(' — ')
  const vencido = titulo.diasAtraso > 0
  return (
    <div
      className={cn(
        'p-4 rounded-2xl border bg-white dark:bg-[#111A24]',
        vencido
          ? 'border-red-200 dark:border-red-900/50'
          : 'border-[#D6E3EE] dark:border-[#203144]',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-sm font-bold text-[#1B2A38] dark:text-white uppercase truncate">
            {titulo.clientName}
          </span>
          <span className="text-xs text-[#5A6D80] dark:text-[#8EABC0] uppercase">
            {titulo.descricao}
            {ref ? ` — ${ref}` : ''}
          </span>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            {vencido ? (
              <Badge className="bg-red-600 text-white text-[10px] uppercase">
                VENCIDO HÁ {titulo.diasAtraso} DIA{titulo.diasAtraso > 1 ? 'S' : ''}
              </Badge>
            ) : (
              <Badge className="bg-[#2070A0] text-white text-[10px] uppercase">
                VENCE EM {dataBR(titulo.dueDate)}
              </Badge>
            )}
            <span className="text-xs font-bold text-[#1B2A38] dark:text-white">
              {titulo.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            onClick={() => onEnviar(titulo, 'whatsapp')}
            className="gap-1.5 bg-[#25D366] hover:bg-[#1DA851] text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" /> WHATSAPP
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onEnviar(titulo, 'email')}
            className="gap-1.5 border-[#2070A0] text-[#2070A0] hover:bg-[#E3EEF7] dark:hover:bg-[#1B2A3A]"
          >
            <Mail className="h-3.5 w-3.5" /> E-MAIL
          </Button>
        </div>
      </div>
      {banco?.pixQrcodeUrl && (
        <p className="mt-2 text-[10px] text-[#5A6D80] dark:text-[#8EABC0] uppercase">
          QR CODE PIX DO BANCO PRINCIPAL INCLUÍDO NA MENSAGEM
        </p>
      )}
    </div>
  )
}
