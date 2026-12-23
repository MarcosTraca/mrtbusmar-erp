/**
 * Utilitários de payload para o seletor "O QUE ENVIAR" do SendRecipientModal
 * (proposta e OS): dados bancários/PIX, localização MATRIZ/FILIAL,
 * horário de funcionamento e horários de entrega/retirada do cadastro da
 * empresa (Minha Empresa → company_profile, helper companyPickupHours).
 *
 * Padrões reaproveitados:
 * - Mensagem de dados bancários igual à usada no envio de /bancos (0.0.624)
 * - Links de localização iguais aos do LocationShareModal (0.0.625/0.0.630):
 *   Waze `waze.com/ul?q=` e Google Maps `google.com/maps/search/?api=1&query=`
 */
import pb from '@/lib/pocketbase/client'
import type { BankModel } from '@/services/banks'
import type { ProductionUnitModel } from '@/services/production'
import type { ClientModel } from '@/services/clients'
import { toSentenceCaseValue } from '@/lib/sentenceCase'

export type SendWhat = 'proposta' | 'bancos' | 'localizacao'

/** Formato do documento compartilhado no envio rápido: PDF anexado ou LINK público */
export type SendDocFormat = 'pdf' | 'link'
export const DEFAULT_SEND_DOC_FORMAT: SendDocFormat = 'link'

export type SendWhatChoice = {
  bancos: boolean
  localizacao: boolean
}

export type SendLocationUnit = 'MATRIZ' | 'FILIAL'

export interface SendExtras {
  /** Banco escolhido para anexar os dados bancários/PIX */
  bank?: BankModel | null
  /** Unidade (MATRIZ/FILIAL) para o compartilhamento de localização */
  unit?: ProductionUnitModel | null
  /** Texto do horário de funcionamento cadastrado em /minha-empresa */
  operatingHoursText?: string | null
  /**
   * [0.0.1356] Texto de entrega/retirada de mercadoria de Minha Empresa
   * (company_profile.pickup_hours via companyPickupHours, que cai no padrão MRT
   * quando o campo está vazio ou o perfil não carregou). Fonte do bloco
   * HORÁRIOS PARA ENTREGA E RETIRADA — antes saía do turno do colaborador.
   */
  pickupHoursText?: string | null
  /** Proposta/OS (link público ou PDF) faz parte do envio? (padrão: true) */
  includeProposal?: boolean
  /**
   * [0.0.1263] OS: incluir o HISTÓRICO DE RETIRADA de mercadorias no envio
   * (formato PDF: segundo PDF anexado; formato LINK: linha informando o histórico).
   * Só oferecido quando a OS tem retiradas registradas.
   */
  includeWithdrawalHistory?: boolean
  /**
   * [0.0.1297] OS: incluir o LINK PÚBLICO da OS no rodapé da mensagem
   * ("🔗 Acompanhe sua OS: {link}"). Consumidores resolvem getOrderPublicUrl
   * só quando marcado (gate de status PRONTO é server-side na página pública).
   */
  includePublicLink?: boolean
}

export function getBankPixQrUrlSafe(bank: BankModel | null | undefined): string | null {
  if (!bank || !bank.pix_qrcode) return null
  try {
    return pb.files.getURL(bank, bank.pix_qrcode, { thumb: '300x300' })
  } catch {
    return null
  }
}

/** Nome de exibição do destinatário em LETRAS MISTAS (como está no cadastro). */
export function recipientDisplayName(client: ClientModel | null | undefined): string {
  const anyCli = client as any
  // [0.0.1415] Nome vem do banco em MAIÚSCULAS — sai em letras mistas
  return toSentenceCaseValue(String(anyCli?.trade_name || anyCli?.name || '').trim()) || 'Cliente'
}

/**
 * Nome para a saudação: contato selecionado no modal > cliente do cadastro.
 * Nunca devolve o literal "Cliente" — sem nome, a saudação sai genérica ("Olá!").
 */
export function greetingName(
  client: ClientModel | null | undefined,
  contactName?: string | null,
): string {
  // [0.0.1415] Nome do contato (do banco, em MAIÚSCULAS) em letras mistas
  const name = toSentenceCaseValue(String(contactName || '').trim()) || recipientDisplayName(client)
  return name && name.toLowerCase() !== 'cliente' ? name : ''
}

/** Linha de saudação com o nome REAL do destinatário ("Olá, Nome!" ou "Olá!"). */
export function buildGreeting(
  client: ClientModel | null | undefined,
  contactName?: string | null,
): string {
  const name = greetingName(client, contactName)
  return name ? `Olá, ${name}!` : 'Olá!'
}

