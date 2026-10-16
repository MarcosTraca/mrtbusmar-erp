import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export type SuggestionCategory =
  | 'Melhoria no Sistema'
  | 'Processo / Produção'
  | 'Comercial / Vendas'
  | 'Financeiro'
  | 'Ambiente de Trabalho'
  | 'Outros'

export type SuggestionStatus = 'Recebida' | 'Em análise' | 'Aprovada' | 'Concluída' | 'Recusada'

export interface SuggestionModel extends RecordModel {
  title: string
  description: string
  category: SuggestionCategory
  status: SuggestionStatus
  author_name: string
  author_email?: string
  author_user?: string
  admin_notes?: string
  reviewed_by_name?: string
  reviewed_at?: string
}

export interface SuggestionInput {
  title: string
  description: string
  category: SuggestionCategory
  author_name: string
  author_email?: string
  author_user?: string
}

export async function getSuggestions(filter?: string): Promise<SuggestionModel[]> {
  try {
    const list = await pb.collection('suggestions').getFullList<SuggestionModel>({
      filter: filter || undefined,
      sort: '-created',
      requestKey: null,
    })
    return list
  } catch (err) {
    console.warn('Erro ao listar sugestões:', err)
    return []
  }
}

export async function createSuggestion(data: SuggestionInput): Promise<SuggestionModel> {
  const created = await pb.collection('suggestions').create<SuggestionModel>({
    ...data,
    status: 'Recebida',
  })
  return created
}

export async function updateSuggestionStatus(
  id: string,
  update: {
    status: SuggestionStatus
    admin_notes?: string
    reviewed_by_name?: string
  },
): Promise<SuggestionModel> {
  const payload: any = {
    status: update.status,
    admin_notes: update.admin_notes,
    reviewed_by_name: update.reviewed_by_name,
    reviewed_at: new Date().toISOString(),
  }
  const updated = await pb.collection('suggestions').update<SuggestionModel>(id, payload)
  return updated
}

export async function deleteSuggestion(id: string): Promise<void> {
  await pb.collection('suggestions').delete(id)
}
