import pb from '@/lib/pocketbase/client'

export interface SupplierModel {
  id: string
  name: string
  trade_name?: string
  cnpj?: string
  phone?: string
  whatsapp?: string
  email?: string
  contact_person?: string
  notes?: string
  created?: string
  updated?: string
}

export interface SupplierInput {
  name: string
  trade_name?: string
  cnpj?: string
  phone?: string
  whatsapp?: string
  email?: string
  contact_person?: string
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

export async function createSupplier(input: SupplierInput): Promise<SupplierModel> {
  return await pb.collection('suppliers').create<SupplierModel>(input)
}
