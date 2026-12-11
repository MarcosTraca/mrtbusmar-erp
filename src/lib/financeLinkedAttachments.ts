import pb from '@/lib/pocketbase/client'
import { enrichAttachmentsWithResolvedFiles } from '@/lib/attachmentFileResolve'
import {
  FINANCE_DEFAULT_ORDER_BLOCK,
  resolveOrderAttachmentBlock,
} from '@/lib/orderAttachmentBlocks'

/**
 * [0.0.1211] Anexos de NOTA FISCAL (XML/PDF) e PEDIDO DE COMPRA (OC) gravados no
 * FINANCEIRO (finance_entries, campo 'files' via FormData / files+ — padrão 0.0.1201),
 * expostos para visualização/download dentro da OS e da PS.
 *
 * O vínculo financeiro ↔ OS é gravado em finance_entries.service_order (id) e/ou
 * finance_entries.order_number (texto). Para a PS NÃO existe campo de vínculo no
 * schema (conferido no schema.json 0.0.1213): o lançamento gerado da OS traz a PS
 * na description ("Recebimento OS nº X/YY · Ref. PS nº ZZZZ/AA"), então o vínculo
 * da PS é feito por description ~ "PS nº ZZZZ/AA" e/ou pelo número da OS vinculada
 * (ref_order_number). A leitura NUNCA altera o registro financeiro: os anexos são
 * projetados em memória com a URL real resolvida pelo resolvedor (0.0.1199) a
 * partir do campo 'files' de cada finance_entry.
 */

/**
 * [0.0.1240] Categorias que o FINANCEIRO enxerga nos anexos vinculados (da OS e da
 * PS): Nota do cliente, Comprovantes de pagamento e Doc. Cliente e Img. Desenhos e
 * Projetos ('drawings') são EXCLUSIVOS da Produção/Distribuição (regra do usuário)
 * e nunca aparecem no modal do Financeiro.
 */
export function filterFinanceLinkedAttachments<T extends { category?: string | null }>(
  attachments: T[],
): T[] {
  return (Array.isArray(attachments) ? attachments : []).filter(
    (a) => resolveOrderAttachmentBlock(a?.category) !== 'drawings',
  )
}

export interface FinanceLinkedAttachment {
  id: string
  name: string
  category: string
  file_data?: string
  file_url?: string
  source: 'financeiro'
  finance_entry_id: string
  uploadedAt?: string
  // [0.0.1234] Bloco de destino na OS (orderAttachmentBlocks): marcado pelo
  // Financeiro ao anexar (attachments_meta[].order_block). Sem marcação →
  // 'fiscal_orders' (comportamento legado: tudo caía em "Nota do cliente").
  order_block?: string
}

interface FinanceEntryRecord {
  id: string
  collectionId?: string
  collectionName?: string
  attachments?: unknown
  attachments_meta?: unknown
}

interface AttachmentMetaEntry {
  fileName?: string
  category?: string
  uploadedAt?: string
  order_block?: string
}

function parseStoredFileList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.filter((f): f is string => typeof f === 'string' && f.trim() !== '')
  }
  if (typeof v === 'string' && v.trim() !== '') {
    try {
      const parsed = JSON.parse(v)
      if (Array.isArray(parsed)) {
        return parsed.filter((f): f is string => typeof f === 'string' && f.trim() !== '')
      }
      return [String(parsed)]
    } catch {
      return [v]
    }
  }
  return []
}

function parseMetaList(v: unknown): AttachmentMetaEntry[] {
  let raw: unknown = v
  if (typeof v === 'string' && v.trim() !== '') {
    try {
      raw = JSON.parse(v)
    } catch {
      raw = null
    }
  }
  if (!Array.isArray(raw)) return []
  return raw.filter((m): m is AttachmentMetaEntry => !!m && typeof m === 'object')
}

