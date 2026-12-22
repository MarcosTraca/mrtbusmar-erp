import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import {
  getCompanyProfile,
  getCompanyLogoUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'

/**
 * ASSINATURA DE E-MAIL (0.0.1393)
 *
 * Fonte única da assinatura usada nos envios de e-mail do sistema
 * (proposta de serviço e ordem de serviço) e da mensagem padrão
 * acrescida ao envio da proposta pelo WhatsApp.
 *
 * Layout segue o print de referência do usuário:
 *   [LOGO trocável] | Bloco do colaborador | QR Code do WhatsApp (opcional)
 *   ------------------------------------------------------------------
 *   Rodapé: aviso ambiental + aviso de confidencialidade (editáveis).
 *
 * Dados do colaborador (nome, departamento, ramal, celular) vêm do registro
 * `sellers` do usuário logado; endereço/CEP/telefones/site vêm de Minha Empresa.
 */

export interface EmailSignatureDefaults {
  footer_environmental: string
  footer_confidential: string
  whatsapp_message: string
  qr_caption: string
}

export const EMAIL_SIGNATURE_DEFAULTS: EmailSignatureDefaults = {
  footer_environmental:
    'Antes de imprimir pense no seu compromisso com o meio ambiente. Esta mensagem pode conter informação confidencial e/ou privilegiada. ' +
    'Se você não for o destinatário, não está autorizada pelo remetente e, portanto, não deverá, em nenhuma hipótese, usar, copiar ou divulgar ' +
    'as informações nela contidas ou tomar qualquer ação baseada nessas informações. Se você recebeu esta mensagem por engano, por favor, ' +
    'avise imediatamente o remetente, respondendo o e-mail, e em seguida apague-o.',
  footer_confidential:
    'Esclarecemos que a leitura, exame, retransmissão, divulgação, distribuição, cópia ou outro uso desta mensagem por pessoas ou entidades ' +
    'que não sejam o destinatário, constitui obtenção de informação por meio ilícito e configura crime previsto na legislação brasileira.',
  whatsapp_message: 'Qualquer dúvida, estamos à disposição. Atenciosamente,',
  qr_caption: 'Click no código ou escaneie para iniciar uma conversa pelo Whats App.',
}

export interface EmailSignatureCompanyData {
  logoUrl: string | null
  qrUrl: string | null
  phonesLine: string
  email: string
  website: string
  addressLines: string[]
  footerEnvironmental: string
  footerConfidential: string
}

export interface EmailSignatureCollaboratorData {
  name: string
  department: string
  ramal: string
  cell: string
  email: string
}

function fileUrl(
  profile: CompanyProfileModel | null | undefined,
  fieldName: string | undefined,
): string | null {
  if (!profile || !fieldName || !profile.id) return null
  const rec = {
    ...profile,
    collectionName: profile.collectionName || 'company_profile',
    collectionId: profile.collectionId || 'pbc_3477691722',
  }
  return pb.files.getURL(rec as RecordModel, fieldName)
}

function compactPhone(value?: string | null): string {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''
  // (0XX) 0000-0000 fixo; (0XX) 00000-0000 celular
  const local = digits.length > 10 ? digits.slice(-11) : digits.slice(-10)
  const ddd = local.slice(0, 2)
  const rest = local.slice(2)
  const isCell = local.length === 11
  return rest
    ? `0${ddd} ${isCell ? rest.replace(/(\d{5})(\d{4})/, '$1 $2') : rest.replace(/(\d{4})(\d{4})/, '$1 $2')}`
    : ''
}

/** Dados da empresa para a assinatura (aceita perfil já carregado para evitar refetch) */
export function buildSignatureCompanyData(
  profile: CompanyProfileModel | null | undefined,
): EmailSignatureCompanyData {
  const fixedPhones = [compactPhone(profile?.phone), compactPhone(profile?.whatsapp)].filter(
    Boolean,
  )
  const phonesLine = fixedPhones.length > 0 ? `Tels: ${fixedPhones.join(' / ')}` : ''

  const addressParts: string[] = []
  const street = [profile?.address, profile?.number].filter((p) => (p || '').trim()).join(', N° ')
  if (street.trim()) addressParts.push(street)
  if ((profile?.neighborhood || '').trim()) addressParts.push(String(profile?.neighborhood).trim())
  if ((profile?.city || '').trim() && (profile?.state || '').trim()) {
    addressParts.push(`${profile?.city.trim()} - ${profile?.state.trim()}`)
  } else if ((profile?.city || '').trim()) {
    addressParts.push(String(profile?.city).trim())
  }

  return {
    logoUrl: getCompanyLogoUrl(profile ?? null),
    qrUrl: fileUrl(profile, profile?.email_signature_qr),
    phonesLine,
    email: (profile?.email || '').trim(),
    website: (profile?.website || '').trim(),
    addressLines: addressParts,
    footerEnvironmental:
      (profile?.email_signature_footer_environmental || '').trim() ||
      EMAIL_SIGNATURE_DEFAULTS.footer_environmental,
    footerConfidential:
      (profile?.email_signature_footer_confidential || '').trim() ||
      EMAIL_SIGNATURE_DEFAULTS.footer_confidential,
  }
}

/** Busca o colaborador vinculado ao usuário logado (coleção sellers.user_account) */
export async function getLoggedCollaboratorData(
  userEmail?: string | null,
): Promise<EmailSignatureCollaboratorData | null> {
  const email = String(userEmail || '')
    .trim()
    .toLowerCase()
  if (!email) return null
  try {
    const rec = await pb
      .collection('sellers')
      .getFirstListItem(`email = "${email.replace(/"/g, '""')}"`, {
        requestKey: `email-signature-collab-${email}`,
      })
    return {
      name: (rec.get('name') || '').trim(),
      department: (rec.get('department') || '').trim(),
      ramal: String(rec.get('phone_ramal') || '').trim(),
      cell: String(rec.get('cell_phone') || '').trim(),
      email: String(rec.get('email') || '').trim(),
    }
  } catch {
    return null
  }
}

/** Monta o texto do bloco do colaborador (linhas não vazias) */
export function buildCollaboratorLines(
  collab: EmailSignatureCollaboratorData | null,
  company: EmailSignatureCompanyData,
): string[] {
  const lines: string[] = []
  const cell = collab?.cell || ''
  const ramal = collab?.ramal || ''

  if (company.phonesLine) {
    lines.push(ramal ? `${company.phonesLine} - Ramal: ${ramal}` : company.phonesLine)
  }
  if (cell) lines.push(`Celular/Zap/Telegram: ${cell}`)
  if (collab?.email || company.email) lines.push(`Email: ${collab?.email || company.email}`)
  company.addressLines.forEach((l) => lines.push(l))
  if (company.website) lines.push(company.website)
  return lines
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * HTML da assinatura completa (0.0.1393), para acrescentar ao fim do corpo
 * dos e-mails do sistema (proposta de serviço e OS). Tabela simples de 3
 * colunas (logo | colaborador | QR), seguindo o print de referência.
 */
export function buildEmailSignatureHtml(
  company: EmailSignatureCompanyData,
  collab: EmailSignatureCollaboratorData | null,
  opts?: { qrCaption?: string },
): string {
  const name = collab?.name || ''
  const dept = collab?.department || ''
  const lines = buildCollaboratorLines(collab, company)
  const email = collab?.email || company.email

  const logoCell = company.logoUrl
    ? `<td style="padding:0 14px 0 0;vertical-align:top;"><img src="${company.logoUrl}" alt="Logo" width="180" style="display:block;max-width:180px;height:auto;border:0;" /></td>`
    : ''
  const qrCell = company.qrUrl
    ? `<td style="padding:0 0 0 14px;vertical-align:top;text-align:left;">
      <div style="font-size:11px;font-weight:bold;color:#111;max-width:180px;">${escapeHtml(
        opts?.qrCaption || EMAIL_SIGNATURE_DEFAULTS.qr_caption,
      )}</div>
      <div style="padding-top:8px;"><img src="${company.qrUrl}" alt="QR Code WhatsApp" width="110" height="110" style="display:block;border:0;" /></div>
    </td>`
    : ''

  const linesHtml = lines
    .map((l) => `<div style="margin:0 0 2px 0;"><strong>${escapeHtml(l)}</strong></div>`)
    .join('')
  const emailHtml =
    email && lines.length >= 0
      ? `<div style="margin:0 0 2px 0;"><strong>Email: <a href="mailto:${escapeHtml(
          email,
        )}" style="color:#1155cc;">${escapeHtml(email)}</a></strong></div>`
      : ''
  const websiteHtml = company.website
    ? `<div style="margin:8px 0 0 0;"><strong><a href="${
        company.website.startsWith('http') ? company.website : `https://${company.website}`
      }" style="color:#1155cc;">${escapeHtml(company.website)}</a></strong></div>`
    : ''

  return `
<table style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#333;margin-top:18px;">
  <tr>
    ${logoCell}
    <td style="padding:0;vertical-align:top;border-left:1px solid #ddd;padding-left:14px;">
      <div style="font-size:13px;font-weight:bold;color:#111;">${escapeHtml(name)}</div>
      ${dept ? `<div style="margin:0 0 8px 0;">${escapeHtml(dept)}</div>` : ''}
      <div style="margin-top:8px;">${linesHtml}${emailHtml}${websiteHtml}</div>
    </td>
    ${qrCell}
  </tr>
</table>
<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#333;margin-top:12px;border-top:1px solid #ddd;padding-top:8px;">
  ${escapeHtml(company.footerEnvironmental)}<br />
  ${escapeHtml(company.footerConfidential)}
</div>`
}

/**
 * Mensagem padrão para acrescentar ao fim do envio da proposta pelo WhatsApp
 * (texto puro; WhatsApp não renderiza imagem no corpo de texto).
 */
export function buildSignatureWhatsAppSuffix(
  company: Pick<EmailSignatureCompanyData, 'footerEnvironmental' | 'footerConfidential'>,
  whatsappMessage?: string | null,
): string {
  const msg = String(whatsappMessage ?? EMAIL_SIGNATURE_DEFAULTS.whatsapp_message).trim()
  return msg
}
