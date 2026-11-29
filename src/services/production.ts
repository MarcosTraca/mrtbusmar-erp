import pb from '@/lib/pocketbase/client'
import {
  updateServiceOrder,
  formatOrderOfficialNumber,
  type ServiceOrderModel,
} from './serviceOrders'
import { syncReceivablesFromServiceOrder } from './finance'

export type ProductionUnitType = 'MATRIZ' | 'FILIAL'

export interface ProductionUnitModel {
  id: string
  created: string
  updated: string
  collectionId?: string
  collectionName?: string
  nome: string
  tipo: ProductionUnitType
  cnpj?: string
  endereco?: string
  cidade?: string
  uf?: string
  telefone?: string
  email?: string
  responsavel?: string
  ativo: boolean
}

export type ProductionExecScope = 'MATRIZ' | 'FILIAL' | 'AMBOS' | 'TERCEIRIZADO'
export type ProductionAllocationStatus =
  | 'PENDENTE'
  | 'EM PRODUÇÃO'
  | 'PRONTA'
  | 'ENTREGUE'
  | 'RETIRADO'
  | 'RETRABALHO'

export type TagScopeMap = Record<string, ProductionExecScope>
export type TagStatusMap = Record<string, ProductionAllocationStatus>
export type TagDeliveryMap = Record<string, string> // tag -> delivery_unit ID ou nome ('MATRIZ' | 'FILIAL' ou id da unidade)

export type RetiradaModo = 'NOSSO CARRO' | 'CLIENTE'
export type RetiradaTipo = 'TOTAL' | 'PARCIAL'

export interface ProductionAllocationModel {
  id: string
  created: string
  updated: string
  collectionId?: string
  collectionName?: string
  service_order: string
  service_order_item_id?: string
  service_type?: string
  exec_unit?: string
  exec_scope: ProductionExecScope
  delivery_unit?: string
  status: ProductionAllocationStatus
  observacoes?: string
  responsavel?: string
  touched?: boolean
  motivo_retrabalho?: string
  retirada?: RetiradaModo | string
  data_finalizacao?: string
  portador_nome?: string
  portador_cpf?: string
  portador_placa?: string
  portador_qtd_pecas?: string
  retirada_tipo?: RetiradaTipo | string
  retirada_parcial_info?: string
  tag_scopes?: TagScopeMap | string
  tag_statuses?: TagStatusMap | string
  tag_deliveries?: TagDeliveryMap | string
  expand?: {
    service_order?: ServiceOrderModel
    exec_unit?: ProductionUnitModel
    delivery_unit?: ProductionUnitModel
  }
}

export const PRODUCTION_EXEC_SCOPES: ProductionExecScope[] = [
  'MATRIZ',
  'FILIAL',
  'AMBOS',
  'TERCEIRIZADO',
]
export const PRODUCTION_ALLOCATION_STATUSES: ProductionAllocationStatus[] = [
  'PENDENTE',
  'EM PRODUÇÃO',
  'PRONTA',
  'RETIRADO',
  'RETRABALHO',
]

// Opções canônicas de status para a MATRIZ
export const PRODUCTION_ALLOCATION_STATUSES_MATRIZ: ProductionAllocationStatus[] = [
  'PENDENTE',
  'EM PRODUÇÃO',
  'PRONTA',
  'RETIRADO',
  'RETRABALHO',
]

// Opções canônicas de status para a FILIAL
export const PRODUCTION_ALLOCATION_STATUSES_FILIAL: ProductionAllocationStatus[] = [
  'PENDENTE',
  'EM PRODUÇÃO',
  'PRONTA',
  'RETIRADO',
  'RETRABALHO',
]

