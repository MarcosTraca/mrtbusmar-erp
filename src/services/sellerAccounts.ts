import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { SellerModel } from './sellers'

export interface SellerAccountModel extends RecordModel {
  seller: string
  user: string
  email: string
  last_password_reset?: string
  reset_by_admin?: boolean
  expand?: {
    seller?: SellerModel
    user?: RecordModel
  }
}

export interface SetCollaboratorPasswordInput {
  sellerId: string
  email: string
  name: string
  newPassword: string
  unidade?: 'MATRIZ' | 'FILIAL'
}

export interface CollaboratorAuthInfo {
  sellerId: string
  email: string
  userId?: string
  hasUserAccount: boolean
  lastPasswordReset?: string
  whatsapp?: string
  phone?: string
  name?: string
  unidade?: 'MATRIZ' | 'FILIAL'
}

/**
 * Gera uma senha aleatória segura de fácil leitura (ex: MRT!9284)
 */
export function generateRandomPassword(length = 8): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const symbols = '!@#$%'

  let pwd = 'MRT'
  pwd += symbols.charAt(Math.floor(Math.random() * symbols.length))
  for (let i = 0; i < 4; i++) {
    pwd += digits.charAt(Math.floor(Math.random() * digits.length))
  }
  while (pwd.length < length) {
    pwd += letters.charAt(Math.floor(Math.random() * letters.length))
  }
  return pwd
}

/**
 * Consulta a existência de conta de usuário vinculada ao e-mail ou ao colaborador
 */
export async function getCollaboratorAuthInfo(seller: SellerModel): Promise<CollaboratorAuthInfo> {
  const email = (seller.email || '').trim().toLowerCase()
  if (!email) {
    return {
      sellerId: seller.id,
      email: '',
      hasUserAccount: false,
    }
  }

  // 1. Tenta buscar usuário por email
  let userId: string | undefined = undefined
  let userUnidade: 'MATRIZ' | 'FILIAL' | undefined = undefined
  try {
    const user = await pb.collection('users').getFirstListItem(`email = '${email}'`)
    if (user) {
      userId = user.id
      userUnidade = (user as any).unidade || 'MATRIZ'
    }
  } catch (_) {
    // Usuário não existe ainda
  }

  // 2. Busca histórico em seller_accounts
  let lastPasswordReset: string | undefined = undefined
  try {
    const acc = await pb
      .collection('seller_accounts')
      .getFirstListItem(`seller = '${seller.id}' || email = '${email}'`)
    if (acc) {
      lastPasswordReset = acc.last_password_reset || acc.updated || acc.created
      if (!userId && acc.user) {
        userId = acc.user
      }
    }
  } catch (_) {
    // registro ainda não existe
  }

  return {
    sellerId: seller.id,
    email,
    userId,
    hasUserAccount: Boolean(userId),
    lastPasswordReset,
    whatsapp: seller.whatsapp,
    phone: seller.phone,
    name: seller.name,
    unidade: userUnidade || 'MATRIZ',
  }
}

/**
 * Define ou altera a senha de um colaborador pelo administrador:
 * - Se o usuário da coleção `users` não existir, cria a conta com email, senha e nome.
 * - Se já existir, atualiza a senha.
 * - Registra em `seller_accounts` e atualiza a flag `has_login` do colaborador.
 */
