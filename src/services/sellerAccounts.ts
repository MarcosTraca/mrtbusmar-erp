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
  can_reset_password?: boolean
  hasPin?: boolean
  pontoPorPin?: boolean
}

export interface GenerateResetLinkResult {
  success: boolean
  resetToken: string
  resetUrl: string
  fullUrl: string
  email: string
  message: string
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
    unidade: userUnidade || (seller.unidade as any) || 'MATRIZ',
    can_reset_password: Boolean((seller as any).can_reset_password),
    hasPin: Boolean((seller as any).pin_ponto),
    pontoPorPin: Boolean((seller as any).ponto_por_pin),
  }
}

/**
 * Define ou atualiza o PIN DO PONTO do colaborador (4 a 6 dígitos)
 */
export async function setCollaboratorPin(params: {
  sellerId: string
  pin?: string
  pontoPorPin?: boolean
  unidade?: 'MATRIZ' | 'FILIAL'
}): Promise<{ success: boolean; hasPin: boolean; message: string }> {
  const token = pb.authStore.token
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers['Authorization'] = token
  }

  const endpointUrl = `${pb.baseUrl}/backend/v1/mrt/set-collaborator-pin`
  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  })

  let data: any = null
  try {
    data = await response.json()
  } catch (_) {
    data = null
  }

  if (!response.ok) {
    const backendMessage =
      (data && (data.message || data.error)) ||
      `ERRO AO PROCESSAR DEFINIÇÃO DO PIN (STATUS ${response.status})`
    throw new Error(String(backendMessage).toUpperCase())
  }

  return {
    success: true,
    hasPin: Boolean(data?.hasPin),
    message: (data?.message || 'PIN DO PONTO DEFINIDO COM SUCESSO!').toUpperCase(),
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
    throw new Error('E-MAIL DO COLABORADOR É OBRIGATÓRIO PARA CADASTRAR O LOGIN.')
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error(
      'A SENHA DEVE CONTER NO MÍNIMO 6 DÍGITOS, PODENDO COMBINAR MAIÚSCULAS, MINÚSCULAS, NÚMEROS E CARACTERES ESPECIAIS.',
    )
  }

  const token = pb.authStore.token
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers['Authorization'] = token
  }

  const endpointUrl = `${pb.baseUrl}/backend/v1/mrt/set-collaborator-password`

  let response: Response
  try {
    response = await fetch(endpointUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sellerId,
        email: cleanEmail,
        name,
        newPassword,
        unidade,
      }),
    })
  } catch (networkErr: any) {
    console.error('Erro de rede ao chamar endpoint de senha:', networkErr)
    throw new Error('FALHA DE COMUNICAÇÃO COM O SERVIDOR. TENTE NOVAMENTE.')
  }

  let data: any = null
  try {
    data = await response.json()
  } catch (_) {
    data = null
  }

  if (!response.ok) {
    const backendMessage =
      (data && (data.message || data.error)) ||
      `ERRO AO PROCESSAR DEFINIÇÃO DE SENHA (STATUS ${response.status})`
    throw new Error(String(backendMessage).toUpperCase())
  }

  return {
    success: true,
    userId: data?.userId || '',
    message: (data?.message || 'SENHA DEFINIDA COM SUCESSO!').toUpperCase(),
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
    throw new Error('E-MAIL INVÁLIDO PARA SOLICITAÇÃO DE RECUPERAÇÃO.')
  }

  try {
    await pb.collection('users').requestPasswordReset(cleanEmail)
    return {
      success: true,
      message: 'SE O E-MAIL ESTIVER CADASTRADO, VOCÊ RECEBERÁ AS INSTRUÇÕES DE REDEFINIÇÃO.',
    }
  } catch (err: any) {
    console.error('Erro ao solicitar recuperação por e-mail:', err)
    throw new Error(
      (
        err?.message ||
        'NÃO FOI POSSÍVEL ENVIAR O E-MAIL DE RECUPERAÇÃO. VERIFIQUE SE O SERVIÇO DE E-MAIL ESTÁ ATIVO.'
      ).toUpperCase(),
    )
  }
}

/**
 * Gera um link seguro de redefinição de senha para envio por WhatsApp ou E-mail
 * via endpoint /backend/v1/mrt/generate-reset-link
 */
export async function generateCollaboratorResetLink(params: {
  sellerId?: string
  email: string
}): Promise<GenerateResetLinkResult> {
  const cleanEmail = params.email.trim().toLowerCase()
  if (!cleanEmail) {
    throw new Error('E-MAIL DO COLABORADOR É OBRIGATÓRIO PARA GERAR O LINK DE REDEFINIÇÃO.')
  }

  const token = pb.authStore.token
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (token) {
    headers['Authorization'] = token
  }

  const endpointUrl = `${pb.baseUrl}/backend/v1/mrt/generate-reset-link`

  let response: Response
  try {
    response = await fetch(endpointUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sellerId: params.sellerId,
        email: cleanEmail,
      }),
    })
  } catch (networkErr: any) {
    console.error('Erro de rede ao gerar link de redefinição:', networkErr)
    throw new Error('FALHA DE COMUNICAÇÃO COM O SERVIDOR. TENTE NOVAMENTE.')
  }

  let data: any = null
  try {
    data = await response.json()
  } catch (_) {
    data = null
  }

  if (!response.ok) {
    const backendMessage =
      (data && (data.message || data.error)) ||
      `ERRO AO GERAR LINK DE REDEFINIÇÃO (STATUS ${response.status})`
    throw new Error(String(backendMessage).toUpperCase())
  }

  const resetPath =
    data?.resetUrl || `/reset-password?token=${encodeURIComponent(data?.resetToken || '')}`
  const fullUrl = `${window.location.origin}${resetPath}`

  return {
    success: true,
    resetToken: data?.resetToken || '',
    resetUrl: resetPath,
    fullUrl,
    email: cleanEmail,
    message: (data?.message || 'LINK DE REDEFINIÇÃO GERADO COM SUCESSO!').toUpperCase(),
  }
}