// Paleta de badges com tema orgânico e contraste nítido
export function getAllocationStatusBadgeStyle(status: ProductionAllocationStatus | string): {
  bg: string
  text: string
  border: string
} {
  switch (status) {
    case 'PENDENTE':
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#92400E]', border: 'border-[#FDE68A]' }
    case 'EM PRODUÇÃO':
      return { bg: 'bg-[#E0F2FE]', text: 'text-[#0369A1]', border: 'border-[#BAE6FD]' }
    case 'PRONTA':
      return { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]', border: 'border-[#86EFAC]' }
    case 'RETIRADO':
    case 'ENTREGUE':
      return { bg: 'bg-[#EBF3E8]', text: 'text-[#2D5A27]', border: 'border-[#B8D7B0]' }
    case 'RETRABALHO':
      return { bg: 'bg-[#FFEDD5]', text: 'text-[#C2410C]', border: 'border-[#FDBA74]' }
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' }
  }
}

export function getExecScopeBadgeStyle(scope: ProductionExecScope): {
  bg: string
  text: string
  border: string
} {
  switch (scope) {
    case 'MATRIZ':
      return { bg: 'bg-[#EDF4E9]', text: 'text-[#2D5A27]', border: 'border-[#8FB887]' }
    case 'FILIAL':
      return { bg: 'bg-[#FFFBEB]', text: 'text-[#B45309]', border: 'border-[#FDE68A]' }
    case 'AMBOS':
      return { bg: 'bg-[#EFF6FF]', text: 'text-[#1D4ED8]', border: 'border-[#BFDBFE]' }
    case 'TERCEIRIZADO':
      return { bg: 'bg-[#EFF6FF]', text: 'text-[#2070A0]', border: 'border-[#A5CBE3]' }
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-700', border: 'border-gray-300' }
  }
}

/**
 * Determina se uma alocação pertence / tem trabalho destinado à FILIAL.
 * Considera:
 * - Se exec_scope for FILIAL ou AMBOS;
 * - Se exec_unit apontar para unidade do tipo FILIAL;
 * - Se delivery_unit apontar para unidade do tipo FILIAL;
 * - Se ao menos uma tag em tag_scopes for FILIAL ou AMBOS;
 * - Se ao menos uma tag em tag_deliveries for FILIAL.
 */
export function isAllocationDestinedToFilial(
  allocation: ProductionAllocationModel,
  filialUnitIds: string[] = [],
): boolean {
  if (allocation.exec_scope === 'FILIAL' || allocation.exec_scope === 'AMBOS') {
    return true
  }
  if (allocation.exec_unit && filialUnitIds.includes(allocation.exec_unit)) {
    return true
  }
  if (allocation.delivery_unit && filialUnitIds.includes(allocation.delivery_unit)) {
    return true
  }
  if (allocation.expand?.exec_unit?.tipo === 'FILIAL') {
    return true
  }
  if (allocation.expand?.delivery_unit?.tipo === 'FILIAL') {
    return true
  }

  // Verifica por tags (tag_scopes e tag_deliveries)
  if (allocation.tag_scopes && typeof allocation.tag_scopes === 'object') {
    const scopes = Object.values(allocation.tag_scopes)
    if (scopes.some((s) => s === 'FILIAL' || s === 'AMBOS')) {
      return true
    }
  }

  if (allocation.tag_deliveries && typeof allocation.tag_deliveries === 'object') {
    const deliveries = Object.values(allocation.tag_deliveries)
    if (
      deliveries.some((d) => d === 'FILIAL' || (typeof d === 'string' && filialUnitIds.includes(d)))
    ) {
      return true
    }
  }

  return false
}

// -------------------------------------------------------------
// UNIDADES DE PRODUÇÃO (MATRIZ E FILIAL)
// -------------------------------------------------------------

export async function getProductionUnits(options?: {
  somenteAtivos?: boolean
  search?: string
}): Promise<ProductionUnitModel[]> {
  const filters: string[] = []

  if (options?.somenteAtivos) {
    filters.push('ativo = true')
  }

  if (options?.search && options.search.trim()) {
    const q = options.search.trim().replace(/'/g, "''")
    filters.push(
      `(nome ~ '${q}' || cnpj ~ '${q}' || cidade ~ '${q}' || responsavel ~ '${q}' || email ~ '${q}')`,
    )
  }

  const list = await pb.collection('production_units').getFullList<ProductionUnitModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: 'tipo,-created',
  })

  // Se por alguma razão o seed ainda não tiver registros, garante retorno padrão
  if (list.length === 0) {
    try {
      const matriz = await createProductionUnit({
        nome: 'MATRIZ',
        tipo: 'MATRIZ',
        ativo: true,
        responsavel: 'DIREÇÃO GERAL',
      })
      const filial = await createProductionUnit({
        nome: 'FILIAL',
        tipo: 'FILIAL',
        ativo: true,
        responsavel: 'GERÊNCIA FILIAL',
      })
      return [matriz, filial]
    } catch {
      return list
    }
  }

  return list
}

export async function getProductionUnitById(id: string): Promise<ProductionUnitModel> {
  return await pb.collection('production_units').getOne<ProductionUnitModel>(id)
}

