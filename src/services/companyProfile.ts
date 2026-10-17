import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

export interface CompanyProfileModel extends RecordModel {
  trade_name?: string
  legal_name: string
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
}

export async function getCompanyProfile(): Promise<CompanyProfileModel | null> {
  try {
    const list = await pb.collection('company_profile').getList<CompanyProfileModel>(1, 1, {
      sort: '-created',
    })
    return list.items[0] || null
  } catch (err) {
    console.error('Erro ao buscar perfil da empresa:', err)
    return null
  }
}

export async function saveCompanyProfile(
  data: Partial<CompanyProfileModel>,
  logoFile?: File | null,
): Promise<CompanyProfileModel> {
  const existing = await getCompanyProfile()

  if (logoFile) {
    const formData = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        formData.append(k, String(v))
      }
    })
    formData.append('logo', logoFile)

    if (existing) {
      return await pb
        .collection('company_profile')
        .update<CompanyProfileModel>(existing.id, formData)
    } else {
      return await pb.collection('company_profile').create<CompanyProfileModel>(formData)
    }
  }

  if (existing) {
    return await pb.collection('company_profile').update<CompanyProfileModel>(existing.id, data)
  } else {
    return await pb.collection('company_profile').create<CompanyProfileModel>(data)
  }
}

export function getCompanyLogoUrl(profile?: CompanyProfileModel | null): string | null {
  if (!profile || !profile.logo || !profile.id) return null
  return pb.files.getURL(profile, profile.logo)
}
