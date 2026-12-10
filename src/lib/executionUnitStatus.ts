// Resumo da unidade de execução de uma OS (MATRIZ / FILIAL) e da finalização por unidade.
// Deriva tudo do destino (tag_scopes) e do status (tag_statuses) já gravados por tag.

// [0.0.1071] LISTA UNIFICADA DE STATUS DE PRODUÇÃO DA OS — mesmos nomes/valores na OS
// e na tela Produção – Distribuição. Os valores são os canônicos já gravados pelo
// formulário da OS; inclui PAUSADA e o novo CLIENTE AVISADO.
export const ORDER_PRODUCTION_STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'Enviado a Produção', label: 'ENVIADO A PRODUÇÃO' },
  { value: 'em_producao', label: 'EM PRODUÇÃO' },
  { value: 'aguardando_material', label: 'AGUARDANDO MATERIAL' },
  { value: 'pausada', label: 'PAUSADA' },
  { value: 'retrabalho', label: 'RETRABALHO' },
  { value: 'pronta', label: 'PRONTA / FINALIZADA' },
  { value: 'cliente_avisado', label: 'CLIENTE AVISADO' },
  { value: 'entregue', label: 'ENTREGUE' },
  { value: 'cancelada', label: 'CANCELADA' },
]

// Chave de comparação tolerante a acento, caixa, espaços e forma Unicode (NFC/NFD)
function normalizeOrderStatusKey(value?: string): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s_]+/g, ' ')
    .trim()
    .toLowerCase()
}

// Converte QUALQUER status gravado (legado ou novo) no valor canônico da lista unificada
export function toUnifiedOrderStatus(value?: string): string {
  const raw = (value || '').trim()
  if (!raw) return 'Enviado a Produção'
  const k = normalizeOrderStatusKey(raw)
  if (k === 'enviado a producao' || k === 'aberta' || k === 'em aberto') return 'Enviado a Produção'
  if (k === 'em producao') return 'em_producao'
  if (k === 'aguardando material') return 'aguardando_material'
  if (k === 'pausada' || k === 'pausa') return 'pausada'
  if (k === 'retrabalho') return 'retrabalho'
  if (k === 'pronta' || k === 'pronta finalizada' || k === 'finalizada' || k === 'finalizado')
    return 'pronta'
  // [0.0.1290] Renome para CLIENTE AVISADO — o legado 'avisado cliente'/'avisado_cliente'
  // continua sendo normalizado para o valor novo (registros antigos e código antigo).
  if (k === 'cliente avisado' || k === 'avisado cliente') return 'cliente_avisado'
  if (k === 'entregue' || k === 'retirado') return 'entregue'
  if (k === 'cancelada') return 'cancelada'
  return raw
}

// [0.0.1074] Tipo do valor canônico da lista unificada (usado pela Distribuição)
export type UnifiedOrderStatus =
  | 'Enviado a Produção'
  | 'em_producao'
  | 'aguardando_material'
  | 'pausada'
  | 'retrabalho'
  | 'pronta'
  | 'cliente_avisado'
  | 'entregue'
  | 'cancelada'

// [0.0.1071] Status que NÃO entram nos pendentes da Produção – Distribuição:
// "Cliente Avisado", "Entregue" (e retirado, sinônimo legado) ficam SOMENTE na OS.
// Nome canônico usado pela Distribuição: isDistributionExcludedOrderStatus.
export function isDistributionExcludedOrderStatus(value?: string): boolean {
  const k = normalizeOrderStatusKey(value)
  return k === 'cliente avisado' || k === 'avisado cliente' || k === 'entregue' || k === 'retirado'
}

// Rótulo unificado (SEMPRE em maiúsculas) para exibição na OS e na Distribuição
export function getUnifiedOrderStatusLabel(value?: string): string {
  const canon = toUnifiedOrderStatus(value)
  const found = ORDER_PRODUCTION_STATUS_OPTIONS.find((s) => s.value === canon)
  return found ? found.label : (canon || 'ABERTA').toUpperCase()
}

// [0.0.1071] Status manuais da OS que a sincronização automática das alocações NUNCA
// sobrescreve: pausar/retrabalhar/avisar cliente pela OS deve permanecer gravado.
export function isManualHoldOrderStatus(value?: string): boolean {
  const k = normalizeOrderStatusKey(value)
  return (
    k === 'pausada' ||
    k === 'retrabalho' ||
    k === 'cliente avisado' ||
    k === 'avisado cliente' ||
    k === 'cancelada'
  )
}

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

