/**
 * sendPermissions.ts — permissões SEPARADAS por item do hub ENVIOS.
 * Coleção send_permissions: um registro por (user_email, item) com allowed = true/false.
 * Ausência de registro = LIBERADO (default true); Gerência/Administrador sempre veem tudo.
 * Itens: bancos, localizacao, proposta, ordem, agente_mensagens, envio_material_finalizado.
 */
import pb from '@/lib/pocketbase/client'
import { isUserAdmin } from '@/services/menuPermissions'
import type { User } from '@/hooks/use-auth'

export const SEND_ITEMS = [
  {
    key: 'bancos',
    label: 'DADOS BANCÁRIOS / PIX',
    description: 'ENVIO DE DADOS BANCÁRIOS E CHAVE PIX (/bancos)',
  },
  {
    key: 'localizacao',
    label: 'LOCALIZAÇÃO MATRIZ/FILIAL',
    description: 'COMPARTILHAR LOCALIZAÇÃO DAS UNIDADES (/producao/unidades)',
  },
  {
    key: 'proposta',
    label: 'PROPOSTA DE SERVIÇO',
    description: 'BOTÃO ENVIAR DENTRO DA PROPOSTA (WHATSAPP/E-MAIL)',
  },
  {
    key: 'ordem',
    label: 'ORDEM DE SERVIÇO',
    description: 'BOTÃO ENVIAR DENTRO DA OS (WHATSAPP/E-MAIL)',
  },
  {
    key: 'agente_mensagens',
    label: 'MENSAGENS DO AGENTE (PÓS-VENDA/COBRANÇA)',
    description: 'TELA DE MENSAGENS PRONTAS DO AGENTE (/agentes/mensagens)',
  },
  {
    key: 'envio_material_finalizado',
    label: 'MATERIAL FINALIZADO',
    description: 'ENVIO DE AVISO DE MATERIAL FINALIZADO DA OS (WHATSAPP/E-MAIL) NA CENTRAL /ENVIOS',
  },
] as const

export type SendItemKey = (typeof SEND_ITEMS)[number]['key']

export type SendPermissionsMap = Partial<Record<SendItemKey, boolean>>

/** Administrador/Gerência: bypass sempre — vê todos os itens de ENVIOS. */
export function hasSendAdminBypass(user: User | null | undefined): boolean {
  if (!user) return false
  if (isUserAdmin(user)) return true
  const email = String(user.email || '')
    .trim()
    .toLowerCase()
  return email === 'marcostraca@icloud.com'
}

export function sendItemEmail(user: User | null | undefined): string {
  return String(user?.email || '')
    .trim()
    .toLowerCase()
}

/** Carrega as permissões por item do usuário (mapa parcial: ausente = liberado). */
export async function fetchSendPermissions(email: string): Promise<SendPermissionsMap> {
  const map: SendPermissionsMap = {}
  if (!email) return map
  try {
    const rows = await pb.collection('send_permissions').getFullList({
      filter: `user_email = "${email}"`,
      requestKey: null,
    })
    rows.forEach((r: any) => {
      if (r?.item) map[r.item as SendItemKey] = Boolean(r.allowed)
    })
  } catch {
    /* coleção ainda não migrada — tudo liberado */
  }
  return map
}

/** Salva (cria ou atualiza) a permissão de um item para o usuário. */
export async function saveSendPermission(
  email: string,
  item: SendItemKey,
  allowed: boolean,
): Promise<void> {
  const existing = await pb
    .collection('send_permissions')
    .getFirstListItem(`user_email = "${email}" && item = "${item}"`, { requestKey: null })
    .catch(() => null)
  if (existing) {
    await pb.collection('send_permissions').update(existing.id, { allowed })
  } else {
    await pb.collection('send_permissions').create({ user_email: email, item, allowed })
  }
}
