import pb from '@/lib/pocketbase/client'
import { toSentenceCaseValue } from '@/lib/sentenceCase'
import {
  getCompanyProfile,
  getSignatureLogoUrl,
  getSignatureQrUrl,
  type CompanyProfileModel,
} from '@/services/companyProfile'
import type { SellerModel } from '@/services/sellers'

/**
 * ASSINATURA DE E-MAIL (0.0.1395)
 *
 * Fonte única da assinatura usada nos envios de e-mail do sistema
 * (Proposta de Serviço e Ordem de Serviço) e da mensagem configurável
 * acrescida ao envio da proposta pelo WhatsApp.
 *
 * Dados do colaborador logado (nome, ramal, celular) vêm do registro
 * `sellers` vinculado ao usuário; a logo/QR/rodapés vêm de Minha Empresa
 * (company_profile: sig_logo, sig_qrcode, sig_footer_environmental,
 * sig_footer_confidential, sig_whatsapp_message).
 */

export interface EmailSignatureCompanyData {
  logoUrl: string | null
  qrUrl: string | null
  companyName: string
  phoneFixed: string
  phoneMobile: string
  email: string
  website: string
  /** [0.0.1419] Endereço em UMA linha ("Rua Maba, Nº 381 – Parada de Lucas - RJ") */
  addressLine: string
  footerEnvironmental: string
  footerConfidential: string
  whatsappMessage: string
}

/** Ordem dos campos abaixo do nome do colaborador (pedido do usuário, 0.0.1419):
 *  1º Celular, 2º Telefone, (linha em branco), Ramal + E-mail, (linha em branco),
 *  Site, (linha em branco), Endereço. */
export interface EmailSignatureContactLines {
  cel: string
  tel: string
  ramal: string
  email: string
  site: string
  end: string
}

/** Monta os campos na ordem fixa do usuário, com linhas em branco entre blocos */
export function buildSignatureContactLines(
  company: EmailSignatureCompanyData,
  collab: EmailSignatureCollaboratorData | null,
): EmailSignatureContactLines {
  return {
    cel: collab?.cell ? `Celular: ${formatPhoneDisplay(collab.cell)}` : '',
    tel: company.phoneFixed
      ? `Telefone: ${company.phoneFixed}${company.phoneMobile ? ` / ${company.phoneMobile}` : ''}`
      : '',
    ramal: collab?.ramal ? `Ramal: ${collab.ramal}` : '',
    email: collab?.email || company.email ? `E-mail: ${collab?.email || company.email}` : '',
    site: company.website || '',
    end: company.addressLine || '',
  }
}

export interface EmailSignatureCollaboratorData {
  name: string
  role: string
  ramal: string
  cell: string
  email: string
}

/** Textos padrão usados quando os campos de Minha Empresa estão vazios */
export const EMAIL_SIGNATURE_DEFAULTS = {
  footer_environmental:
    'Antes de imprimir este e-mail pense em seu compromisso com o MEIO AMBIENTE.',
  footer_confidential:
    'Esta mensagem pode conter informações confidenciais e/ou privilegiadas. Se você não for o destinatário desta mensagem, não está autorizado a usar, copiar, divulgar ou tomar qualquer ação baseada nessas informações. Se recebeu esta mensagem por engano, avise imediatamente o remetente e apague-a.',
  whatsapp_message: 'Qualquer dúvida, estamos à disposição. Atenciosamente, {{colaborador}}',
  qr_caption: 'Aponte a câmera e fale conosco pelo WhatsApp',
}

function formatPhoneDisplay(value?: string | null): string {
  const digits = String(value || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.length === 11)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  if (digits.length === 10)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  if (digits.length === 9) return `${digits.slice(0, 5)}-${digits.slice(5)}`
  if (digits.length === 8) return `${digits.slice(0, 4)}-${digits.slice(4)}`
  return value || ''
}

