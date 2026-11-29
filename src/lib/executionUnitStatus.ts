// Resumo da unidade de execução de uma OS (MATRIZ / FILIAL) e da finalização por unidade.
// Deriva tudo do destino (tag_scopes) e do status (tag_statuses) já gravados por tag.

export const FINALIZED_TAG_STATUSES: string[] = ['PRONTA', 'RETIRADO', 'ENTREGUE']

export interface ExecutionUnitEntry {
  scope: string
  finalized: boolean
  status?: string
}

export interface ExecutionUnitSummary {
  hasMatriz: boolean
  hasFilial: boolean
  hasTerc: boolean
  matrizDone: boolean
  filialDone: boolean
}

// Mapa tag -> valor, aceitando objeto ou JSON em string (campos JSON do PocketBase)
export function toTagMap<T>(value: unknown): Record<string, T> {
  if (!value) return {}
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, T>) : {}
    } catch {
      return {}
    }
  }
  return typeof value === 'object' ? (value as Record<string, T>) : {}
}

export interface ExecutionRowInput {
  exec_scope?: string
  status?: string
  tag_scopes?: unknown
  tag_statuses?: unknown
  service_order_item_id?: string
  service_type?: string
  updated?: string
}

// [0.0.1022] OS 3/26: alocações órfãs — linhas gravadas para itens ANTIGOS que já não
// existem na lista atual de itens da OS — continuavam contando no status/pendência.
// Uma alocação só entra no cálculo quando referencia um item ATUAL da OS, por:
// 1. id do item (service_order_item_id === item.id, incluindo chaves legadas
//    item-<índice> e item-<índice+1>); ou
// 2. fallback legado pelo nome do serviço (service_type da alocação) presente nas
//    tags/nome/descrição de algum item atual.
export function collectOrderExecutionEntries(
  rows: ExecutionRowInput[],
  currentItems: Array<{ id?: string; name?: string; description?: string; serviceTypes?: unknown }>,
): ExecutionUnitEntry[] {
  const idSet = new Set<string>()
  const nameSet = new Set<string>()
  currentItems.forEach((it, idx) => {
    const id = String(it?.id || '').trim()
    if (id) idSet.add(id)
    // Chaves legadas usadas na geração antiga das alocações
    idSet.add(`item-${idx}`)
    idSet.add(`item-${idx + 1}`)
    const nm = String(it?.name || '')
      .trim()
      .toUpperCase()
    if (nm) nameSet.add(nm)
    const dsc = String(it?.description || '')
      .trim()
      .toUpperCase()
    if (dsc) nameSet.add(dsc)
    if (Array.isArray((it as any)?.serviceTypes)) {
      ;((it as any).serviceTypes as unknown[]).forEach((t) => {
        const tag = String(t || '')
          .trim()
          .toUpperCase()
        if (tag) nameSet.add(tag)
      })
    }
  })
  const hasCurrent = idSet.size > 0 || nameSet.size > 0

  const filtered = hasCurrent
    ? rows.filter((a) => {
        const itemKey = String(a.service_order_item_id || '').trim()
        if (itemKey && idSet.has(itemKey)) return true
        const svc = String(a.service_type || '')
          .trim()
          .toUpperCase()
        if (svc && nameSet.has(svc)) return true
        // Sem nenhuma referência reconhecível = órfã — fora do cálculo
        return false
      })
    : rows

  return collectExecutionEntries(filtered)
}

// Coleta as entradas reais de execução a partir das alocações gravadas:
// - ignora tags fantasma (sem destino E sem status definidos — duplicatas antigas que
//   nunca foram preenchidas e não representam trabalho real);
// - deduplica por (item, tag): quando a mesma tag aparece em mais de uma alocação do
//   mesmo item, vale sempre o registro mais recentemente atualizado.
export function collectExecutionEntries(rows: ExecutionRowInput[]): ExecutionUnitEntry[] {
  const ordered = [...rows].sort((a, b) =>
    String(a.updated || '').localeCompare(String(b.updated || '')),
  )
  const byKey = new Map<string, ExecutionUnitEntry>()

  ordered.forEach((a) => {
    const scopes = toTagMap<string>(a.tag_scopes)
    const statuses = toTagMap<string>(a.tag_statuses)
    const tags = Object.keys(scopes)
    if (tags.length > 0) {
      tags.forEach((tag) => {
        const scopeVal = String(scopes[tag] || '').trim()
        const statusVal = String(statuses[tag] || '').trim()
        // Tag sem destino e sem status = linha fantasma (duplicata antiga) — ignora
        if (!scopeVal && !statusVal) return
        const effStatus = (statusVal || a.status || 'PENDENTE').toUpperCase()
        byKey.set(`${a.service_order_item_id || ''}|${tag.trim().toUpperCase()}`, {
          scope: scopeVal || a.exec_scope || '',
          finalized: FINALIZED_TAG_STATUSES.includes(effStatus),
          status: effStatus,
        })
      })
    } else if (a.exec_scope) {
      // Alocação legada sem tags: uma entrada por item, status geral da alocação
      const effStatus = (a.status || 'PENDENTE').toUpperCase()
      byKey.set(`${a.service_order_item_id || ''}|__row__`, {
        scope: a.exec_scope,
        finalized: FINALIZED_TAG_STATUSES.includes(effStatus),
        status: effStatus,
      })
    }
  })

  return Array.from(byKey.values())
}

// Resumo a partir das alocações gravadas de uma OS (tag_scopes / tag_statuses por tag),
// IGNORANDO alocações órfãs (item que já não existe na lista atual da OS)
export function summarizeOrderAllocationRows(
  rows: ExecutionRowInput[],
  currentItems: Array<{ id?: string; name?: string; description?: string; serviceTypes?: unknown }>,
): ExecutionUnitSummary {
  return summarizeExecutionEntries(collectOrderExecutionEntries(rows, currentItems))
}

// Resumo a partir das alocações gravadas de uma OS (tag_scopes / tag_statuses por tag).
// Sem a lista de itens, não é possível detectar órfãs — mantido para chamadores legados.
export function summarizeAllocationRows(rows: ExecutionRowInput[]): ExecutionUnitSummary {
  return summarizeExecutionEntries(collectExecutionEntries(rows))
}

// Item da OS fica PRONTA / FINALIZADO apenas quando TODAS as unidades de execução
// exigidas pelo item estiverem finalizadas (MATRIZ E FILIAL exige as duas; unidade
// única fica pronta quando essa unidade finaliza).
export function isExecutionUnitReady(summary: ExecutionUnitSummary): boolean {
  if (summary.hasMatriz && !summary.matrizDone) return false
  if (summary.hasFilial && !summary.filialDone) return false
  return summary.hasMatriz || summary.hasFilial
}

export const EXECUTION_READY_LABEL = 'FINALIZADO'

export function summarizeExecutionEntries(entries: ExecutionUnitEntry[]): ExecutionUnitSummary {
  const matriz = entries.filter((e) => e.scope === 'MATRIZ' || e.scope === 'AMBOS')
  const filial = entries.filter((e) => e.scope === 'FILIAL' || e.scope === 'AMBOS')
  return {
    hasMatriz: matriz.length > 0,
    hasFilial: filial.length > 0,
    hasTerc: entries.some((e) => e.scope === 'TERCEIRIZADO'),
    matrizDone: matriz.length > 0 && matriz.every((e) => e.finalized),
    filialDone: filial.length > 0 && filial.every((e) => e.finalized),
  }
}