/**
 * [0.0.862] Garante UMA saudação no topo do corpo base (proposta/OS):
 * - Se o corpo já começa com qualquer saudação "Olá..." (com ou sem asteriscos/
 *   nome), ela é SUBSTITUÍDA pela saudação canônica buildGreeting(client, contact).
 * - Se não tem, a saudação canônica é prefixada.
 * Evita "Olá, Contato,\n\nOlá, *Cliente*!" — a saudação sai sempre correta.
 */
export function applyCanonicalGreeting(
  baseMessage: string,
  client: ClientModel | null | undefined,
  contactName?: string | null,
): string {
  const greeting = buildGreeting(client, contactName)
  const msg = String(baseMessage || '')
  // Saudação existente no topo: "Olá, *Nome*!" / "Olá, Nome," / "Olá!" etc.
  const headMatch = msg.match(/^\s*ol[áa]\s*[,:!]?\s*[^\n]*\n+/i)
  if (headMatch) {
    return greeting + msg.slice(headMatch[0].length).replace(/^\s*\n+/, '\n\n')
  }
  return msg ? `${greeting}\n\n${msg}` : greeting
}

/**
 * Mensagem de dados bancários/PIX — mesmo formato do envio em /bancos.
 * channel 'whatsapp' mantém asteriscos; 'email' remove.
 */
export function buildBankExtrasMessage(
  bank: BankModel,
  client: ClientModel | null | undefined,
  channel: 'whatsapp' | 'email',
  signature: string,
  contactName?: string | null,
): string {
  const cleanKey = String(bank.pix_key || '').trim()
  const cleanAgency = String(bank.agency || '').trim()
  const cleanAccount = String(bank.account || '').trim()
  const bankNumber = String(bank.bank_number || '').trim()

  let msg = ''
  msg +=
    channel === 'whatsapp'
      ? '*DADOS BANCÁRIOS PARA PAGAMENTO*\n\n'
      : 'DADOS BANCÁRIOS PARA PAGAMENTO\n\n'
  msg += `${buildGreeting(client, contactName)}\n\nSeguem os dados bancários da MRT Busmar para pagamento:\n\n`
  msg += `*Banco:* ${bank.name}${bankNumber ? ` (${bankNumber})` : ''}\n`
  if (cleanAgency) msg += `*Agência:* ${cleanAgency}\n`
  if (cleanAccount) msg += `*Conta:* ${cleanAccount}\n`
  if (cleanKey) msg += `*Chave PIX (${bank.pix_key_type || 'CNPJ'}):* ${cleanKey}\n`
  if (cleanKey) msg += `\n_chave PIX copiável_ (toque para copiar):\n${cleanKey}\n`
  if (getBankPixQrUrlSafe(bank)) {
    msg += `\nO QR Code PIX está anexado a esta mensagem / disponível no sistema.\n`
  }
  msg += `\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,\n${signature}`
  return channel === 'whatsapp' ? msg : msg.replace(/\*/g, '')
}

/** Query de endereço para Waze/Maps (mesma normalização do LocationShareModal). */
export function buildUnitAddressQuery(unit: ProductionUnitModel): string {
  const parts = [
    String(unit.endereco || '').trim(),
    String(unit.cidade || '').trim(),
    String(unit.uf || '').trim(),
  ].filter(Boolean)
  return parts.join(', ')
}

/** Link Waze para a unidade (mesma URL do LocationShareModal). */
export function buildWazeUrl(unit: ProductionUnitModel): string | null {
  const q = buildUnitAddressQuery(unit)
  if (!q) return null
  return `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`
}

/** Link Google Maps para a unidade (mesma URL do LocationShareModal). */
export function buildMapsUrl(unit: ProductionUnitModel): string | null {
  const q = buildUnitAddressQuery(unit)
  if (!q) return null
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}

