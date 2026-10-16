import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface ClientModel extends RecordModel {
  name: string
  cnpj?: string
  state_registration?: string
  municipal_registration?: string
  nire?: string
  email?: string
  phone?: string
  whatsapp?: string
  purchase_email?: string
  purchase_phone?: string
  purchase_whatsapp?: string
  finance_email?: string
  finance_phone?: string
  finance_whatsapp?: string
  invoice_email?: string
  notes?: string
  attachments?: string[]
}

export type ClientInput = Omit<
  ClientModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName' | 'attachments'
> & {
  attachments?: File[] | string[]
}

export async function getClients(search?: string): Promise<ClientModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'name',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || cnpj ~ '${q}' || email ~ '${q}' || phone ~ '${q}' || whatsapp ~ '${q}'`
  }

  return await pb.collection('clients').getFullList<ClientModel>(options)
}

export async function getClientById(id: string): Promise<ClientModel> {
  return await pb.collection('clients').getOne<ClientModel>(id)
}

export async function createClient(
  data: Partial<ClientModel>,
  files?: File[],
): Promise<ClientModel> {
  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(data).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    for (const f of files) {
      formData.append('attachments', f)
    }
    return await pb.collection('clients').create<ClientModel>(formData)
  }
  return await pb.collection('clients').create<ClientModel>(data)
}

export async function updateClient(
  id: string,
  data: Partial<ClientModel>,
  newFiles?: File[],
  keepOldAttachments?: string[],
): Promise<ClientModel> {
  if (newFiles && newFiles.length > 0) {
    const formData = new FormData()
    Object.entries(data).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'attachments') {
        formData.append(key, String(val))
      }
    })
    if (keepOldAttachments) {
      for (const att of keepOldAttachments) {
        formData.append('attachments', att)
      }
    }
    for (const f of newFiles) {
      formData.append('attachments', f)
    }
    return await pb.collection('clients').update<ClientModel>(id, formData)
  }
  return await pb.collection('clients').update<ClientModel>(id, data)
}

export async function deleteClient(id: string): Promise<boolean> {
  return await pb.collection('clients').delete(id)
}

export function getClientAttachmentUrl(client: ClientModel, fileName: string): string {
  return pb.files.getURL(client, fileName)
}
