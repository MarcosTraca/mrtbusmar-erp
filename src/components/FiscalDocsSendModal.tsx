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
import { Download, Printer, MessageCircle, Mail, Copy, FileText, Paperclip } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import pb from '@/lib/pocketbase/client'
import {
  type FinanceEntryModel,
  type FinanceAttachmentCategory,
  getFinanceAttachmentUrl,
  downloadFinanceAttachment,
  buildFinanceAttachmentMessage,
  buildFinanceAttachmentWhatsAppUrl,
  parseFinanceAttachmentsMeta,
} from '@/services/finance'
import { composeFinanceDocLine } from '@/lib/financeDescription'
import { ensureNfShareToken } from '@/services/nfPublic'
import { getCurrentAuthUserName, recordFinanceHistory } from '@/services/financeHistory'
import { buildNfSendHistoryAppend } from '@/services/nfPublic'
import type { ClientModel } from '@/services/clients'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { CompanyLogoImage } from '@/components/CompanyLogoImage'

export interface FiscalDocItem {
  entry: FinanceEntryModel
  fileName: string
  category: FinanceAttachmentCategory
}

interface FiscalDocsSendModalProps {
  open: boolean
  onOpenChange: (v: boolean) => void
  /** Lançamentos do Financeiro (com ou sem anexos) já filtrados para o contexto (cliente / OS) */
  entries: FinanceEntryModel[]
  /** Lista de clientes carregada na página (para resolver o destinatário quando não vier no expand) */
  clients?: ClientModel[]
  /** Cliente fixo do contexto (ex.: ficha do cliente em Clientes) */
  fixedClient?: ClientModel | null
  loading?: boolean
  title?: string
}

const CATEGORY_CHIP: Record<string, string> = {
  'Nota Fiscal': 'bg-[#EDF4E9] dark:bg-[#20291D] text-[#2D5A27] dark:text-[#8FC982]',
  XML: 'bg-[#FDF6E7] dark:bg-[#2A2315] text-[#A66C06] dark:text-[#E8C268]',
  Boleto: 'bg-[#EFF6FA] dark:bg-[#18242E] text-[#2D5A27] dark:text-[#8FC982]',
  Outros: 'bg-[#F1F4F0] dark:bg-[#20291D] text-[#6E7A68] dark:text-[#9AAB96]',
}

function isPdf(fileName: string) {
  return /\.pdf(\?|$)/i.test(fileName)
}

/**
 * Modal compartilhado "Enviar NF / XML / Boleto" (Clientes, Ordem de Serviço e Financeiro).
 * - IMPRIMIR/BAIXAR: baixa o arquivo (PDF também abre em nova aba para impressão).
 * - WHATSAPP: prepara a mensagem e abre o wa.me — o arquivo NÃO vai anexado automaticamente.
 * - E-MAIL: copia a mensagem pronta (sem envio real) + baixa o arquivo.
 */
