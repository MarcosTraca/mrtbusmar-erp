/**
 * [0.0.1348] Assinatura do COLABORADOR LOGADO para as mensagens de envio da
 * FICHA DE COMPRA — padrão PS/OS: nome do colaborador + WhatsApp. O telefone
 * vem do cadastro do colaborador (sellers.whatsapp/phone) e cai para o
 * WhatsApp de atendimento da empresa (company_profile) quando o campo está
 * vazio. Nunca lança — sempre devolve um nome+telefone utilizáveis.
 */
import pb from '@/lib/pocketbase/client'
import { getCompanyProfile } from '@/services/companyProfile'
import { extractPhoneFromContact } from '@/lib/comprasPrint'
import type { CompraRecord } from '@/services/compras'
import type { SendChannel } from '@/components/SendRecipientModal'
import { buildCompraPublicLink } from '@/lib/compraPublicLink'
import { sanitizeWhatsAppBody } from '@/lib/whatsappMessageSanitizer'

export interface CompraColaboradorAssinatura {
  nome: string
  whatsapp: string
}

/** Monta a linha "WhatsApp: (21) 97993-0116" (ou '', sem telefone válido). */
function linhaWhatsapp(telefone: string): string {
  const tel = String(telefone || '').trim()
  return tel ? `WhatsApp: ${tel}` : ''
}

/**
 * Nome + WhatsApp do colaborador logado (mesma resolução da assinatura da PS:
 * sellers por e-mail/user_account, fallback no nome do usuário).
 */
export async function getCompraColaboradorAssinatura(
  user?: {
    id?: string
    email?: string
    name?: string
  } | null,
): Promise<CompraColaboradorAssinatura> {
  const userEmail = (user?.email || '').trim().toLowerCase()
  const fallbackName =
    user?.name || userEmail.split('@')[0]?.replace(/[._]/g, ' ') || 'Equipe MRT Busmar'
  let nome = fallbackName
  let whatsapp = ''

  try {
    if (user?.id || userEmail) {
      const filters = [`user_account = '${user?.id}'`]
      if (userEmail) filters.push(`email = '${userEmail}'`)
      const list = await pb.collection('sellers').getList(1, 1, {
        filter: filters.join(' || '),
      })
      if (list.items.length > 0) {
        const seller = list.items[0]
        nome = (seller.name || fallbackName).trim()
        whatsapp =
          extractPhoneFromContact(seller.whatsapp || '') ||
          extractPhoneFromContact(seller.phone || '') ||
          ''
      }
    }
  } catch {
    /* sem colaborador — mantém nome do usuário e WhatsApp vazio */
  }

  if (!whatsapp) {
    try {
      const profile = await getCompanyProfile()
      const zap =
        extractPhoneFromContact(profile?.whatsapp || '') ||
        extractPhoneFromContact(profile?.phone || '') ||
        ''
      if (zap) whatsapp = zap
    } catch {
      /* sem empresa — WhatsApp vazio */
    }
  }

  return { nome, whatsapp }
}

/**
 * Mensagem CURTA do envio da FICHA DE COMPRA (mesmo modelo da PS/OS):
 * saudação ao fornecedor + "Segue a sua *Ficha de Compra CMP-XXXX*" +
 * ◆ link público + despedida + assinatura do colaborador. SEM itens,
 * SEM totais, SEM bloco de dados da ficha.
 * `paraEmail` remove os asteriscos de negrito (mesma regra da PS/OS).
 */
export function buildCompraShortMessage(
  record: Pick<CompraRecord, 'codigo_sequencial' | 'fornecedor_nome'>,
  link: string,
  assinatura: CompraColaboradorAssinatura,
  channel: SendChannel,
): string {
  const codigo = String(record.codigo_sequencial || '').trim() || 'NOVA COMPRA'
  const isWhats = channel === 'whatsapp'
  const b = (s: string) => (isWhats ? `*${s}*` : s)
  const fornecedor = (record.fornecedor_nome || 'Fornecedor').trim() || 'Fornecedor'

  const lines = [
    `Olá, ${b(fornecedor)}! Tudo bem?`,
    '',
    `Segue a sua ${b(`Ficha de Compra ${codigo}`)}:`,
    '',
    `◆ ${b('Acesse sua ficha completa pelo link:')}`,
    link,
    '',
    'Ficamos à disposição para esclarecer qualquer dúvida!',
    '',
    'Atenciosamente,',
    `${b(assinatura.nome)} · MRT Busmar`,
  ]
  const zapLine = linhaWhatsapp(assinatura.whatsapp)
  if (zapLine) lines.push(zapLine)
  return lines.join('\n')
}

/**
 * [0.0.1349] FONTE ÚNICA da mensagem de envio da ficha de compra (listagem e
 * modal): monta a mensagem CURTA com o link público no modelo da PS/OS.
 * - `channel` 'whatsapp' aplica negrito *...* e sanitiza o corpo;
 * - 'email' devolve o texto sem asteriscos.
 * - `assinatura` é opcional: sem ela, resolve o colaborador logado pelo
 *   authStore do PocketBase (nome + WhatsApp, com fallback na empresa).
 */
export async function buildCompraLinkMessage(
  record: Pick<CompraRecord, 'codigo_sequencial' | 'fornecedor_nome'>,
  token: string,
  channel: 'whatsapp' | 'email' = 'whatsapp',
  assinatura?: CompraColaboradorAssinatura,
): Promise<string> {
  const sig =
    assinatura ??
    (await getCompraColaboradorAssinatura(
      pb.authStore?.isValid
        ? (pb.authStore.record as { id?: string; email?: string; name?: string })
        : null,
    ))
  const message = buildCompraShortMessage(
    record,
    buildCompraPublicLink(token),
    sig,
    channel as SendChannel,
  )
  return channel === 'whatsapp' ? sanitizeWhatsAppBody(message) : message
}

/** Mensagem do WhatsApp (com negrito) — link absoluto da ficha incluso. */
export function buildCompraWhatsAppLinkMessage(
  record: Pick<CompraRecord, 'codigo_sequencial' | 'fornecedor_nome'>,
  token: string,
  assinatura: CompraColaboradorAssinatura,
): string {
  return buildCompraShortMessage(record, buildCompraPublicLink(token), assinatura, 'whatsapp')
}

/** Mensagem do e-mail (sem asteriscos) — link absoluto da ficha incluso. */
export function buildCompraEmailLinkMessage(
  record: Pick<CompraRecord, 'codigo_sequencial' | 'fornecedor_nome'>,
  token: string,
  assinatura: CompraColaboradorAssinatura,
): string {
  return buildCompraShortMessage(record, buildCompraPublicLink(token), assinatura, 'email')
}