/** Dados da empresa para a assinatura (aceita perfil já carregado para evitar refetch) */
export function buildSignatureCompanyData(
  profile: CompanyProfileModel | null | undefined,
): EmailSignatureCompanyData {
  const phoneFixed = formatPhoneDisplay(profile?.phone)
  const phoneMobile = formatPhoneDisplay(profile?.whatsapp)

  // [0.0.1419] Endereço em UMA linha, como na referência do usuário:
  // "Rua Maba, Nº 381 – Parada de Lucas - RJ"
  const street = [profile?.address, profile?.number]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(', ')
  const hood = (profile?.neighborhood || '').trim()
  const city = (profile?.city || '').trim()
  const state = (profile?.state || '').trim()
  // [0.0.1419] Como na referência: com bairro, sai "bairro - UF" (sem cidade);
  // sem bairro, "cidade - UF"
  const tail = hood
    ? [hood, state].filter(Boolean).join(' - ')
    : [city, state].filter(Boolean).join(state && city ? ' - ' : '')
  const addressLine = [street, tail].filter(Boolean).join(' – ')

  return {
    // [0.0.1409] URLs absolutas no host do BACKEND (getSignature* já caem na logo
    // normal da empresa quando sig_logo está vazio — fallback mantido)
    logoUrl: getSignatureLogoUrl(profile ?? null),
    qrUrl: getSignatureQrUrl(profile ?? null),
    // [0.0.1415] Empresa e endereço saem em LETRAS MISTAS (Minha Empresa grava em
    // MAIÚSCULAS: "MRT BUSMAR IND. COM. E SERVICOS LTDA" → "... Ltda",
    // "RUA MABA, 381" → "Rua Maba, 381") — conversão só na montagem
    companyName: toSentenceCaseValue(
      (profile?.trade_name || profile?.legal_name || 'MRT Busmar').trim(),
    ),
    phoneFixed,
    phoneMobile,
    email: (profile?.email || '').trim(),
    website: (profile?.website || '').trim(),
    // [0.0.1419] Endereço em UMA linha para a assinatura
    addressLine: toSentenceCaseValue(addressLine),
    footerEnvironmental:
      (profile?.sig_footer_environmental || '').trim() ||
      EMAIL_SIGNATURE_DEFAULTS.footer_environmental,
    // [0.0.1409] campo REAL do banco é sig_footer_confidentiality (Minha Empresa);
    // sig_footer_confidential permanece como fallback/alias antigo
    footerConfidential:
      (profile?.sig_footer_confidentiality || '').trim() ||
      (profile?.sig_footer_confidential || '').trim() ||
      EMAIL_SIGNATURE_DEFAULTS.footer_confidential,
    whatsappMessage: (profile?.sig_whatsapp_message || '').trim(),
  }
}

/** Busca o colaborador vinculado ao usuário logado (coleção sellers) */
export async function getLoggedCollaboratorSignatureData(
  user: { id?: string; email?: string } | null | undefined,
): Promise<EmailSignatureCollaboratorData | null> {
  if (!user) return null
  const email = String(user.email || '')
    .trim()
    .toLowerCase()
  const filters: string[] = []
  if (user.id) filters.push(`user_account = "${user.id}"`)
  if (email) filters.push(`email = "${email.replace(/"/g, '""')}"`)
  if (filters.length === 0) return null

  try {
    const rec = await pb.collection('sellers').getFirstListItem<SellerModel>(filters.join(' || '))
    return {
      // [0.0.1416] sellers grava o nome em MAIÚSCULAS ("MARCOS TRAÇA") — a
      // assinatura (texto, HTML e mensagem do WhatsApp) sai em LETRAS MISTAS.
      // Conversão só aqui, na montagem: o cadastro não é alterado.
      name: toSentenceCaseValue((rec.name || '').trim()),
      role: (rec.role || '').trim(),
      ramal: String(rec.extension || '').trim(),
      cell: String(rec.cellphone || '').trim(),
      email: String(rec.email || '').trim(),
    }
  } catch {
    return null
  }
}

/**
 * Bloco textual da assinatura, para os envios em TEXTO PURO (mailto/Gmail/
 * Outlook web). Contém o nome do colaborador logado, ramal, celular e a
 * identificação da empresa.
 */
export function buildSignatureTextBlock(
  company: EmailSignatureCompanyData,
  collab: EmailSignatureCollaboratorData | null,
): string {
  const lines: string[] = []
  lines.push(company.companyName)

  if (collab?.name) {
    // [0.0.1415] Sem CARGO na assinatura (era "Marcos Traça - Vendas")
    lines.push(collab.name)
  }

  // [0.0.1419] ORDEM fixa pedida pelo usuário, com linhas em branco entre os
  // blocos: Celular / Telefone — (branco) — Ramal / E-mail — (branco) —
  // Site — (branco) — Endereço (uma linha).
  const c = buildSignatureContactLines(company, collab)
  const blocks: string[][] = []
  if (c.cel || c.tel) blocks.push([c.cel, c.tel].filter(Boolean))
  if (c.ramal || c.email) blocks.push([c.ramal, c.email].filter(Boolean))
  if (c.site) blocks.push([c.site])
  if (c.end) blocks.push([c.end])
  blocks.forEach((block, i) => {
    if (i > 0) lines.push('')
    lines.push(...block)
  })

  return lines.join('\n')
}

