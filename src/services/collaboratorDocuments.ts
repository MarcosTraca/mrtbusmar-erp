import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type CollaboratorDocCategory = 'admissao' | 'mensal' | 'outros'

export interface CollaboratorDocumentModel extends RecordModel {
  seller: string
  category: CollaboratorDocCategory
  doc_type?: string // 'Atestado Médico', 'CTPS', 'Contrato de Trabalho', 'Exame Admissional', 'Holerite Assinado', etc.
  document_type?: string // alias conveniente para doc_type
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
  seller?: string
  sellerId?: string // alias conveniente
  category: CollaboratorDocCategory
  doc_type?: string
  documentType?: string // alias conveniente
  competence?: string
  title: string
  notes?: string
  document_date?: string
  documentDate?: string // alias conveniente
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

  const list = await pb
    .collection('collaborator_documents')
    .getFullList<CollaboratorDocumentModel>({
      filter: filterParts.join(' && '),
      sort: '-created',
      expand: 'seller',
    })
  return list.map((item) => {
    if (!item.document_type && item.doc_type) {
      item.document_type = item.doc_type
    }
    return item
  })
}

export async function createCollaboratorDocument(
  data: CollaboratorDocumentInput,
): Promise<CollaboratorDocumentModel> {
  const sellerId = data.seller || data.sellerId
  if (!sellerId) {
    throw new Error('ID do colaborador não informado para salvar documento')
  }
  const docType = data.doc_type || data.documentType
  const docDate = data.document_date || data.documentDate

  const formData = new FormData()
  formData.append('seller', sellerId)
  formData.append('category', data.category)
  formData.append('title', data.title)
  if (docType) formData.append('doc_type', docType)
  if (data.competence) formData.append('competence', data.competence)
  if (data.notes) formData.append('notes', data.notes)
  if (docDate) formData.append('document_date', docDate)
  if (data.file) formData.append('file', data.file)

  const record = await pb
    .collection('collaborator_documents')
    .create<CollaboratorDocumentModel>(formData)
  if (!record.document_type && record.doc_type) {
    record.document_type = record.doc_type
  }
  return record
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
