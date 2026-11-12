/**
 * Utilitários de payload para o seletor "O QUE ENVIAR" do SendRecipientModal
 * (proposta e OS): dados bancários/PIX e localização MATRIZ/FILIAL.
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
}

export function getBankPixQrUrlSafe(bank: BankModel | null | undefined): string | null {
  if (!bank || !bank.pix_qrcode) return null
  try {
    return pb.files.getURL(bank, bank.pix_qrcode, { thumb: '300x300' })
  } catch {
    return null
  }
}

/** Nome de exibição do destinatário (aceita cliente "livre" fora do cadastro). */
export function recipientDisplayName(client: ClientModel | null | undefined): string {
  const anyCli = client as any
  return (
    String(anyCli?.trade_name || anyCli?.name || 'CLIENTE')
      .trim()
      .toUpperCase() || 'CLIENTE'
  )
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
): string {
  const cleanKey = String(bank.pix_key || '').trim()
  const cleanAgency = String(bank.agency || '').trim()
  const cleanAccount = String(bank.account || '').trim()
  const bankNumber = String(bank.bank_number || '').trim()
  const clientName = recipientDisplayName(client)

  let msg = ''
  msg +=
    channel === 'whatsapp'
      ? '*DADOS BANCÁRIOS PARA PAGAMENTO*\n\n'
      : 'DADOS BANCÁRIOS PARA PAGAMENTO\n\n'
  msg += `Olá, ${clientName}!\n\nSeguem os dados bancários da MRT Busmar para pagamento:\n\n`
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
): string {
  const clientName = recipientDisplayName(client)
  const unitName = String(unit.nome || unit.tipo || '')
    .trim()
    .toUpperCase()
  const waze = buildWazeUrl(unit)
  const maps = buildMapsUrl(unit)

  let msg = ''
  msg += '*LOCALIZAÇÃO MRT BUSMAR*\n\n'
  msg += `Olá, ${clientName}!\n\n`
  msg += `Seguem os links de localização da unidade ${unitName}:\n\n`
  if (String(unit.endereco || '').trim()) {
    msg += `*Endereço:* ${buildUnitAddressQuery(unit)}\n\n`
  }
  if (waze) msg += `*Waze:* ${waze}\n`
  if (maps) msg += `*Google Maps:* ${maps}\n`
  msg += `\nQualquer dúvida, estamos à disposição.\n\nAtenciosamente,\n${signature}`
  return msg
}

/**
 * Monta a mensagem final combinando a mensagem base (proposta/OS) com os blocos
 * extras escolhidos (dados bancários e/ou localização).
 */
export function composeFinalMessage(
  baseMessage: string,
  extras: SendExtras,
  client: ClientModel | null | undefined,
  channel: 'whatsapp' | 'email',
  signature: string,
): { message: string; extras: string[] } {
  const blocks: string[] = []
  let final = baseMessage

  if (extras.bank) {
    blocks.push('DADOS BANCÁRIOS/PIX')
    final += `\n\n${buildBankExtrasMessage(extras.bank, client, channel, signature)}`
  }
  if (extras.unit) {
    blocks.push('LOCALIZAÇÃO MATRIZ/FILIAL')
    final += `\n\n${buildLocationExtrasMessage(extras.unit, client, signature)}`
  }
  return { message: final, extras: blocks }
}

/** Assunto de e-mail para o bloco de dados bancários. */
export function bankExtrasEmailSubject(bank: BankModel): string {
  return `Dados Bancários MRT Busmar — ${bank.name}`
}

/**
 * Normaliza o formato do documento (PDF/LINK) recebido do modal de envio.
 * Tudo que não for 'pdf' cai no padrão LINK.
 */
export function normalizeSendDocFormat(value: unknown): SendDocFormat {
  return value === 'pdf' ? 'pdf' : DEFAULT_SEND_DOC_FORMAT
}
