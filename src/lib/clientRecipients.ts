/**
 * clientRecipients.ts — montagem da lista de destinatários de envio a partir do
 * cadastro do cliente (clients): departamentos (Compras / Financeiro — campos
 * dedicados), listas de pessoas (company_contacts, purchase_contacts,
 * finance_contacts) e CONTATO PRINCIPAL = empresa do cliente.
 * Usado pelo autopreenchimento de WhatsApp/e-mail nos fluxos de envio
 * (SendRecipientModal, localização, agente, dados bancários).
 *
 * [0.0.1063] O contato principal NUNCA usa `responsible_name`: esse campo é o
 * responsável INTERNO/comercial pela conta do cliente (grava o usuário logado no
 * save — ex.: "Marcos Traça"), que aparecia como destinatário em TODOS os
 * clientes mesmo sem ser contato do cliente. A entrada usa o nome da EMPRESA
 * (client.name — a coleção não tem trade_name).
 */
import {
  parseClientContactList,
  type ClientContactPerson,
  type ClientModel,
} from '@/services/clients'

export interface ClientRecipientOption {
  key: string
  name: string
  role: string
  whatsapp: string
  phone: string
  email: string
  /** [0.0.1044] E-mail de envio de nota fiscal (XML/PDF) do contato financeiro */
  invoiceEmail?: string
}

const clean = (v?: string) => String(v || '').trim()

/**
 * Reúne todos os contatos possíveis do cliente:
 * 1. Listas de pessoas do cadastro (company/purchase/finance contacts);
 * 2. Campos de departamento dedicados (purchase_* e finance_*);
 * 3. Contato principal = empresa do cliente (NUNCA responsible_name —
 *    [0.0.1063]) com whatsapp, phone, email.
 * Sem duplicar por nome+departamento.
 */
export function collectClientRecipients(client?: ClientModel | null): ClientRecipientOption[] {
  if (!client) return []
  const seen = new Set<string>()
  const out: ClientRecipientOption[] = []

  const push = (p: Partial<ClientContactPerson>, fallbackRole: string) => {
    const name = clean(p?.name)
    const role = clean(p?.role) || fallbackRole
    if (!name) return
    const key = `${name} | ${role}`.toUpperCase()
    if (seen.has(key)) return
    seen.add(key)
    out.push({
      key,
      name,
      role,
      whatsapp: clean(p?.whatsapp),
      phone: clean(p?.phone),
      email: clean(p?.email),
      invoiceEmail: clean(p?.invoice_email),
    })
  }

  // 1) Pessoas cadastradas nas listas do cliente
  parseClientContactList(client.company_contacts).forEach((c) => push(c, 'CONTATO'))
  parseClientContactList(client.purchase_contacts).forEach((c) => push(c, 'DEPTO. COMPRAS'))
  parseClientContactList(client.finance_contacts).forEach((c) => push(c, 'DEPTO. FINANCEIRO'))

  // 1-b) E-mail de NF por contato (0.0.1044): o campo dedicado do contato financeiro
  // entra como opção própria quando a pessoa não tem e-mail comum — o envio de
  // documentos usa o canal de e-mail também para a nota fiscal (XML/PDF).
  parseClientContactList(client.finance_contacts)
    .filter((c) => clean(c?.name) && clean(c?.invoice_email) && !clean(c?.email))
    .forEach((c) => {
      const role = clean(c.role) || 'DEPTO. FINANCEIRO'
      const key = `${clean(c.name)} | ${role} | NF`.toUpperCase()
      if (seen.has(key)) return
      seen.add(key)
      out.push({
        key,
        name: clean(c.name),
        role,
        whatsapp: clean(c.whatsapp),
        phone: clean(c.phone),
        email: clean(c.invoice_email),
        invoiceEmail: clean(c.invoice_email),
      })
    })

  // 2) Campos de departamento dedicados do cadastro
  if (
    clean(client.purchase_whatsapp) ||
    clean(client.purchase_email) ||
    clean(client.purchase_phone)
  ) {
    push(
      {
        name: 'DEPARTAMENTO DE COMPRAS',
        role: 'DEPTO. COMPRAS',
        whatsapp: client.purchase_whatsapp,
        phone: client.purchase_phone,
        email: client.purchase_email,
      },
      'DEPTO. COMPRAS',
    )
  }
  if (
    clean(client.finance_whatsapp) ||
    clean(client.finance_email) ||
    clean(client.finance_phone)
  ) {
    push(
      {
        name: 'DEPARTAMENTO FINANCEIRO',
        role: 'DEPTO. FINANCEIRO',
        whatsapp: client.finance_whatsapp,
        phone: client.finance_phone,
        email: client.finance_email,
      },
      'DEPTO. FINANCEIRO',
    )
  }

  // 3) Contato principal do cadastro (sempre por último; entradas acima têm prioridade).
  // [0.0.1063] Nome = EMPRESA do cliente. `responsible_name` é o responsável interno
  // pela conta (usuário logado no save) e não pode ser oferecido como destinatário.
  push(
    {
      name: clean(client.name),
      role: 'CONTATO PRINCIPAL',
      whatsapp: client.whatsapp,
      phone: client.phone,
      email: client.email,
    },
    'CONTATO PRINCIPAL',
  )

  return out
}

/** Opções que têm WhatsApp (ou telefone como fallback) para o canal WhatsApp. */
export function getWhatsAppRecipients(client?: ClientModel | null): ClientRecipientOption[] {
  return collectClientRecipients(client).filter((o) => o.whatsapp || o.phone)
}

/** Opções que têm e-mail para o canal E-mail. */
export function getEmailRecipients(client?: ClientModel | null): ClientRecipientOption[] {
  return collectClientRecipients(client).filter((o) => o.email)
}

/**
 * WhatsApp único de autopreenchimento: o whatsapp do cadastro, senão o telefone,
 * senão o primeiro WhatsApp das listas de contatos.
 */
export function getCadastroWhatsApp(client?: ClientModel | null): string {
  if (!client) return ''
  const direct = clean(client.whatsapp) || clean(client.phone)
  if (direct) return direct
  const first = getWhatsAppRecipients(client)[0]
  return first?.whatsapp || first?.phone || ''
}

/** E-mail único de autopreenchimento: o e-mail do cadastro, senão o primeiro das listas/departamentos. */
export function getCadastroEmail(client?: ClientModel | null): string {
  if (!client) return ''
  const direct = clean(client.email)
  if (direct) return direct
  const first = getEmailRecipients(client)[0]
  return first?.email || ''
}

/** Normaliza texto para comparação (sem acentos, maiúsculas, espaços colapsados). */
export function normalizeRecipientText(value: string): string {
  return String(value || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

/** Filtra opções pelo termo digitado (nome ou departamento). */
export function filterRecipientOptions(
  options: ClientRecipientOption[],
  term: string,
): ClientRecipientOption[] {
  const q = normalizeRecipientText(term)
  if (!q) return options
  return options.filter((o) => normalizeRecipientText(`${o.name} ${o.role}`).includes(q))
}