export async function setCollaboratorPassword(
  input: SetCollaboratorPasswordInput,
): Promise<{ success: boolean; userId: string; message: string }> {
  const { sellerId, email, name, newPassword, unidade = 'MATRIZ' } = input
  const cleanEmail = email.trim().toLowerCase()

  if (!cleanEmail) {
    throw new Error('E-mail do colaborador é obrigatório para cadastrar o login.')
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('A senha deve ter no mínimo 6 caracteres.')
  }

  let userRecord: RecordModel | null = null

  // 1. Verifica se o usuário já existe
  try {
    userRecord = await pb.collection('users').getFirstListItem(`email = '${cleanEmail}'`)
  } catch (_) {
    userRecord = null
  }

  const nowIso = new Date().toISOString()

  if (userRecord) {
    // Atualiza a senha do usuário existente
    try {
      const updateData: any = {
        password: newPassword,
        passwordConfirm: newPassword,
        name: name || userRecord.name || cleanEmail.split('@')[0],
      }
      if (unidade) {
        updateData.unidade = unidade
      }
      await pb.collection('users').update(userRecord.id, updateData)
    } catch (err: any) {
      console.error('Erro ao atualizar senha de usuário:', err)
      throw new Error(err?.message || 'Falha ao atualizar a senha do colaborador.')
    }
  } else {
    // Cria novo usuário de autenticação
    try {
      userRecord = await pb.collection('users').create({
        email: cleanEmail,
        password: newPassword,
        passwordConfirm: newPassword,
        name: name || cleanEmail.split('@')[0],
        emailVisibility: false,
        verified: true,
        unidade: unidade || 'MATRIZ',
      })
    } catch (err: any) {
      console.error('Erro ao criar usuário para colaborador:', err)
      throw new Error(err?.message || 'Falha ao criar credencial de acesso do colaborador.')
    }
  }

  // 2. Registra / Atualiza vínculo na coleção seller_accounts
  try {
    let existingAcc: RecordModel | null = null
    try {
      existingAcc = await pb
        .collection('seller_accounts')
        .getFirstListItem(`seller = '${sellerId}' || user = '${userRecord.id}'`)
    } catch (_) {
      existingAcc = null
    }

    if (existingAcc) {
      await pb.collection('seller_accounts').update(existingAcc.id, {
        seller: sellerId,
        user: userRecord.id,
        email: cleanEmail,
        last_password_reset: nowIso,
        reset_by_admin: true,
      })
    } else {
      await pb.collection('seller_accounts').create({
        seller: sellerId,
        user: userRecord.id,
        email: cleanEmail,
        last_password_reset: nowIso,
        reset_by_admin: true,
      })
    }
  } catch (err) {
    console.warn('Aviso ao sincronizar seller_accounts (não crítico):', err)
  }

  // 3. Atualiza dados na coleção sellers (has_login e user_account)
  try {
    await pb.collection('sellers').update(sellerId, {
      user_account: userRecord.id,
      has_login: true,
    })
  } catch (err) {
    console.warn('Aviso ao marcar has_login em sellers:', err)
  }

  return {
    success: true,
    userId: userRecord.id,
    message: 'Senha definida com sucesso!',
  }
}

/**
 * Dispara envio de e-mail de recuperação de senha pelo PocketBase (se configurado)
 */
/**
 * Atualiza apenas a unidade de um usuário vinculado ao colaborador/e-mail
 */
export async function updateCollaboratorUserUnidade(
  userIdOrEmail: string,
  unidade: 'MATRIZ' | 'FILIAL',
): Promise<void> {
  const clean = userIdOrEmail.trim().toLowerCase()
  let userRecord: RecordModel | null = null
  try {
    userRecord = await pb.collection('users').getOne(userIdOrEmail)
  } catch {
    try {
      userRecord = await pb.collection('users').getFirstListItem(`email = '${clean}'`)
    } catch {
      userRecord = null
    }
  }
  if (userRecord) {
    await pb.collection('users').update(userRecord.id, { unidade })
  }
}

export async function sendCollaboratorPasswordResetEmail(
  email: string,
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email.trim().toLowerCase()
  if (!cleanEmail) {
    throw new Error('E-mail inválido para solicitação de recuperação.')
  }

  try {
    await pb.collection('users').requestPasswordReset(cleanEmail)
    return {
      success: true,
      message: `E-mail de recuperação de senha enviado para ${cleanEmail}.`,
    }
  } catch (err: any) {
    console.error('Erro ao solicitar recuperação por e-mail:', err)
    throw new Error(
      err?.message ||
        'Não foi possível enviar o e-mail de recuperação. O serviço de e-mail pode estar desativado.',
    )
  }
}
