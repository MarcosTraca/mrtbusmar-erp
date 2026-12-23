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
  /** 0.0.1086 — Link de avaliação do Google usado pelo botão "Avalie no Google" da PS/OS pública */
  google_review_url?: string
  /** Horário de entrega/retirada de mercadoria (texto livre) — usado nos envios de PS/OS e material finalizado */
  pickup_hours?: string
  /** 0.0.1395 — Assinatura de e-mail: logo trocável (datas sazonais), QR Code e textos do rodapé */
  sig_logo?: string
  sig_qrcode?: string
  sig_whatsapp_message?: string
  sig_footer_environmental?: string
  /** [0.0.1409] Campo real gravado pela tela Minha Empresa (o alias antigo fica como fallback) */
  sig_footer_confidentiality?: string
  sig_footer_confidential?: string
}

/**
 * [0.0.1409] Torna a URL de arquivo do PocketBase ABSOLUTA no host do BACKEND:
 * pb.files.getURL pode devolver caminho relativo (/api/files/...) quando a
 * baseUrl do cliente é relativa, e o Outlook não carrega imagem relativa em
 * e-mail colado (Ctrl+V). O host correto é o do BACKEND (VITE_POCKETBASE_URL) —
 * o frontend é estático e não serve /api (mesma lição do og:image 0.0.1372).
 */
export function toAbsolutePocketFileUrl(url: string | null): string | null {
  if (!url) return null
  if (/^(https?:)?\/\//i.test(url) || /^(data|blob):/i.test(url)) return url
  let base = ''
  try {
    base = String(import.meta.env.VITE_POCKETBASE_URL || '')
      .trim()
      .replace(/\/+$/, '')
  } catch (_) {
    /* segue p/ fallback */
  }
  if (!base && typeof window !== 'undefined') base = window.location.origin
  if (!base) return url
  return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`
}

/** Link fixo usado como fallback quando o campo da empresa está vazio (0.0.1086) */
export const DEFAULT_GOOGLE_REVIEW_URL = 'https://g.page/r/CRaeEkRcD7nKEAI/review'

/** URL do botão "Avalie no Google": campo da empresa, com fallback para o link padrão (0.0.1086) */
export function getGoogleReviewUrl(profile?: CompanyProfileModel | null): string {
  const url = (profile?.google_review_url || '').trim()
  return url || DEFAULT_GOOGLE_REVIEW_URL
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
  extraFiles?: { sig_logo?: File | null; sig_qrcode?: File | null },
): Promise<CompanyProfileModel> {
  const existing = await getCompanyProfile()
  let saved: CompanyProfileModel

  const hasExtraFiles = Boolean(extraFiles?.sig_logo || extraFiles?.sig_qrcode)

  if (logoFile || hasExtraFiles) {
    const formData = new FormData()
    Object.entries(data).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        formData.append(k, String(v))
      }
    })
    if (logoFile) formData.append('logo', logoFile)
    if (extraFiles?.sig_logo) formData.append('sig_logo', extraFiles.sig_logo)
    if (extraFiles?.sig_qrcode) formData.append('sig_qrcode', extraFiles.sig_qrcode)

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

/**
 * [0.0.1409] URL de arquivo do PocketBase ABSOLUTA no host do BACKEND, montada
 * direto de record id + filename (mesma técnica do og:image 0.0.1372) — não
 * depende da baseUrl do cliente PocketBase, que pode sair relativa ou apontar
 * para o host estático do frontend (onde /api/files NÃO responde).
 */
function pocketFileUrl(
  profile: CompanyProfileModel | null | undefined,
  filename: string | undefined,
): string | null {
  if (!profile || !filename || !profile.id) return null
  return absolutePocketFileUrl(profile.id, filename, profile.collectionId || 'pbc_3477691722')
}

/** URL da logo da assinatura (sig_logo; null quando não configurada — 0.0.1395) */
export function getSignatureLogoUrl(profile?: CompanyProfileModel | null): string | null {
  // [0.0.1409] fallback mantido: sem sig_logo usa a logo normal da empresa
  return pocketFileUrl(profile, profile?.sig_logo) || pocketFileUrl(profile, profile?.logo)
}

/** URL do QR Code da assinatura (sig_qrcode; null quando não configurado — 0.0.1395) */
export function getSignatureQrUrl(profile?: CompanyProfileModel | null): string | null {
  return pocketFileUrl(profile, profile?.sig_qrcode)
}

export function getCompanyLogoUrl(profile?: CompanyProfileModel | null): string | null {
  return pocketFileUrl(profile, profile?.logo)
}

/** [0.0.1409] URL absoluta no host do BACKEND a partir do record+filename do PocketBase */
export function absolutePocketFileUrl(
  recordId: string,
  filename: string,
  collectionId = 'pbc_3477691722',
): string {
  const base = (String(import.meta.env.VITE_POCKETBASE_URL || '').trim() || '').replace(/\/+$/, '')
  const origin =
    base ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'https://mrt-busmar-app-344b9.shrd03-1.internal.goskip.dev')
  return `${origin}/api/files/${collectionId}/${recordId}/${filename}`
}
