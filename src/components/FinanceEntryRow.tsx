import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowDownRight,
  Building,
  Calendar,
  ThumbsUp,
  ThumbsDown,
  Receipt,
  Edit2,
  Trash2,
  Share2,
  FileText,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatOrderOfficialNumber } from '@/services/serviceOrders'
import { formatProposalOfficialNumber } from '@/services/serviceProposals'
import {
  FinanceEntryModel,
  FinanceAttachmentMeta,
  FinanceAttachmentCategory,
} from '@/services/finance'
import { ServiceOrderModel } from '@/services/serviceOrders'
import { ClientModel } from '@/services/clients'

export interface FinanceEntryRowProps {
  entry: FinanceEntryModel
  serviceOrders: ServiceOrderModel[]
  clients?: ClientModel[]
  canViewValues: boolean
  canSettleReceivable: boolean
  canSettlePayable: boolean
  canUpdate: boolean
  canDeleteEntries: boolean
  revertingQuotation: boolean
  formatDate: (d?: string) => string
  formatDateTime: (d?: string) => string
  formatBRL: (v: number) => string
  openEditModal: (entry: FinanceEntryModel) => void
  handleQuickMarkAsPaid: (entry: FinanceEntryModel) => void
  handleRevertQuotation: (entry: FinanceEntryModel) => void
  handleOpenReceiptModal: (entry: FinanceEntryModel) => void
  handleDeleteEntryClick: (entry: FinanceEntryModel) => void
  handleOpenSendAttachmentModal: (
    entry: FinanceEntryModel,
    fileName: string,
    category: FinanceAttachmentCategory,
  ) => void
  handleOpenFiscalDocsModal?: (clientId?: string | null) => void
}

