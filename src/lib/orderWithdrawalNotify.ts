/**
 * [0.0.1371] Notificação do cliente por WhatsApp na RETIRADA da OS.
 *
 * Padrão do app (0.0.1161): NÃO existe envio automático — a mensagem sai PRONTA
 * aberta no WhatsApp (wa.me) com o telefone do cliente do cadastro. A notificação
 * é OPCIONAL: o usuário registra a retirada e decide se notifica.
 *
 * Conteúdo: confirmação da retirada na OS — nº da OS, cliente, o que foi
 * retirado (itens/quantidades), data e responsável pela retirada — sem
 * marcadores crus (tudo substituído ou a linha omitida).
 */
import type { ClientModel } from '@/services/clients'
import type { ServiceOrderItem } from '@/services/serviceOrders'
import { formatOrderOfficialNumber } from '@/services/serviceOrders'
import { formatWithdrawalDateTime } from '@/lib/osItemWithdrawal'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'

/** Número do cliente para wa.me — mesma preferência dos envios de OS (0.0.714+). */
export function getClientWhatsAppNumber(client?: ClientModel | null): string {
  const raw =
    (client as any)?.purchase_whatsapp ||
    (client as any)?.finance_whatsapp ||
    (client as any)?.whatsapp ||
    (client as any)?.purchase_phone ||
    (client as any)?.phone ||
    ''
  const digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.length <= 11 ? `55${digits}` : digits
}

export interface OrderWithdrawalNotifyEntry {
  /** Nome do item retirado (description, caixa alta). */
  name: string
  /** Peças retiradas deste item no ato notificado. */
  quantity: number
}

export interface OrderWithdrawalNotifyInput {
  /** Nº oficial da OS ("OS 1175/26") — quando indisponível, a linha é omitida. */
  orderNumber?: string | null
  client?: ClientModel | null
  /** Itens da OS com as retiradas já acrescentadas (fonte dos itens/quantidades). */
  items: ServiceOrderItem[]
  /**
   * Retiradas do ato que está sendo notificado (individual ou lote). Quando
   * vazio, o resumo cai para TODAS as retiradas da OS.
   */
  entries?: OrderWithdrawalNotifyEntry[]
  /** Responsável pela retirada (campo do modal, já em caixa alta). */
  pickedUpBy?: string
  /** CPF do responsável (opcional — linha omitida quando vazio). */
  pickedUpCpf?: string
  /** Placa do carro (opcional — linha omitida quando vazio). */
  pickedUpPlaca?: string
  /** Data/hora da retirada (ISO). Padrão: agora. */
  whenISO?: string
  /** Assinatura final (nome de quem registrou / Equipe MRT Busmar). */
  signature?: string
  /** Rodapé com a linha institucional da MRT Busmar. */
  footerLine?: string
}

/**
 * Mensagem de confirmação de retirada — TODOS os dados interpolados (nada de
 * marcador cru): sem nº, a linha do nº some; sem itens, entra a linha genérica
 * de retirada registrada.
 */
export function buildOrderWithdrawalMessage(input: OrderWithdrawalNotifyInput): string {
  const orderNum = String(input.orderNumber || '').trim()
  const clientName =
    String((input.client as any)?.trade_name || (input.client as any)?.name || '').trim() ||
    'Cliente'
  const signature = String(input.signature || 'Equipe MRT Busmar').trim()
  const footer = String(input.footerLine || 'MRT Busmar — Corte e Dobra de Chapas').trim()

  const whenISO = input.whenISO || new Date().toISOString()
  const dateStr = formatWithdrawalDateTime(whenISO)

  // Resumo dos itens retirados: pelas entradas do ato; fallback = todas as
  // retiradas já gravadas nos itens (somando por item).
  let entries: OrderWithdrawalNotifyEntry[] = (input.entries || []).filter(
    (e) => e && (e.name || '').trim() && Number(e.quantity) > 0,
  )
  if (entries.length === 0) {
    const acc = new Map<string, number>()
    for (const it of input.items || []) {
      const name = String(it?.description || '').trim() || 'Item'
      const withdrawn = (it as any)?.withdrawals || []
      let q = 0
      for (const w of withdrawn) q += Number(w?.quantity) || 0
      if (q > 0) acc.set(name, (acc.get(name) || 0) + q)
    }
    entries = Array.from(acc.entries()).map(([name, quantity]) => ({ name, quantity }))
  }

  let body = ''
  body += `Olá, *${clientName}*! Tudo bem?\n\n`
  body += `Confirmamos a *RETIRADA* de materiais da sua Ordem de Serviço na *MRT Busmar*. ✅\n\n`
  if (orderNum) {
    body += `📄 *Ordem de Serviço:* ${orderNum}\n`
  }
  body += `📅 *Data da Retirada:* ${dateStr}\n`
  if (input.pickedUpBy && input.pickedUpBy.trim()) {
    body += `👤 *Responsável pela Retirada:* ${input.pickedUpBy.trim()}\n`
  }
  // [0.0.1392] CPF e placa entram na mensagem SÓ quando preenchidos (opcionais)
  if (input.pickedUpCpf && input.pickedUpCpf.trim()) {
    body += `🆔 *CPF:* ${input.pickedUpCpf.trim()}\n`
  }
  if (input.pickedUpPlaca && input.pickedUpPlaca.trim()) {
    body += `🚗 *Placa do Carro:* ${input.pickedUpPlaca.trim().toUpperCase()}\n`
  }
  body += `\n*Material Retirado:*\n`
  if (entries.length > 0) {
    body += entries
      .map((e, i) => {
        const num = String(i + 1).padStart(2, '0')
        return `  ${num}. ${e.name} (${e.quantity} ${e.quantity === 1 ? 'peça' : 'peças'})`
      })
      .join('\n')
    body += '\n'
  } else {
    body += `  • Retirada registrada — consulte o histórico completo com a nossa equipe.\n`
  }
  body += `\nQualquer dúvida, estamos à disposição!\n\n`
  body += `Atenciosamente,\n*${signature}*\n${footer}`

  return sanitizeWhatsAppBody(body)
}

/**
 * wa.me da notificação de retirada: mensagem pronta + telefone do cadastro.
 * Sem telefone do cliente devolve null (o consumidor avisa o usuário e permite
 * concluir a retirada mesmo assim) — a mensagem nunca fica presa no modal.
 */
export async function buildOrderWithdrawalWhatsAppUrl(
  input: OrderWithdrawalNotifyInput,
): Promise<string | null> {
  const phone = getClientWhatsAppNumber(input.client)
  const message = buildOrderWithdrawalMessage(input)
  if (!phone) return null
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

/** Helper: monta o nº oficial da OS a partir do registro (ou rascunho). */
export function orderOfficialNumberFrom(
  order?: { number?: string; order_seq?: number; order_year?: number } | null,
): string {
  if (!order) return ''
  return formatOrderOfficialNumber(order.number, order.order_seq, order.order_year)
}