/**
 * Mensagem configurável do WhatsApp da proposta (sig_whatsapp_message de
 * Minha Empresa). Suporta placeholders: {colaborador}, {cliente}, {numero},
 * {total}, {empresa}. Sem texto configurado cai no padrão.
 */
export function buildSignatureWhatsAppMessage(
  company: Pick<EmailSignatureCompanyData, 'whatsappMessage'>,
  collab: EmailSignatureCollaboratorData | null,
  vars?: { numero?: string; cliente?: string; total?: string },
): string {
  const raw = company.whatsappMessage || EMAIL_SIGNATURE_DEFAULTS.whatsapp_message
  const map: Record<string, string> = {
    colaborador: collab?.name || 'Equipe MRT Busmar',
    empresa: 'MRT Busmar',
    cliente: vars?.cliente || '',
    numero: vars?.numero || '',
    total: vars?.total || '',
  }
  return raw
    .replace(/\{(colaborador|empresa|cliente|numero|total)\}/gi, (_m, key: string) => {
      const val = map[key.toLowerCase()] ?? ''
      return val
    })
    .trim()
}

/**
 * Troca o encerramento padrão do corpo ("Atenciosamente, …", gerado pelos builders
 * da PS) pelo encerramento completo: `closing` (texto da assinatura ou mensagem
 * configurável + assinatura). Sem "Atenciosamente," no corpo, anexa ao fim.
 */
export function replaceBodyClosing(body: string, closing: string): string {
  const idx = body.lastIndexOf('Atenciosamente,')
  const head = idx > 0 ? body.slice(0, idx) : `${body.trimEnd()}\n\n`
  return `${head}${closing}`
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * HTML da assinatura completa (bloco de e-mail em HTML). Tabela simples:
 * logo | dados do colaborador/empresa | QR Code opcional + rodapés fixos.
 */
export function buildEmailSignatureHtml(
  company: EmailSignatureCompanyData,
  collab: EmailSignatureCollaboratorData | null,
): string {
  const name = collab?.name || ''
  const email = collab?.email || company.email

  const logoCell = company.logoUrl
    ? `<td style="padding:0 12px 0 0;vertical-align:top;"><img src="${company.logoUrl}" alt="Logo ${escapeHtml(
        company.companyName,
      )}" width="110" style="display:block;max-width:110px;height:auto;border:0;" /></td>`
    : ''

  const qrCell = company.qrUrl
    ? `<td style="padding:0 0 0 12px;vertical-align:top;text-align:center;">
        <img src="${company.qrUrl}" alt="QR Code WhatsApp" width="72" height="72" style="display:block;border:0;" />
        <div style="font-size:9px;color:#666;padding-top:3px;max-width:78px;">${escapeHtml(
          EMAIL_SIGNATURE_DEFAULTS.qr_caption,
        )}</div>
      </td>`
    : ''

  const whoHtml = name
    ? // [0.0.1415] Sem CARGO na assinatura (só o nome do colaborador)
      `<div style="font-size:13px;font-weight:bold;color:#111;">${escapeHtml(name)}</div>`
    : ''

  // [0.0.1419] MESMA ordem do bloco textual, com espaçamento entre blocos:
  // Celular / Telefone — Ramal / E-mail — Site — Endereço (uma linha)
  const c = buildSignatureContactLines(company, collab)
  const lineHtml = (label: string, value: string) =>
    `<div style="font-size:11px;color:#333;"><strong>${escapeHtml(
      label,
    )}:</strong> ${escapeHtml(value)}</div>`
  const celHtml = collab?.cell ? lineHtml('Celular', formatPhoneDisplay(collab.cell)) : ''
  const telHtml = c.tel ? lineHtml('Telefone', c.tel.replace(/^Telefone: /, '')) : ''
  const ramalHtml = collab?.ramal ? lineHtml('Ramal', collab.ramal) : ''
  const emailHtml = email
    ? `<div style="font-size:11px;color:#333;"><strong>E-mail:</strong> <a href="mailto:${escapeHtml(
        email,
      )}" style="color:#1155cc;">${escapeHtml(email)}</a></div>`
    : ''
  const block1 = [celHtml, telHtml].filter(Boolean).join('')
  const block2 = [ramalHtml, emailHtml].filter(Boolean).join('')
  const gapHtml = `<div style="height:8px;"></div>`
  const websiteHtml = company.website
    ? `<div style="font-size:11px;"><a href="${
        company.website.startsWith('http') ? company.website : `https://${company.website}`
      }" style="color:#1155cc;">${escapeHtml(company.website)}</a></div>`
    : ''
  const addressHtml = company.addressLine
    ? `<div style="font-size:10px;color:#555;">${escapeHtml(company.addressLine)}</div>`
    : ''
  const contactHtml = [
    block1 && block2 ? block1 + gapHtml : block1 + block2,
    block1 && block2 ? block2 : '',
    websiteHtml ? (block1 || block2 ? gapHtml : '') + websiteHtml : '',
    addressHtml ? (block1 || block2 || websiteHtml ? gapHtml : '') + addressHtml : '',
  ].join('')

  return `
<table style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:#333;margin-top:14px;">
  <tr>
    ${logoCell}
    <td style="padding:0;vertical-align:top;">
      <div style="font-size:13px;font-weight:bold;color:#2070A0;">${escapeHtml(company.companyName)}</div>
      <div style="border-top:2px solid #2070A0;margin:4px 0 6px 0;"></div>
      ${whoHtml}
      <div style="margin-top:6px;">${contactHtml}</div>
    </td>
    ${qrCell}
  </tr>
</table>
<div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#777;margin-top:10px;border-top:1px solid #ddd;padding-top:6px;">
  ${escapeHtml(company.footerEnvironmental)}<br />
  ${escapeHtml(company.footerConfidential)}
</div>`.trim()
}