export async function createProductionUnit(
  data: Partial<ProductionUnitModel>,
): Promise<ProductionUnitModel> {
  const payload = {
    ...data,
    nome: (data.nome || '').toUpperCase().trim(),
    tipo: data.tipo || 'FILIAL',
    cnpj: data.cnpj ? data.cnpj.trim() : '',
    endereco: data.endereco ? data.endereco.toUpperCase().trim() : '',
    cidade: data.cidade ? data.cidade.toUpperCase().trim() : '',
    uf: data.uf ? data.uf.toUpperCase().trim() : '',
    telefone: data.telefone ? data.telefone.trim() : '',
    email: data.email ? data.email.toLowerCase().trim() : '',
    responsavel: data.responsavel ? data.responsavel.toUpperCase().trim() : '',
    ativo: data.ativo !== undefined ? Boolean(data.ativo) : true,
  }
  return await pb.collection('production_units').create<ProductionUnitModel>(payload)
}

export async function updateProductionUnit(
  id: string,
  data: Partial<ProductionUnitModel>,
): Promise<ProductionUnitModel> {
  const payload: any = { ...data }
  if (payload.nome) payload.nome = payload.nome.toUpperCase().trim()
  if (payload.endereco !== undefined)
    payload.endereco = payload.endereco ? payload.endereco.toUpperCase().trim() : ''
  if (payload.cidade !== undefined)
    payload.cidade = payload.cidade ? payload.cidade.toUpperCase().trim() : ''
  if (payload.uf !== undefined) payload.uf = payload.uf ? payload.uf.toUpperCase().trim() : ''
  if (payload.email !== undefined)
    payload.email = payload.email ? payload.email.toLowerCase().trim() : ''
  if (payload.responsavel !== undefined)
    payload.responsavel = payload.responsavel ? payload.responsavel.toUpperCase().trim() : ''
  if (payload.cnpj !== undefined) payload.cnpj = payload.cnpj ? payload.cnpj.trim() : ''
  if (payload.telefone !== undefined)
    payload.telefone = payload.telefone ? payload.telefone.trim() : ''

  return await pb.collection('production_units').update<ProductionUnitModel>(id, payload)
}

export async function toggleProductionUnitActive(
  id: string,
  ativo: boolean,
): Promise<ProductionUnitModel> {
  return await pb.collection('production_units').update<ProductionUnitModel>(id, { ativo })
}

export async function deleteProductionUnit(id: string): Promise<boolean> {
  return await pb.collection('production_units').delete(id)
}

// -------------------------------------------------------------
// ALOCAÇÃO & DISTRIBUIÇÃO DE PRODUÇÃO
// -------------------------------------------------------------

export async function getAllocationsByOrder(orderId: string): Promise<ProductionAllocationModel[]> {
  if (!orderId) return []
  return await pb.collection('production_allocations').getFullList<ProductionAllocationModel>({
    filter: `service_order = '${orderId}'`,
    sort: 'created',
    expand: 'exec_unit,delivery_unit',
  })
}

export async function getAllocations(options?: {
  search?: string
  status?: ProductionAllocationStatus | ''
  statusIn?: ProductionAllocationStatus[]
  execScope?: ProductionExecScope | ''
  orderId?: string
}): Promise<ProductionAllocationModel[]> {
  const filters: string[] = []

  if (options?.orderId) {
    filters.push(`service_order = '${options.orderId}'`)
  }
  if (options?.status) {
    filters.push(`status = '${options.status}'`)
  }
  if (options?.statusIn && options.statusIn.length > 0) {
    const statusConditions = options.statusIn.map((s) => `status = '${s}'`).join(' || ')
    filters.push(`(${statusConditions})`)
  }
  if (options?.execScope) {
    filters.push(`exec_scope = '${options.execScope}'`)
  }

  return await pb.collection('production_allocations').getFullList<ProductionAllocationModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: '-created',
    expand: 'service_order,service_order.client,exec_unit,delivery_unit',
  })
}

type AllocationSaveItem = {
  id?: string
  service_order_item_id?: string
  service_type?: string
  exec_scope: ProductionExecScope
  exec_unit?: string
  delivery_unit?: string
  status: ProductionAllocationStatus
  observacoes?: string
  responsavel?: string
  touched?: boolean
  tag_scopes?: TagScopeMap
  tag_statuses?: TagStatusMap
  tag_deliveries?: TagDeliveryMap
}

