/**
 * [0.0.1344/0.0.1345] PDF da FICHA DE COMPRA para ANEXO no envio do modal EDITAR
 * REGISTRO DE COMPRA (/compras). WhatsApp e e-mail levam o MESMO documento do
 * botão GERAR PDF da listagem (comprasPrint.ts → reportPrint.ts →
 * listPdfExport.ts, A4 PAISAGEM, cabeçalho azul institucional) — 0.0.1345
 * removeu o gerador próprio em RETRATO que sobrepunha texto (TOTAL PRODUTOS/IPI
 * e OBSERVAÇÕES trepando), substituindo-o pelo gerador compartilhado.
 *
 * Entrega, no mesmo mecanismo dos envios com PDF da PS/OS (0.0.1273/0.0.1275,
 * withdrawalHistorySend.ts):
 *  - WhatsApp: Web Share nível 2 (mensagem + arquivo na MESMA folha); sem
 *    suporte, wa.me com o texto curto + PDF baixado para anexo manual.
 *  - E-mail: nenhum canal web anexa arquivo — composer preferido do usuário
 *    (EmailClientChoiceModal) com a mensagem curta + PDF baixado para anexo.
 */
import { openEmailComposer, getPreferredEmailClient } from '@/components/EmailClientChoiceModal'
import { formatDate2Digits } from '@/lib/formatters'
import type { CompraRecord } from '@/services/compras'
import { buildCompraFichaPdfBytes, getCompraTotals, formatBRL } from '@/lib/comprasPrint'
import {
  deliverWithdrawalHistoryWhatsApp,
  downloadWithdrawalHistoryPdfBytes,
  type WithdrawalHistorySendResult,
} from '@/lib/withdrawalHistorySend'

/**
 * Gera o PDF da FICHA DE COMPRA (mesmo documento do GERAR PDF da listagem —
 * PAISAGEM) e devolve os BYTES puros + nome de arquivo — o consumidor
 * anexa/compartilha/baixa. Erros sobem para o consumidor tratar (toast).
 */
export async function buildCompraFichaPdf(
  record: CompraRecord,
): Promise<{ bytes: Uint8Array; filename: string }> {
  return buildCompraFichaPdfBytes(record)
}

/** Mensagem CURTA de acompanhamento do PDF (sem asteriscos de negrito). */
export function buildCompraSendShortMessage(record: CompraRecord): string {
  const codigo = String(record.codigo_sequencial || '').trim() || 'NOVA COMPRA'
  const destino = `${record.unidade_destino}${record.setor_destino ? ` / ${record.setor_destino}` : ''}`
  const t = getCompraTotals(record)
  return [
    `Segue ficha de compra ${codigo} em anexo (PDF).`,
    `Fornecedor: ${record.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'}`,
    `Destino: ${destino}`,
    `Data: ${formatDate2Digits(record.data_solicitacao)}`,
    `Total geral: ${formatBRL(t.geral)}`,
  ].join('\n')
}

/**
 * Entrega WhatsApp do PDF da ficha: mensagem + arquivo JUNTOS (Web Share nível
 * 2); fallback = wa.me com o texto curto + PDF baixado para anexo manual. Mesmo
 * mecanismo do HISTÓRICO DE RETIRADA dos envios de PS/OS.
 */
export function deliverCompraPdfWhatsApp(
  pdfBytes: Uint8Array,
  filename: string,
  message: string,
  recipient: string,
): Promise<WithdrawalHistorySendResult> {
  return deliverWithdrawalHistoryWhatsApp(pdfBytes, filename, message, recipient)
}

/**
 * Entrega e-mail do PDF da ficha: composer preferido do usuário com a mensagem
 * curta + PDF baixado para anexo manual (nenhum canal web anexa arquivo).
 */
export function deliverCompraPdfEmail(
  pdfBytes: Uint8Array,
  filename: string,
  subject: string,
  message: string,
  recipient: string,
): WithdrawalHistorySendResult {
  const preferred = getPreferredEmailClient()
  openEmailComposer(preferred || 'desktop', recipient, subject, message)
  downloadCompraFichaPdfBytes(pdfBytes, filename)
  return { delivery: 'downloaded', channelOpened: true }
}

/** Baixa o PDF da ficha (anexo manual na conversa/janela do e-mail). */
export function downloadCompraFichaPdfBytes(pdfBytes: Uint8Array, filename: string) {
  downloadWithdrawalHistoryPdfBytes(pdfBytes, filename)
}
