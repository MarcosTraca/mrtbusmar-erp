import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface BillingConditionModel extends RecordModel {
  name: string
  description?: string
  rule_type?:
    | 'a_vista'
    | 'faturamento_liberado'
    | 'enviado_analise'
    | 'bloqueado'
    | 'personalizado'
    | string
  active?: boolean
  created: string
  updated: string
}

export type BillingConditionInput = {
  name: string
  description?: string
  rule_type?: string
  active?: boolean
}

export const CANONICAL_BILLING_CONDITIONS = {
  A_VISTA: 'À VISTA — AUTOMÁTICO DO SISTEMA',
  FATURAMENTO_LIBERADO: 'FATURAMENTO LIBERADO',
  ENVIADO_ANALISE: 'ENVIADO PARA ANÁLISE',
  BLOQUEADO: 'BLOQUEADO',
} as const

export { getClientCreditBalance, type ClientCreditBalanceSummary } from './finance'

export async function getBillingConditions(search?: string): Promise<BillingConditionModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'name',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || description ~ '${q}' || rule_type ~ '${q}'`
  }

  try {
    return await pb.collection('billing_conditions').getFullList<BillingConditionModel>(options)
  } catch (err) {
    console.error('Erro ao buscar condições de faturamento:', err)
    return []
  }
}

export async function getBillingConditionById(id: string): Promise<BillingConditionModel> {
  return await pb.collection('billing_conditions').getOne<BillingConditionModel>(id)
}

export async function createBillingCondition(
  data: BillingConditionInput,
): Promise<BillingConditionModel> {
  const payload = {
    name: (data.name || '').trim().toUpperCase(),
    description: (data.description || '').trim().toUpperCase(),
    rule_type: data.rule_type || 'personalizado',
    active: data.active !== undefined ? data.active : true,
  }
  return await pb.collection('billing_conditions').create<BillingConditionModel>(payload)
}

export async function updateBillingCondition(
  id: string,
  data: Partial<BillingConditionInput>,
): Promise<BillingConditionModel> {
  const payload: Record<string, any> = {}
  if (data.name !== undefined) payload.name = data.name.trim().toUpperCase()
  if (data.description !== undefined) payload.description = data.description.trim().toUpperCase()
  if (data.rule_type !== undefined) payload.rule_type = data.rule_type
  if (data.active !== undefined) payload.active = data.active

  return await pb.collection('billing_conditions').update<BillingConditionModel>(id, payload)
}

export async function deleteBillingCondition(id: string): Promise<boolean> {
  return await pb.collection('billing_conditions').delete(id)
}