function buildAllocationPayload(orderId: string, item: AllocationSaveItem): any {
  const payload: any = {
    service_order: orderId,
    service_order_item_id: item.service_order_item_id || '',
    service_type: item.service_type ? String(item.service_type).toUpperCase().trim() : '',
    exec_scope: item.exec_scope || 'MATRIZ',
    exec_unit: item.exec_unit || undefined,
    delivery_unit: item.delivery_unit || undefined,
    status: item.status || 'PENDENTE',
    observacoes: item.observacoes ? String(item.observacoes).toUpperCase().trim() : '',
    responsavel: item.responsavel ? String(item.responsavel).toUpperCase().trim() : '',
    touched: Boolean(item.touched),
  }

  if ((item as any).motivo_retrabalho !== undefined) {
    payload.motivo_retrabalho = String((item as any).motivo_retrabalho || '')
      .toUpperCase()
      .trim()
  }
  if ((item as any).retirada !== undefined) {
    payload.retirada = (item as any).retirada || 'NOSSO CARRO'
  }
  if ((item as any).data_finalizacao !== undefined) {
    payload.data_finalizacao = (item as any).data_finalizacao || ''
  }
  if ((item as any).portador_nome !== undefined) {
    payload.portador_nome = String((item as any).portador_nome || '')
      .toUpperCase()
      .trim()
  }
  if ((item as any).portador_cpf !== undefined) {
    payload.portador_cpf = String((item as any).portador_cpf || '').trim()
  }
  if ((item as any).portador_placa !== undefined) {
    payload.portador_placa = String((item as any).portador_placa || '')
      .toUpperCase()
      .trim()
  }
  if ((item as any).portador_qtd_pecas !== undefined) {
    payload.portador_qtd_pecas = String((item as any).portador_qtd_pecas || '').trim()
  }
  if ((item as any).retirada_tipo !== undefined) {
    payload.retirada_tipo = (item as any).retirada_tipo || 'TOTAL'
  }
  if ((item as any).retirada_parcial_info !== undefined) {
    payload.retirada_parcial_info = String((item as any).retirada_parcial_info || '')
      .toUpperCase()
      .trim()
  }

  if (item.tag_scopes !== undefined) {
    payload.tag_scopes = item.tag_scopes
  }
  if (item.tag_statuses !== undefined) {
    payload.tag_statuses = item.tag_statuses
  }
  if (item.tag_deliveries !== undefined) {
    payload.tag_deliveries = item.tag_deliveries
  }

  return payload
}

/**
 * Salva as alocações de uma OS REGISTRO A REGISTRO:
 * - dedupe por service_order_item_id (quando o form manda duas linhas para o mesmo
 *   item, só a linha com touched:true — ou a primeira — é gravada; as duplicatas
 *   quase vazias são ignoradas e não criam registros fantasmas);
 * - quando a linha não tem id, procura registro existente da MESMA OS com o MESMO
 *   service_order_item_id (preferindo o touched:true) para ATUALIZAR em vez de criar;
 * - falha em um registro (ex.: valor de select rejeitado) NÃO aborta o lote: o erro é
 *   logado e os demais registros são salvos normalmente;
 * - como o payload de UPDATE é completo (o form manda a linha inteira), registros
 *   duplicados antigos (linhas-fantasma touched:false) ficam obsoletos ao lado do
 *   registro real atualizado — a consolidação de status e a tela já os ignoram.
 */
