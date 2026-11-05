import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { ClientModel, CreditStatus } from './clients'
import { createNotification } from './notifications'

export interface CreditAnalysisHistoryModel extends RecordModel {
  client: string
  status: CreditStatus
  status_label?: string
  credit_limit?: number
  notes?: string
  operator_name?: string
  operator_user?: string
  action_type?: string
  proposal_number?: string
  created: string
  updated: string
  expand?: {
    client?: ClientModel
    operator_user?: {
      id: string
      name: string
      email: string
    }
  }
}

export const CREDIT_STATUS_LABELS: Record<CreditStatus, string> = {
  enviado_analise: 'Enviado para análise',
  em_analise: 'Em análise',
  liberado_limite: 'Crédito liberado',
  somente_a_vista: 'Somente à vista',
  bloqueado: 'Bloqueado',
}

/**
 * Retorna o rótulo canônico de crédito conforme limite:
 * - Liberação sem limite (ou <= 0): "CRÉDITO LIBERADO"
 * - Liberação com limite (> 0): "CRÉDITO LIBERADO C/LIMITE R$ X.XXX,XX"
 */
export function formatCreditReleasedStatus(limit?: number | null): string {
  const num = Number(limit || 0)
  if (num > 0) {
    const formatted = num.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    return `CRÉDITO LIBERADO C/LIMITE R$ ${formatted}`
  }
  return 'CRÉDITO LIBERADO'
}

/**
 * Calcula a quantidade de dias úteis (segunda a sexta-feira) transcorridos entre
 * uma data base e a data atual (ou entre duas datas).
 */
export function getElapsedBusinessDays(startDateIso: string, endDate: Date = new Date()): number {
  if (!startDateIso) return 0
  const start = new Date(startDateIso)
  if (isNaN(start.getTime())) return 0

  // Se a data de início for no futuro, dias transcorridos = 0
  if (start.getTime() > endDate.getTime()) return 0

  let current = new Date(start)
  // Zera horas para contar dias inteiros de calendário
  current.setHours(0, 0, 0, 0)
  const target = new Date(endDate)
  target.setHours(0, 0, 0, 0)

  let businessDays = 0
  while (current.getTime() < target.getTime()) {
    current.setDate(current.getDate() + 1)
    const dayOfWeek = current.getDay() // 0 = Domingo, 6 = Sábado
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      businessDays++
    }
  }

  return businessDays
}

/**
 * Checa se uma liberação já ultrapassou o prazo de 15 dias úteis.
 */
export function isCreditReleaseExpired(
  analyzedAtIso?: string | null,
  maxBusinessDays = 15,
): boolean {
  if (!analyzedAtIso) return false
  const elapsed = getElapsedBusinessDays(analyzedAtIso)
  return elapsed > maxBusinessDays
}

export const CREDIT_STATUS_BADGE_CLASSES: Record<
  CreditStatus,
  { bg: string; text: string; border: string }
> = {
  enviado_analise: {
    bg: 'bg-[#FFF7ED]',
    text: 'text-[#B85D19]',
    border: 'border-[#FED7AA]',
  },
  em_analise: {
    bg: 'bg-[#EFF6FF]',
    text: 'text-[#1D4ED8]',
    border: 'border-[#BFDBFE]',
  },
  liberado_limite: {
    bg: 'bg-[#EDF4E9]',
    text: 'text-[#2E7D32]',
    border: 'border-[#A5D6A7]',
  },
  somente_a_vista: {
    bg: 'bg-[#FEF3D6]',
    text: 'text-[#8F6306]',
    border: 'border-[#FDE68A]',
  },
  bloqueado: {
    bg: 'bg-[#FDF2F0]',
    text: 'text-[#C76A5A]',
    border: 'border-[#F6C6C0]',
  },
}

/**
 * Busca o histórico de análises de crédito de um cliente ou de todos
 */
export async function getCreditAnalysisHistory(
  clientId?: string,
  limit = 50,
): Promise<CreditAnalysisHistoryModel[]> {
  const options: { sort: string; filter?: string; expand?: string } = {
    sort: '-created',
    expand: 'client,operator_user',
  }

  if (clientId) {
    options.filter = `client = '${clientId}'`
  }

  return await pb
    .collection('credit_analysis_history')
    .getList<CreditAnalysisHistoryModel>(1, limit, options)
    .then((res) => res.items)
}

/**
 * Envia cliente para análise de crédito pelo vendedor
 * Dispara notificação no sino para usuários do departamento financeiro/administrador
 */
