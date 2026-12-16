/**
 * [0.0.1346] Mensagem de ACOMPANHAMENTO do envio da ficha de compra por LINK
 * PÚBLICO — mesma mecânica do envio da OS concluída (0.0.1161) e do material
 * finalizado (0.0.1294): texto curto com o nº CMP-XXXX + link público, SEM PDF
 * anexado. O link usa o share_token persistido na compra (compraPublicLink).
 */
import { formatDate2Digits } from '@/lib/formatters'
import type { CompraRecord } from '@/services/compras'
import { getCompraTotals, formatBRL } from '@/lib/comprasPrint'
import { buildCompraPublicLink } from '@/lib/compraPublicLink'

export function buildCompraLinkMessage(record: CompraRecord, token: string): string {
  const codigo = String(record.codigo_sequencial || '').trim() || 'NOVA COMPRA'
  const destino = `${record.unidade_destino}${record.setor_destino ? ` / ${record.setor_destino}` : ''}`
  const t = getCompraTotals(record)
  return [
    `*FICHA DE COMPRA ${codigo}* — MRT Busmar`,
    `Fornecedor: ${record.fornecedor_nome || 'NÃO DEFINIDO / COTAÇÃO'}`,
    `Destino: ${destino}`,
    `Data: ${formatDate2Digits(record.data_solicitacao)}`,
    `Total geral: ${formatBRL(t.geral)}`,
    '',
    `Acesse a ficha completa pelo link: ${buildCompraPublicLink(token)}`,
  ].join('\n')
}
