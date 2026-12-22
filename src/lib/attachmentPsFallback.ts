import pb from '@/lib/pocketbase/client'
import { resolveAttachmentFileUrl, type AttachmentRecordRef } from '@/lib/attachmentFileResolve'

/**
 * [0.0.1377] Fallback de DOWNLOAD de anexo copiado da PS para a OS.
 *
 * Sintoma: anexo de desenho copiado PS→OS baixava como "_conteudo_indisponivel.txt"
 * — o registro da OS tinha só a REFERÊNCIA (attachments_data) sem conteúdo
 * baixável. Este módulo busca o arquivo REAL na PS de origem (vínculo via
 * ref_proposal_number, com fallback no description do espelho PS→OS) e dispara
 * o download a partir de lá. O aviso .txt vira último recurso: só sai quando
 * nem a PS de origem tem o conteúdo.
 */

const onlyDigits = (s: string) => String(s || '').replace(/\D/g, '')

/** Ref da PS vinculada à OS: ref_proposal_number, com fallback no description. */
function extractOrderProposalRef(order: any): string {
  const ref = String(order?.ref_proposal_number || '').trim()
  if (ref) return ref
  const m = String(order?.description || '').match(
    /Prop\.?\s*Serv\.?\s*n?[ºo°]?\s*(\d+\s*\/\s*\d{2,4})/i,
  )
  return m ? m[1].replace(/\s+/g, '') : ''
}

function parseRefParts(ref: string): { seq: string; yearSuffix: string } | null {
  const m = ref.match(/(\d+)\s*\/\s*(\d{2,4})/)
  if (!m) return null
  return { seq: m[1], yearSuffix: m[2].slice(-2) }
}

/** Localiza o registro da PS pelo número (ex.: "PS nº 1227/26" ou "1227/26"). */
async function loadLinkedProposal(order: any): Promise<any | null> {
  const parts = parseRefParts(extractOrderProposalRef(order))
  if (!parts) return null
  const safeSeq = onlyDigits(parts.seq)
  if (!safeSeq) return null
  try {
    const recs = await pb.collection('service_proposals').getFullList<any>({
      filter: `number ~ '${safeSeq}/${parts.yearSuffix}'`,
      fields: 'id,collectionId,collectionName,number,attachments_data,files',
    })
    for (const rec of recs) {
      if (String(rec.number || '').includes(`${safeSeq}/${parts.yearSuffix}`)) return rec
    }
    return recs.length === 1 ? recs[0] : null
  } catch {
    return null
  }
}

function parseProposalAttachmentsRaw(data: any): any[] {
  if (!data) return []
  if (Array.isArray(data)) return data
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

const normalizeName = (s: string) =>
  String(s || '')
    .trim()
    .toLowerCase()

/** Casa o anexo da OS com o anexo original da PS: nome, nome sem extensão, extensão. */
function findMatchingProposalAttachment(att: any, proposalAtts: any[]): any | null {
  const target = normalizeName(att?.source_name || att?.name)
  if (target) {
    const exact = proposalAtts.find((a) => normalizeName(a?.name) === target)
    if (exact) return exact
    const baseTarget = target.replace(/\.[^.]+$/, '')
    const byBase = proposalAtts.filter(
      (a) => normalizeName(a?.name).replace(/\.[^.]+$/, '') === baseTarget,
    )
    if (byBase.length >= 1) return byBase[0]
  }
  const ext = (att?.name || '').split('.').pop()?.toLowerCase() || ''
  if (ext) {
    const byExt = proposalAtts.filter(
      (a) =>
        (
          String(a?.name || '')
            .split('.')
            .pop() || ''
        ).toLowerCase() === ext,
    )
    if (byExt.length === 1) return byExt[0]
  }
  return null
}

/**
 * Tenta baixar o anexo a partir da PS vinculada à OS. Retorna true quando o
 * download do conteúdo REAL foi disparado; false quando a PS de origem não
 * tem o arquivo (o chamador segue para o fluxo/fallback normal).
 */
export async function tryDownloadFromLinkedProposal(
  att: { name?: string; source_name?: string; id?: string },
  orderRecord?: any | null,
): Promise<boolean> {
  if (!orderRecord?.id) return false
  const proposal = await loadLinkedProposal(orderRecord)
  if (!proposal) return false
  const proposalAtts = parseProposalAttachmentsRaw(proposal.attachments_data)
  if (proposalAtts.length === 0) return false
  const match = findMatchingProposalAttachment(att, proposalAtts)
  if (!match) return false

  const psRecord: AttachmentRecordRef = {
    id: proposal.id,
    collectionId: proposal.collectionId,
    collectionName: proposal.collectionName || 'service_proposals',
    files: proposal.files,
  }
  const name = String(att.name || match.name || 'anexo').trim()

  // Conteúdo embutido (data-URL) guardado na própria PS
  if (String(match.file_data || '').startsWith('data:')) {
    const { downloadAttachmentSafely } = await import('@/lib/attachmentDownload')
    await downloadAttachmentSafely({ name, file_data: String(match.file_data) }, null)
    return true
  }

  const url = resolveAttachmentFileUrl(match, psRecord)
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/api/')) {
    const absolute =
      /^\/?api\//.test(url) && pb.baseUrl
        ? `${pb.baseUrl.replace(/\/$/, '')}/${url.replace(/^\//, '')}`
        : url
    const headers: Record<string, string> = {}
    if (pb.authStore.token) headers['Authorization'] = pb.authStore.token
    const res = await fetch(absolute, { method: 'GET', headers })
    if (!res.ok) return false
    const blob = await res.blob()
    if (!blob || blob.size === 0) return false
    const { triggerBlobDownload } = await import('@/lib/attachmentDownload')
    triggerBlobDownload(blob, name)
    return true
  }

  return false
}