/**
 * Parágrafo HTML da mensagem configurável do WhatsApp da proposta
 * (usado na versão HTML do e-mail, quando a proposta também sai por lá).
 */
export function buildSignatureWhatsAppHtml(message: string): string {
  if (!message.trim()) return ''
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#333;margin-top:10px;">${escapeHtml(
    message,
  ).replace(/\n/g, '<br />')}</div>`
}

/** Carrega tudo que a assinatura precisa (empresa + colaborador logado) */
export async function loadEmailSignatureData(
  user:
    | {
        id?: string
        email?: string
      }
    | null
    | undefined,
): Promise<{
  company: EmailSignatureCompanyData
  collab: EmailSignatureCollaboratorData | null
  text: string
  html: string
}> {
  const [profile, collab] = await Promise.all([
    getCompanyProfile(),
    getLoggedCollaboratorSignatureData(user),
  ])
  const company = buildSignatureCompanyData(profile)
  return {
    company,
    collab,
    text: buildSignatureTextBlock(company, collab),
    html: buildEmailSignatureHtml(company, collab),
  }
}

/**
 * Fecha o corpo de um e-mail da PS/OS com a assinatura completa: nome, ramal e
 * celular do colaborador logado + empresa, e os dois rodapés de Minha Empresa.
 * Sem assinatura carregada, devolve o corpo como veio.
 */
export async function signEmailText(
  body: string,
  user: { id?: string; email?: string } | null | undefined,
): Promise<string> {
  try {
    const sig = await loadEmailSignatureData(user)
    if (!sig.text) return body
    const footers = [sig.company.footerEnvironmental, sig.company.footerConfidential]
      .filter(Boolean)
      .join('\n')
    return replaceBodyClosing(body, `Atenciosamente,\n${sig.text}\n\n${footers}`)
  } catch {
    return body
  }
}

/**
 * Fecha a mensagem do WhatsApp com a ASSINATURA TEXTUAL do colaborador logado
 * (0.0.1405). A mensagem configurável sig_whatsapp_message de Minha Empresa foi
 * DESCARTADA nesta via — o conteúdo do WhatsApp da PS vem dos templates de
 * Notas (document_texts), que já chegam no corpo. Sem assinatura carregada,
 * devolve o texto como veio.
 */
export async function signWhatsAppText(
  text: string,
  user: { id?: string; email?: string } | null | undefined,
  _vars?: { numero?: string; cliente?: string; total?: string },
): Promise<string> {
  try {
    const sig = await loadEmailSignatureData(user)
    if (!sig.text) return text
    return replaceBodyClosing(text, sig.text)
  } catch {
    return text
  }
}

/**
 * Bloco HTML com a LOGO e o QR CODE da assinatura embutidos como imagens por
 * URL pública dos arquivos do PocketBase (pb.files.getURL → /api/files/...).
 * Usado na versão HTML rica do corpo copiada para a área de transferência:
 * o mailto sai em texto puro e não embute imagens, então o usuário cola no
 * Outlook com Ctrl+V para levar a logo + QR Code junto à assinatura textual.
 */
export function buildSignatureImagesHtml(company: EmailSignatureCompanyData): string {
  if (!company.logoUrl && !company.qrUrl) return ''
  const logoImg = company.logoUrl
    ? `<img src="${company.logoUrl}" alt="Logo ${escapeHtml(
        company.companyName,
      )}" width="110" style="display:block;max-width:110px;height:auto;border:0;" />`
    : ''
  const qrImg = company.qrUrl
    ? `<img src="${company.qrUrl}" alt="QR Code WhatsApp" width="72" height="72" style="display:block;border:0;" />`
    : ''
  const qrCaption = company.qrUrl
    ? `<div style="font-size:9px;color:#666;padding-top:3px;max-width:78px;">${escapeHtml(
        EMAIL_SIGNATURE_DEFAULTS.qr_caption,
      )}</div>`
    : ''
  return `
<table style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;margin-top:12px;">
  <tr>
    <td style="padding:0 12px 0 0;vertical-align:top;">${logoImg}</td>
    <td style="padding:0;vertical-align:top;text-align:center;">${qrImg}${qrCaption}</td>
  </tr>
</table>`.trim()
}

