/**
 * [0.0.881] Dados de empresa para o cabeçalho de continuação da impressão/PDF
 * da OS — mesma fonte (company_profile) e mesmo formato da folha 1
 * (OrderPrintView.formatCompanyAddress).
 */
import type { CompanyProfileModel } from '@/services/companyProfile'

export function formatCompanyAddressForPrint(profile?: CompanyProfileModel | null): string {
  if (!profile) return ''
  const parts: string[] = []

  let street = profile.address?.trim() || ''
  if (profile.number?.trim()) {
    street = street ? `${street}, ${profile.number.trim()}` : profile.number.trim()
  }
  if (profile.complement?.trim()) {
    street = street ? `${street} - ${profile.complement.trim()}` : profile.complement.trim()
  }
  if (street) parts.push(street)

  if (profile.neighborhood?.trim()) {
    parts.push(profile.neighborhood.trim())
  }

  const cityState = [profile.city?.trim(), profile.state?.trim()].filter(Boolean).join(' - ')
  if (cityState) parts.push(cityState)

  if (profile.postal_code?.trim()) {
    parts.push(`CEP ${profile.postal_code.trim()}`)
  }

  return parts.join(' · ')
}
