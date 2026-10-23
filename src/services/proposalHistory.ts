import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface ProposalHistoryModel extends RecordModel {
  proposal_id: string
  usuario: string
  acao: string
  detalhe?: string
  created: string
  updated: string
}

export interface ProposalHistoryInput {
  proposal_id: string
  usuario: string
  acao: string
  detalhe?: string
}

/**
 * Busca histórico da proposta ordenado cronologicamente (mais recente primeiro)
 */
export async function getProposalHistory(proposalId: string): Promise<ProposalHistoryModel[]> {
  if (!proposalId || proposalId === 'nova' || proposalId === 'novo') return []

  try {
    const list = await pb.collection('proposal_history').getFullList<ProposalHistoryModel>({
      filter: `proposal_id = '${proposalId}'`,
      sort: '-created',
    })
    return list
  } catch (err) {
    console.warn('Erro ao carregar histórico da proposta:', err)
    return []
  }
}

/**
 * Registra um evento no histórico da proposta
 */
export async function recordProposalHistory(
  input: ProposalHistoryInput,
): Promise<ProposalHistoryModel | null> {
  if (!input.proposal_id || input.proposal_id === 'nova' || input.proposal_id === 'novo') {
    return null
  }

  try {
    const record = await pb.collection('proposal_history').create<ProposalHistoryModel>({
      proposal_id: input.proposal_id,
      usuario: (input.usuario || 'SISTEMA').toUpperCase().trim(),
      acao: (input.acao || 'ALTERAÇÃO').toUpperCase().trim(),
      detalhe: input.detalhe ? input.detalhe.toUpperCase().trim() : '',
    })
    return record
  } catch (err) {
    console.warn('Erro ao registrar histórico da proposta:', err)
    return null
  }
}
