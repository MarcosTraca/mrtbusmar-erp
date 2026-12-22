import type { ProposalAttachmentCategory } from '@/services/serviceProposals'

/**
 * [0.0.1232] Os 4 blocos de anexos — padrão visual do card 6 da PS, adotado pelo
 * card 5 da OS. Mantém a MESMA taxonomia de categorias de sempre ('drawings',
 * 'fiscal_orders', 'payment_receipts', 'client_docs' + aliases) para NÃO perder
 * anexos antigos: o mapeamento abaixo é retrocompatível.
 */
export const ORDER_ATTACHMENT_BLOCKS: {
  category: ProposalAttachmentCategory
  title: string
  addButtonLabel: string
  emptyText: string
}[] = [
  {
    category: 'drawings',
    title: 'Desenhos e Projetos',
    addButtonLabel: '+ Anexar Desenhos',
    emptyText: 'Nenhum desenho ou projeto anexado.',
  },
  {
    category: 'fiscal_orders',
    title: 'Nota do cliente',
    addButtonLabel: '+ Anexar Nota',
    emptyText: 'Nenhuma nota anexada.',
  },
  {
    category: 'payment_receipts',
    title: 'Comprovantes de pagamento',
    addButtonLabel: '+ Anexar Comprovante',
    emptyText: 'Nenhum comprovante anexado.',
  },
  {
    category: 'client_docs',
    title: 'Doc. Cliente e Img.',
    addButtonLabel: '+ Anexar Documentos',
    emptyText: 'Nenhum documento ou imagem anexada.',
  },
]

/** Categorias antigas que caem no bloco "Doc. Cliente e Img." (nunca descartar). */
const CLIENT_DOCS_ALIASES = new Set<string>(['others', 'client_docs'])

/**
 * [0.0.1234] Opções de BLOCO DE DESTINO NA OS para o modal do Financeiro (anexos
 * direcionados): os 3 blocos que o Financeiro pode escolher — "Desenhos e Projetos"
 * fica de fora (distribuição vê/baixa, 0.0.1210). Sem marcação → 'fiscal_orders'
 * (comportamento legado: anexo genérico do Financeiro caía em "Nota do cliente").
 */
export const FINANCE_ORDER_BLOCK_OPTIONS: { value: string; label: string }[] = [
  { value: 'fiscal_orders', label: 'Nota do cliente' },
  { value: 'payment_receipts', label: 'Comprovantes de pagamento' },
  { value: 'client_docs', label: 'Doc. Cliente e Img.' },
]

/** Bloco padrão (legado) de um anexo do Financeiro sem marcação. */
export const FINANCE_DEFAULT_ORDER_BLOCK = 'fiscal_orders'

/**
 * Mapeia um anexo (novo ou legado) para o bloco correto:
 *  - 'drawings' → Desenhos e Projetos
 *  - 'fiscal_orders' → Nota do cliente
 *  - 'payment_receipts'/'payment_proof' → Comprovantes de pagamento
 *  - 'others' (legado da OS) e 'client_docs' → Doc. Cliente e Img.
 * Sem categoria conhecida → "Doc. Cliente e Img." (anexo nunca deixa de aparecer).
 */
export function resolveOrderAttachmentBlock(category?: string | null): ProposalAttachmentCategory {
  const cat = (category || '').trim()
  if (cat === 'drawings') return 'drawings'
  if (cat === 'fiscal_orders') return 'fiscal_orders'
  if (cat === 'payment_receipts' || cat === 'payment_proof') return 'payment_receipts'
  if (CLIENT_DOCS_ALIASES.has(cat)) return 'client_docs'
  return 'client_docs'
}

export interface OrderAttachmentBlockItem {
  id: string
  name: string
  category?: ProposalAttachmentCategory
  externalBadge?: 'Financeiro'
  [key: string]: any
}

/**
 * Divide a lista única de anexos da OS nas 4 listas dos blocos.
 *
 * [0.0.1391] FIX da duplicação entre blocos ("Desenhos e Projetos" vazava para
 * "Doc. Cliente e Img."): o espelho antigo PS→OS gravava o desenho também como
 * 'others'/'client_docs' e cada regravação da cópia (source 'ps_drawings') criava
 * uma entrada nova com URL nova. Agora cada NOME de arquivo é listado UMA única
 * vez — e quando o mesmo nome existe no bloco Desenhos e em outro bloco, vence o
 * de Desenhos (a cópia da PS é sempre categoria 'drawings').
 */
export function mapOrderAttachmentsToBlocks<T extends { category?: string | null; name?: string }>(
  attachments: T[],
): {
  drawings: T[]
  fiscal: T[]
  receipts: T[]
  clientDocs: T[]
} {
  const out: Record<string, T[]> = {
    drawings: [],
    fiscal: [],
    receipts: [],
    clientDocs: [],
  }
  // [0.0.1322] FIX do crash "Cannot read properties of undefined (reading 'push')":
  // nenhum bucket pode chegar undefined ao receber .push — o push é guardado: um
  // anexo anômalo é ignorado em vez de derrubar a página.
  // [0.0.1323] FIX do bug "dá como anexado mas não traz o anexo": o índice do
  // bucket era a CATEGORIA ('fiscal_orders'/'payment_receipts'/'client_docs') mas
  // as chaves de `out` são os BLOCOS ('fiscal'/'receipts'/'clientDocs') — os 3
  // buckets caíam em undefined e o guard do 0.0.1322 descartava o anexo em
  // silêncio (carga e render). Tradução categoria → chave do bucket explícita.
  const BUCKET_BY_BLOCK: Record<string, 'drawings' | 'fiscal' | 'receipts' | 'clientDocs'> = {
    drawings: 'drawings',
    fiscal_orders: 'fiscal',
    payment_receipts: 'receipts',
    client_docs: 'clientDocs',
  }

  const list = Array.isArray(attachments) ? attachments : []

  // 1ª passada: nomes que pertencem ao bloco Desenhos (vitóriosos em caso de
  // duplicação entre blocos — o desenho NUNCA vaza para Doc. Cliente e Img.)
  const drawingsNames = new Set<string>()
  for (const a of list) {
    if (resolveOrderAttachmentBlock(a?.category) !== 'drawings') continue
    const nm = String(a?.name || '')
      .trim()
      .toLowerCase()
    if (nm) drawingsNames.add(nm)
  }

  // 2ª passada: distribui nos blocos, deduplicando por nome
  const seenNameBlock = new Set<string>()
  for (const a of list) {
    const block = resolveOrderAttachmentBlock(a?.category)
    const bucketKey = BUCKET_BY_BLOCK[block] || 'clientDocs'
    const nm = String(a?.name || '')
      .trim()
      .toLowerCase()
    // mesmo nome em outro bloco quando o desenho já está em Desenhos → ignora
    if (nm && block !== 'drawings' && drawingsNames.has(nm)) continue
    // mesmo nome no MESMO bloco (cópias repetidas pela regravação) → só a 1ª fica
    const dedupeKey = nm ? `${nm}|${bucketKey}` : ''
    if (dedupeKey) {
      if (seenNameBlock.has(dedupeKey)) continue
      seenNameBlock.add(dedupeKey)
    }
    const bucket = out[bucketKey]
    if (Array.isArray(bucket)) bucket.push(a)
  }
  return out as {
    drawings: T[]
    fiscal: T[]
    receipts: T[]
    clientDocs: T[]
  }
}