export async function requestCreditAnalysis(params: {
  clientId: string
  requestedByName: string
  requestedByUserId?: string
  proposalNumber?: string
  notes?: string
}): Promise<ClientModel> {
  const client = await pb.collection('clients').getOne<ClientModel>(params.clientId)

  // Se o proposalNumber não foi passado explicitamente, busca a proposta mais recente ou em elaboração do cliente
  let resolvedProposalNumber = params.proposalNumber?.trim() || ''
  if (!resolvedProposalNumber) {
    try {
      const spRecords = await pb.collection('service_proposals').getList(1, 1, {
        filter: `client = '${params.clientId}'`,
        sort: '-created',
      })
      if (spRecords.items.length > 0) {
        resolvedProposalNumber = spRecords.items[0].number || ''
      }
    } catch {
      /* intentionally ignored */
    }
  }

  const clientUpdatePayload: Record<string, any> = {
    credit_status: 'enviado_analise',
    credit_requested_at: new Date().toISOString(),
    credit_requested_by_name: params.requestedByName,
    credit_requested_by_user: params.requestedByUserId || null,
  }
  if (resolvedProposalNumber) {
    clientUpdatePayload.credit_proposal_number = resolvedProposalNumber
  }

  const updatedClient = await pb
    .collection('clients')
    .update<ClientModel>(params.clientId, clientUpdatePayload)

  // Registra no histórico com nº da proposta
  await pb.collection('credit_analysis_history').create({
    client: params.clientId,
    status: 'enviado_analise',
    status_label: CREDIT_STATUS_LABELS.enviado_analise,
    proposal_number: resolvedProposalNumber || '',
    notes:
      params.notes ||
      (resolvedProposalNumber
        ? `Solicitação vinculada à proposta ${resolvedProposalNumber}`
        : 'Solicitação de análise de crédito enviada pelo vendedor'),
    operator_name: params.requestedByName,
    operator_user: params.requestedByUserId || null,
    action_type: 'solicitacao',
  })

  const propText = resolvedProposalNumber ? ` Proposta: ${resolvedProposalNumber}.` : ''

  // Notifica equipe financeira / admins
  await notifyFinanceTeamAboutCredit({
    clientId: client.id,
    clientName: client.name,
    clientPhone: client.phone || client.whatsapp || 'Não informado',
    requestedByName: params.requestedByName,
    type: 'credit_analysis_requested',
    title: 'Nova Solicitação de Análise de Crédito',
    message: `Cliente Nº ${client.id.slice(-6).toUpperCase()} - ${client.name} (Tel: ${client.phone || client.whatsapp || 'S/N'}).${propText} Solicitado por ${params.requestedByName}.`,
  })

  return updatedClient
}

/**
 * Remove um registro de histórico de análise de crédito.
 */
export async function deleteCreditAnalysisHistory(id: string): Promise<boolean> {
  try {
    await pb.collection('credit_analysis_history').delete(id)
    return true
  } catch (err) {
    console.error('Erro ao excluir histórico de análise de crédito:', err)
    throw err
  }
}

/**
 * Limpa toda a fila existente de análises de crédito da coleção credit_analysis_history
 * (idempotente: se não houver registros, não faz nada e NUNCA toca na coleção de clientes).
 */
export async function clearCreditAnalysisQueue(): Promise<{ deletedCount: number }> {
  try {
    const records = await pb.collection('credit_analysis_history').getFullList<{ id: string }>({
      fields: 'id',
      requestKey: null,
    })

    if (!records || records.length === 0) {
      return { deletedCount: 0 }
    }

    let deletedCount = 0
    for (const rec of records) {
      try {
        await pb.collection('credit_analysis_history').delete(rec.id)
        deletedCount++
      } catch (err) {
        console.warn(`Falha ao excluir item ${rec.id} do histórico de crédito:`, err)
      }
    }

    return { deletedCount }
  } catch (err) {
    console.error('Erro ao executar limpeza da fila de análise de crédito:', err)
    return { deletedCount: 0 }
  }
}

/**
 * Conclui ou atualiza a análise de crédito (somente financeiro/admin)
 */
