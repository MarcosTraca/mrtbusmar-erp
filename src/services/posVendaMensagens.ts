/**
 * posVendaMensagens.ts — mensagens prontas (nível 1: revisão humana antes do disparo).
 * Tom cordial até 15 dias de atraso; formal acima de 15. Assinatura: APENAS o nome.
 */
import { formatCurrencyBRL as formatCurrency } from '@/lib/formatters'
import type { PosVendaOS, TituloCobranca } from '@/services/posVendas'
import type { BankInfo } from '@/services/posVendaBancos'

const LIMITE_CORDIAL_DIAS = 15

const dataBR = (iso: string) => {
  if (!iso) return ''
  const [y, m, d] = iso.substring(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function buildMensagemPosVenda(os: PosVendaOS, nomeUsuario: string): string {
  return [
    `Olá, ${os.clientName}! Tudo bem?`,
    '',
    `Aqui é ${nomeUsuario}, da MRT Busmar. Estamos passando para saber como ficou o serviço da ordem nº ${os.number}, entregue em ${dataBR(os.deliveredAt)}.`,
    '',
    'Seu retorno é muito importante para nós: ficou alguma dúvida, precisamos de algum ajuste ou está tudo certo?',
    'Estamos à disposição para o que for necessário!',
    '',
    `${nomeUsuario}`,
  ].join('\n')
}

export function buildMensagemCobranca(
  titulo: TituloCobranca,
  nomeUsuario: string,
  banco: BankInfo | null,
): string {
  const dias = titulo.diasAtraso
  const formal = dias > LIMITE_CORDIAL_DIAS
  const ref = [
    titulo.invoiceNumber ? `NF nº ${titulo.invoiceNumber}` : '',
    titulo.orderNumber ? `OS nº ${titulo.orderNumber}` : '',
  ]
    .filter(Boolean)
    .join(' — ')

  if (dias <= 0) {
    // A vencer (hoje ou próximos 3 dias)
    const linhas = [
      `Olá, ${titulo.clientName}! Tudo bem?`,
      '',
      `Aqui é ${nomeUsuario}, da MRT Busmar. Passando apenas para lembrar do título${
        ref ? ` (${ref})` : ''
      } referente a "${titulo.descricao}", no valor de ${formatCurrency(titulo.amount)}, com vencimento em ${dataBR(titulo.dueDate)}.`,
      '',
      'Caso já esteja programado, por favor desconsidere esta mensagem.',
    ]
    if (banco) {
      linhas.push('', buildBlocoBancario(banco))
    }
    linhas.push('', `${nomeUsuario}`)
    return linhas.join('\n')
  }

  if (!formal) {
    const linhas = [
      `Olá, ${titulo.clientName}! Tudo bem?`,
      '',
      `Aqui é ${nomeUsuario}, da MRT Busmar. Verificamos em nosso controle que o título${
        ref ? ` (${ref})` : ''
      } referente a "${titulo.descricao}", no valor de ${formatCurrency(titulo.amount)}, venceu em ${dataBR(titulo.dueDate)} e consta em aberto há ${dias} dia(s).`,
      '',
      'Se o pagamento já foi realizado, por favor desconsidere esta mensagem — caso contrário, ficamos à disposição para ajudar na regularização.',
    ]
    if (banco) {
      linhas.push('', buildBlocoBancario(banco))
    }
    linhas.push('', `${nomeUsuario}`)
    return linhas.join('\n')
  }

  const linhas = [
    `Prezado(a) ${titulo.clientName},`,
    '',
    `Entramos em contato da MRT Busmar para formalizar a comunicação referente ao título${
      ref ? ` (${ref})` : ''
    } relativo a "${titulo.descricao}", no valor de ${formatCurrency(titulo.amount)}, com vencimento em ${dataBR(titulo.dueDate)} — atualmente com ${dias} dias de atraso e pendente de regularização.`,
    '',
    'Solicitamos, por gentileza, a quitação ou a manifestação sobre o prazo de regularização no menor intervalo possível, a fim de evitarmos medidas adicionais de cobrança.',
  ]
  if (banco) {
    linhas.push('', buildBlocoBancario(banco))
  }
  linhas.push('', 'Permanecemos à disposição.', '', `${nomeUsuario}`)
  return linhas.join('\n')
}

export function buildBlocoBancario(banco: BankInfo): string {
  const partes = [`🏦 ${banco.name}`]
  if (banco.agency) partes.push(`Agência: ${banco.agency}`)
  if (banco.account) partes.push(`Conta: ${banco.account}`)
  if (banco.pix_key) partes.push(`Chave PIX (${banco.pix_key_type || 'Chave'}): ${banco.pix_key}`)
  if (banco.pixQrcodeUrl) partes.push(`QR Code PIX: ${banco.pixQrcodeUrl}`)
  return partes.join('\n')
}

export { dataBR }
