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
  // [0.0.1363] nomes dos arquivos anexados à nota (PDF/XML) vindos do hook público
  attachments?: string[]
}

export interface NfSendHistoryItem {
  sent_at: string
  channel: 'whatsapp' | 'email'
  recipient: string
  user: string
  // [0.0.1363] arquivos da NF marcados/baixados no ato do envio (quando houver)
  files?: string[]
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
 * [0.0.963] Origem pública de PRODUÇÃO do app (mesma do index.html/ogMetaTags).
 * O link da NF que vai para o CLIENTE deve apontar sempre para cá — nunca para
 * hosts de preview (*.shrd01.internal.goskip.dev) nem para a origem interna do
 * painel, que quebrariam o cartão de prévia do WhatsApp e a confirmação.
 */
const NF_PUBLIC_PROD_ORIGIN = 'https://mrt-busmar-app-344b9.goskip.app'

/** Hosts que NUNCA podem vazar no link da NF enviada ao cliente. */
function isInternalNfHost(hostname: string): boolean {
  return (
    hostname.includes('.shrd01.internal.') ||
    hostname.includes('localhost') ||
    hostname === '127.0.0.1' ||
    hostname.includes('internal.goskip')
  )
}

/**
 * [0.0.960/0.0.963] Monta o link público da NF a partir do lançamento financeiro:
 * `https://mrt-busmar-app-344b9.goskip.app/nota/<nf_share_token>` quando o
 * lançamento tem token; string vazia caso contrário (o chamador aplica o
 * fallback — URL do anexo, origem do painel).
 */
export function buildNfPublicLink(entry: { nf_share_token?: string } | null | undefined): string {
  const token = (entry?.nf_share_token || '').trim()
  if (!token) return ''

  // Se estivermos no domínio de produção, usa a própria origem; em qualquer
  // outro host (preview/internal/localhost) força a origem de produção.
  if (typeof window !== 'undefined' && window.location?.origin) {
    try {
      const host = new URL(window.location.origin).hostname
      if (!isInternalNfHost(host) && host.endsWith('.goskip.app')) {
        return `${window.location.origin}/nota/${encodeURIComponent(token)}`
      }
    } catch {
      /* cai no fallback de produção abaixo */
    }
  }
  return `${NF_PUBLIC_PROD_ORIGIN}/nota/${encodeURIComponent(token)}`
}

/**
 * [0.0.963] Gera um nf_share_token novo (padrão do projeto: 8 chars alfanum,
 * mesmo alfabeto do share_token de proposta/OS — sem caracteres ambíguos).
 */
export function generateNfShareToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  let out = ''
  for (let i = 0; i < 8; i++) out += chars.charAt(Math.floor(Math.random() * chars.length))
  return out
}

/**
 * [0.0.963] Garante que o lançamento tenha nf_share_token ANTES de montar a
 * mensagem de envio da NF. Idempotente: se já existe token, reaproveita (um
 * reenvio NÃO gera token novo); se não existe, gera e persiste no
 * finance_entries. Devolve sempre o token em vigor (string vazia só se a
 * persistência falhar — o chamador aplica o fallback de anexo).
 */
export async function ensureNfShareToken(
  entry: { id: string; nf_share_token?: string } | null | undefined,
): Promise<string> {
  const existing = (entry?.nf_share_token || '').trim()
  if (existing) return existing
  if (!entry?.id) return ''
  const token = generateNfShareToken()
  try {
    await pb.collection('finance_entries').update(entry.id, { nf_share_token: token })
    return token
  } catch (err) {
    console.warn('Erro ao persistir nf_share_token:', err)
    return ''
  }
}

/**
 * [0.0.1363] URL pública (sem login) do arquivo da NF, servido pelo hook
 * GET /backend/v1/mrt/nf-file/{token}[/{filename}] com o MESMO nf_share_token
 * do link /nota/. download=true adiciona ?dl=1 (Content-Disposition attachment).
 */
export function buildNfFileUrl(token: string, fileName?: string, download?: boolean): string {
  const cleanToken = encodeURIComponent((token || '').trim())
  const cleanName = (fileName || '').trim()
  let url = '/backend/v1/mrt/nf-file/' + cleanToken
  if (cleanName) url += '/' + encodeURIComponent(cleanName)
  if (download) url += '?dl=1'
  return pb.buildURL(url)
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
