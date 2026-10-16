import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface DepartmentModel extends RecordModel {
  name: string
  description?: string
}

export type DepartmentInput = Omit<
  DepartmentModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'
>

export async function getDepartments(search?: string): Promise<DepartmentModel[]> {
  const options: { sort: string; filter?: string } = {
    sort: 'name',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || description ~ '${q}'`
  }

  return await pb.collection('departments').getFullList<DepartmentModel>(options)
}

export async function getDepartmentById(id: string): Promise<DepartmentModel> {
  return await pb.collection('departments').getOne<DepartmentModel>(id)
}

export async function createDepartment(data: Partial<DepartmentModel>): Promise<DepartmentModel> {
  return await pb.collection('departments').create<DepartmentModel>(data)
}

export async function updateDepartment(
  id: string,
  data: Partial<DepartmentModel>,
): Promise<DepartmentModel> {
  return await pb.collection('departments').update<DepartmentModel>(id, data)
}

export async function deleteDepartment(id: string): Promise<boolean> {
  return await pb.collection('departments').delete(id)
}
