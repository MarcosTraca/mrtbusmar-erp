/**
 * [0.0.1346] LINK PÚBLICO da FICHA DE COMPRA — mesmo modelo da OS
 * (/os/:token + share_token): a página /compra/:token abre sem login, o
 * backend resolve o token pela rota pública /backend/v1/mrt/compra-link/:token
 * (hook compra_public_routes.pb.js). Nada de PDF anexado: WhatsApp e e-mail
 * levam a mensagem com o link (mesma mecânica da OS concluída 0.0.1161).
 */
import pb from '@/lib/pocketbase/client'
import type { CompraRecord } from '@/services/compras'
import type { CompanyProfileModel } from '@/services/companyProfile'

/** Forma resumida da ficha devolvida pela rota pública (dados seguros da ficha impressa). */
export interface CompraPublicPayload {
  compra: {
    id: string
    codigo_sequencial?: string
    solicitante_nome?: string
    unidade_destino?: string
    setor_destino?: string
    fornecedor_nome?: string
    fornecedor_cnpj?: string
    fornecedor_contato?: string
    prioridade?: string
    status?: string
    data_solicitacao?: string
    data_prevista?: string
    forma_pagamento?: string
    valor_total?: number | string
    itens?: Array<{
      descricao?: string
      quantidade?: number
      unidade_medida?: string
      valor_unitario?: number
      valor_total?: number
      ipi?: number
      ipi_valor?: number
    }>
    observacoes?: string
    observacoes_negrito?: boolean
  }
  company: {
    trade_name?: string
    legal_name?: string
    company_name?: string
    cnpj?: string
    phone?: string
    whatsapp?: string
    email?: string
    website?: string
    address?: string
    number?: string
    complement?: string
    neighborhood?: string
    city?: string
    state?: string
    postal_code?: string
    logo?: string
    logo_url?: string
  } | null
}

/** Caminho da página pública da ficha de compra. */
export function compraPublicPath(token: string): string {
  return `/compra/${token}`
}

/** Link público ABSOLUTO da ficha de compra (para WhatsApp/e-mail). */
export function buildCompraPublicLink(token: string): string {
  return `${window.location.origin}${compraPublicPath(token)}`
}

/**
 * Garante que a compra tenha um share_token persistido — gera uma vez e grava
 * na coleção compras (mesma idempotência de service_orders.share_token):
 * chamar em todo envio é seguro, o token NÃO muda.
 */
export async function ensureCompraShareToken(compraId: string): Promise<string> {
  const rec = await pb
    .collection('compras')
    .getOne<CompraRecord & { share_token?: string }>(compraId)
  const existing = String((rec as any).share_token || '').trim()
  if (existing) return existing
  const token = `cmp_${crypto.randomUUID().replace(/-/g, '')}`
  await pb.collection('compras').update(compraId, { share_token: token })
  return token
}

/**
 * Busca pública da ficha (sem login): rota do hook compra_public_routes.pb.js
 * resolve compras.share_token e devolve compra + perfil da empresa.
 */
export async function getPublicCompraByToken(token: string): Promise<CompraPublicPayload> {
  const res = await fetch(`${pb.baseUrl}/backend/v1/mrt/compra-link/${encodeURIComponent(token)}`, {
    method: 'GET',
  })
  if (!res.ok) {
    throw new Error(`ficha de compra não encontrada (${res.status})`)
  }
  return (await res.json()) as CompraPublicPayload
}
