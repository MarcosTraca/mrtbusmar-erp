/**
 * Horários para o envio de proposta/OS (SendRecipientModal):
 * - HORÁRIO DE FUNCIONAMENTO: texto opcional do cadastro da empresa (company_profile).
 *   Se não houver horário cadastrado, o bloco fica desabilitado/omitido.
 *
 * [0.0.1356] As janelas calculadas a partir do turno do colaborador (computePickupWindows)
 * foram APOSENTADAS: o horário de entrega/retirada dos envios agora sai exclusivamente
 * do campo pickup_hours de Minha Empresa (src/lib/companyPickupHours.ts).
 */

export interface CompanyOperatingHours {
  text: string
}

/**
 * Horário de funcionamento cadastrado na empresa (company_profile).
 * Campo opcional `operating_hours` (texto livre). Sem cadastro, retorna null.
 */
export function extractCompanyOperatingHours(profile: unknown): CompanyOperatingHours | null {
  const p = profile as Record<string, unknown> | null | undefined
  const raw = String(p?.operating_hours ?? p?.business_hours ?? '').trim()
  if (!raw) return null
  return { text: raw }
}
