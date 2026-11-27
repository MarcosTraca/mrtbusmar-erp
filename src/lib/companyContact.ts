import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { buildWhatsAppHref } from '@/lib/whatsappPhoneLink'

/**
 * [0.0.1009] Dados de contato da EMPRESA sempre do cadastro "Minha Empresa"
 * (coleção company_profile) — nunca número fixo no código (decisão do usuário).
 *
 * O WhatsApp de Atendimento Comercial vem do campo whatsapp do cadastro;
 * phone (fixo) só entra como último recurso se o whatsapp estiver vazio.
 * Retorna { telefone, href }: href null quando não há número válido —
 * a tela exibe o texto sem link (fallback seguro enquanto carrega).
 */

export function getCompanyAtendimentoWhatsApp(profile?: CompanyProfileModel | null): string | null {
  const zap = String(profile?.whatsapp || '').trim()
  if (zap) return zap
  const fixo = String(profile?.phone || '').trim()
  return fixo || null
}

export function getCompanyAtendimentoLink(profile?: CompanyProfileModel | null): {
  telefone: string
  href: string | null
} {
  const telefone = getCompanyAtendimentoWhatsApp(profile) || '—'
  return { telefone, href: buildWhatsAppHref(telefone) }
}

export async function fetchCompanyAtendimentoLink(): Promise<{
  telefone: string
  href: string | null
}> {
  try {
    const profile = await getCompanyProfile()
    return getCompanyAtendimentoLink(profile)
  } catch {
    return { telefone: '—', href: null }
  }
}
