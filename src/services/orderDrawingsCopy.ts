import pb from '@/lib/pocketbase/client'
import { parseProposalAttachments, type ProposalAttachmentItem } from '@/services/serviceProposals'
import { parseOrderAttachments } from '@/services/serviceOrders'

/**
 * [0.0.1237] GERAR OS → Desenhos e Projetos para a Produção/Distribuição.
 *
 * Regra do usuário: a PS NÃO alimenta a produção — só a OS GERADA libera os
 * arquivos. Ao gerar a OS (createMirrorServiceOrder), os anexos da categoria
 * 'drawings' (Desenhos e Projetos) da PS são copiados para o attachments_data
 * da OS — o MESMO mecanismo que a Distribuição já consome (0.0.1210: bloco
 * 'drawings' com DWG/DXF/PDF/imagens, download por downloadOrderAttachment).
 *
 * O conteúdo real do arquivo NUNCA vai no JSON: cada anexo da PS é baixado da
 * URL pública gravada no attachments_data dela (padrão upload→save da 0.0.1175/
 * 0.0.1176, sem base64) e reenviado como arquivo real no campo 'files' da OS
 * recém-criada. O JSON da OS recebe apenas a URL pública do novo arquivo.
 */

const ORDER_DRAWINGS_COPY_TAG = 'ps_drawings'

function proposalRecordFileBase(proposal: any): string | null {
  const collectionId = proposal?.collectionId || ''
  if (!proposal?.id || !collectionId) return null
  return `${String(pb.baseUrl || '').replace(/\/$/, '')}/api/files/${collectionId}/${proposal.id}/`
}

/**
 * Copia os anexos 'drawings' da PS para a OS recém-criada.
 * - Sem desenhos na PS: no-op (gera normalmente, sem bloco vazio).
 * - Idempotente: um anexo já copiado (marcado com source: 'ps_drawings') nunca
 *   é copiado de novo — se a OS já existir, nada se repete.
 * - Falha em UM anexo não derruba a cópia dos demais nem a geração da OS.
 */
export async function copyProposalDrawingsToOrder(proposal: any, orderId: string): Promise<number> {
  if (!proposal || !orderId) return 0

  // Anexos ATUAIS da OS (idempotência: nunca duplicar o que já foi copiado)
  let currentOrderAtts: any[] = []
  try {
    currentOrderAtts = parseOrderAttachments(
      (
        await pb
          .collection('service_orders')
          .getOne<any>(orderId, { fields: 'id,attachments_data' })
      ).attachments_data,
    )
  } catch {
    currentOrderAtts = []
  }
  const alreadyCopied = new Set(
    currentOrderAtts
      .filter((a: any) => (a?.source || '') === ORDER_DRAWINGS_COPY_TAG)
      .map((a: any) =>
        String(a?.source_name || a?.name || '')
          .trim()
          .toLowerCase(),
      )
      .filter(Boolean),
  )

  // Desenhos da PS: os que a Distribuição usaria (categoria 'drawings')
  const proposalAtts: ProposalAttachmentItem[] = parseProposalAttachments(
    (proposal as any).attachments_data,
  )
  const drawings = proposalAtts.filter((a) => a.category === 'drawings')
  if (drawings.length === 0) return 0

  // Base de URL dos arquivos do registro da PS (a URL gravada no anexo é o
  // caminho principal; o base do record cobre o caso do file_url relativo).
  const fileBase = proposalRecordFileBase(proposal)

  let copied = 0
  for (const att of drawings) {
    try {
      const attName = (att.name || 'arquivo').trim()
      const dedupeKey = attName.toLowerCase()
      if (alreadyCopied.has(dedupeKey)) continue

      // 1. Conteúdo real: baixa da URL pública gravada na PS (file_data/file_url).
      //    Sem conteúdo resolvido, o anexo é PULADO — nunca vai base64 no JSON.
      const rawUrl = (att.file_data || att.file_url || '').trim()
      const url = rawUrl.startsWith('data:')
        ? ''
        : rawUrl.startsWith('http') || rawUrl.startsWith('/api/')
          ? rawUrl.startsWith('/api/')
            ? `${String(pb.baseUrl || '').replace(/\/$/, '')}${rawUrl}`
            : rawUrl
          : fileBase
            ? `${fileBase}${encodeURIComponent(rawUrl)}`
            : ''
      if (!url) continue

      const res = await fetch(url)
      if (!res.ok) continue
      const blob = await res.blob()
      if (!blob || blob.size === 0) continue

      // 2. Reenvio como arquivo real no campo 'files' da OS (files+ = anexa,
      //    não substitui a lista existente — padrão 0.0.1201).
      const extRaw = attName.split('.').pop() || ''
      const ext = /^[a-z0-9]{1,6}$/i.test(extRaw) ? extRaw.toLowerCase() : 'bin'
      const safeId = String(att.id || '').replace(/[^a-z0-9]/gi, '') || `c${copied}`
      const fname = `anexo_${Date.now()}_${copied}_${safeId}.${ext}`
      const fd = new FormData()
      fd.append(
        'files+',
        new File([blob], fname, { type: blob.type || 'application/octet-stream' }),
      )
      const updated = await pb.collection('service_orders').update<any>(orderId, fd)

      // 3. URL pública do arquivo que acabou de subir (último da lista 'files')
      const storedFiles: string[] = Array.isArray(updated.files)
        ? updated.files
        : updated.files
          ? [updated.files]
          : []
      const serverName = storedFiles[storedFiles.length - 1]
      let publicUrl = ''
      if (serverName) {
        try {
          publicUrl = pb.files.getUrl(updated, serverName)
        } catch {
          publicUrl = ''
        }
      }
      if (!publicUrl) continue

      // 4. Metadados no attachments_data da OS (só referência, sem conteúdo)
      const nextAtts = [
        ...currentOrderAtts,
        {
          id: `pscopy_${Date.now()}_${copied}_${safeId}`,
          name: attName,
          size: blob.size,
          category: 'drawings',
          uploadedAt: new Date().toISOString(),
          file_url: publicUrl,
          file_data: publicUrl,
          source: ORDER_DRAWINGS_COPY_TAG,
          source_name: attName,
        },
      ]
      await pb.collection('service_orders').update(orderId, {
        attachments_data: JSON.stringify(nextAtts),
      })
      currentOrderAtts = nextAtts
      alreadyCopied.add(dedupeKey)
      copied += 1
    } catch (attErr) {
      console.warn('[0.0.1237] Falha ao copiar anexo de desenhos PS→OS:', attErr)
    }
  }

  return copied
}