/** Categoria exibida no card de anexos fiscais da OS/PS. */
function resolveDisplayCategory(fileName: string, metaCategory: string): string {
  const cat = (metaCategory || '').trim()
  const up = cat.toUpperCase()
  const stem = (fileName || '').replace(/\.[a-z0-9]{1,6}$/i, '')
  const nameIsOc = /\boc\b/i.test(stem) || /\bpedido\b/i.test(stem)
  if (up.includes('PEDIDO') || up.includes('ORDEM DE COMPRA') || up === 'OC') {
    return 'Pedido de Compra (OC)'
  }
  // OC anexada no financeiro sem categoria dedicada (só 'Outros'/vazio) — o nome manda
  if (nameIsOc && (up === '' || up === 'OUTROS')) return 'Pedido de Compra (OC)'
  if (cat) return cat
  return 'Anexo Financeiro'
}

/**
 * Busca os registros financeiros vinculados:
 *  - OS: por service_order (id) e/ou order_number (texto "OS nº X/YY");
 *  - PS: por description ~ "PS nº ZZZZ/AA" (o vínculo da PS vive na description
 *    do lançamento gerado da OS — finance_entries NÃO tem campo de PS) e/ou
 *    pelo número da OS vinculada (ref_order_number da PS).
 */
export async function fetchFinanceLinkedEntries(opts: {
  serviceOrderId?: string
  orderNumber?: string
  proposalNumber?: string
}): Promise<FinanceEntryRecord[]> {
  const filters: string[] = []
  const soId = (opts.serviceOrderId || '').trim()
  const onum = (opts.orderNumber || '').trim()
  const pnum = (opts.proposalNumber || '').trim()
  if (soId) filters.push(`service_order = "${soId}"`)
  if (onum) filters.push(`order_number ~ "${onum}"`)
  if (pnum) filters.push(`description ~ "${pnum}"`)
  if (!filters.length) return []
  const results = await Promise.all(
    filters.map((f) =>
      pb
        .collection('finance_entries')
        .getList(1, 50, { filter: f, sort: '-updated' })
        .then((res) => (res?.items || []) as FinanceEntryRecord[])
        .catch(() => [] as FinanceEntryRecord[]),
    ),
  )
  const byId = new Map<string, FinanceEntryRecord>()
  for (const list of results) {
    for (const e of list) byId.set(e.id, e)
  }
  return Array.from(byId.values())
}

/**
 * Lista consolidada dos anexos de NF/OC do Financeiro para uma OS/PS, já com a
 * URL pública real resolvida (enrichAttachmentsWithResolvedFiles sobre o campo
 * 'files' de CADA finance_entry). Falha de rede devolve [] — nunca derruba a tela.
 */
export async function loadFinanceLinkedAttachments(opts: {
  serviceOrderId?: string
  orderNumber?: string
  proposalNumber?: string
}): Promise<FinanceLinkedAttachment[]> {
  // [0.0.1322] FIX do crash "Cannot read properties of undefined (reading 'push')"
  // na ficha da OS: a lista de lançamentos e cada campo de anexos tolera registro
  // legado (campo ausente/null) — nada quebra, lista vazia é estado válido.
  const fetchedEntries = await fetchFinanceLinkedEntries(opts)
  const entries = Array.isArray(fetchedEntries) ? fetchedEntries : []
  const out: FinanceLinkedAttachment[] = []
  const seen = new Set<string>()
  for (const entry of entries) {
    const files = parseStoredFileList(entry.attachments)
    const metas = parseMetaList(entry.attachments_meta)
    const items = files.map((stored, i) => {
      const meta = metas[i] || {}
      const name = (meta.fileName || '').trim() || stored
      return {
        id: `fin_${entry.id}_${i}`,
        name,
        category: resolveDisplayCategory(name, meta.category || ''),
        file_data: '',
        file_url: '',
        source: 'financeiro' as const,
        finance_entry_id: entry.id,
        uploadedAt: meta.uploadedAt,
        order_block: meta.order_block
          ? resolveOrderAttachmentBlock(meta.order_block)
          : FINANCE_DEFAULT_ORDER_BLOCK,
      }
    })
    const enriched = enrichAttachmentsWithResolvedFiles(items as any, {
      id: entry.id,
      collectionId: entry.collectionId || '',
      collectionName: 'finance_entries',
      files: files as any,
    }) as FinanceLinkedAttachment[]
    for (const it of enriched) {
      const key = `${it.finance_entry_id}|${it.name}`
      if (seen.has(key)) continue
      seen.add(key)
      out.push(it)
    }
  }
  return out
}