/**
 * Corpo completo do e-mail em HTML: o MESMO texto do mailto (parágrafos com as
 * quebras preservadas) + a logo e o QR Code da assinatura no fim. A assinatura
 * textual continua vindo do corpo — o bloco de imagens não a duplica.
 */
export function buildSignatureEmailHtml(
  bodyText: string,
  company: EmailSignatureCompanyData,
): string {
  const paragraphs = bodyText
    .split(/\n{2,}/)
    .filter((p) => p.trim().length > 0)
    .map(
      (p) =>
        `<p style="margin:0 0 12px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#333;">${escapeHtml(
          p,
        ).replace(/\n/g, '<br />')}</p>`,
    )
    .join('')
  return `${paragraphs}${buildSignatureImagesHtml(company)}`
}

/** Copia HTML (com fallback texto) via execCommand — navegadores sem ClipboardItem */
function copyHtmlViaExecCommand(html: string, text: string): boolean {
  try {
    const container = document.createElement('div')
    container.setAttribute('contenteditable', 'true')
    container.style.position = 'fixed'
    container.style.opacity = '0'
    // Conteúdo gerado pelo próprio sistema (dados de Minha Empresa já escapados
    // por escapeHtml) — nunca HTML de usuário/API.
    container.innerHTML = html
    document.body.appendChild(container)
    const range = document.createRange()
    range.selectNodeContents(container)
    const sel = window.getSelection()
    sel?.removeAllRanges()
    sel?.addRange(range)
    const ok = document.execCommand('copy')
    sel?.removeAllRanges()
    document.body.removeChild(container)
    if (ok) return true
  } catch {
    /* cai no fallback texto */
  }
  try {
    void navigator.clipboard?.writeText(text)
  } catch {
    /* ignore */
  }
  return false
}

/**
 * Devolve o assunto de uma URL mailto (0.0.1406) — usado para reabrir o
 * cliente de e-mail com corpo VAZIO quando o HTML rico foi copiado.
 */
export function mailtoSubject(mailtoUrl: string): string {
  try {
    return new URL(mailtoUrl).searchParams.get('subject') || ''
  } catch {
    return ''
  }
}

/**
 * Copia para a área de transferência a versão HTML rica do corpo do e-mail
 * (texto + logo + QR Code da assinatura). Devolve true quando o HTML foi
 * copiado; o chamador avisa o usuário para colar no Outlook com Ctrl+V.
 */
export async function copySignatureEmailHtml(
  bodyText: string,
  user: { id?: string; email?: string } | null | undefined,
): Promise<boolean> {
  try {
    const sig = await loadEmailSignatureData(user)
    const html = buildSignatureEmailHtml(bodyText, sig.company)
    if (!html) return false
    try {
      const CI = (window as any).ClipboardItem
      if (navigator.clipboard && CI) {
        await navigator.clipboard.write([
          new CI({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([bodyText], { type: 'text/plain' }),
          }),
        ])
        return true
      }
    } catch {
      /* cai no fallback execCommand */
    }
    return copyHtmlViaExecCommand(html, bodyText)
  } catch {
    return false
  }
}

/** Mesmo fechamento do WhatsApp aplicado a uma URL wa.me?text=… já montada */
export async function signWhatsAppUrl(
  url: string,
  user: { id?: string; email?: string } | null | undefined,
  vars?: { numero?: string; cliente?: string; total?: string },
): Promise<string> {
  if (!url || !url.includes('?text=')) return url
  const base = url.split('?text=')[0]
  const current = decodeURIComponent(url.split('?text=')[1] || '')
  const next = await signWhatsAppText(current, user, vars)
  return `${base}?text=${encodeURIComponent(next)}`
}
