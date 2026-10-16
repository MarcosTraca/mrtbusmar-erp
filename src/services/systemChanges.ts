import { pb } from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type SystemChangePriority = 'Baixa' | 'Média' | 'Alta' | 'Urgente'
export type SystemChangeStatus = 'Registrada' | 'Em análise' | 'Em desenvolvimento' | 'Concluída'

export interface SystemChangeModel extends RecordModel {
  title: string
  description: string
  priority: SystemChangePriority
  status: SystemChangeStatus
  module_target?: string
  author_name?: string
  author_user?: string
  notes?: string
  completed_at?: string
}

export interface SystemChangeInput {
  title: string
  description: string
  priority: SystemChangePriority
  status: SystemChangeStatus
  module_target?: string
  author_name?: string
  notes?: string
}

export async function getSystemChanges(): Promise<SystemChangeModel[]> {
  try {
    return await pb.collection('system_changes').getFullList<SystemChangeModel>({
      sort: '-created',
    })
  } catch (err) {
    console.error('Erro ao buscar alterações do sistema:', err)
    return []
  }
}

export async function createSystemChange(data: SystemChangeInput): Promise<SystemChangeModel> {
  return await pb.collection('system_changes').create<SystemChangeModel>(data)
}

export async function updateSystemChange(
  id: string,
  data: Partial<SystemChangeInput>,
): Promise<SystemChangeModel> {
  const payload: Record<string, any> = { ...data }
  if (data.status === 'Concluída') {
    payload.completed_at = new Date().toISOString()
  }
  return await pb.collection('system_changes').update<SystemChangeModel>(id, payload)
}

export async function deleteSystemChange(id: string): Promise<boolean> {
  return await pb.collection('system_changes').delete(id)
}