export async function updateCreditAnalysisStatus(params: {
  clientId: string
  status: CreditStatus
  creditLimit?: number
  notes?: string
  proposalNumber?: string
  operatorName: string
  operatorUserId?: string
}): Promise<ClientModel> {
  const client = await pb
    .collection('clients')
    .getOne<ClientModel>(params.clientId, { expand: 'responsible_user' })

  const isApprovedWithLimit = params.status === 'liberado_limite'
  const isOnlyCash = params.status === 'somente_a_vista'
  const isBlocked = params.status === 'bloqueado'

  const clientUpdate: Partial<ClientModel> = {
    credit_status: params.status,
    credit_notes: params.notes || '',
    credit_analyzed_at: new Date().toISOString(),
    credit_analyzed_by_name: params.operatorName,
    credit_analyzed_by_user: params.operatorUserId || null,
  }

  if (params.creditLimit !== undefined) {
    clientUpdate.credit_limit = params.creditLimit
  }

  // Sincroniza com billing_released existente para compatibilidade total
  if (isApprovedWithLimit) {
    clientUpdate.billing_released = true
    clientUpdate.release_responsible = params.operatorName
    clientUpdate.release_date = new Date().toISOString()
    if (params.creditLimit !== undefined) {
      clientUpdate.approved_credit = params.creditLimit
    }
  } else if (isOnlyCash || isBlocked) {
    clientUpdate.billing_released = false
  }

  const isSameStatus = client.credit_status === params.status

  const updatedClient = await pb
    .collection('clients')
    .update<ClientModel>(params.clientId, clientUpdate)

  // Registra no histórico
  await pb.collection('credit_analysis_history').create({
    client: params.clientId,
    status: params.status,
    status_label: CREDIT_STATUS_LABELS[params.status],
    credit_limit: params.creditLimit ?? updatedClient.credit_limit,
    proposal_number: params.proposalNumber || updatedClient.credit_proposal_number || '',
    notes: params.notes || '',
    operator_name: params.operatorName,
    operator_user: params.operatorUserId || null,
    action_type: 'analise',
  })

  // 1 & 4. Propagação automática da Condição de Faturamento nas propostas em aberto do cliente
  let targetAuthStatus: string | null = null
  if (isApprovedWithLimit) {
    targetAuthStatus = 'Faturamento Liberado'
  } else if (isBlocked || isOnlyCash) {
    targetAuthStatus = 'Bloqueado por Débito'
  }

  if (targetAuthStatus) {
    try {
      const openProposals = await pb.collection('service_proposals').getFullList({
        filter: `client = '${params.clientId}'`,
        requestKey: null,
      })

      const nowIso = new Date().toISOString()

      for (const prop of openProposals) {
        // Proteções: NÃO alterar propostas canceladas ou recusadas
        const rawStatus = (prop.status || '').toLowerCase()
        const commStatus = (prop.commercial_status || '').toLowerCase()
        const isCancelled = rawStatus === 'cancelada' || commStatus.includes('cancelad')
        const isRefused = rawStatus === 'recusada' || commStatus.includes('recusad')

        if (isCancelled || isRefused) {
          continue
        }

        // Idempotência: não re-gravar propostas que já estejam com a condição alvo
        if (prop.authorization_status === targetAuthStatus) {
          continue
        }

        await pb
          .collection('service_proposals')
          .update(
            prop.id,
            {
              authorization_status: targetAuthStatus,
              credit_reviewed_at: nowIso,
              credit_reviewed_by_name: params.operatorName,
            },
            { requestKey: null },
          )
          .catch((propErr) => {
            console.warn(`Erro ao propagar condição para proposta ${prop.id}:`, propErr)
          })
      }
    } catch (errProp) {
      console.warn('Erro ao consultar propostas para propagação da condição de crédito:', errProp)
    }
  }

  // 2. Notificação no sino para o vendedor que solicitou a análise (sem duplicar se já salvo c/ mesmo resultado)
  let targetUserId = client.credit_requested_by_user || client.responsible_user
  if (!targetUserId && client.credit_requested_by_name) {
    try {
      const sellers = await pb.collection('sellers').getList(1, 1, {
        filter: `name ~ '${client.credit_requested_by_name}' && user_account != ''`,
        requestKey: null,
      })
      if (sellers.items[0]?.user_account) {
        targetUserId = sellers.items[0].user_account
      }
    } catch {
      /* ignore seller lookup fallback */
    }
  }

  // Idempotência de notificação: verificar se já existe notificação recente com mesmo status
  let isAlreadyNotified = isSameStatus
  if (!isAlreadyNotified && targetUserId) {
    try {
      const recentNotifs = await pb.collection('notifications').getList(1, 1, {
        filter: `target_user = '${targetUserId}' && metadata ~ '${params.clientId}' && metadata ~ '${params.status}'`,
        requestKey: null,
      })
      if (recentNotifs.items.length > 0) {
        isAlreadyNotified = true
      }
    } catch {
      /* ignore check failure */
    }
  }

  if (targetUserId && !isAlreadyNotified) {
    const statusText = CREDIT_STATUS_LABELS[params.status]
    const limitInfo =
      isApprovedWithLimit && params.creditLimit
        ? ` Limite: R$ ${params.creditLimit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`
        : ''

    let notifType: 'credit_approved' | 'credit_rejected' | 'credit_analysis_completed' =
      'credit_analysis_completed'
    let notifTitle = `Análise de Crédito Concluída: ${statusText}`
    let notifMessage = `Cliente ${client.name} agora está como "${statusText}".${limitInfo} Analisado por ${params.operatorName}.`

    if (isApprovedWithLimit) {
      notifType = 'credit_approved'
      notifTitle = `Crédito Aprovado — ${client.name}`
      notifMessage = `A análise de crédito de ${client.name} foi APROVADA por ${params.operatorName}.${limitInfo} A condição de faturamento foi liberada para as propostas em aberto.`
    } else if (isBlocked || isOnlyCash) {
      notifType = 'credit_rejected'
      notifTitle = `Crédito Recusado — ${client.name}`
      notifMessage = `A análise de crédito de ${client.name} foi definida como "${statusText}" por ${params.operatorName}. As propostas em aberto foram marcadas como Bloqueado por Débito.`
    }

    try {
      await createNotification({
        title: notifTitle,
        message: notifMessage,
        target_user: targetUserId,
        type: notifType,
        link: `/clientes/${client.id}`,
        metadata: {
          clientId: client.id,
          status: params.status,
          operatorName: params.operatorName,
        },
      })
    } catch (err) {
      console.warn('Erro ao notificar vendedor sobre conclusão de crédito:', err)
    }
  }

  return updatedClient
}

