import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type CollaboratorDocCategory = 'admissao' | 'mensal' | 'outros'

export interface CollaboratorDocumentModel extends RecordModel {
  seller: string
  category: CollaboratorDocCategory
  doc_type?: string // 'Atestado Médico', 'CTPS', 'Contrato de Trabalho', 'Exame Admissional', 'Holerite Assinado', etc.
  competence?: string // 'YYYY-MM'
  title: string
  file?: string
  notes?: string
  document_date?: string
  expand?: {
    seller?: {
      id: string
      name: string
      role?: string
    }
  }
}

export interface CollaboratorDocumentInput {
  seller: string
  category: CollaboratorDocCategory
  doc_type?: string
  competence?: string
  title: string
  notes?: string
  document_date?: string
  file?: File
}

export async function getCollaboratorDocuments(
  sellerId: string,
  options?: { category?: CollaboratorDocCategory; competence?: string },
): Promise<CollaboratorDocumentModel[]> {
  const filterParts = [`seller = '${sellerId}'`]
  if (options?.category) {
    filterParts.push(`category = '${options.category}'`)
  }
  if (options?.competence) {
    filterParts.push(`competence = '${options.competence}'`)
  }

  return await pb.collection('collaborator_documents').getFullList<CollaboratorDocumentModel>({
    filter: filterParts.join(' && '),
    sort: '-created',
    expand: 'seller',
  })
}

export async function createCollaboratorDocument(
  data: CollaboratorDocumentInput,
): Promise<CollaboratorDocumentModel> {
  const formData = new FormData()
  formData.append('seller', data.seller)
  formData.append('category', data.category)
  formData.append('title', data.title)
  if (data.doc_type) formData.append('doc_type', data.doc_type)
  if (data.competence) formData.append('competence', data.competence)
  if (data.notes) formData.append('notes', data.notes)
  if (data.document_date) formData.append('document_date', data.document_date)
  if (data.file) formData.append('file', data.file)

  return await pb.collection('collaborator_documents').create<CollaboratorDocumentModel>(formData)
}

export async function deleteCollaboratorDocument(id: string): Promise<boolean> {
  return await pb.collection('collaborator_documents').delete(id)
}

export function getCollaboratorDocumentUrl(
  doc: CollaboratorDocumentModel,
  fileName?: string,
): string {
  const f = fileName || doc.file
  if (!f) return ''
  return pb.files.getURL(doc, f)
}
