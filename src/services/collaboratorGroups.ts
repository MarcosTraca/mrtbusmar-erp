import { pb } from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { CollaboratorModel } from './sellers'

export interface CollaboratorGroupModel extends RecordModel {
  name: string
  description?: string
  color?: string
  members?: string[]
  expand?: {
    members?: CollaboratorModel[]
  }
}

export interface CollaboratorGroupInput {
  name: string
  description?: string
  color?: string
  members?: string[]
}

export async function getCollaboratorGroups(): Promise<CollaboratorGroupModel[]> {
  try {
    return await pb.collection('collaborator_groups').getFullList<CollaboratorGroupModel>({
      sort: 'name',
      expand: 'members',
    })
  } catch (err) {
    console.error('Erro ao buscar grupos de colaboradores:', err)
    return []
  }
}

export async function getCollaboratorGroupById(id: string): Promise<CollaboratorGroupModel | null> {
  try {
    return await pb.collection('collaborator_groups').getOne<CollaboratorGroupModel>(id, {
      expand: 'members',
    })
  } catch (err) {
    console.error('Erro ao obter grupo de colaboradores:', err)
    return null
  }
}

export async function createCollaboratorGroup(
  data: CollaboratorGroupInput,
): Promise<CollaboratorGroupModel> {
  return await pb.collection('collaborator_groups').create<CollaboratorGroupModel>(data)
}

export async function updateCollaboratorGroup(
  id: string,
  data: Partial<CollaboratorGroupInput>,
): Promise<CollaboratorGroupModel> {
  return await pb.collection('collaborator_groups').update<CollaboratorGroupModel>(id, data)
}

export async function deleteCollaboratorGroup(id: string): Promise<boolean> {
  return await pb.collection('collaborator_groups').delete(id)
}