// [0.0.1027] Chave canônica de comparação de nomes/tags: trim + caixa + acentos (NFD)
function canonKey(value: unknown): string {
  return String(value || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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

export interface OrderItemInput {
  id?: string
  name?: string
  description?: string
  serviceTypes?: unknown
  production_type?: unknown
}

// [0.0.1027] Tags de serviço legítimas de um item da OS — espelha extractServiceTagsFromItem
// da Distribuição: serviceTypes canônicos, production_type e fragmentos da descrição
// (formato legado "PEÇA; SERV1; SERV2"). O NOME DA PEÇA nunca é serviço (tag-fantasma).
function collectItemServiceTags(item: OrderItemInput): string[] {
  const tags = new Set<string>()
  const pieceKey = canonKey(item?.name)
  const add = (s: unknown) => {
    const key = canonKey(s)
    if (!key) return
    if (pieceKey && key === pieceKey) return // tag-fantasma: fragmento = nome da peça
    tags.add(key)
  }
  if (Array.isArray(item?.serviceTypes)) {
    ;(item.serviceTypes as unknown[]).forEach(add)
  }
  if (typeof item?.production_type === 'string') {
    item.production_type.split(';').forEach(add)
  }
  if (typeof item?.description === 'string') {
    item.description.split(';').forEach(add)
  }
  return Array.from(tags)
}

// [0.0.1022] OS 3/26: alocações órfãs — linhas gravadas para itens ANTIGOS que já não
// existem na lista atual de itens da OS — continuavam contando no status/pendência.
// [0.0.1027] CORREÇÃO: o id do item regenera a cada edição da OS, então o id NUNCA é
// critério de exclusão sozinho — é apenas match positivo adicional. Uma alocação NÃO é
// órfã quando o service_type dela (ou qualquer tag dela) corresponde ao service_type /
// serviceTypes / tags / nome / descrição de um item ATUAL da OS — mesmo que o
// service_order_item_id não bata mais (id morto de item regenerado).
// [0.0.1158] OS 1178/26: o critério acima ainda deixava passar a órfã quando o item foi
// EDITADO na OS (o id regenera E o nome/descrição também mudou) — nem o id nem o
// service_type casavam com os itens atuais. Critério robusto: quando a OS tem uma lista
// de itens parseável, uma alocação cujo service_order_item_id NÃO existe entre os ids
// dos itens ATUAIS é órfã e SAI do cálculo, independente de tag_scopes/tag_statuses/
// service_type coincidirem com itens vivos. Sem lista parseável (hasCurrent=false),
// mantém o comportamento conservador atual (não filtra nada). Ids legados gerados na
// rodada antiga ("item-0"/"item-1" por índice) continuam aceitos como vivos.
export function collectOrderExecutionEntries(
  rows: ExecutionRowInput[],
  currentItems: OrderItemInput[],
): ExecutionUnitEntry[] {
  const idSet = new Set<string>()
  const nameSet = new Set<string>()
  const validTagSet = new Set<string>() // chaves canônicas de tags de serviço legítimas
  const ghostTagSet = new Set<string>() // chaves canônicas de nomes de peça (nunca são serviço)
  let hasServiceTags = false
  // [0.0.1158] A OS tem pelo menos um item com id EXPLÍCITO (id gerado ao salvar/editar
  // a OS). Só quando existe id explícito é que o service_order_item_id da alocação é
  // confiável como critério primário de órfã.
  let hasExplicitItemIds = false

  currentItems.forEach((it, idx) => {
    const id = String(it?.id || '').trim()
    if (id) {
      idSet.add(id)
      // id de índice legado ("item-0") não prova que a rodada atual gravou ids
      // explícitos; ids gerados pelo formulário (ex. item-1796216909337) provam.
      if (!/^item-\d+$/.test(id)) hasExplicitItemIds = true
    }
    // Chaves legadas usadas na geração antiga das alocações
    idSet.add(`item-${idx}`)
    idSet.add(`item-${idx + 1}`)
    const nmKey = canonKey(it?.name)
    if (nmKey) {
      nameSet.add(nmKey)
      ghostTagSet.add(nmKey)
    }
    const dscKey = canonKey(it?.description)
    if (dscKey) nameSet.add(dscKey)
    const itemTags = collectItemServiceTags(it)
    itemTags.forEach((tag) => {
      validTagSet.add(tag)
      nameSet.add(tag)
    })
    if (itemTags.length > 0) hasServiceTags = true
  })
  const hasCurrent = idSet.size > 0 || nameSet.size > 0

  // [0.0.1158] Critério primário de órfã (OS 1178/26): com a lista de itens parseável e
  // pelo menos um id explícito na lista atual, alocação cujo service_order_item_id NÃO
  // existe entre os ids dos itens ATUAIS é órfã — sai do cálculo mesmo que service_type
  // ou tags coincidam com itens vivos (o item foi editado: id regenerou e o nome mudou).
  // Sem ids explícitos (lista sem id, ou só ids legados de índice) ou sem lista
  // parseável (hasCurrent=false), cai no critério anterior [0.0.1027], por referência
  // de service_type/tags — comportamento conservador.
  const filtered = hasCurrent
    ? rows.filter((a) => {
        const itemKey = String(a.service_order_item_id || '').trim()
        if (hasExplicitItemIds) {
          // id vivo = mantida; id ausente/morto = órfã, SEM heurísticas de nome/tag
          if (!itemKey) return false
          return idSet.has(itemKey)
        }
        // id vivo = mantida
        if (itemKey && idSet.has(itemKey)) return true
        // [0.0.1160] OS 1178/26: id GERADO pelo formulário ("item-<timestamp>") que NÃO
        // existe entre os ids dos itens atuais é órfã MESMO quando a lista atual não tem
        // nenhum id explícito — o formulário da OS sempre grava ids gerados, então um id
        // morto desses não pode continuar contando por casar tag/service_type com um item
        // vivo de OUTRO serviço. Ids legados de índice ("item-0"/"item-1") seguem no
        // critério conservador por service_type/tags.
        if (itemKey && /^item-\d{10,}/.test(itemKey)) return false
        const svc = canonKey(a.service_type)
        // [0.0.1027] service_type da alocação casa com serviço/nome/descrição de item atual
        if (svc && nameSet.has(svc)) return true
        // [0.0.1027] alguma TAG da alocação casa com um tipo de serviço de item atual
        const allocTags = Object.keys(toTagMap<unknown>(a.tag_scopes))
        if (allocTags.some((t) => validTagSet.has(canonKey(t)))) return true
        // Sem nenhuma referência reconhecível = órfã — fora do cálculo
        return false
      })
    : rows

  return collectExecutionEntries(filtered, {
    validTags: hasServiceTags ? validTagSet : undefined,
    ghostTags: ghostTagSet,
  })
}

// Filtro opcional de tags aplicado às alocações COM tags.
export interface ExecutionTagFilter {
  // Chaves canônicas (canonKey) das tags de serviço legítimas dos itens atuais da OS.
  // Presente apenas quando a OS tem itens com tipos de serviço identificáveis.
  validTags?: Set<string>
  // Chaves canônicas dos NOMES DE PEÇA dos itens atuais — nunca são serviço.
  ghostTags?: Set<string>
}

// Coleta as entradas reais de execução a partir das alocações gravadas:
// - ignora tags fantasma (sem destino E sem status definidos — duplicatas antigas que
//   nunca foram preenchidas e não representam trabalho real);
// - deduplica por serviço (service_type da alocação; fallback: id do item): quando o
//   MESMO serviço aparece em mais de uma alocação, vale sempre o registro mais
//   recentemente atualizado (campo updated).
// [0.0.1023] OS 3/26: o MESMO item pode estar gravado em alocações com ids de item
// DIFERENTES (o id regenera ao editar a OS: item-3 vs item-1795578827463-7l0t). Com a
// chave antiga (item_id, tag) as duplicatas nunca colidiam e o PENDENTE antigo seguia
// contando ao lado do PRONTA novo. A identidade do item passa a ser o service_type da
// alocação (fallback: id do item).
// [0.0.1027] OS 3/26: entre múltiplas alocações do MESMO serviço, a mais recente
// SUBSTITUI INTEIRAMENTE as anteriores — tags que só existem numa alocação mais antiga
// (ex.: tag lixo com o nome da peça, gravada na rodada antiga) não rebaixam o status
// definido pela alocação nova. E tags que não correspondem a nenhum tipo de serviço
// dos itens atuais da OS não entram no cálculo de pendência.
export function collectExecutionEntries(
  rows: ExecutionRowInput[],
  tagFilter?: ExecutionTagFilter,
): ExecutionUnitEntry[] {
  const ordered = [...rows].sort((a, b) =>
    String(a.updated || '').localeCompare(String(b.updated || '')),
  )

  const byKey = new Map<string, ExecutionUnitEntry>()
  const taggedBaseKeys = new Set<string>()
  const taggedItemIds = new Set<string>()
  // [0.0.1157] Ids de item (ou qualquer chave de service_order_item_id) que têm pelo
  // menos UMA alocação COM tags (linha real preenchida no modal de distribuição).
  // Diferente de taggedItemIds: aqui entram também ids de itens que JÁ FORAM REMOVIDOS
  // da OS (ids mortos) — a linha órfã PENDENTE gravada para o item antigo não pode
  // rebaixar a linha PRONTA gravada para o item atual do MESMO serviço.
  const taggedLiveOrDeadItemIds = new Set<string>()
  const legacyRows: Array<{ row: ExecutionRowInput; baseKey: string }> = []
  // Última alocação COM tags por serviço (ordem ascendente por updated → o último set é o mais novo)
  const newestTagged = new Map<string, ExecutionRowInput>()

  const baseKeyOf = (a: ExecutionRowInput) =>
    (String(a.service_type || '').trim() || String(a.service_order_item_id || ''))
      .trim()
      .toUpperCase()

  ordered.forEach((a) => {
    const baseKey = baseKeyOf(a)
    const scopes = toTagMap<string>(a.tag_scopes)
    const tags = Object.keys(scopes)
    if (tags.length > 0) {
      taggedBaseKeys.add(baseKey)
      const iid = String(a.service_order_item_id || '')
        .trim()
        .toUpperCase()
      if (iid) {
        taggedItemIds.add(iid)
        taggedLiveOrDeadItemIds.add(iid)
      }
      newestTagged.set(baseKey, a)
    } else if (a.exec_scope) {
      // Alocação legada sem tags: uma entrada por item, status geral da alocação
      legacyRows.push({ row: a, baseKey })
    }
  })

  newestTagged.forEach((a, baseKey) => {
    const scopes = toTagMap<string>(a.tag_scopes)
    const statuses = toTagMap<string>(a.tag_statuses)
    const tags = Object.keys(scopes)

    // [0.0.1027] Filtro de tags: tag-fantasma (nome da peça) nunca conta; tag que não
    // corresponde a nenhum tipo de serviço dos itens atuais só é mantida quando a
    // alocação NÃO tem nenhuma tag reconhecível (compatibilidade com nomenclatura
    // legada — a alocação inteira não pode virar invisível por causa do filtro).
    const knownTags = tagFilter?.validTags
    const hasKnownFilter = Boolean(knownTags && knownTags.size > 0)
    const anyKnownTag = !hasKnownFilter || tags.some((t) => knownTags!.has(canonKey(t)))
    let contributed = 0

    tags.forEach((tag) => {
      const tagKey = canonKey(tag)
      if (tagFilter?.ghostTags?.has(tagKey)) return
      if (hasKnownFilter && anyKnownTag && !knownTags!.has(tagKey)) return
      const scopeVal = String(scopes[tag] || '').trim()
      const statusVal = String(statuses[tag] || '').trim()
      // Tag sem destino e sem status = linha fantasma (duplicata antiga) — ignora
      if (!scopeVal && !statusVal) return
      contributed++
      const effStatus = (statusVal || a.status || 'PENDENTE').toUpperCase()
      byKey.set(`${baseKey}|${tag.trim().toUpperCase()}`, {
        scope: scopeVal || a.exec_scope || '',
        finalized: FINALIZED_TAG_STATUSES.includes(effStatus),
        status: effStatus,
      })
    })

    // Alocação tagged cujas tags foram todas descartadas pelo filtro: cai para o
    // cálculo legado pelo status geral (não some do cálculo)
    if (contributed === 0 && a.exec_scope) {
      const effStatus = (a.status || 'PENDENTE').toUpperCase()
      byKey.set(`${baseKey}|__row__`, {
        scope: a.exec_scope,
        finalized: FINALIZED_TAG_STATUSES.includes(effStatus),
        status: effStatus,
      })
    }
  })

  // [0.0.1023/0.0.1027] Linha legada vazia (sem tags) só conta se o mesmo serviço não
  // tiver NENHUMA alocação com tags — casando por service_type OU pelo id do item
  // (a alocação com tags pode estar gravada com outro id de item regenerado).
  legacyRows.forEach(({ row, baseKey }) => {
    if (taggedBaseKeys.has(baseKey)) return
    const rowItemId = String(row.service_order_item_id || '')
      .trim()
      .toUpperCase()
    if (rowItemId && taggedLiveOrDeadItemIds.has(rowItemId)) return
    const effStatus = (row.status || 'PENDENTE').toUpperCase()
    byKey.set(`${baseKey}|__row__`, {
      scope: row.exec_scope,
      finalized: FINALIZED_TAG_STATUSES.includes(effStatus),
      status: effStatus,
    })
  })

  return Array.from(byKey.values())
}

// Resumo a partir das alocações gravadas de uma OS (tag_scopes / tag_statuses por tag),
// IGNORANDO alocações órfãs (item que já não existe na lista atual da OS)
export function summarizeOrderAllocationRows(
  rows: ExecutionRowInput[],
  currentItems: OrderItemInput[],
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
