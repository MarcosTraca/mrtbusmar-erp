import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface SystemLockModel extends RecordModel {
  locked: boolean
  locked_at?: string
  locked_by_name?: string
  locked_by_email?: string
  unlocked_at?: string
  unlocked_by_name?: string
  unlocked_by_email?: string
  reason?: string
}

export interface SystemLockHistoryModel extends RecordModel {
  action: 'lock' | 'unlock'
  performed_by_name: string
  performed_by_email?: string
  reason?: string
  timestamp: string
}

/**
 * Retorna o registro de configuração do bloqueio total do sistema.
 * Se não existir nenhum registro na collection, cria o registro inicial padrão destravado.
 */
export async function getSystemLockState(): Promise<SystemLockModel> {
  try {
    const list = await pb.collection('system_lock').getList<SystemLockModel>(1, 1, {
      sort: '-created',
      requestKey: null,
    })
    if (list.items.length > 0) {
      return list.items[0]
    }
  } catch (err) {
    console.warn('Erro ao consultar system_lock:', err)
  }

  // Tenta criar o registro padrão se não existir nenhum
  try {
    const created = await pb.collection('system_lock').create<SystemLockModel>({
      locked: false,
      reason: 'Operação normal do sistema',
    })
    return created
  } catch {
    // Fallback de memória seguro caso criação inicial falhe
    return {
      id: 'default',
      collectionId: '',
      collectionName: 'system_lock',
      created: new Date().toISOString(),
      updated: new Date().toISOString(),
      locked: false,
    } as SystemLockModel
  }
}

/**
 * Valida a senha de um administrador autenticando temporariamente no PocketBase
 * sem deslogar o usuário atual (restaura o token original do authStore).
 */
export async function verifyAdminPassword(
  email: string,
  password: string,
): Promise<{ valid: boolean; error?: string; adminName?: string }> {
  const cleanEmail = (email || '').trim().toLowerCase()
  if (!cleanEmail) {
    return { valid: false, error: 'E-mail do administrador não informado.' }
  }
  if (!password) {
    return { valid: false, error: 'Digite a senha do administrador.' }
  }

  // Salva credencial atual do authStore para restauração
  const originalToken = pb.authStore.token
  const originalModel = pb.authStore.record

  try {
    const authData = await pb.collection('users').authWithPassword(cleanEmail, password)
    const authedRecord = authData.record

    // Verifica se este usuário tem perfil de admin
    const authedEmail = (authedRecord.email || '').trim().toLowerCase()
    const isAdmin =
      authedEmail === 'marcostraca@icloud.com' ||
      authedEmail === 'marcos@mrtbusmar.com.br' ||
      authedEmail.includes('admin') ||
      (authedRecord as any).role === 'admin' ||
      (authedRecord as any).is_admin === true

    if (!isAdmin) {
      return {
        valid: false,
        error:
          'Esta conta não possui privilégios de administrador para bloquear/destravar o sistema.',
      }
    }

    const adminName =
      (authedRecord as any).name ||
      (authedEmail === 'marcostraca@icloud.com' ? 'Marcos Traça' : authedEmail)

    return { valid: true, adminName }
  } catch (err: any) {
    return {
      valid: false,
      error:
        err?.message ||
        'Senha incorreta ou credenciais inválidas. Verifique sua senha de administrador.',
    }
  } finally {
    // Restaura a sessão original se ela existia
    if (originalToken && originalModel) {
      pb.authStore.save(originalToken, originalModel)
    }
  }
}

/**
 * Ativa o Bloqueio Total do Sistema.
 * Atualiza o status em system_lock e grava uma entrada no histórico.
 */
export async function lockSystem(params: {
  adminEmail: string
  adminName: string
  reason?: string
}): Promise<SystemLockModel> {
  const current = await getSystemLockState()
  const now = new Date().toISOString()
  const reason = params.reason?.trim() || 'Bloqueio de emergência efetuado pelo administrador.'

  const payload: Partial<SystemLockModel> = {
    locked: true,
    locked_at: now,
    locked_by_name: params.adminName,
    locked_by_email: params.adminEmail,
    reason,
  }

  let updated: SystemLockModel
  if (current && current.id && current.id !== 'default') {
    updated = await pb.collection('system_lock').update<SystemLockModel>(current.id, payload)
  } else {
    updated = await pb.collection('system_lock').create<SystemLockModel>(payload)
  }

  // Registra no histórico de auditoria
  try {
    await pb.collection('system_lock_history').create<SystemLockHistoryModel>({
      action: 'lock',
      performed_by_name: params.adminName,
      performed_by_email: params.adminEmail,
      reason,
      timestamp: now,
    })
  } catch (histErr) {
    console.warn('Erro ao registrar histórico de bloqueio:', histErr)
  }

  return updated
}

/**
 * Desbloqueia o Sistema liberando o acesso total.
 */
export async function unlockSystem(params: {
  adminEmail: string
  adminName: string
  reason?: string
}): Promise<SystemLockModel> {
  const current = await getSystemLockState()
  const now = new Date().toISOString()
  const reason = params.reason?.trim() || 'Desbloqueio efetuado pelo administrador.'

  const payload: Partial<SystemLockModel> = {
    locked: false,
    unlocked_at: now,
    unlocked_by_name: params.adminName,
    unlocked_by_email: params.adminEmail,
    reason,
  }

  let updated: SystemLockModel
  if (current && current.id && current.id !== 'default') {
    updated = await pb.collection('system_lock').update<SystemLockModel>(current.id, payload)
  } else {
    updated = await pb.collection('system_lock').create<SystemLockModel>(payload)
  }

  // Registra no histórico de auditoria
  try {
    await pb.collection('system_lock_history').create<SystemLockHistoryModel>({
      action: 'unlock',
      performed_by_name: params.adminName,
      performed_by_email: params.adminEmail,
      reason,
      timestamp: now,
    })
  } catch (histErr) {
    console.warn('Erro ao registrar histórico de desbloqueio:', histErr)
  }

  return updated
}

/**
 * Busca o histórico de auditoria dos últimos bloqueios e desbloqueios.
 */
export async function getSystemLockHistory(limit = 20): Promise<SystemLockHistoryModel[]> {
  try {
    const list = await pb
      .collection('system_lock_history')
      .getList<SystemLockHistoryModel>(1, limit, {
        sort: '-timestamp,-created',
        requestKey: null,
      })
    return list.items
  } catch (err) {
    console.warn('Erro ao consultar system_lock_history:', err)
    return []
  }
}
