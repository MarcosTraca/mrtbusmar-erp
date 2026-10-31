import pb from '@/lib/pocketbase/client'
import type { ServiceOrderModel } from './serviceOrders'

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

export type TagScopeMap = Record<string, ProductionExecScope>
export type TagStatusMap = Record<string, ProductionAllocationStatus>
export type TagDeliveryMap = Record<string, string> // tag -> delivery_unit ID ou nome ('MATRIZ' | 'FILIAL' ou id da unidade)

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
]

// Opções canônicas de status para a MATRIZ (generalizado para RETIRADO a pedido do usuário)
export const PRODUCTION_ALLOCATION_STATUSES_MATRIZ: ProductionAllocationStatus[] = [
  'PENDENTE',
  'EM PRODUÇÃO',
  'PRONTA',
  'RETIRADO',
]

// Opções canônicas de status para a FILIAL
export const PRODUCTION_ALLOCATION_STATUSES_FILIAL: ProductionAllocationStatus[] = [
  'PENDENTE',
  'EM PRODUÇÃO',
  'PRONTA',
  'RETIRADO',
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

export async function saveAllocationsForOrder(
  orderId: string,
  allocations: Array<{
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
  }>,
): Promise<ProductionAllocationModel[]> {
  const savedList: ProductionAllocationModel[] = []

  for (const item of allocations) {
    const payload: any = {
      service_order: orderId,
      service_order_item_id: item.service_order_item_id || '',
      service_type: item.service_type ? item.service_type.toUpperCase().trim() : '',
      exec_scope: item.exec_scope || 'MATRIZ',
      exec_unit: item.exec_unit || undefined,
      delivery_unit: item.delivery_unit || undefined,
      status: item.status || 'PENDENTE',
      observacoes: item.observacoes ? item.observacoes.toUpperCase().trim() : '',
      responsavel: item.responsavel ? item.responsavel.toUpperCase().trim() : '',
      touched: Boolean(item.touched),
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

    if (item.id) {
      const updated = await pb
        .collection('production_allocations')
        .update<ProductionAllocationModel>(item.id, payload, {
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
  return await pb
    .collection('production_allocations')
    .update<ProductionAllocationModel>(id, payload, {
      expand: 'exec_unit,delivery_unit',
    })
}

export async function deleteAllocation(id: string): Promise<boolean> {
  return await pb.collection('production_allocations').delete(id)
}

// Alias canônico para listagem geral de alocações (usado no Painel e relatórios)
export const getProductionAllocations = getAllocations
