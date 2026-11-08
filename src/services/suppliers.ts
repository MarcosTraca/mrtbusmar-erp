import pb from '@/lib/pocketbase/client'

export type SupplierStatus = 'ATIVO' | 'INATIVO'
export type SupplierClassification = 'FABRICANTE' | 'DISTRIBUIDOR' | 'REVENDA'
export type SupplierPersonType = 'PJ' | 'PF'

export interface SupplierModel {
  id: string
  name: string
  trade_name?: string
  person_type?: SupplierPersonType
  cnpj?: string
  state_registration?: string
  phone?: string
  whatsapp?: string
  email?: string
  contact_person?: string
  postal_code?: string
  address?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  bank_name?: string
  bank_agency?: string
  bank_account?: string
  pix_key_type?: 'CPF' | 'CNPJ' | 'Telefone' | 'E-mail' | 'Aleatória'
  pix_key?: string
  status?: SupplierStatus
  material_types?: string
  classification?: SupplierClassification
  notes?: string
  created?: string
  updated?: string
}

export interface SupplierInput {
  name: string
  trade_name?: string
  person_type?: SupplierPersonType
  cnpj?: string
  state_registration?: string
  phone?: string
  whatsapp?: string
  email?: string
  contact_person?: string
  postal_code?: string
  address?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  bank_name?: string
  bank_agency?: string
  bank_account?: string
  pix_key_type?: 'CPF' | 'CNPJ' | 'Telefone' | 'E-mail' | 'Aleatória'
  pix_key?: string
  status?: SupplierStatus
  material_types?: string
  classification?: SupplierClassification
  notes?: string
}

export async function getSuppliers(): Promise<SupplierModel[]> {
  try {
    return await pb.collection('suppliers').getFullList<SupplierModel>({
      sort: 'name',
    })
  } catch (err) {
    console.error('Erro ao listar fornecedores:', err)
    return []
  }
}

export async function getSupplierById(id: string): Promise<SupplierModel> {
  return await pb.collection('suppliers').getOne<SupplierModel>(id)
}

export async function createSupplier(input: SupplierInput): Promise<SupplierModel> {
  const payload: Record<string, any> = { ...input }
  // Garante status padrão ATIVO e tipo padrão PJ (pessoa jurídica)
  if (!payload.status) {
    payload.status = 'ATIVO'
  }
  if (!payload.person_type) {
    payload.person_type = 'PJ'
  }
  return await pb.collection('suppliers').create<SupplierModel>(payload)
}

export async function updateSupplier(
  id: string,
  input: Partial<SupplierInput>,
): Promise<SupplierModel> {
  return await pb.collection('suppliers').update<SupplierModel>(id, input)
}

export async function deleteSupplier(id: string): Promise<boolean> {
  return await pb.collection('suppliers').delete(id)
}