export async function saveAllocationsForOrder(
  orderId: string,
  allocations: AllocationSaveItem[],
): Promise<ProductionAllocationModel[]> {
  const savedList: ProductionAllocationModel[] = []
  if (!orderId) return savedList
  if (allocations.length === 0) return savedList

  // Registros existentes desta OS, indexados por service_order_item_id.
  // Preferência: touched:true; desempate: mais recente (updated).
  const existingByItemId = new Map<string, ProductionAllocationModel>()
  let existing: ProductionAllocationModel[] = []
  try {
    existing = await pb
      .collection('production_allocations')
      .getFullList<ProductionAllocationModel>({
        filter: `service_order = '${orderId}'`,
        sort: '-updated',
      })
    const sorted = [...existing].sort(
      (a, b) => Number(Boolean(b.touched)) - Number(Boolean(a.touched)),
    )
    sorted.forEach((rec) => {
      const key = String(rec.service_order_item_id || '').trim()
      if (!key) return
      if (!existingByItemId.has(key)) existingByItemId.set(key, rec)
    })
  } catch (err) {
    console.warn('saveAllocationsForOrder: falha ao carregar alocações existentes:', err)
  }

  // Dedupe de ENTRADA por service_order_item_id: para o mesmo item, grava só a
  // linha mais forte (touched:true). Duplicatas quase vazias (touched:false)
  // são descartadas ANTES da gravação e não criam registros fantasmas.
  const chosenByItemKey = new Map<string, AllocationSaveItem>()
  const chosen: AllocationSaveItem[] = []
  for (const item of allocations) {
    const itemKey = String(item.service_order_item_id || '').trim()
    if (!itemKey) {
      chosen.push(item)
      continue
    }
    const current = chosenByItemKey.get(itemKey)
    if (!current) {
      chosenByItemKey.set(itemKey, item)
      chosen.push(item)
    } else if (item.touched && !current.touched) {
      chosenByItemKey.set(itemKey, item)
      const idx = chosen.indexOf(current)
      if (idx >= 0) chosen[idx] = item
    }
  }

  for (const item of chosen) {
    const itemKey = String(item.service_order_item_id || '').trim()

    const payload = buildAllocationPayload(orderId, item)

    // Resolve o alvo: id explícito do form OU registro existente do mesmo item.
    let targetId = item.id
    let existingTarget: ProductionAllocationModel | undefined
    if (targetId) {
      existingTarget = existing?.find?.((r: ProductionAllocationModel) => r.id === targetId)
    } else if (itemKey && existingByItemId.has(itemKey)) {
      existingTarget = existingByItemId.get(itemKey)
      targetId = existingTarget!.id
    }
    // Quando o chamador não define 'touched' (ex.: tela de distribuição), preserva
    // o valor do registro existente para não desmarcar a linha real do item.
    if (existingTarget && (item as any).touched === undefined) {
      payload.touched = Boolean(existingTarget.touched)
    }

    try {
      if (targetId) {
        const updated = await pb
          .collection('production_allocations')
          .update<ProductionAllocationModel>(targetId, payload, {
            expand: 'exec_unit,delivery_unit',
          })
        savedList.push(updated)
      } else {
        const created = await pb
          .collection('production_allocations')
          .create<ProductionAllocationModel>(payload, {
            expand: 'exec_unit,delivery_unit',
          })
        savedList.push(created)
      }
    } catch (err) {
      console.error(
        `saveAllocationsForOrder: falha ao gravar alocação do item "${itemKey}" da OS ${orderId}:`,
        err,
      )
    }
  }

  return savedList
}

export async function updateAllocationStatus(
  id: string,
  status: ProductionAllocationStatus,
  responsavel?: string,
): Promise<ProductionAllocationModel> {
  const payload: any = { status }
  if (responsavel) {
    payload.responsavel = responsavel.toUpperCase().trim()
  }
  return await pb.collection('production_allocations').update<ProductionAllocationModel>(
    id,
    { ...payload, touched: true },
    {
      expand: 'exec_unit,delivery_unit',
    },
  )
}

export async function deleteAllocation(id: string): Promise<boolean> {
  return await pb.collection('production_allocations').delete(id)
}

// Alias canônico para listagem geral de alocações (usado no Painel e relatórios)
export const getProductionAllocations = getAllocations

// -------------------------------------------------------------
// CONSOLIDAÇÃO DO STATUS DA OS A PARTIR DAS ALOCAÇÕES (DISTRIBUIÇÃO)
// -------------------------------------------------------------
// Rank de elevação do status da OS — nunca rebaixa (só sobe).
// Valores canônicos já existentes no sistema / coleção service_orders.
const OS_STATUS_ELEVATION_RANK: Record<string, number> = {
  aberta: 0,
  'enviado a produção': 0,
  'enviado a producao': 0,
  enviado_a_producao: 0,
  aguardando_material: 0,
  pausada: 0,
  'em producao': 1,
  em_producao: 1,
  pronta: 2,
  entregue: 3,
  retirado: 3,
}

export type ConsolidatedProductionStatus = 'aberta' | 'em producao' | 'pronta' | 'entregue'

function parseJsonMapSafe(value: any): Record<string, string> {
  if (!value) return {}
  if (typeof value === 'object') return { ...(value as Record<string, string>) }
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

// Status efetivos de uma alocação: usa os status por TAG quando existirem,
// caso contrário o status geral da alocação.
// Linhas fantasma (com chaves de tag_scopes / tag_statuses mas todos os valores
// vazios "") são descartadas e retornam array vazio, evitando injetar um falso
// PENDENTE na consolidação do status da OS.
export function getAllocationEffectiveStatuses(alloc: ProductionAllocationModel): string[] {
  const tagStatuses = parseJsonMapSafe(alloc.tag_statuses)
  const tagScopes = parseJsonMapSafe(alloc.tag_scopes)
  const hasTagKeys = Object.keys(tagStatuses).length > 0 || Object.keys(tagScopes).length > 0

  const values = Object.values(tagStatuses).filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0,
  )

  if (values.length > 0) {
    return values.map((v) => v.trim().toUpperCase())
  }

  // Se a alocação possui objeto de tags porém NENHUM valor preenchido em tag_statuses
  // e NENHUM destino preenchido em tag_scopes, trata-se de linha fantasma (duplicata vazia)
  if (hasTagKeys) {
    const hasAnyScope = Object.values(tagScopes).some(
      (sc) => typeof sc === 'string' && sc.trim().length > 0,
    )
    if (!hasAnyScope) {
      return []
    }
  }

  // Alocação legada sem tags mas com escopo definido
  if (alloc.exec_scope) {
    return [(alloc.status || 'PENDENTE').toUpperCase()]
  }

  return []
}

