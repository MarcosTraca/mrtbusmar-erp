/**
 * [0.0.1172] Upload real dos anexos de COMENTÁRIO interno (PS/OS).
 *
 * Anexos de comentário chegam ao save como data-URL (base64) no estado do
 * formulário. Gravá-los dentro do JSON internal_comments estoura o limite de
 * payload do PocketBase e o save volta 400 "Failed to update record".
 *
 * Regra (igual aos anexos dos cards): anexo ≤1MB pode seguir no JSON, mas
 * anexo MAIOR vai SEMPRE por upload real (FormData no campo 'files' do mesmo
 * registro) e o JSON recebe só a URL pública. Nenhum data-URL de comentário
 * chega mais ao banco.
 */
import pb from '@/lib/pocketbase/client'

export interface CommentPendingAttachmentItem {
  id: string
  name?: string
  size?: number
  file_data?: string
  file_url?: string
  [key: string]: any
}

export interface CommentLikeItem {
  id: string
  attachments?: CommentPendingAttachmentItem[]
  [key: string]: any
}

/** True quando o anexo está pendente (conteúdo ainda como data-URL base64). */
export function isPendingCommentAttachmentData(
  a?: {
    file_data?: string
  } | null,
): boolean {
  return typeof a?.file_data === 'string' && a.file_data.startsWith('data:')
}

/** Converte um data-URL em Blob (mime fora da lista vai como application/octet-stream). */
function commentDataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(',')
  const mimeMatch = meta ? meta.match(/data:([^;]+)/) : null
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream'
  const allowed = new Set([
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.rar',
    'application/x-rar-compressed',
    'application/x-rar',
    'application/octet-stream',
    'image/vnd.dwg',
    'image/vnd.dxf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
  ])
  const blobType = allowed.has(mime) ? mime : 'application/octet-stream'
  const bin = atob(b64 || '')
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: blobType })
}

/**
 * Sobem os anexos pendentes (data-URL) maiores que 1MB como arquivos reais no
 * campo 'files' do registro e devolve os comentários com as URLs públicas nas
 * attachments correspondentes. Anexos ≤1MB ficam como estão (podem seguir no
 * JSON como hoje). Em caso de falha no upload, devolve os comentários como
 * vieram (o chamador decide — normalmente segue o save, já que ≤1MB seria
 * aceito; >1MB falho vai vazio para não estourar o PATCH).
 */
export async function uploadCommentPendingAttachments(
  collectionName: 'service_orders' | 'service_proposals',
  recordId: string,
  comments: CommentLikeItem[],
  maxInlineBytes: number = 1024 * 1024,
): Promise<CommentLikeItem[]> {
  if (!recordId || !Array.isArray(comments) || comments.length === 0) return comments || []

  // 1. Coleta todos os anexos pendentes >1MB de todos os comentários
  const toUpload: { commentId: string; attId: string; dataUrl: string; name?: string }[] = []
  for (const c of comments) {
    for (const a of Array.isArray(c?.attachments) ? c.attachments : []) {
      if (isPendingCommentAttachmentData(a)) {
        const approxBytes = Math.ceil(((a.file_data as string).length * 3) / 4)
        if (approxBytes > maxInlineBytes) {
          toUpload.push({
            commentId: c.id,
            attId: a.id,
            dataUrl: a.file_data as string,
            name: a.name,
          })
        }
      }
    }
  }
  if (toUpload.length === 0) return comments

  // 2. Um único FormData com todos os arquivos grandes
  try {
    const formData = new FormData()
    toUpload.forEach((item, i) => {
      const blob = commentDataUrlToBlob(item.dataUrl)
      const extRaw = (item.name || 'arquivo').split('.').pop() || ''
      const ext = /^[a-z0-9]{1,6}$/i.test(extRaw) ? extRaw.toLowerCase() : 'bin'
      const safeId = String(item.attId || `i${i}`).replace(/[^a-z0-9]/gi, '')
      const fname = `coment_${Date.now()}_${i}_${safeId}.${ext}`
      // [0.0.1201] 'files+' ANEXA à lista existente (PocketBase, record_crud.go);
      // sem o modificador o multipart SUBSTITUI a lista e apaga os arquivos que saíram.
      formData.append(
        'files+',
        new File([blob], fname, { type: blob.type || 'application/octet-stream' }),
      )
    })

    const updated = await pb.collection(collectionName).update<any>(recordId, formData)

    const storedFiles: string[] = Array.isArray(updated.files)
      ? updated.files
      : updated.files
        ? [updated.files]
        : []
    const latest = storedFiles.slice(-toUpload.length)

    const urlByAttId = new Map<string, string>()
    toUpload.forEach((item, i) => {
      const serverName = latest[i]
      let url = ''
      if (serverName) {
        try {
          url = pb.files.getUrl(updated, serverName)
        } catch {
          url = ''
        }
      }
      urlByAttId.set(item.attId, url)
    })

    // 3. Devolve os comentários com as URLs públicas nas attachments grandes
    return comments.map((c) => ({
      ...c,
      attachments: (Array.isArray(c.attachments) ? c.attachments : []).map((a) =>
        urlByAttId.has(a.id) ? { ...a, file_data: urlByAttId.get(a.id) || '' } : a,
      ),
    }))
  } catch (err) {
    console.error('Erro ao gravar anexos grandes de comentário no campo files:', err)
    // Falha no upload: devolve sem o conteúdo (>1MB nunca vai no JSON), mas preserva
    // os metadados — o comentário continua visível, sem o arquivo.
    return comments.map((c) => ({
      ...c,
      attachments: (Array.isArray(c.attachments) ? c.attachments : []).map((a) =>
        isPendingCommentAttachmentData(a) ? { ...a, file_data: '' } : a,
      ),
    }))
  }
}

/**
 * Sanitiza os anexos dos comentários para o payload: remove qualquer conteúdo
 * (data-URL/blob:) que sobrou — depois do upload real, o JSON só leva a URL.
 */
export function sanitizeCommentAttachmentsForPayload<T extends CommentLikeItem>(
  comments: T[],
): T[] {
  return (Array.isArray(comments) ? comments : []).map((c) => ({
    ...c,
    attachments: (Array.isArray(c.attachments) ? c.attachments : []).map((a) => {
      if (isPendingCommentAttachmentData(a)) {
        const { file_data: _fd, ...rest } = a
        return { ...rest, file_url: a.file_url || '' } as typeof a
      }
      if (typeof a.file_data === 'string' && a.file_data.length > 0) {
        const { file_data: _fd2, ...rest } = a
        return rest as typeof a
      }
      if ((a.file_url || '').startsWith('blob:')) {
        return { ...a, file_url: '' } as typeof a
      }
      return a
    }),
  }))
}
