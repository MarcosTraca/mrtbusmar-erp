import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface ClientNoteModel extends RecordModel {
  client: string
  content: string
  author_name?: string
  author_user?: string
  created: string
  updated: string
  expand?: {
    author_user?: {
      id: string
      name: string
      email: string
    }
  }
}

export interface ClientNoteInput {
  client: string
  content: string
  author_name?: string
  author_user?: string
}

export async function getClientNotes(clientId: string): Promise<ClientNoteModel[]> {
  if (!clientId) return []
  return await pb.collection('client_notes').getFullList<ClientNoteModel>({
    filter: `client = '${clientId}'`,
    sort: '-created',
    expand: 'author_user',
  })
}

export async function createClientNote(data: ClientNoteInput): Promise<ClientNoteModel> {
  return await pb.collection('client_notes').create<ClientNoteModel>(data, {
    expand: 'author_user',
  })
}

export async function updateClientNote(id: string, content: string): Promise<ClientNoteModel> {
  return await pb.collection('client_notes').update<ClientNoteModel>(
    id,
    { content },
    {
      expand: 'author_user',
    },
  )
}

export async function deleteClientNote(id: string): Promise<boolean> {
  return await pb.collection('client_notes').delete(id)
}
