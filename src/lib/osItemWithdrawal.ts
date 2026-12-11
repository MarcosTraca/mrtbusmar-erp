import type { ServiceOrderItem } from '@/services/serviceOrders'

/**
 * Retirada parcial de itens da OS.
 * Status por item (independe do status da OS) e histórico permanente de retiradas,
 * gravados dentro do próprio JSON de itens da OS (campo `items`).
 */

export type OsItemStatus = 'EM_PRODUCAO' | 'FINALIZADO' | 'RETIRADO'

export const OS_ITEM_STATUS_LABELS: Record<OsItemStatus, string> = {
  EM_PRODUCAO: 'EM PRODUÇÃO',
  FINALIZADO: 'FINALIZADO',
  RETIRADO: 'RETIRADO',
}

/**
 * [0.0.1314] FATIA B — autorização de entrega POR ITEM da OS.
 * Espelho do campo JSON `entrega_autorizacao` da alocação correspondente em
 * production_allocations (migração 1797000000 — já aplicada no banco).
 */
export interface EntregaAutorizacao {
  autorizador_id?: string
  autorizador_nome?: string
  autorizado_em?: string
}

/** Registro de retirada. Nunca é apagado: o histórico é anexo permanente da OS. */
export interface OsItemWithdrawal {
  id: string
  quantity: number
  /** RESPONSÁVEL PELA RETIRADA (quem buscou as peças) */
  picked_up_by: string
  /** CPF do responsável pela retirada */
  picked_up_cpf?: string
  /** Placa do veículo da retirada */
  picked_up_placa?: string
  /** [0.0.1314] Colaborador da filial que entregou/conferiu as peças (retirada filial/cliente) */
  colaborador_filial?: string
  /** [0.0.1314] Observação da retirada — campo só abre quando o item tem descrição */
  observacao?: string
  /** [0.0.1314] Quem autorizou a entrega (entrega_autorizacao da alocação do item) */
  entrega_autorizacao?: EntregaAutorizacao
  marked_by: string
  marked_by_name?: string
  marked_at: string
}

export interface OsItemWithStatus extends ServiceOrderItem {
  item_status?: OsItemStatus
  withdrawals?: OsItemWithdrawal[]
}

/** Quantidade de peças do item (mínimo 1). */
export function getItemPieceCount(item: ServiceOrderItem): number {
  const q = Number(item.quantity)
  return Number.isFinite(q) && q > 0 ? Math.floor(q) : 1
}

export function getWithdrawnQuantity(item: OsItemWithStatus): number {
  return (item.withdrawals || []).reduce((sum, w) => sum + (Number(w.quantity) || 0), 0)
}

export function getRemainingQuantity(item: OsItemWithStatus): number {
  return Math.max(0, getItemPieceCount(item) - getWithdrawnQuantity(item))
}

/**
 * Status exibido do item: se todas as peças saíram, vira RETIRADO;
 * senão, o status guardado (padrão EM_PRODUCAO).
 */
export function getEffectiveItemStatus(item: OsItemWithStatus): OsItemStatus {
  if (
    getRemainingQuantity(item) === 0 &&
    getItemPieceCount(item) > 0 &&
    (item.withdrawals || []).length > 0
  ) {
    return 'RETIRADO'
  }
  return item.item_status || 'EM_PRODUCAO'
}

/** Data (ISO) da primeira retirada registrada em qualquer item da OS, ou undefined. */
export function getFirstWithdrawalDate(items: OsItemWithStatus[]): string | undefined {
  let first: string | undefined
  for (const it of items) {
    for (const w of it.withdrawals || []) {
      if (!w.marked_at) continue
      if (!first || new Date(w.marked_at).getTime() < new Date(first).getTime()) first = w.marked_at
    }
  }
  return first
}

/** Apenas Comercial, Gerência (cargo ADMINISTRATIVO) e Admin podem marcar retirada. */
export function canMarkWithdrawal(opts: { isAdmin: boolean; role?: string | null }): boolean {
  return opts.isAdmin || opts.role === 'ADMINISTRATIVO' || opts.role === 'COMERCIAL'
}

/**
 * [0.0.1314] FATIA B — quem pode preencher o AUTORIZAÇÃO DE ENTREGA por item:
 * Administrador ou cargos Comercial, Financeiro e Gerência.
 */
export function canAuthorizeEntrega(opts: { isAdmin: boolean; role?: string | null }): boolean {
  if (opts.isAdmin) return true
  const role = String(opts.role || '')
    .trim()
    .toUpperCase()
  return role === 'COMERCIAL' || role === 'FINANCEIRO' || role === 'GERÊNCIA' || role === 'GERENCIA'
}

/** [0.0.1314] A alocação do item já tem autorização de entrega gravada? */
export function hasEntregaAutorizada(
  entrega: Partial<EntregaAutorizacao> | null | undefined,
): boolean {
  return Boolean(
    entrega &&
    String(entrega.autorizador_nome || '').trim() &&
    String(entrega.autorizado_em || '').trim(),
  )
}

/** Formata ISO para "dd/mm/aaaa HH:MM" (horário local). */
export function formatWithdrawalDateTime(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Formata ISO para "dd/mm/aaaa" (usado na marca do papel). */
export function formatWithdrawalDate(iso: string): string {
  const full = formatWithdrawalDateTime(iso)
  return full ? full.slice(0, 10) : ''
}

/** Coleta todas as retiradas de todos os itens da OS (histórico consolidado). */
export function collectOrderWithdrawals(items: ServiceOrderItem[]): OsItemWithdrawal[] {
  const all: OsItemWithdrawal[] = []
  for (const it of items || []) {
    const raw = (it as OsItemWithStatus).withdrawals
    if (Array.isArray(raw)) {
      for (const w of raw) {
        if (w && typeof w === 'object') all.push(w as OsItemWithdrawal)
      }
    }
  }
  return all
}

/** Acrescenta uma retirada ao item (imutável). Nunca remove retiradas anteriores. */
export function appendWithdrawal(
  item: OsItemWithStatus,
  withdrawal: OsItemWithdrawal,
): OsItemWithStatus {
  const withdrawals = [...(item.withdrawals || []), withdrawal]
  const next: OsItemWithStatus = { ...item, withdrawals }
  next.item_status =
    getRemainingQuantity(next) === 0 ? 'RETIRADO' : next.item_status || 'FINALIZADO'
  return next
}
