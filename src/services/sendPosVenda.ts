/**
 * sendPosVenda.ts — envio por WhatsApp/e-mail reutilizando o mecanismo do sistema
 * (mesmo padrão dos envios de dados bancários/proposta). Assinatura: só o nome.
 */
import pb from '@/lib/pocketbase/client'

const onlyDigits = (v: string) => (v || '').replace(/\D/g, '')

/** WhatsApp do sistema: abre direto no número (wa.me), editável antes do disparo. */
export function openWhatsapp(numero: string, mensagem: string): void {
  let digits = onlyDigits(numero)
  if (digits.length <= 11 && !digits.startsWith('55')) digits = '55' + digits
  const url = `https://wa.me/${digits}?text=${encodeURIComponent(mensagem)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** Mailto padrão do sistema (destinatário e corpo editáveis no cliente de e-mail). */
export function openEmail(email: string, assunto: string, mensagem: string): void {
  const url = `mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(mensagem)}`
  window.location.href = url
}

/** Registra o envio no histórico de alterações do sistema (best-effort). */
export async function registrarEnvio(params: {
  canal: 'whatsapp' | 'email'
  destinatario: string
  mensagem: string
  contexto: string
  nomeUsuario: string
}): Promise<void> {
  try {
    await pb.collection('system_changes').create({
      title: 'Envio Pós-venda & Cobrança',
      description: `Envio de ${params.contexto} por ${params.canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'} para ${params.destinatario} — por ${params.nomeUsuario}`,
      priority: 'Baixa',
      status: 'Registrada',
      author_name: params.nomeUsuario,
    })
  } catch {
    /* histórico é best-effort */
  }
}
