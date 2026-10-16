import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { CollaboratorModel } from '@/services/sellers'

export interface CollaboratorLockHistoryModel extends RecordModel {
  action: 'block' | 'unblock'
  seller?: string
  user?: string
  collaborator_name: string
  collaborator_email?: string
  performed_by_name: string
  performed_by_email?: string
  reason?: string
  timestamp: string
}

/**
 * Bloqueia o acesso de um colaborador individual.
 * Atualiza o registro em sellers, no usuário (users) vinculado (se houver),
 * e registra a auditoria em collaborator_lock_history.
 */
export async function blockCollaborator(params: {
  collaborator: CollaboratorModel
  adminName: string
  adminEmail: string
  reason?: string
}): Promise<void> {
  const { collaborator, adminName, adminEmail, reason } = params
  const now = new Date().toISOString()
  const cleanReason = (reason || '').trim() || 'Acesso bloqueado pelo administrador.'

  // 1. Atualiza registro na coleção sellers
  try {
    await pb.collection('sellers').update(collaborator.id, {
      is_blocked: true,
      blocked_at: now,
      blocked_by_name: adminName,
      blocked_by_email: adminEmail,
      block_reason: cleanReason,
    })
  } catch (err) {
    console.warn('Erro ao atualizar bloqueio no vendedor:', err)
  }

  // 2. Atualiza no registro do usuário auth (users) vinculado
  let userRecordId: string | null = collaborator.user_account || null
  const collabEmail = (collaborator.email || '').trim().toLowerCase()

  if (!userRecordId && collabEmail) {
    try {
      const found = await pb.collection('users').getFirstListItem(`email = '${collabEmail}'`)
      if (found) {
        userRecordId = found.id
      }
    } catch {
      /* não tem user */
    }
  }

  if (userRecordId) {
    try {
      await pb.collection('users').update(userRecordId, {
        is_blocked: true,
        blocked_at: now,
        blocked_by_name: adminName,
        blocked_by_email: adminEmail,
        block_reason: cleanReason,
      })
    } catch (err) {
      console.warn('Erro ao atualizar bloqueio no usuário:', err)
    }
  }

  // 3. Grava no histórico de auditoria
  try {
    await pb.collection('collaborator_lock_history').create({
      action: 'block',
      seller: collaborator.id,
      user: userRecordId || undefined,
      collaborator_name: collaborator.name,
      collaborator_email: collaborator.email || undefined,
      performed_by_name: adminName,
      performed_by_email: adminEmail,
      reason: cleanReason,
      timestamp: now,
    })
  } catch (err) {
    console.warn('Erro ao gravar auditoria de bloqueio:', err)
  }
}

/**
 * Desbloqueia o acesso de um colaborador individual.
 */
export async function unblockCollaborator(params: {
  collaborator: CollaboratorModel
  adminName: string
  adminEmail: string
  reason?: string
}): Promise<void> {
  const { collaborator, adminName, adminEmail, reason } = params
  const now = new Date().toISOString()
  const cleanReason = (reason || '').trim() || 'Acesso liberado pelo administrador.'

  // 1. Atualiza em sellers
  try {
    await pb.collection('sellers').update(collaborator.id, {
      is_blocked: false,
      blocked_at: null,
      blocked_by_name: '',
      blocked_by_email: '',
      block_reason: '',
    })
  } catch (err) {
    console.warn('Erro ao desbloquear vendedor:', err)
  }

  // 2. Atualiza em users
  let userRecordId: string | null = collaborator.user_account || null
  const collabEmail = (collaborator.email || '').trim().toLowerCase()

  if (!userRecordId && collabEmail) {
    try {
      const found = await pb.collection('users').getFirstListItem(`email = '${collabEmail}'`)
      if (found) {
        userRecordId = found.id
      }
    } catch {
      /* não tem user */
    }
  }

  if (userRecordId) {
    try {
      await pb.collection('users').update(userRecordId, {
        is_blocked: false,
        blocked_at: null,
        blocked_by_name: '',
        blocked_by_email: '',
        block_reason: '',
      })
    } catch (err) {
      console.warn('Erro ao desbloquear usuário:', err)
    }
  }

  // 3. Auditoria
  try {
    await pb.collection('collaborator_lock_history').create({
      action: 'unblock',
      seller: collaborator.id,
      user: userRecordId || undefined,
      collaborator_name: collaborator.name,
      collaborator_email: collaborator.email || undefined,
      performed_by_name: adminName,
      performed_by_email: adminEmail,
      reason: cleanReason,
      timestamp: now,
    })
  } catch (err) {
    console.warn('Erro ao gravar auditoria de desbloqueio:', err)
  }
}

/**
 * Retorna o histórico de auditoria de bloqueios/desbloqueios individuais.
 */
export async function getCollaboratorLockHistory(
  sellerId?: string,
  limit = 50,
): Promise<CollaboratorLockHistoryModel[]> {
  try {
    const filter = sellerId ? `seller = '${sellerId}'` : ''
    const list = await pb
      .collection('collaborator_lock_history')
      .getList<CollaboratorLockHistoryModel>(1, limit, {
        filter: filter || undefined,
        sort: '-timestamp,-created',
        requestKey: null,
      })
    return list.items
  } catch (err) {
    console.warn('Erro ao buscar histórico de bloqueio de colaboradores:', err)
    return []
  }
}

/**
 * Checa se um e-mail pertence a colaborador bloqueado.
 */
export async function checkEmailIsBlocked(email: string): Promise<{
  isBlocked: boolean
  reason?: string
  blockedAt?: string
  blockedByName?: string
}> {
  const clean = (email || '').trim().toLowerCase()
  if (!clean) return { isBlocked: false }

  try {
    // 1. Verifica na tabela users
    try {
      const user = await pb.collection('users').getFirstListItem(`email = '${clean}'`)
      if (user && (user as any).is_blocked) {
        return {
          isBlocked: true,
          reason: (user as any).block_reason || 'Acesso bloqueado pelo administrador.',
          blockedAt: (user as any).blocked_at,
          blockedByName: (user as any).blocked_by_name,
        }
      }
    } catch {
      /* não achou em users */
    }

    // 2. Verifica na tabela sellers
    try {
      const seller = await pb.collection('sellers').getFirstListItem(`email = '${clean}'`)
      if (seller && (seller as any).is_blocked) {
        return {
          isBlocked: true,
          reason: (seller as any).block_reason || 'Acesso bloqueado pelo administrador.',
          blockedAt: (seller as any).blocked_at,
          blockedByName: (seller as any).blocked_by_name,
        }
      }
    } catch {
      /* não achou em sellers */
    }
  } catch {
    /* ignore */
  }

  return { isBlocked: false }
}
