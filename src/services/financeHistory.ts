import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface FinanceHistoryModel extends RecordModel {
  entry_id: string
  usuario: string
  acao: string
  detalhe?: string
  created: string
  updated: string
}

export interface FinanceHistoryInput {
  entry_id: string
  usuario?: string
  acao: string
  detalhe?: string
}

/**
 * Retorna o nome amigável do usuário atual logado para auditoria
 */
export function getCurrentAuthUserName(): string {
  const currentRecord = pb.authStore.record as any
  if (!currentRecord) return 'SISTEMA'
  const name =
    currentRecord.name ||
    currentRecord.nome ||
    currentRecord.username ||
    currentRecord.email ||
    'USUÁRIO'
  return String(name).toUpperCase().trim()
}

/**
 * Busca histórico do lançamento financeiro ordenado cronologicamente (mais recente primeiro)
 */
export async function getFinanceHistory(entryId: string): Promise<FinanceHistoryModel[]> {
  if (!entryId || entryId === 'novo' || entryId === 'nova') return []

  try {
    const list = await pb.collection('finance_history').getFullList<FinanceHistoryModel>({
      filter: `entry_id = '${entryId}'`,
      sort: '-created',
    })
    return list
  } catch (err) {
    console.warn('Erro ao carregar histórico financeiro:', err)
    return []
  }
}

/**
 * Registra um evento no histórico do lançamento financeiro
 */
export async function recordFinanceHistory(
  input: FinanceHistoryInput,
): Promise<FinanceHistoryModel | null> {
  if (!input.entry_id || input.entry_id === 'novo' || input.entry_id === 'nova') {
    return null
  }

  try {
    const userName = (input.usuario && input.usuario.trim()) || getCurrentAuthUserName()
    const record = await pb.collection('finance_history').create<FinanceHistoryModel>({
      entry_id: input.entry_id,
      usuario: userName.toUpperCase().trim(),
      acao: (input.acao || 'ALTERAÇÃO').toUpperCase().trim(),
      detalhe: input.detalhe ? input.detalhe.toUpperCase().trim() : '',
    })
    return record
  } catch (err) {
    console.warn('Erro ao registrar histórico financeiro:', err)
    return null
  }
}