/**
 * Solicitação rápida de liberação na proposta (quando cliente faturado sem faturamento há > 6 meses)
 */
/**
 * Solicitação de aumento de limite de crédito a partir da proposta
 */
export async function requestCreditLimitIncrease(params: {
  clientId: string
  clientName: string
  clientPhone?: string
  proposalNumber?: string
  requestedAmount: number
  justification: string
  requestedByName: string
  requestedByUserId?: string
}): Promise<ClientModel> {
  const client = await pb.collection('clients').getOne<ClientModel>(params.clientId)

  const formattedAmount = `R$ ${Number(params.requestedAmount || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const noteContent = `Solicitação de Aumento de Limite de Crédito: Valor solicitado: ${formattedAmount}. Justificativa: ${params.justification.trim()}${params.proposalNumber ? ` (Proposta ${params.proposalNumber})` : ''}`

  const clientUpdatePayload: Record<string, any> = {
    credit_status: 'enviado_analise',
    credit_requested_at: new Date().toISOString(),
    credit_requested_by_name: params.requestedByName,
    credit_requested_by_user: params.requestedByUserId || null,
  }
  if (params.proposalNumber) {
    clientUpdatePayload.credit_proposal_number = params.proposalNumber
  }

  const updatedClient = await pb
    .collection('clients')
    .update<ClientModel>(params.clientId, clientUpdatePayload)

  // Registra no histórico de análise de crédito
  await pb.collection('credit_analysis_history').create({
    client: params.clientId,
    status: 'enviado_analise',
    status_label: 'Solicitação de Aumento de Limite',
    proposal_number: params.proposalNumber || '',
    credit_limit: params.requestedAmount,
    notes: noteContent,
    operator_name: params.requestedByName,
    operator_user: params.requestedByUserId || null,
    action_type: 'solicitacao_aumento_limite',
  })

  // Dispara notificação no sino para usuários do financeiro/administradores com destaque âmbar
  await notifyFinanceTeamAboutCredit({
    clientId: client.id,
    clientName: client.name,
    clientPhone: client.phone || client.whatsapp || 'Não informado',
    requestedByName: params.requestedByName,
    type: 'credit_analysis_requested',
    title: `Aumento de Limite Solicitado: ${formattedAmount}`,
    message: `Cliente ${client.name} solicita aumento de limite para ${formattedAmount}. Motivo: ${params.justification.trim()}.${params.proposalNumber ? ` Proposta: ${params.proposalNumber}.` : ''} Solicitado por ${params.requestedByName}.`,
    link: `/financeiro/analise-credito?client=${params.clientId}`,
  })

  return updatedClient
}

export async function requestBillingReleaseFromProposal(params: {
  clientId: string
  clientName: string
  clientPhone: string
  proposalId?: string
  proposalNumber?: string
  requestedByName: string
  requestedByUserId?: string
  notes?: string
}): Promise<void> {
  // Dispara notificação para equipe financeira
  await notifyFinanceTeamAboutCredit({
    clientId: params.clientId,
    clientName: params.clientName,
    clientPhone: params.clientPhone,
    requestedByName: params.requestedByName,
    type: 'credit_release_requested',
    title: 'Solicitação de Liberação de Faturamento (Proposta)',
    message: `Cliente Nº ${params.clientId.slice(-6).toUpperCase()} - ${params.clientName} (Tel: ${params.clientPhone || 'S/N'}) sem faturamento há mais de 6 meses. Proposta ${params.proposalNumber || 'S/N'}. Solicitado por ${params.requestedByName}.`,
    link: `/financeiro/analise-credito?client=${params.clientId}`,
  })

  // Registra no histórico de análise
  try {
    await pb.collection('credit_analysis_history').create({
      client: params.clientId,
      status: 'enviado_analise',
      status_label: 'Solicitação de Liberação na Proposta',
      proposal_number: params.proposalNumber || '',
      notes:
        params.notes ||
        `Solicitação via Proposta ${params.proposalNumber || ''}: cliente sem compra há mais de 6 meses.`,
      operator_name: params.requestedByName,
      operator_user: params.requestedByUserId || null,
      action_type: 'liberacao',
    })
  } catch (err) {
    console.warn('Erro ao registrar histórico de liberação:', err)
  }
}

/**
 * Registra no histórico do cliente a validação manual de faturamento quando o cliente estiver sem compras há > 6 meses.
 */
export async function logProposalBillingValidation(params: {
  clientId: string
  proposalNumber: string
  monthsWithoutPurchase?: number
  validatedByName: string
  validatedByUserId?: string
  notes?: string
}): Promise<void> {
  const monthsText =
    params.monthsWithoutPurchase !== undefined && params.monthsWithoutPurchase > 0
      ? `${params.monthsWithoutPurchase} meses`
      : 'mais de 6 meses'
  const now = new Date()
  const dateFormatted = now.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  const timeFormatted = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })

  const historyNote =
    params.notes ||
    `Faturamento validado manualmente na proposta ${params.proposalNumber} — cliente sem compra há ${monthsText} — validado por ${params.validatedByName} em ${dateFormatted} às ${timeFormatted}.`

  try {
    await pb.collection('credit_analysis_history').create({
      client: params.clientId,
      status: 'liberado_limite',
      status_label: 'Faturamento Validado na Proposta',
      proposal_number: params.proposalNumber,
      notes: historyNote,
      operator_name: params.validatedByName,
      operator_user: params.validatedByUserId || null,
      action_type: 'validacao_faturamento',
    })
  } catch (err) {
    console.warn('Erro ao gravar histórico de validação de faturamento na proposta:', err)
  }
}

/**
 * Notifica todos os usuários do depto Financeiro ou Administradores
 */
async function notifyFinanceTeamAboutCredit(params: {
  clientId: string
  clientName: string
  clientPhone: string
  requestedByName: string
  type: 'credit_analysis_requested' | 'credit_release_requested'
  title: string
  message: string
  link?: string
}) {
  try {
    // 1. Busca usuários da coleção users
    const allUsers = await pb.collection('users').getFullList({
      filter: 'is_blocked != true',
    })

    // 2. Busca colaboradores que pertencem a departamento 'Financeiro' ou com role 'admin'
    let financeUserIds = new Set<string>()

    try {
      const sellers = await pb.collection('sellers').getFullList({
        filter: 'is_blocked != true',
        expand: 'department,user_account',
      })

      sellers.forEach((s: any) => {
        const deptName = s.expand?.department?.name?.toLowerCase() || ''
        const role = (s.role || '').toLowerCase()
        if (
          deptName.includes('financeiro') ||
          deptName.includes('diretoria') ||
          deptName.includes('admin') ||
          role.includes('admin') ||
          role.includes('financeiro')
        ) {
          if (s.user_account) {
            financeUserIds.add(s.user_account)
          }
        }
      })
    } catch {
      /* intentionally ignored */
    }

    // Fallback: se nenhum colaborador com financeiro identificado, notifica todos os usuários ativos
    if (financeUserIds.size === 0) {
      allUsers.forEach((u) => financeUserIds.add(u.id))
    }

    const defaultLink = params.link || `/financeiro/analise-credito?client=${params.clientId}`

    for (const userId of financeUserIds) {
      await createNotification({
        title: params.title,
        message: params.message,
        target_user: userId,
        type: params.type,
        link: defaultLink,
        metadata: {
          clientId: params.clientId,
          clientName: params.clientName,
          clientPhone: params.clientPhone,
          requestedByName: params.requestedByName,
        },
      }).catch(() => null)
    }
  } catch (err) {
    console.warn('Erro ao disparar notificações de crédito:', err)
  }
}
