import pb from '@/lib/pocketbase/client'

/**
 * [0.0.1169/0.0.1171/0.0.1172] Anexos dos cards dos formulários PS/OS chegam como
 * data-URL (base64) no estado. Gravá-los dentro do JSON attachments_data estoura o
 * limite de payload do PocketBase e o save volta 400 "Failed to update record". A
 * correção: nunca enviar data-URL no JSON — enviá-los como arquivos reais no campo
 * 'files' (sem whitelist de MIME desde a migração 1767500002) e guardar em
 * attachments_data apenas a URL pública.
 */

export interface PendingAttachmentItem {
  id: string
  name: string
  size?: number
  category?: string
  file_data?: string
  [key: string]: any
}

/** True quando o anexo está pendente (conteúdo ainda como data-URL base64). */
export function isPendingAttachmentData(a?: { file_data?: string } | null): boolean {
  return typeof a?.file_data === 'string' && a.file_data.startsWith('data:')
}

/** True quando existe algum anexo carregado como data-URL (ainda não gravado no campo files). */
export function hasPendingAttachmentData(attachments?: PendingAttachmentItem[] | null): boolean {
  return Array.isArray(attachments) && attachments.some((a) => isPendingAttachmentData(a))
}

/**
 * Remove o conteúdo base64 dos anexos pendentes (mantém os metadados) — usado
 * pontualmente fora do save, para que nenhum data-URL vá dentro do JSON.
 */
export function stripPendingAttachmentData<T extends { file_data?: string }>(
  attachments: T[],
): T[] {
  return (Array.isArray(attachments) ? attachments : []).map((a) => {
    if (isPendingAttachmentData(a)) {
      const { file_data: _omit, ...rest } = a
      return rest as T
    }
    return a
  })
}

/** Separa anexos pendentes (data-URL) dos já gravados (URL/arquivo). */
export function splitPendingAttachments(attachments: PendingAttachmentItem[]): {
  pending: PendingAttachmentItem[]
  stored: PendingAttachmentItem[]
} {
  const pending: PendingAttachmentItem[] = []
  const stored: PendingAttachmentItem[] = []
  for (const a of attachments) {
    if (isPendingAttachmentData(a)) {
      pending.push(a)
    } else {
      stored.push(a)
    }
  }
  return { pending, stored }
}

/**
 * Converte um data-URL em Blob (mimetypes fora da lista aceita vão como
 * application/octet-stream, também aceito pelo campo 'files').
 */
function attachmentDataUrlToBlob(dataUrl: string): Blob {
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
 * [0.0.1172] Cinta de segurança do payload: devolve os anexos SEM nenhum conteúdo
 * embutido no JSON. Nenhum anexo do save da PS/OS vai para o banco com conteúdo
 * (data-URL/base64 ou blob: de memória) — o conteúdo real sobe pelo campo 'files'
 * (upload real) e o JSON carrega só a referência (URL pública/nome do arquivo).
 */
export function sanitizeSavedAttachments<T extends { file_data?: string; file_url?: string }>(
  attachments: T[],
): T[] {
  return (Array.isArray(attachments) ? attachments : []).map((a) => {
    if (isPendingAttachmentData(a)) {
      const { file_data: _fd, ...rest } = a
      return {
        ...rest,
        file_url: a.file_url && !a.file_url.startsWith('blob:') ? a.file_url : '',
      } as T
    }
    if (typeof a.file_data === 'string' && a.file_data.length > 0) {
      const { file_data: _fd, ...rest } = a
      return rest as T
    }
    if ((a.file_url || '').startsWith('blob:')) {
      return { ...a, file_url: '' } as T
    }
    return a
  })
}

/**
 * Envia os anexos pendentes (data-URL) como arquivos reais no campo 'files' do registro
 * e devolve a lista completa com as URLs públicas no lugar dos data-URLs.
 */
export async function uploadAttachmentDataUrls(
  collectionName: 'service_orders' | 'service_proposals',
  recordId: string,
  attachments: PendingAttachmentItem[],
): Promise<PendingAttachmentItem[]> {
  if (!recordId || !Array.isArray(attachments) || attachments.length === 0) {
    return attachments
  }
  const { pending } = splitPendingAttachments(attachments)
  if (pending.length === 0) return attachments

  const formData = new FormData()
  pending.forEach((a, i) => {
    const blob = attachmentDataUrlToBlob(a.file_data as string)
    const extRaw = (a.name || 'arquivo').split('.').pop() || ''
    const ext = /^[a-z0-9]{1,6}$/i.test(extRaw) ? extRaw.toLowerCase() : 'bin'
    const safeId = String(a.id || `i${i}`).replace(/[^a-z0-9]/gi, '')
    const fname = `anexo_${Date.now()}_${i}_${safeId}.${ext}`
    // [0.0.1201] 'files+' ANEXA à lista existente do registro (PocketBase,
    // apis/record_crud.go): sem o modificador, o upload multipart SUBSTITUI a
    // lista inteira e o PB apaga do storage os arquivos que saíram — foi isso
    // que derrubou os legados_* da PS 2476/26. Com '+', arquivos antigos e
    // novos coexistem no campo 'files'.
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
  const latest = storedFiles.slice(-pending.length)

  const urlByAttachmentId = new Map<string, string>()
  pending.forEach((a, i) => {
    const serverName = latest[i]
    let url = ''
    if (serverName) {
      try {
        url = pb.files.getUrl(updated, serverName)
      } catch {
        url = ''
      }
    }
    urlByAttachmentId.set(a.id, url)
  })

  return attachments.map((a) =>
    urlByAttachmentId.has(a.id) ? { ...a, file_data: urlByAttachmentId.get(a.id) || '' } : a,
  )
}
