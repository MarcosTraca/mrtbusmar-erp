import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface CommercialStatusModel extends RecordModel {
  name: string
  color?: string
  order?: number
  description?: string
}

export interface CommercialStatusInput {
  name: string
  color?: string
  order?: number
  description?: string
}

export async function getCommercialStatuses(search = ''): Promise<CommercialStatusModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'order,name',
  }

  if (search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || description ~ '${q}'`
  }

  try {
    return await pb.collection('commercial_statuses').getFullList<CommercialStatusModel>(options)
  } catch (err) {
    console.error('Erro ao buscar status comerciais:', err)
    return []
  }
}

export async function getCommercialStatusById(id: string): Promise<CommercialStatusModel> {
  return await pb.collection('commercial_statuses').getOne<CommercialStatusModel>(id)
}

export async function createCommercialStatus(
  data: CommercialStatusInput,
): Promise<CommercialStatusModel> {
  return await pb.collection('commercial_statuses').create<CommercialStatusModel>(data)
}

export async function updateCommercialStatus(
  id: string,
  data: Partial<CommercialStatusInput>,
): Promise<CommercialStatusModel> {
  return await pb.collection('commercial_statuses').update<CommercialStatusModel>(id, data)
}

export async function deleteCommercialStatus(id: string): Promise<boolean> {
  return await pb.collection('commercial_statuses').delete(id)
}