/**
 * Consolida o status de produção da OS a partir das alocações/itens:
 * - todas as tags ENTREGUE/RETIRADO          -> 'entregue'
 * - todas as tags PRONTA/ENTREGUE/RETIRADO   -> 'pronta'
 * - alguma tag EM PRODUÇÃO/PRONTA/...        -> 'em producao'
 * - caso contrário                           -> 'aberta'
 */
export function consolidateProductionStatusFromAllocations(
  allocations: ProductionAllocationModel[],
  currentItems?: Array<{
    id?: string
    name?: string
    description?: string
    serviceTypes?: unknown
  }>,
): ConsolidatedProductionStatus {
  // [0.0.1024] Blindagem de runtime: este cálculo roda no loadData da Distribuição
  // e da listagem de OS — uma exceção aqui derruba as duas telas inteiras. Entrada
  // indefesa (lista ausente/não-array, item nulo) é ignorada em vez de lançar
  // "Cannot read properties of undefined/null". O critério da 0.0.1023 permanece.
  const safeAllocations = Array.isArray(allocations)
    ? allocations.filter((a) => a && typeof a === 'object')
    : []
  let effective = safeAllocations
  if (currentItems && currentItems.length > 0) {
    const idSet = new Set<string>()
    const nameSet = new Set<string>()
    currentItems.forEach((it, idx) => {
      if (!it || typeof it !== 'object') return
      const id = String(it?.id || '').trim()
      if (id) idSet.add(id)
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
      if (Array.isArray(it?.serviceTypes)) {
        ;(it.serviceTypes as unknown[]).forEach((t) => {
          const tag = String(t || '')
            .trim()
            .toUpperCase()
          if (tag) nameSet.add(tag)
        })
      }
    })
    effective = safeAllocations.filter((a) => {
      const itemKey = String(a.service_order_item_id || '').trim()
      if (itemKey && idSet.has(itemKey)) return true
      const svc = String(a.service_type || '')
        .trim()
        .toUpperCase()
      if (svc && nameSet.has(svc)) return true
      return false
    })
  }

  // Coleta as alocações reais ordenadas por updated (mais recente prevalece em caso de duplicata)
  const ordered = [...effective].sort((a, b) =>
    String(a.updated || '').localeCompare(String(b.updated || '')),
  )

  // [0.0.1023] Deduplica por (item, tag): a identidade do item é o service_type da
  // alocação (o id regenera ao editar a OS — item-3 vs item-1795578827463-7l0t era o
  // MESMO item com ids diferentes e o PENDENTE antigo nunca colidia com o PRONTA novo).
  // Linha legada sem tags (duplicata automática untouched) só conta se o mesmo item
  // não tiver nenhuma alocação com tags.
  const statusesByItemAndTag = new Map<string, string>()
  const taggedBaseKeys = new Set<string>()
  const legacyStatuses: string[] = []
  const legacyRows: Array<{ alloc: ProductionAllocationModel; baseKey: string }> = []

  const baseKeyOf = (a: ProductionAllocationModel) =>
    (String(a.service_type || '').trim() || String(a.service_order_item_id || ''))
      .trim()
      .toUpperCase()

  ordered.forEach((a) => {
    const baseKey = baseKeyOf(a)
    const tagStatuses = parseJsonMapSafe(a.tag_statuses)
    const tagScopes = parseJsonMapSafe(a.tag_scopes)
    const tags = Array.from(new Set([...Object.keys(tagStatuses), ...Object.keys(tagScopes)]))

    if (tags.length > 0) {
      taggedBaseKeys.add(baseKey)
      tags.forEach((tag) => {
        const statusVal = String(tagStatuses[tag] || '')
          .trim()
          .toUpperCase()
        const scopeVal = String(tagScopes[tag] || '')
          .trim()
          .toUpperCase()
        // Tag sem destino e sem status = fantasma
        if (!statusVal && !scopeVal) return
        const eff = statusVal || (a.status || 'PENDENTE').toUpperCase()
        statusesByItemAndTag.set(`${baseKey}|${tag.trim().toUpperCase()}`, eff)
      })
    } else if (a.exec_scope) {
      legacyRows.push({ alloc: a, baseKey })
    }
  })

  legacyRows.forEach(({ alloc, baseKey }) => {
    if (taggedBaseKeys.has(baseKey)) return
    legacyStatuses.push((alloc.status || 'PENDENTE').toUpperCase())
  })

  const all: string[] = [...Array.from(statusesByItemAndTag.values()), ...legacyStatuses]

  if (all.length === 0) return 'aberta'

  const isFinal = (s: string) => s === 'RETIRADO' || s === 'ENTREGUE'
  const isReady = (s: string) => s === 'PRONTA' || isFinal(s)
  // RETRABALHO não conta como finalizado para consolidar PRONTA nem eleva a OS.
  // Se alguma tag está EM PRODUÇÃO ou PRONTA (mas nem todas prontas), fica em produção.
  const isStarted = (s: string) => s === 'EM PRODUÇÃO' || isReady(s)

  if (all.every(isFinal)) return 'entregue'
  // Se houver tags RETRABALHO ou PENDENTE, all.every(isReady) é falso
  if (all.every(isReady)) return 'pronta'
  if (all.some(isStarted)) return 'em producao'
  return 'aberta'
}

