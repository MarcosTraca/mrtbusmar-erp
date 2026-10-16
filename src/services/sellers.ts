import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface SellerModel extends RecordModel {
  name: string
  cpf?: string
  phone?: string
  whatsapp?: string
  commission_rate?: number
  email?: string
  notes?: string
}

export type SellerInput = Omit<
  SellerModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'
>

export async function getSellers(search?: string): Promise<SellerModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'name',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || cpf ~ '${q}' || phone ~ '${q}' || whatsapp ~ '${q}' || email ~ '${q}'`
  }

  return await pb.collection('sellers').getFullList<SellerModel>(options)
}

export async function getSellerById(id: string): Promise<SellerModel> {
  return await pb.collection('sellers').getOne<SellerModel>(id)
}

export async function createSeller(data: Partial<SellerModel>): Promise<SellerModel> {
  return await pb.collection('sellers').create<SellerModel>(data)
}

export async function updateSeller(id: string, data: Partial<SellerModel>): Promise<SellerModel> {
  return await pb.collection('sellers').update<SellerModel>(id, data)
}

export async function deleteSeller(id: string): Promise<boolean> {
  return await pb.collection('sellers').delete(id)
}
