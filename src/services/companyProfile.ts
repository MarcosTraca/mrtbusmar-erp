import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface CompanyProfileModel extends RecordModel {
  trade_name?: string
  legal_name: string
  company_name?: string
  cnpj?: string
  state_registration?: string
  municipal_registration?: string
  nire?: string
  foundation_date?: string
  postal_code?: string
  address?: string
  number?: string
  complement?: string
  neighborhood?: string
  city?: string
  state?: string
  phone?: string
  whatsapp?: string
  email?: string
  website?: string
  logo?: string
  primary_color?: string
  color_source?: string
  /** Horário de funcionamento (texto livre) — bloco opcional do envio da proposta/OS */
  operating_hours?: string
}

let cachedCompanyProfile: CompanyProfileModel | null = null

export async function getCompanyProfile(forceRefresh = false): Promise<CompanyProfileModel | null> {
  if (cachedCompanyProfile && !forceRefresh) {
    return cachedCompanyProfile
  }
  try {
    const list = await pb.collection('company_profile').getList<CompanyProfileModel>(1, 1, {
      sort: '-created',
    })
    cachedCompanyProfile = list.items[0] || null
    return cachedCompanyProfile
  } catch (err) {
    console.error('Erro ao buscar perfil da empresa:', err)
    return cachedCompanyProfile
  }
}

export function clearCompanyProfileCache(): void {
  cachedCompanyProfile = null
}

export async function saveCompanyProfile(
  data: Partial<CompanyProfileModel>,
  logoFile?: File | null,
): Promise<CompanyProfileModel> {
  const existing = await getCompanyProfile()
  let saved: CompanyProfileModel

  if (logoFile) {
    const formData = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        formData.append(k, String(v))
      }
    })
    formData.append('logo', logoFile)

    if (existing) {
      saved = await pb
        .collection('company_profile')
        .update<CompanyProfileModel>(existing.id, formData)
    } else {
      saved = await pb.collection('company_profile').create<CompanyProfileModel>(formData)
    }
  } else if (existing) {
    saved = await pb.collection('company_profile').update<CompanyProfileModel>(existing.id, data)
  } else {
    saved = await pb.collection('company_profile').create<CompanyProfileModel>(data)
  }

  cachedCompanyProfile = saved
  return saved
}

export function getCompanyLogoUrl(profile?: CompanyProfileModel | null): string | null {
  if (!profile || !profile.logo || !profile.id) return null
  const rec = {
    ...profile,
    collectionName: profile.collectionName || 'company_profile',
    collectionId: profile.collectionId || 'pbc_3477691722',
  }
  return pb.files.getURL(rec as any, profile.logo)
}