/** Mensagem de localização MATRIZ/FILIAL com os dois links. */
export function buildLocationExtrasMessage(
  unit: ProductionUnitModel,
  client: ClientModel | null | undefined,
  signature: string,
  contactName?: string | null,
): string {
  const unitName = String(unit.nome || unit.tipo || '')
    .trim()
    .toUpperCase()
  const waze = buildWazeUrl(unit)
  const maps = buildMapsUrl(unit)

  let msg = ''
  msg += '*LOCALIZAÇÃO MRT BUSMAR*\n\n'
  msg += `${buildGreeting(client, contactName)}\n\n`
  msg += `Seguem os links de localização da unidade ${unitName}:\n\n`
  if (String(unit.endereco || '').trim()) {
    // [0.0.1415] Endereço em letras mistas na EXIBIÇÃO (links Waze/Maps seguem crus)
    msg += `*Endereço:* ${toSentenceCaseValue(buildUnitAddressQuery(unit))}\n\n`
  }
  if (waze) msg += `*Waze:* ${waze}\n`
  if (maps) msg += `*Google Maps:* ${maps}\n`
  msg += `\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,\n${signature}`
  return msg
}

/**
 * Mensagem do bloco HORÁRIO DE FUNCIONAMENTO (texto cadastrado em /minha-empresa).
 * [0.0.1358] SEM saudação e SEM assinatura próprias: o bloco entra como texto
 * único dentro da mensagem composta (composeFinalMessage) — era a causa do
 * segundo texto com "Olá, ...!" repetido no final da mensagem de envio. Em pé
 * sozinho (proposta/OS desmarcada), composeFinalMessage prefixa a saudação.
 */
export function buildOperatingHoursExtrasMessage(
  operatingHoursText: string,
  _client: ClientModel | null | undefined,
  channel: 'whatsapp' | 'email',
  _signature: string,
  _contactName?: string | null,
): string {
  const text = String(operatingHoursText || '').trim()

  let msg = ''
  msg += channel === 'whatsapp' ? '*HORÁRIO DE FUNCIONAMENTO*\n' : 'HORÁRIO DE FUNCIONAMENTO\n'
  msg += `${text}\n`
  return channel === 'whatsapp' ? msg : msg.replace(/\*/g, '')
}

/**
 * [0.0.1356/0.0.1358] Mensagem do bloco HORÁRIOS PARA ENTREGA E RETIRADA — o
 * texto sai de Minha Empresa (company_profile.pickup_hours, helper
 * companyPickupHours) e NÃO mais do turno do colaborador. Quem chama resolve o
 * texto (assíncrono, via getCompanyPickupHoursTextAsync) e passa em
 * extras.pickupHoursText; vazio cai no padrão dentro do helper (mesma regra do
 * fallback do material finalizado).
 * [0.0.1358] SEM saudação e SEM assinatura próprias: o bloco entra como texto
 * único dentro da mensagem composta (composeFinalMessage) — era a causa do
 * segundo texto com "Olá, ...!" repetido no final da mensagem de envio. Em pé
 * sozinho (proposta/OS desmarcada), composeFinalMessage prefixa a saudação.
 */
export function buildPickupHoursExtrasMessage(
  pickupHoursText: string,
  _client: ClientModel | null | undefined,
  channel: 'whatsapp' | 'email',
  _signature: string,
  _contactName?: string | null,
): string {
  const text = String(pickupHoursText || '').trim()

  let msg = ''
  msg +=
    channel === 'whatsapp'
      ? '⏰ *HORÁRIOS PARA ENTREGA E RETIRADA DE MERCADORIA*\n'
      : 'HORÁRIOS PARA ENTREGA E RETIRADA DE MERCADORIA\n'
  msg += `${text}\n`
  return channel === 'whatsapp' ? msg : msg.replace(/\*/g, '')
}

/**
 * Monta a mensagem final combinando a mensagem base (proposta/OS) com os blocos
 * extras escolhidos no modal — cada bloco só entra se estiver marcado.
 * `includeProposal` (padrão true): quando false, a mensagem base (proposta/OS)
 * sai da composição, que fica apenas com os blocos marcados.
 */