export const FinanceEntryRow: React.FC<FinanceEntryRowProps> = ({
  entry,
  serviceOrders,
  clients = [],
  canViewValues,
  canSettleReceivable,
  canSettlePayable,
  canUpdate,
  canDeleteEntries,
  revertingQuotation,
  formatDate,
  formatDateTime,
  formatBRL,
  openEditModal,
  handleQuickMarkAsPaid,
  handleRevertQuotation,
  handleOpenReceiptModal,
  handleDeleteEntryClick,
  handleOpenSendAttachmentModal,
  handleOpenFiscalDocsModal,
}) => {
  const isReceivable = entry.type === 'receivable'
  const isPaid = entry.status === 'pago'
  const isOverdue = entry.status === 'vencido'
  const attachments = entry.attachments || []
  const attachmentsMeta = (entry.attachments_meta as FinanceAttachmentMeta[]) || []
  const canSettle = isReceivable ? canSettleReceivable : canSettlePayable

  return (
    <tr
      onClick={() => openEditModal(entry)}
      className="cursor-pointer hover:bg-[#F9FCF8] dark:hover:bg-[#1E251B] transition-colors"
    >
      {/* 1. Tipo */}
      <td className="py-3 px-6 whitespace-nowrap">
        <div className="flex flex-col gap-1">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border w-fit uppercase ${
              isReceivable
                ? 'bg-[#EDF4E9] dark:bg-[#20291D] text-[#3F6B37] dark:text-[#8FC982] border-[#8FB887]/50'
                : 'bg-[#FFF7ED] dark:bg-[#341F1C] text-[#B85D19] dark:text-[#FFAB91] border-[#FED7AA]'
            }`}
          >
            {isReceivable ? (
              <>
                <ArrowUpRight className="h-3 w-3" /> A RECEBER
              </>
            ) : (
              <>
                <ArrowDownRight className="h-3 w-3" /> A PAGAR
              </>
            )}
          </span>
        </div>
      </td>

      {/* 2. Cliente / Favorecido */}
      <td className="py-3 px-4 text-[#22301E] dark:text-[#E2ECE0] max-w-[280px]">
        {isReceivable ? (
          <div className="space-y-0.5">
            {(() => {
              const soExpand = entry.expand?.service_order
              const matchedSo =
                soExpand ||
                (entry.service_order
                  ? serviceOrders.find((so) => so.id === entry.service_order)
                  : undefined) ||
                (entry.order_number
                  ? serviceOrders.find((so) => so.number === entry.order_number)
                  : undefined)

              const rawOrderNum = matchedSo?.number || entry.order_number || soExpand?.number || ''
              const orderSeq = matchedSo?.order_seq
              const orderYear = matchedSo?.order_year

              const officialOrder = rawOrderNum
                ? formatOrderOfficialNumber(rawOrderNum, orderSeq, orderYear)
                : ''

              const rawRefProp =
                matchedSo?.ref_proposal_number || soExpand?.ref_proposal_number || ''

              let fallbackRefProp = rawRefProp
              if (!fallbackRefProp && entry.notes) {
                const propMatch = entry.notes.match(/Proposta\s+([^·)]+)/i)
                if (propMatch && propMatch[1]) {
                  fallbackRefProp = propMatch[1].trim()
                }
              }
              if (!fallbackRefProp && entry.description) {
                const descMatch = entry.description.match(/Ref\.\s*([^·\n]+)/i)
                if (descMatch && descMatch[1]) {
                  fallbackRefProp = descMatch[1].trim()
                }
              }

              const officialProposal = fallbackRefProp
                ? formatProposalOfficialNumber(fallbackRefProp)
                : ''

              // Cliente com peso maior
              const clientObj =
                entry.expand?.client ||
                (entry.client ? clients.find((c) => c.id === entry.client) : undefined)
              const clientDisplayName = (
                clientObj?.name ||
                clientObj?.trade_name ||
                entry.provider_name ||
                'CLIENTE NÃO INFORMADO'
              ).toUpperCase()

              // Linha 2: Status e referências
              const statusLabel = isPaid ? 'QUITADO' : isOverdue ? 'VENCIDO' : 'A VENCER'
              let refText = ''
              if (officialOrder && officialProposal) {
                refText = `${officialOrder} (${officialProposal})`
              } else if (officialOrder) {
                refText = officialOrder
              } else if (officialProposal) {
                refText = `(${officialProposal})`
              } else if (entry.description) {
                refText = entry.description.toUpperCase()
              }

              // NF vem do próprio lançamento (campo invoice_number); só aparece quando preenchido
              const nfText = entry.invoice_number?.trim()
                ? `NF Nº ${entry.invoice_number.trim().toUpperCase()}`
                : ''
              const line2Parts = [statusLabel, refText, nfText].filter(Boolean)
              const line2Text = line2Parts.join(' · ')
              const fullTooltip = `${clientDisplayName} — ${line2Text}`

              return (
                <div className="flex flex-col min-w-0" title={fullTooltip}>
                  {clientObj ? (
                    <Link
                      to={`/clientes/${clientObj.id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-bold text-xs text-[#22301E] dark:text-[#E2ECE0] hover:text-[#2070A0] dark:hover:text-[#64B5F6] truncate tracking-tight uppercase transition-colors"
                    >
                      {clientDisplayName}
                    </Link>
                  ) : (
                    <span className="font-bold text-xs text-[#22301E] dark:text-[#E2ECE0] truncate tracking-tight uppercase">
                      {clientDisplayName}
                    </span>
                  )}
                  <span
                    className={`font-semibold text-[11px] truncate tracking-tight uppercase ${
                      isPaid
                        ? 'text-[#2E7D32] dark:text-[#81C784]'
                        : isOverdue
                          ? 'text-[#C62828] dark:text-[#EF9A9A]'
                          : 'text-[#2070A0] dark:text-[#64B5F6]'
                    }`}
                  >
                    {line2Text}
                  </span>
                </div>
              )
            })()}
          </div>
        ) : (
          <div className="space-y-0.5">
            {entry.supplier || entry.expand?.supplier ? (
              <Link
                to={`/fornecedores/${entry.supplier || entry.expand?.supplier?.id}`}
                onClick={(e) => e.stopPropagation()}
                title={`IR PARA O FORNECEDOR ${(entry.expand?.supplier?.name || entry.provider_name || 'FORNECEDOR VINCULADO').toUpperCase()}`}
                className="font-semibold text-xs text-[#22301E] dark:text-[#E2ECE0] hover:text-[#3F6B37] dark:hover:text-[#8FC982] underline decoration-[#8FB887] decoration-1 underline-offset-2 flex items-center gap-1.5 truncate group uppercase"
              >
                <Building className="h-3.5 w-3.5 text-[#5B8C51] group-hover:text-[#3F6B37] dark:group-hover:text-[#8FC982] shrink-0 transition-colors" />
                <span className="truncate">
                  {entry.expand?.supplier?.name || entry.provider_name || 'FORNECEDOR VINCULADO'}
                </span>
              </Link>
            ) : (
              <span
                className="font-semibold text-xs block truncate uppercase"
                title={(entry.provider_name || 'DESPESA OPERACIONAL').toUpperCase()}
              >
                {entry.provider_name || 'DESPESA OPERACIONAL'}
              </span>
            )}
            {entry.description && (
              <span
                className="text-[11px] text-[#6E7A68] dark:text-[#9AAB96] truncate block uppercase"
                title={entry.description.toUpperCase()}
              >
                {entry.description}
              </span>
            )}
            {entry.expand?.client && (
              <Link
                to={`/clientes/${entry.expand.client.id}`}
                onClick={(e) => e.stopPropagation()}
                className="text-[10px] text-[#6E7A68] dark:text-[#9AAB96] hover:text-[#3F6B37] dark:hover:text-[#8FC982] underline decoration-[#8FB887] decoration-1 underline-offset-2 flex items-center gap-1 truncate group uppercase"
                title={`IR PARA O CLIENTE ${entry.expand.client.name.toUpperCase()}`}
              >
                <Building className="h-3 w-3 text-[#5B8C51] group-hover:text-[#3F6B37] dark:group-hover:text-[#8FC982] shrink-0 transition-colors" />
                <span className="truncate">REF. CLIENTE: {entry.expand.client.name}</span>
              </Link>
            )}
          </div>
        )}
      </td>

      {/* 3. Vencimento */}
      <td className="py-3 px-4 text-[#6E7A68] dark:text-[#9AAB96] whitespace-nowrap font-mono text-[11px]">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-[#8FB887]" />
          <span>{formatDate(entry.due_date)}</span>
        </div>
        {isPaid && entry.paid_at && (
          <span className="text-[10px] text-[#2E7D32] dark:text-[#81C784] font-medium uppercase">
            PAGO EM {formatDate(entry.paid_at)}
          </span>
        )}
      </td>

      {/* 4. Valor */}
      <td className="py-3 px-4 text-right font-semibold whitespace-nowrap text-xs">
        <span
          className={
            isOverdue
              ? 'text-[#C62828] dark:text-[#EF9A9A] font-bold'
              : isPaid
                ? 'text-[#2E7D32] dark:text-[#81C784]'
                : 'text-[#22301E] dark:text-white'
          }
        >
          {canViewValues ? formatBRL(entry.amount) : '—'}
        </span>
      </td>

      {/* 5. Responsável e Rastreabilidade */}
      <td className="py-3 px-4 text-center whitespace-nowrap text-[10px] text-[#6E7A68] dark:text-[#9AAB96]">
        <div className="flex flex-col items-center leading-tight">
          <span
            className="font-medium text-[#22301E] dark:text-[#E2ECE0] max-w-[100px] truncate uppercase"
            title={`INCLUÍDO POR: ${entry.created_by_name || 'FINANCEIRO'}`}
          >
            {entry.created_by_name || 'FINANCEIRO'}
          </span>
          <span
            className="text-[9px] text-[#8FB887]"
            title={`CRIADO EM: ${formatDateTime(entry.created)}`}
          >
            {formatDate(entry.created)}
          </span>
          {entry.updated_by_name && entry.updated !== entry.created && (
            <span
              className="text-[9px] italic text-[#6E7A68] dark:text-[#9AAB96] truncate max-w-[90px] uppercase"
              title={`ÚLTIMA ALTERAÇÃO POR ${entry.updated_by_name} EM ${formatDateTime(entry.updated)}`}
            >
              ALT: {entry.updated_by_name}
            </span>
          )}
        </div>
      </td>

      {/* 6. Quitação / Baixa */}
      <td className="py-3 px-4 whitespace-nowrap text-center">
        <div className="flex items-center justify-center">
          {isPaid ? (
            <button
              type="button"
              title="QUITADO — CLIQUE PARA REVERTER BAIXA (VOLTAR PARA EM ABERTO)"
              aria-label="QUITADO — CLIQUE PARA REVERTER BAIXA (VOLTAR PARA EM ABERTO)"
              disabled={!canSettle || revertingQuotation}
              onClick={(e) => {
                e.stopPropagation()
                if (!canSettle) return
                handleRevertQuotation(entry)
              }}
              className={`h-7 w-7 rounded-lg flex items-center justify-center bg-[#E8F5E9] dark:bg-[#1E2E1F] text-[#2E7D32] dark:text-[#81C784] border border-[#A5D6A7] dark:border-[#335634] shadow-2xs transition-all ${
                canSettle
                  ? 'hover:bg-[#C8E6C9] hover:scale-105 cursor-pointer'
                  : 'opacity-60 cursor-not-allowed'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              title="EM ABERTO — CLIQUE PARA MARCAR COMO PAGO / LIQUIDAR"
              aria-label="EM ABERTO — CLIQUE PARA MARCAR COMO PAGO / LIQUIDAR"
              disabled={!canSettle}
              onClick={(e) => {
                e.stopPropagation()
                if (!canSettle) return
                handleQuickMarkAsPaid(entry)
              }}
              className={`h-7 w-7 rounded-lg flex items-center justify-center bg-[#FFEBEE] dark:bg-[#341B1B] text-[#C62828] dark:text-[#EF9A9A] border border-[#FFCDD2] dark:border-[#5C2B2B] shadow-2xs transition-all ${
                canSettle
                  ? 'hover:bg-[#FFCDD2] hover:scale-105 cursor-pointer'
                  : 'opacity-60 cursor-not-allowed'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5 fill-current" />
            </button>
          )}
        </div>
      </td>

      {/* 7. Ações */}
      <td className="py-3 px-6 text-right whitespace-nowrap">
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            title="IMPRIMIR RECIBO DE PAGAMENTO (INTEGRAL OU PARCELA)"
            aria-label="IMPRIMIR RECIBO DE PAGAMENTO"
            onClick={(e) => {
              e.stopPropagation()
              handleOpenReceiptModal(entry)
            }}
            className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]"
          >
            <Receipt className="h-3.5 w-3.5" />
          </Button>

          {canUpdate && (
            <Button
              variant="ghost"
              size="sm"
              title="EDITAR LANÇAMENTO"
              onClick={(e) => {
                e.stopPropagation()
                openEditModal(entry)
              }}
              className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}

          {attachments.length > 0 && (
            <div className="flex items-center gap-1">
              {attachments.map((fileName, idx) => {
                const meta = attachmentsMeta[idx]
                const cat = meta?.category || 'Outros'
                return (
                  <Button
                    key={`${fileName}-${idx}`}
                    variant="ghost"
                    size="sm"
                    title={`ENVIAR ${cat.toUpperCase()} AO CLIENTE VIA WHATSAPP / E-MAIL`}
                    aria-label={`ENVIAR ${cat.toUpperCase()} AO CLIENTE`}
                    onClick={(e) => {
                      e.stopPropagation()
                      handleOpenSendAttachmentModal(entry, fileName, cat)
                    }}
                    className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </Button>
                )
              })}
              {handleOpenFiscalDocsModal && (
                <Button
                  variant="ghost"
                  size="sm"
                  title="ENVIAR NF / XML / BOLETO — DOCUMENTOS DO FINANCEIRO"
                  aria-label="ENVIAR NF / XML / BOLETO"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleOpenFiscalDocsModal(entry.client || null)
                  }}
                  className="h-8 w-8 p-0 rounded-lg text-[#2070A0] hover:bg-[#E5EFF6] dark:hover:bg-[#1B2838]"
                >
                  <FileText className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            title={
              canDeleteEntries
                ? 'EXCLUIR LANÇAMENTO'
                : 'SEM PERMISSÃO PARA EXCLUIR LANÇAMENTO FINANCEIRO'
            }
            disabled={!canDeleteEntries}
            onClick={(e) => {
              e.stopPropagation()
              if (!canDeleteEntries) return
              handleDeleteEntryClick(entry)
            }}
            className={`h-8 w-8 p-0 rounded-lg ${
              canDeleteEntries
                ? 'text-[#C76A5A] hover:bg-[#FFEBEE] dark:hover:bg-[#341B1B] cursor-pointer'
                : 'text-[#A0ACA0] dark:text-[#556350] opacity-50 cursor-not-allowed'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  )
}
