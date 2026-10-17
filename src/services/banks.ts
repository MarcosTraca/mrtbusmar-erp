import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type PixKeyType = 'CPF' | 'CNPJ' | 'Telefone' | 'E-mail' | 'Aleatória'

export interface BankModel extends RecordModel {
  name: string
  logo?: string
  bank_number?: string
  agency?: string
  account?: string
  pix_key_type?: PixKeyType
  pix_key?: string
}

export interface BankInput {
  name: string
  bank_number?: string
  agency?: string
  account?: string
  pix_key_type?: PixKeyType
  pix_key?: string
}

export async function getBanks(search?: string): Promise<BankModel[]> {
  try {
    let filter = ''
    if (search && search.trim()) {
      const q = search.trim().replace(/'/g, "\\'")
      filter = `name ~ '${q}' || bank_number ~ '${q}' || agency ~ '${q}' || account ~ '${q}' || pix_key ~ '${q}'`
    }

    return await pb.collection('banks').getFullList<BankModel>({
      filter: filter || undefined,
      sort: 'name',
    })
  } catch (err) {
    console.error('Erro ao buscar bancos:', err)
    return []
  }
}

export async function getBankById(id: string): Promise<BankModel | null> {
  try {
    return await pb.collection('banks').getOne<BankModel>(id)
  } catch {
    return null
  }
}

export async function createBank(data: BankInput, logoFile?: File | null): Promise<BankModel> {
  if (logoFile) {
    const formData = new FormData()
    formData.append('name', data.name)
    if (data.bank_number) formData.append('bank_number', data.bank_number)
    if (data.agency) formData.append('agency', data.agency)
    if (data.account) formData.append('account', data.account)
    if (data.pix_key_type) formData.append('pix_key_type', data.pix_key_type)
    if (data.pix_key) formData.append('pix_key', data.pix_key)
    formData.append('logo', logoFile)
    return await pb.collection('banks').create<BankModel>(formData)
  }

  return await pb.collection('banks').create<BankModel>(data)
}

export async function updateBank(
  id: string,
  data: Partial<BankInput>,
  logoFile?: File | null,
  removeLogo?: boolean,
): Promise<BankModel> {
  if (logoFile) {
    const formData = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        formData.append(k, String(v))
      }
    })
    formData.append('logo', logoFile)
    return await pb.collection('banks').update<BankModel>(id, formData)
  }

  if (removeLogo) {
    const formData = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        formData.append(k, String(v))
      }
    })
    formData.append('logo', '')
    return await pb.collection('banks').update<BankModel>(id, formData)
  }

  return await pb.collection('banks').update<BankModel>(id, data)
}

export async function deleteBank(id: string): Promise<boolean> {
  return await pb.collection('banks').delete(id)
}

export function getBankLogoUrl(bank: BankModel | null | undefined): string | null {
  if (!bank || !bank.logo) return null
  return pb.files.getURL(bank, bank.logo)
}
