/**
 * Controle de tentativas de login por e-mail e geração de links de recuperação
 *
 * NOTA DE ARQUITETURA:
 * O rastreamento de tentativas de login é realizado por e-mail normalizado
 * e persistido em localStorage do dispositivo. Trata-se de uma proteção de UX
 * para orientar o colaborador após erros recorrentes e conduzi-lo ao fluxo
 * de recuperação de senha por e-mail ou WhatsApp, não de um rate-limiting
 * definitivo de segurança de servidor.
 */

import pb from '@/lib/pocketbase/client'
import { cleanDigits } from '@/services/externalLookup'

const STORAGE_KEY_PREFIX = 'mrt_login_attempts_'
export const MAX_ALLOWED_ATTEMPTS = 5
export const WARNING_ATTEMPT_THRESHOLD = 3

export interface LoginAttemptsState {
  email: string
  attempts: number
  isLocked: boolean
  remainingAttempts: number
  lastAttemptAt?: string
  isAdmin?: boolean
  adminResetEmailSent?: boolean
  serverMessage?: string
}

/**
 * Normaliza o e-mail para chave uniforme
 */
export function normalizeEmail(email: string): string {
  return (email || '').trim().toLowerCase()
}

function getStorageKey(email: string): string {
  return `${STORAGE_KEY_PREFIX}${encodeURIComponent(normalizeEmail(email))}`
}

/**
 * Consulta o estado atual de tentativas para o e-mail informado
 */
export function getLoginAttempts(email: string): LoginAttemptsState {
  const cleanEmail = normalizeEmail(email)
  if (!cleanEmail) {
    return {
      email: '',
      attempts: 0,
      isLocked: false,
      remainingAttempts: MAX_ALLOWED_ATTEMPTS,
    }
  }

  try {
    const raw = localStorage.getItem(getStorageKey(cleanEmail))
    if (!raw) {
      return {
        email: cleanEmail,
        attempts: 0,
        isLocked: false,
        remainingAttempts: MAX_ALLOWED_ATTEMPTS,
      }
    }

    const parsed = JSON.parse(raw)
    const count = Number(parsed?.attempts) || 0
    const isLocked = count >= MAX_ALLOWED_ATTEMPTS
    const remaining = Math.max(0, MAX_ALLOWED_ATTEMPTS - count)

    return {
      email: cleanEmail,
      attempts: count,
      isLocked,
      remainingAttempts: remaining,
      lastAttemptAt: parsed?.lastAttemptAt,
    }
  } catch (err) {
    console.warn('Erro ao ler tentativas de login do localStorage:', err)
    return {
      email: cleanEmail,
      attempts: 0,
      isLocked: false,
      remainingAttempts: MAX_ALLOWED_ATTEMPTS,
    }
  }
}

/**
 * Registra uma tentativa de login falha e retorna o estado atualizado
 * Notifica também o backend para contagem de servidor e envio automático
 * de e-mail de redefinição após 5 erros de administrador.
 */
export async function recordFailedLoginAttempt(email: string): Promise<LoginAttemptsState> {
  const cleanEmail = normalizeEmail(email)
  if (!cleanEmail) {
    return {
      email: '',
      attempts: 1,
      isLocked: false,
      remainingAttempts: MAX_ALLOWED_ATTEMPTS - 1,
    }
  }

  const current = getLoginAttempts(cleanEmail)
  const newAttempts = current.attempts + 1
  const isLocked = newAttempts >= MAX_ALLOWED_ATTEMPTS
  const remaining = Math.max(0, MAX_ALLOWED_ATTEMPTS - newAttempts)

  let isAdmin = false
  let adminResetEmailSent = false
  let serverMessage = ''

  // Notifica o endpoint server-side
  try {
    const res = await pb.send<{
      success: boolean
      isAdmin?: boolean
      attempts?: number
      resetEmailSent?: boolean
      message?: string
    }>('/backend/v1/mrt/admin-failed-attempt', {
      method: 'POST',
      body: { email: cleanEmail },
      requestKey: null,
    })
    if (res?.isAdmin) {
      isAdmin = true
    }
    if (res?.resetEmailSent) {
      adminResetEmailSent = true
    }
    if (res?.message) {
      serverMessage = res.message
    }
  } catch (serverErr) {
    console.warn('Aviso ao registrar tentativa falha no servidor:', serverErr)
  }

  const newState: LoginAttemptsState = {
    email: cleanEmail,
    attempts: newAttempts,
    isLocked,
    remainingAttempts: remaining,
    lastAttemptAt: new Date().toISOString(),
    isAdmin,
    adminResetEmailSent,
    serverMessage,
  }

  try {
    localStorage.setItem(getStorageKey(cleanEmail), JSON.stringify(newState))
  } catch (err) {
    console.warn('Erro ao salvar tentativa de login no localStorage:', err)
  }

  return newState
}

