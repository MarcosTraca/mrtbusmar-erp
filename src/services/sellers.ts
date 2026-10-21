import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { DepartmentModel } from './departments'

export interface SellerModel extends RecordModel {
  name: string
  cpf?: string
  phone?: string
  whatsapp?: string
  birth_date?: string
  commission_rate?: number
  email?: string
  notes?: string
  department?: string
  role?: string
  user_account?: string
  has_login?: boolean
  is_blocked?: boolean
  blocked_at?: string
  blocked_by_name?: string
  blocked_by_email?: string
  block_reason?: string
  allowed_days?: string // JSON array de dias da semana em texto (ex.: "[1,2,3,4,5]" ou "['seg','ter',...]")
  allowed_start?: string // "07:00"
  allowed_end?: string // "18:00"
  inactivity_timeout_min?: number // Ex.: 30 (minutos de inatividade)
  expand?: {
    department?: DepartmentModel
    user_account?: RecordModel
  }
}

export type CollaboratorModel = SellerModel

export type SellerInput = Omit<
  SellerModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'
>
export type CollaboratorInput = SellerInput

export async function getSellers(search?: string): Promise<SellerModel[]> {
  const options: { sort: string; filter?: string; expand?: string } = {
    sort: 'name',
    expand: 'department',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || cpf ~ '${q}' || phone ~ '${q}' || whatsapp ~ '${q}' || email ~ '${q}' || role ~ '${q}'`
  }

  return await pb.collection('sellers').getFullList<SellerModel>(options)
}

export const getCollaborators = getSellers

export async function getSellerById(id: string): Promise<SellerModel> {
  return await pb.collection('sellers').getOne<SellerModel>(id, {
    expand: 'department',
  })
}

export const getCollaboratorById = getSellerById

export async function createSeller(data: Partial<SellerModel>): Promise<SellerModel> {
  return await pb.collection('sellers').create<SellerModel>(data, {
    expand: 'department',
  })
}

export const createCollaborator = createSeller

export async function updateSeller(id: string, data: Partial<SellerModel>): Promise<SellerModel> {
  return await pb.collection('sellers').update<SellerModel>(id, data, {
    expand: 'department',
  })
}

export const updateCollaborator = updateSeller

export async function deleteSeller(id: string): Promise<boolean> {
  return await pb.collection('sellers').delete(id)
}

export const deleteCollaborator = deleteSeller