/**
 * [0.0.939] Ao elevar o status da OS (pronta/entregue), atualiza também o
 * item_status de cada item dentro do JSON `items` (para FINALIZADO, exceto itens
 * já RETIRADO), preservando withdrawals e demais campos via spread — nunca
 * reconstrói o item do zero, para não apagar retiradas salvas.
 */
export async function syncItemsStatusToOrder(
  orderId: string,
  target: ConsolidatedProductionStatus,
): Promise<void> {
  try {
    if (target !== 'pronta' && target !== 'entregue') return
    const order = await pb.collection('service_orders').getOne<any>(orderId)
    let rawItems: any[] = []
    if (Array.isArray(order?.items)) {
      rawItems = order.items
    } else if (typeof order?.items === 'string') {
      try {
        const parsed = JSON.parse(order.items)
        rawItems = Array.isArray(parsed) ? parsed : []
      } catch {
        rawItems = []
      }
    }
    if (rawItems.length === 0) return

    let changed = false
    const nextItems = rawItems.map((it: any) => {
      if (!it || typeof it !== 'object') return it
      // Itens já RETIRADO (totalmente retirados) permanecem RETIRADO
      if (String(it.item_status || '').toUpperCase() === 'RETIRADO') return it
      changed = true
      // Spread preserva withdrawals/item_status legado/demais campos do item
      return { ...it, item_status: 'FINALIZADO' }
    })
    if (!changed) return
    await pb.collection('service_orders').update(orderId, { items: JSON.stringify(nextItems) })
  } catch (err) {
    console.warn('Falha ao sincronizar item_status dos itens da OS:', err)
  }
}

/**
 * Grava na própria service_order o status consolidado das alocações.
 * O status NUNCA rebaixa: só eleva (aberta -> em producao -> pronta -> entregue).
 * Retorna o novo status gravado ou null quando nada mudou.
 * [0.0.887] Quando o status elevado resultar "entregue", os vencimentos do Contas
 * a Receber passam a contar a partir DA DATA DA ENTREGA (agora), sem tocar nas
 * parcelas já quitadas (a sincronização do financeiro preserva paid_at).
 * [0.0.939] também eleva o item_status de cada item (Ponto 1+2).
 */
export async function syncServiceOrderStatusFromAllocations(
  orderId: string,
): Promise<ConsolidatedProductionStatus | null> {
  if (!orderId) return null

  const [allocations, order] = await Promise.all([
    getAllocationsByOrder(orderId),
    pb.collection('service_orders').getOne<any>(orderId),
  ])

  // [0.0.1022] passa os itens ATUAIS da OS para ignorar alocações órfãs
  let currentItems: Array<{
    id?: string
    name?: string
    description?: string
    serviceTypes?: unknown
  }> = []
  try {
    const parsed = Array.isArray(order?.items)
      ? order.items
      : typeof order?.items === 'string'
        ? JSON.parse(order.items)
        : []
    currentItems = Array.isArray(parsed) ? parsed : []
  } catch {
    currentItems = []
  }
  const target = consolidateProductionStatusFromAllocations(allocations, currentItems)
  const currentRank =
    OS_STATUS_ELEVATION_RANK[
      String(order?.status || '')
        .trim()
        .toLowerCase()
    ] ?? 0
  const targetRank = OS_STATUS_ELEVATION_RANK[target] ?? 0

  // [0.0.1026] O status recalcula nos DOIS sentidos: se a OS já está em um status de
  // produção (rank > 0) e o consolidado mudou (ex.: FINALIZADO -> EM PRODUÇÃO), grava o novo.
  const currentNorm = String(order?.status || '')
    .trim()
    .toLowerCase()
  const canDescend = currentRank > 0 && target !== currentNorm
  if (targetRank > currentRank || canDescend) {
    await updateServiceOrder(orderId, { status: target })
    await syncItemsStatusToOrder(orderId, target)
    if (target === 'entregue') {
      await syncReceivablesWithDeliveryBase(order, target)
    }
    return target
  }
  return null
}