/**
 * Zera o contador de tentativas quando o login for bem-sucedido
 * (tanto no localStorage quanto no servidor via backend hook)
 */
export function resetLoginAttempts(email: string): void {
  const cleanEmail = normalizeEmail(email)
  if (!cleanEmail) return
  try {
    localStorage.removeItem(getStorageKey(cleanEmail))
  } catch (err) {
    console.warn('Erro ao limpar tentativas de login do localStorage:', err)
  }

  // Notifica o backend para zerar contagem do servidor
  try {
    pb.send('/backend/v1/mrt/admin-reset-attempts', {
      method: 'POST',
      body: { email: cleanEmail },
      requestKey: null,
    }).catch(() => {})
  } catch {
    /* intentionally ignored */
  }
}

/**
 * Formata número para wa.me com DDI do Brasil (55) caso não possua
 */
export function formatWhatsAppNumberForLink(phoneOrWa: string): string | null {
  const digits = cleanDigits(phoneOrWa)
  if (!digits) return null
  if (digits.length <= 11) {
    return `55${digits}`
  }
  return digits
}

/**
 * Busca dados do colaborador vinculado pelo e-mail
 */
export async function findCollaboratorByEmail(email: string): Promise<{
  id?: string
  name?: string
  phone?: string
  whatsapp?: string
  email: string
  role?: string
  department?: string
} | null> {
  const cleanEmail = normalizeEmail(email)
  if (!cleanEmail) return null

  try {
    const list = await pb.collection('sellers').getList(1, 1, {
      filter: `email ~ '${cleanEmail}'`,
      requestKey: null,
    })
    if (list.items.length > 0) {
      const col = list.items[0]
      return {
        id: col.id,
        name: col.name,
        phone: col.phone,
        whatsapp: col.whatsapp,
        email: col.email || cleanEmail,
        role: (col as any).role,
        department: (col as any).department,
      }
    }
  } catch (err) {
    console.warn('Colaborador não localizado por e-mail:', err)
  }

  return null
}

/**
 * Monta mensagem padronizada para redefinição/recuperação de senha via WhatsApp (wa.me)
 */
export function buildPasswordResetWhatsAppUrl(params: {
  phoneOrWa?: string
  name?: string
  email: string
  source?: 'login_blocked' | 'forgot_password' | 'admin_collaborator'
}): {
  url: string | null
  phoneFormatted: string | null
  messageBody: string
} {
  const { phoneOrWa, name, email, source = 'login_blocked' } = params
  const cleanEmail = normalizeEmail(email)

  let text = ''
  if (source === 'admin_collaborator') {
    text = `*MRT Busmar - Redefinição de Senha*\n\n`
    text += `Olá, *${name || 'Colaborador'}*!\n`
    text += `O administrador gerou orientações para redefinição da sua senha de acesso ao sistema MRT Busmar.\n\n`
    text += `📧 *E-mail de acesso:* ${cleanEmail}\n`
    text += `Caso precise de suporte imediato ou de uma nova senha temporária, responda a esta mensagem.`
  } else if (source === 'login_blocked') {
    text = `*MRT Busmar - Solicitação de Recuperação de Senha*\n\n`
    text += `Olá! O acesso ao MRT Busmar para a conta *${cleanEmail}* atingiu o limite de tentativas de login sem sucesso.\n\n`
    if (name) {
      text += `👤 *Colaborador:* ${name}\n`
    }
    text += `🔐 *Ação necessária:* Solicitação de recuperação/desbloqueio de senha com o suporte ou gestor.\n`
    text += `Por favor, oriente sobre a redefinição de acesso.`
  } else {
    text = `*MRT Busmar - Recuperação de Senha*\n\n`
    text += `Olá! Solicito orientações para redefinir a senha da conta *${cleanEmail}* no sistema MRT Busmar.\n`
    if (name) {
      text += `👤 *Colaborador:* ${name}\n`
    }
  }

  const phoneLink = phoneOrWa ? formatWhatsAppNumberForLink(phoneOrWa) : null
  const url = phoneLink
    ? `https://wa.me/${phoneLink}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`

  return {
    url,
    phoneFormatted: phoneLink,
    messageBody: text,
  }
}
