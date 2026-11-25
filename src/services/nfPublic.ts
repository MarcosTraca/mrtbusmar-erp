import pb from '@/lib/pocketbase/client'

/**
 * 0.0.950 — Etapa 3: NF no contas a receber (envio + confirmação de recebimento).
 *
 * Página pública /nota/:token:
 *  - leitura pública dos dados do lançamento pelo nf_share_token (hook server-side);
 *  - confirmação de recebimento com nome de quem confirma.
 */

export interface NfPublicData {
  invoice_number: string
  client_name: string
  amount: number
  due_date: string
  installment_number: number
  total_installments: number
  order_number: string
  description: string
  payment_method: string
  nf_confirmed_at: string
  nf_confirmed_by: string
}

export interface NfSendHistoryItem {
  sent_at: string
  channel: 'whatsapp' | 'email'
  recipient: string
  user: string
}

export function parseNfSendHistory(raw: any): NfSendHistoryItem[] {
  if (!raw) return []
  if (Array.isArray(raw)) return raw as NfSendHistoryItem[]
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as NfSendHistoryItem[]) : []
    } catch {
      return []
    }
  }
  return []
}

/**
 * [0.0.960] Monta o link público da NF a partir do lançamento financeiro:
 * `origin/nota/<nf_share_token>` quando o lançamento tem token; string vazia
 * caso contrário (o chamador aplica o fallback — URL do anexo, origem do painel).
 */
export function buildNfPublicLink(entry: { nf_share_token?: string } | null | undefined): string {
  const token = (entry?.nf_share_token || '').trim()
  if (!token) return ''
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''
  return `${origin}/nota/${encodeURIComponent(token)}`
}

/** Busca pública dos dados da NF pelo token (hook GET /backend/v1/mrt/nf-public/:token) */
export async function getNfPublicByToken(token: string): Promise<NfPublicData> {
  const clean = encodeURIComponent(token.trim())
  return pb.send('/backend/v1/mrt/nf-public/' + clean, { method: 'GET' }) as Promise<NfPublicData>
}

/** Confirmação pública de recebimento (hook POST /backend/v1/mrt/nf-confirm/:token) */
export async function confirmNfReceiptPublic(
  token: string,
  confirmedBy: string,
): Promise<{
  ok: boolean
  already_confirmed: boolean
  nf_confirmed_at: string
  nf_confirmed_by: string
}> {
  const clean = encodeURIComponent(token.trim())
  return pb.send('/backend/v1/mrt/nf-confirm/' + clean, {
    method: 'POST',
    body: { confirmed_by: confirmedBy },
  }) as Promise<{
    ok: boolean
    already_confirmed: boolean
    nf_confirmed_at: string
    nf_confirmed_by: string
  }>
}

/** Anexa/normaliza o histórico de envios no lançamento (nf_send_history JSON) */
export function buildNfSendHistoryAppend(
  existing: any,
  item: NfSendHistoryItem,
): NfSendHistoryItem[] {
  const list = parseNfSendHistory(existing)
  list.push(item)
  return list
}
