/**
 * [0.0.1352] Horários de entrega/retirada de mercadoria e de funcionamento
 * lidos do cadastro da empresa (Minha Empresa → company_profile).
 * Fallback: valores-padrão da MRT Busmar quando o campo estiver vazio.
 */
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'

/** Padrão do horário de entrega/retirada de mercadoria (segunda a sexta) */
export const DEFAULT_PICKUP_HOURS = 'SEGUNDA A SEXTA — DAS 08:10 ÀS 11:30 E DAS 12:10 ÀS 17H'

/** Padrão do horário de funcionamento (segunda a sexta) */
export const DEFAULT_OPERATING_HOURS = 'SEGUNDA A SEXTA — DAS 08:00 ÀS 12H E DAS 13H ÀS 17:24'

/** Texto de entrega/retirada do perfil da empresa, com fallback para o padrão. */
export function resolvePickupHoursText(profile?: CompanyProfileModel | null): string {
  const t = String(profile?.pickup_hours || '').trim()
  return t || DEFAULT_PICKUP_HOURS
}

/** Texto de funcionamento do perfil da empresa, com fallback para o padrão. */
export function resolveOperatingHoursText(profile?: CompanyProfileModel | null): string {
  const t = String(profile?.operating_hours || '').trim()
  return t || DEFAULT_OPERATING_HOURS
}

/**
 * Texto de entrega/retirada async (usa o cache de getCompanyProfile).
 * Usado nos builders de mensagem dos envios (PS, OS, material finalizado).
 */
export async function getCompanyPickupHoursTextAsync(): Promise<string> {
  try {
    const p = await getCompanyProfile()
    return resolvePickupHoursText(p)
  } catch {
    return DEFAULT_PICKUP_HOURS
  }
}