/**
 * [0.0.887] Contas a Receber a partir da DATA DA ENTREGA: recalcula os vencimentos
 * das parcelas EM ABERTO da OS usando a data da entrega como data-base (issueDate).
 * Parcelas já quitadas NÃO são tocadas (paid_at preservado pela sincronização) e a
 * quitação múltipla segue intacta. Falha é só avisada — não derruba a elevação de status.
 */
async function syncReceivablesWithDeliveryBase(
  order: any,
  newStatus: ConsolidatedProductionStatus,
): Promise<void> {
  try {
    if (!order || newStatus !== 'entregue') return
    const total = Number(order.total) || 0
    const clientId = String(order.client || '').trim()
    if (!clientId || total <= 0) return

    await syncReceivablesFromServiceOrder({
      orderId: order.id,
      orderNumber: formatOrderOfficialNumber(order.number, order.order_seq, order.order_year),
      client: clientId,
      total,
      paymentTerm: order.payment_term || '',
      installmentsData: order.installments_data || [],
      refProposalNumber: order.ref_proposal_number || undefined,
      issueDate: new Date().toISOString(),
      responsibleName: 'Produção / Entrega',
    })
  } catch (err) {
    console.warn('Falha ao sincronizar Contas a Receber após ENTREGUE:', err)
  }
}

/**
 * Sincroniza em lote (idempotente): recalcula o status consolidado de cada OS
 * a partir das alocações já carregadas e eleva o status da OS quando necessário.
 * Retorna um mapa orderId -> novo status apenas das OS realmente alteradas.
 */
export async function syncServiceOrdersStatusesFromAllocations(
  orders: Array<Pick<ServiceOrderModel, 'id' | 'status'>>,
  allocationsByOrder: Map<string, ProductionAllocationModel[]>,
): Promise<Map<string, ConsolidatedProductionStatus>> {
  const changed = new Map<string, ConsolidatedProductionStatus>()

  for (const ord of orders) {
    const allocs = allocationsByOrder.get(ord.id) || []
    if (allocs.length === 0) continue

    // [0.0.1022] itens ATUAIS da OS: alocações órfãs não contam na consolidação
    let currentItems: Array<{
      id?: string
      name?: string
      description?: string
      serviceTypes?: unknown
    }> = []
    try {
      const parsed = Array.isArray((ord as any).items)
        ? (ord as any).items
        : typeof (ord as any).items === 'string'
          ? JSON.parse((ord as any).items)
          : []
      currentItems = Array.isArray(parsed) ? parsed : []
    } catch {
      currentItems = []
    }

    const target = consolidateProductionStatusFromAllocations(allocs, currentItems)
    const currentRank =
      OS_STATUS_ELEVATION_RANK[
        String(ord.status || '')
          .trim()
          .toLowerCase()
      ] ?? 0
    const targetRank = OS_STATUS_ELEVATION_RANK[target] ?? 0

    if (targetRank > currentRank && !changed.has(ord.id)) {
      try {
        await updateServiceOrder(ord.id, { status: target })
        // [0.0.939] Ponto 1+2: eleva também o item_status de cada item do JSON.
        await syncItemsStatusToOrder(ord.id, target)
        changed.set(ord.id, target)
        // [0.0.887] ENTREGUE: vencimentos do Contas a Receber passam a contar
        // da data da entrega (mantém parcelas quitadas e quitação múltipla).
        if (target === 'entregue') {
          try {
            const fullOrder = await pb.collection('service_orders').getOne<any>(ord.id)
            await syncReceivablesWithDeliveryBase(fullOrder, target)
          } catch (recErr) {
            console.warn('Falha ao sincronizar Contas a Receber (lote ENTREGUE):', recErr)
          }
        }
      } catch (err) {
        console.warn('Falha ao elevar status da OS a partir das alocações:', err)
      }
    }
  }

  return changed
}
