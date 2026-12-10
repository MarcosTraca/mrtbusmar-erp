/**
 * [0.0.1273] Entrega do PDF do HISTÓRICO DE RETIRADA JUNTO à mensagem de envio
 * (nunca separado), nos 4 pontos que disparam o envio do histórico:
 *  - botão ENVIAR do card 10 (histórico) na ficha da OS (dedicado)
 *  - avião do cabeçalho / balão inferior da ficha (extra marcado)
 *  - REENVIAR da listagem de OS (extra marcado)
 *
 * WhatsApp: Web Share API nível 2 (navigator.share com File) — o PDF é anexado
 * NA MESMA mensagem do texto. Sem suporte, o wa.me continua como fallback (o
 * texto chega pela URL) e o PDF é baixado para anexo manual.
 * E-mail (mailto/Gmail/Outlook web): nenhum canal web anexa arquivo — mantém o
 * canal com o texto e baixa o PDF, com aviso orientando o anexo.
 */
export type WithdrawalHistorySendDelivery = 'shared' | 'downloaded'

export type WithdrawalHistorySendResult = {
  delivery: WithdrawalHistorySendDelivery
  /**
   * true quando o canal aberto levou o texto da mensagem (wa.me de fallback) —
   * o consumidor não deve abrir um segundo canal (envio duplicado).
   */
  channelOpened: boolean
}

/** Nome de arquivo do PDF do histórico: historico-retirada-OS-xxxx.pdf */
export function withdrawalHistoryPdfFileName(officialNumber?: string | null): string {
  const safe = String(officialNumber || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
  return `historico-retirada-OS-${safe || 'OS'}.pdf`
}

type ShareNav = Navigator & {
  canShare?: (data?: ShareData) => boolean
  share?: (data?: ShareData) => Promise<void>
}

/** Compartilha o PDF do histórico COM o texto na mesma ação (Web Share nível 2). */
async function sharePdfWithText(
  pdfBytes: Uint8Array,
  filename: string,
  text: string,
): Promise<boolean> {
  const nav = navigator as ShareNav
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false
  try {
    const file = new File([pdfBytes as BlobPart], filename, { type: 'application/pdf' })
    if (!nav.canShare({ files: [file] })) return false
    await nav.share({ files: [file], text })
    return true
  } catch (err: any) {
    if (err?.name === 'AbortError') throw err // usuário cancelou — não abre wa.me
    console.warn('Compartilhamento do histórico com arquivo falhou:', err)
    return false
  }
}

/** Baixa o PDF (blob application/pdf) para anexo manual na conversa. */
export function downloadWithdrawalHistoryPdfBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/**
 * Entrega WhatsApp do histórico: mensagem + PDF JUNTOS (share com arquivo);
 * fallback = wa.me com o texto + PDF baixado + aviso de anexo manual.
 */
export async function deliverWithdrawalHistoryWhatsApp(
  pdfBytes: Uint8Array,
  filename: string,
  message: string,
  recipient: string,
): Promise<WithdrawalHistorySendResult> {
  try {
    const shared = await sharePdfWithText(pdfBytes, filename, message)
    if (shared) return { delivery: 'shared', channelOpened: true }
  } catch {
    return { delivery: 'downloaded', channelOpened: false } // cancelado pelo usuário
  }
  // [0.0.1275] Sem destinatário (ex.: reenvio da listagem, que abre o canal com
  // o texto completo depois), baixa APENAS o PDF — nunca abre um wa.me vazio.
  if (!recipient) {
    downloadWithdrawalHistoryPdfBytes(pdfBytes, filename)
    return { delivery: 'downloaded', channelOpened: false }
  }
  const body = encodeURIComponent(message)
  window.open(`https://wa.me/${recipient}?text=${body}`, '_blank', 'noopener,noreferrer')
  downloadWithdrawalHistoryPdfBytes(pdfBytes, filename)
  return { delivery: 'downloaded', channelOpened: true }
}

/**
 * Entrega e-mail do histórico: mailto com o texto (não suporta anexo) + PDF
 * baixado + aviso para anexar o arquivo na janela aberta.
 */
export async function deliverWithdrawalHistoryEmail(
  pdfBytes: Uint8Array,
  filename: string,
  subject: string,
  message: string,
  recipient: string,
): Promise<WithdrawalHistorySendResult> {
  // [0.0.1275] Sem destinatário (ex.: reenvio da listagem, que abre o mailto
  // completo depois), baixa APENAS o PDF — nunca navega para um mailto vazio.
  if (recipient) {
    const mailto = `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
    window.location.href = mailto
  } else {
    downloadWithdrawalHistoryPdfBytes(pdfBytes, filename)
  }
  return { delivery: 'downloaded', channelOpened: Boolean(recipient) }
}