export function composeFinalMessage(
  baseMessage: string,
  extras: SendExtras,
  client: ClientModel | null | undefined,
  channel: 'whatsapp' | 'email',
  signature: string,
  contactName?: string | null,
): { message: string; extras: string[] } {
  const blocks: string[] = []
  const includeProposal = extras.includeProposal !== false
  let final = ''

  if (includeProposal) {
    final = baseMessage
  }

  if (extras.bank) {
    blocks.push('DADOS BANCÁRIOS/PIX')
    const block = buildBankExtrasMessage(extras.bank, client, channel, signature, contactName)
    final = final ? `${final}\n\n${block}` : block
  }
  if (extras.unit) {
    blocks.push('LOCALIZAÇÃO MATRIZ/FILIAL')
    const block = buildLocationExtrasMessage(extras.unit, client, signature, contactName)
    final = final ? `${final}\n\n${block}` : block
  }
  // [0.0.1358] HORÁRIO DE FUNCIONAMENTO: bloco SEM saudação/assinatura própria
  // (era a causa do segundo texto com "Olá, ...!" repetido no final). Em pé
  // sozinho (proposta/OS desmarcada), recebe a saudação canônica do cliente.
  if (extras.operatingHoursText && String(extras.operatingHoursText).trim()) {
    blocks.push('HORÁRIO DE FUNCIONAMENTO')
    const block = buildOperatingHoursExtrasMessage(
      String(extras.operatingHoursText).trim(),
      client,
      channel,
      signature,
      contactName,
    )
    final = final ? `${final}\n\n${block}` : `${buildGreeting(client, contactName)}\n\n${block}`
  }
  // [0.0.1356/0.0.1358] HORÁRIOS PARA ENTREGA E RETIRADA: texto de Minha Empresa
  // (extras.pickupHoursText, resolvido pelo formulário ANTES de montar o envio
  // via getCompanyPickupHoursTextAsync). O turno do colaborador não alimenta
  // mais este bloco. Bloco SEM saudação/assinatura própria — entra como texto
  // único dentro da mensagem; em pé sozinho, recebe a saudação canônica.
  if (extras.pickupHoursText && String(extras.pickupHoursText).trim()) {
    blocks.push('HORÁRIOS DE ENTREGA/RETIRADA')
    const block = buildPickupHoursExtrasMessage(
      String(extras.pickupHoursText).trim(),
      client,
      channel,
      signature,
      contactName,
    )
    final = final ? `${final}\n\n${block}` : `${buildGreeting(client, contactName)}\n\n${block}`
  }
  if (extras.includeWithdrawalHistory) {
    blocks.push('HISTÓRICO DE RETIRADA')
    const line =
      channel === 'whatsapp'
        ? '*HISTÓRICO DE RETIRADA:* segue em anexo o histórico de retiradas de mercadorias desta OS (PDF).'
        : 'HISTÓRICO DE RETIRADA: segue em anexo o histórico de retiradas de mercadorias desta OS (PDF).'
    final = final ? `${final}\n\n${line}` : line
  }

  // Nada marcado (nem proposta): mensagem vazia — o modal bloqueia esse caso,
  // mas a função devolve string vazia por segurança.
  if (!final) final = ''
  return { message: final, extras: blocks }
}

/** Assunto de e-mail para o bloco de dados bancários. */
export function bankExtrasEmailSubject(bank: BankModel): string {
  return `Dados Bancários MRT Busmar — ${bank.name}`
}

/**
 * [0.0.1270] Mensagem do envio DEDICADO do HISTÓRICO DE RETIRADA da OS (botão
 * de envio no Card 10 do histórico): resumo curto — saudação do cliente, nº da
 * OS, quantidade de retiradas e total de peças — com o PDF do histórico anexado.
 * NÃO inclui o conteúdo completo da OS (sem itens, valores ou link público).
 */
export function buildWithdrawalHistoryMessage(
  orderNumber: string,
  client: ClientModel | null | undefined,
  channel: 'whatsapp' | 'email',
  signature: string,
  contactName?: string | null,
  withdrawalCount?: number,
  totalPieces?: number,
): string {
  const num = String(orderNumber || '').trim()
  const title = `HISTÓRICO DE RETIRADA${num ? ` — OS ${num}` : ''}`
  let msg = ''
  msg += channel === 'whatsapp' ? `*${title}*\n\n` : `${title}\n\n`
  msg += `${buildGreeting(client, contactName)}\n\n`
  msg += 'Segue em anexo o PDF com o histórico de retiradas de mercadorias'
  msg += num ? ` da OS ${num}.\n` : '.\n'
  if (withdrawalCount && withdrawalCount > 0) {
    msg += `\n*Retiradas registradas:* ${withdrawalCount}\n`
  }
  if (totalPieces && totalPieces > 0) {
    msg += `*Total de peças retiradas:* ${totalPieces}\n`
  }
  msg += `\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,\n${signature}`
  return channel === 'whatsapp' ? msg : msg.replace(/\*/g, '')
}

/**
 * Normaliza o formato do documento (PDF/LINK) recebido do modal de envio.
 * Tudo que não for 'pdf' cai no padrão LINK.
 */
export function normalizeSendDocFormat(value: unknown): SendDocFormat {
  return value === 'pdf' ? 'pdf' : DEFAULT_SEND_DOC_FORMAT
}