export const FiscalDocsSendModal: React.FC<FiscalDocsSendModalProps> = ({
  open,
  onOpenChange,
  entries,
  clients = [],
  fixedClient = null,
  loading = false,
  title = 'Enviar NF / XML / Boleto',
}) => {
  const { toast } = useToast()
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)

  useEffect(() => {
    if (!open) return
    getCompanyProfile()
      .then((p) => setCompanyProfile(p))
      .catch(() => setCompanyProfile(null))
  }, [open])

  const docs = useMemo<FiscalDocItem[]>(() => {
    const out: FiscalDocItem[] = []
    for (const entry of entries) {
      const attachments = entry.attachments || []
      const meta = parseFinanceAttachmentsMeta(entry.attachments_meta)
      attachments.forEach((fileName, idx) => {
        out.push({
          entry,
          fileName,
          category: (meta[idx]?.category as FinanceAttachmentCategory) || 'Outros',
        })
      })
    }
    return out
  }, [entries])

  const resolveClient = (entry: FinanceEntryModel): ClientModel | undefined =>
    fixedClient || entry.expand?.client || clients.find((c) => c.id === entry.client)

  // [0.0.963] Token do link público /nota/<token>: gerado UMA VEZ e persistido
  // (idempotente) antes de montar a mensagem, para NF, XML e Boleto; reenvio
  // reaproveita o mesmo token. Também registra o envio no nf_send_history.
  const ensureNfEntryToken = async (entry: FinanceEntryModel): Promise<FinanceEntryModel> => {
    const token = await ensureNfShareToken(entry)
    if (!token) return entry
    try {
      const hist = buildNfSendHistoryAppend(entry.nf_send_history, {
        sent_at: new Date().toISOString(),
        channel: 'whatsapp',
        recipient: 'preparo-de-mensagem',
        user: getCurrentAuthUserName(),
      })
      await pb.collection('finance_entries').update(entry.id, { nf_send_history: hist })
    } catch (err) {
      console.warn('Erro ao registrar nf_send_history:', err)
    }
    return { ...entry, nf_share_token: token }
  }

  const handleCopyEmailMessage = async (doc: FiscalDocItem) => {
    const client = resolveClient(doc.entry)
    if (!client) {
      toast({
        title: 'Cliente não vinculado',
        description: 'Este lançamento do Financeiro não está vinculado a um cliente cadastrado.',
        variant: 'destructive',
      })
      return
    }
    const workingEntry = await ensureNfEntryToken(doc.entry)
    const { subject, body } = buildFinanceAttachmentMessage(
      workingEntry,
      doc.fileName,
      doc.category,
      client,
    )
    const text = `Assunto: ${subject}\n\n${body.replace(/\*/g, '')}`
    navigator.clipboard
      .writeText(text)
      .then(() =>
        toast({
          title: 'Mensagem do e-mail copiada',
          description:
            'Cole no seu e-mail e anexe o arquivo baixado. O sistema não envia o e-mail automaticamente.',
        }),
      )
      .catch(() => toast({ title: 'Não foi possível copiar', variant: 'destructive' }))
  }

  const handleOpenWhatsApp = async (doc: FiscalDocItem) => {
    const client = resolveClient(doc.entry)
    if (!client) return
    // [0.0.963] Gera/reaproveita o token ANTES de montar a mensagem (idempotente)
    const workingEntry = await ensureNfEntryToken(doc.entry)
    const url = buildFinanceAttachmentWhatsAppUrl(workingEntry, doc.fileName, doc.category, client)
    if (!url) {
      toast({
        title: 'WhatsApp não cadastrado',
        description: 'Cadastre um telefone/WhatsApp na ficha do cliente para preparar a mensagem.',
        variant: 'destructive',
      })
      return
    }
    window.open(url, '_blank')
  }

  const handlePrint = (doc: FiscalDocItem) => {
    window.open(getFinanceAttachmentUrl(doc.entry, doc.fileName), '_blank')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[95vw] sm:max-w-4xl rounded-3xl border-[#DCE8D6] dark:border-[#2C3629] dark:bg-[#161D15] p-4 sm:p-6 max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <div className="flex items-center gap-3 pb-2 border-b-2 border-[#2070A0]">
            <CompanyLogoImage profile={companyProfile} boxClassName="h-14 w-24" />
            <div className="min-w-0">
              <p className="text-sm font-bold uppercase text-[#22301E] dark:text-[#E2ECE0] truncate">
                {companyProfile?.legal_name || 'MRT BUSMAR'}
              </p>
              <p className="text-[10px] uppercase text-[#2070A0] font-medium">
                Solução em corte e dobra
              </p>
            </div>
          </div>
          <DialogTitle className="font-serif italic font-bold text-lg text-[#2D5A27] dark:text-[#8FC982] flex items-center gap-2">
            <Paperclip className="h-5 w-5" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#6E7A68] dark:text-[#9AAB96]">
            Documentos anexados no Financeiro (Nota Fiscal, XML e Boleto). Imprima/baixe, prepare a
            mensagem do WhatsApp ou copie a mensagem do e-mail.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {loading ? (
            <div className="p-6 text-center text-xs font-semibold uppercase text-[#6E7A68] dark:text-[#9AAB96]">
              Carregando anexos do Financeiro...
            </div>
          ) : docs.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#FBFDF9] dark:bg-[#1A2118] border border-[#DCE8D6] dark:border-[#2C3629] text-center space-y-1.5">
              <FileText className="h-8 w-8 mx-auto text-[#8FC982] dark:text-[#3F6B37]" />
              <p className="text-xs font-bold uppercase text-[#2D5A27] dark:text-[#8FC982]">
                Nenhum anexo no Financeiro
              </p>
              <p className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96]">
                Anexe a Nota Fiscal, o XML ou o Boleto no lançamento correspondente do módulo
                Financeiro para habilitar o envio.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {docs.map((doc, idx) => {
                const client = resolveClient(doc.entry)
                const hasWhatsApp = Boolean(
                  client?.finance_whatsapp ||
                  client?.purchase_whatsapp ||
                  client?.whatsapp ||
                  client?.finance_phone ||
                  client?.phone,
                )
                return (
                  <div
                    key={`${doc.entry.id}-${doc.fileName}-${idx}`}
                    className="p-3 rounded-2xl bg-white dark:bg-[#1E251B] border border-[#DCE8D6] dark:border-[#2C3629] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${CATEGORY_CHIP[doc.category] || CATEGORY_CHIP['Outros']}`}
                        >
                          {doc.category}
                        </span>
                        <span className="font-mono text-[11px] text-[#22301E] dark:text-[#E2ECE0] truncate">
                          {doc.fileName}
                        </span>
                      </div>
                      {client && (
                        <span className="text-[10px] font-semibold uppercase text-[#6E7A68] dark:text-[#9AAB96] truncate shrink-0">
                          {client.trade_name || client.name}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] truncate"
                      title={composeFinanceDocLine(
                        doc.entry.description,
                        doc.entry.invoice_number,
                        doc.entry.order_number,
                      )}
                    >
                      {composeFinanceDocLine(
                        doc.entry.description,
                        doc.entry.invoice_number,
                        doc.entry.order_number,
                      )}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-[#2D5A27] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D] text-[11px] font-bold uppercase"
                        onClick={() => downloadFinanceAttachment(doc.entry, doc.fileName)}
                      >
                        <Download className="h-3.5 w-3.5" /> Baixar
                      </Button>
                      {isPdf(doc.fileName) && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          title="Abrir o PDF em nova aba para imprimir"
                          className="h-8 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-[#2D5A27] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D] text-[11px] font-bold uppercase"
                          onClick={() => handlePrint(doc)}
                        >
                          <Printer className="h-3.5 w-3.5" /> Imprimir
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!hasWhatsApp}
                        title={
                          hasWhatsApp
                            ? 'Prepara a mensagem e abre o WhatsApp — o arquivo não vai anexado automaticamente; anexe-o manualmente no app.'
                            : 'Cliente sem WhatsApp/telefone cadastrado na ficha.'
                        }
                        className="h-8 rounded-xl border-[#25D366]/50 text-[#1E9E52] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D] text-[11px] font-bold uppercase disabled:opacity-40"
                        onClick={() => handleOpenWhatsApp(doc)}
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={!client}
                        title={
                          client
                            ? 'Copia o texto do e-mail pronto — depois é só colar no seu e-mail e anexar o arquivo.'
                            : 'Lançamento sem cliente vinculado.'
                        }
                        className="h-8 rounded-xl border-[#DCE8D6] dark:border-[#2C3629] text-[#2D5A27] dark:text-[#8FC982] hover:bg-[#EDF4E9] dark:hover:bg-[#20291D] text-[11px] font-bold uppercase disabled:opacity-40"
                        onClick={() => handleCopyEmailMessage(doc)}
                      >
                        <Copy className="h-3.5 w-3.5" /> Copiar mensagem do e-mail
                      </Button>
                    </div>
                  </div>
                )
              })}

              <div className="p-2.5 rounded-xl bg-[#FDF6E7] dark:bg-[#2A2315] border border-[#E8C268]/40 text-[#A66C06] dark:text-[#E8C268] text-[11px] flex items-start gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  WhatsApp: a mensagem é preparada e o WhatsApp abre com o cliente —{' '}
                  <strong>o arquivo não vai anexado automaticamente</strong>, anexe-o manualmente.
                  E-mail: copie a mensagem pronta e baixe o arquivo para anexar no seu e-mail.
                </span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-xl border-[#DCE8D6] dark:border-[#2C3629]"
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default FiscalDocsSendModal
