import pb from '@/lib/pocketbase/client'

/**
 * Mapeia extensão do arquivo para MIME type adequado
 */
function getMimeType(filename: string, fallback?: string): string {
  const ext = (filename.split('.').pop() || '').toLowerCase()
  switch (ext) {
    case 'dwg':
    case 'dxf':
      return 'application/octet-stream'
    case 'pdf':
      return 'application/pdf'
    case 'png':
      return 'image/png'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'webp':
      return 'image/webp'
    case 'zip':
      return 'application/zip'
    case 'rar':
      return 'application/x-rar-compressed'
    case 'doc':
      return 'application/msword'
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    case 'xls':
      return 'application/vnd.ms-excel'
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    case 'txt':
    case 'csv':
      return 'text/plain;charset=utf-8'
    default:
      return fallback || 'application/octet-stream'
  }
}

/**
 * Dispara o download de um Blob binário diretamente no navegador.
 * [0.0.1377] Exportada: reusada pelo fallback PS→OS (attachmentPsFallback.ts).
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const blobUrl = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = blobUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  // removeChild pode falhar ("não é filho desse nó") se algo externo mexeu no body
  // entre o append e o click — o download já disparou, então apenas ignore.
  try {
    document.body.removeChild(a)
  } catch {
    /* nó já removido fora do controle deste código */
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 3000)
}

/**
 * Converte DataURL em Blob binário com integridade byte-a-byte (Uint8Array via atob)
 */
function dataUrlToBinaryBlob(dataUrl: string, filename: string): Blob {
  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx === -1) {
    throw new Error('DataURL inválida')
  }

  const header = dataUrl.slice(0, commaIdx)
  const rawData = dataUrl.slice(commaIdx + 1)
  const isBase64 = header.includes(';base64')
  const headerMime = header.split(';')[0]?.replace('data:', '') || ''
  const mimeType = getMimeType(filename, headerMime)

  if (isBase64) {
    const binaryStr = atob(rawData)
    const len = binaryStr.length
    const bytes = new Uint8Array(len)
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryStr.charCodeAt(i)
    }
    return new Blob([bytes], { type: mimeType })
  }

  // URL encoded não base64
  const decoded = decodeURIComponent(rawData)
  return new Blob([decoded], { type: mimeType })
}

/**
 * Faz download de anexo (DWG, DXF, PDF, imagens etc) com integridade byte a byte:
 * - Para DataURL: decodifica base64 pura para Uint8Array antes de criar o Blob.
 * - Para URL do PocketBase: executa fetch com header Authorization (pb.authStore.token) e extrai como blob().
 * - Preserva rigorosamente o nome e a extensão originais do arquivo.
 * - [0.0.1199] file_url legado inválido (404): resolve em tempo de download via
 *   resolveAttachmentFileUrl() usando o campo 'files' do registro (ver PS 2476/26).
 */
export async function downloadAttachmentSafely(
  att: {
    name: string
    file_data?: string
    file_url?: string
    category?: string
    uploadedAt?: string
  },
  record?: {
    id: string
    collectionId?: string
    collectionName?: string
    files?: string[] | string | null
  } | null,
): Promise<void> {
  // [0.0.1199] Última linha de defesa contra o file_url legado (404): revalida o link
  // contra o campo 'files' do registro — cobre consumidores que chegam sem passar
  // pelo enrichment do parse (ex.: anexos de comentários internos).
  let effectiveAtt = att
  if (record) {
    const { resolveAttachmentFileUrl } = await import('@/lib/attachmentFileResolve')
    const url = resolveAttachmentFileUrl(att, record as any)
    if (url) {
      // [0.0.1376] NUNCA sobrescreve um data-URL legítimo que já existe no anexo —
      // a URL reconstruída do campo 'files' só entra quando o anexo NÃO tem
      // conteúdo embutido (file_data vazio ou apenas referência quebrada).
      const existingData = (att.file_data || '').trim()
      const hasEmbeddedData = existingData.startsWith('data:')
      effectiveAtt = hasEmbeddedData ? att : { ...att, file_url: url, file_data: url }
    }
  }
  const filename = effectiveAtt.name?.trim() || 'anexo'
  const source = (effectiveAtt.file_data || effectiveAtt.file_url || '').trim()

  // Caso 1: DataURL (base64)
  if (source.startsWith('data:')) {
    try {
      const blob = dataUrlToBinaryBlob(source, filename)
      triggerBlobDownload(blob, filename)
      return
    } catch (err) {
      console.warn('Falha ao decodificar DataURL binária:', err)
    }
  }

  // Caso 2: URL HTTP/HTTPS ou rota PocketBase (/api/files/...)
  // Rota relativa (/api/...) precisa do host do PocketBase: sem isso o fetch vai para o
  // próprio site do app, que devolve a página HTML (200) e ela é salva como .pdf/.dwg.
  const absoluteSource =
    /^\/?api\//.test(source) && pb.baseUrl
      ? `${pb.baseUrl.replace(/\/$/, '')}/${source.replace(/^\//, '')}`
      : source
  if (
    source.startsWith('http://') ||
    source.startsWith('https://') ||
    source.startsWith('/api/') ||
    source.startsWith('api/')
  ) {
    try {
      const headers: Record<string, string> = {}
      if (pb.authStore.token) {
        headers['Authorization'] = pb.authStore.token
      }

      const response = await fetch(absoluteSource, {
        method: 'GET',
        headers,
      })

      if (!response.ok) {
        throw new Error(`Falha HTTP ${response.status} ao obter anexo`)
      }

      const fetchedBlob = await response.blob()
      const targetMime = getMimeType(filename, fetchedBlob.type)
      const finalBlob =
        fetchedBlob.type === targetMime
          ? fetchedBlob
          : new Blob([fetchedBlob], { type: targetMime })

      triggerBlobDownload(finalBlob, filename)
      return
    } catch (err) {
      console.warn('Falha ao baixar anexo com token via fetch, tentando link direto:', err)
      // Fallback em caso de erro de rede ou CORS
      const a = document.createElement('a')
      a.href = absoluteSource
      a.download = filename
      a.target = '_blank'
      document.body.appendChild(a)
      a.click()
      try {
        document.body.removeChild(a)
      } catch {
        /* nó já removido fora do controle deste código */
      }
      return
    }
  }

  // Caso 3: Fallback caso não haja conteúdo binário associado.
  // [0.0.1376] O fallback é SEMPRE um arquivo .TXT — nunca salva com a extensão
  // original (.pdf/.dwg): o usuário recebia um arquivo corrompido e o sistema
  // acusava "não é possível abrir este arquivo". Com .txt, o aviso abre sempre.
  const baseName = filename.replace(/\.[^.]+$/, '') || filename
  const fallbackName = `${baseName}_conteudo_indisponivel.txt`
  const fallbackBlob = new Blob(
    [
      `ARQUIVO: ${filename}\nCATEGORIA: ${att.category || 'GERAL'}\nDATA DE ENVIO: ${
        att.uploadedAt || new Date().toISOString()
      }\nSTATUS: Não foi possível obter o conteúdo binário deste anexo.\n` +
        `O arquivo original não está disponível no registro — procure o remetente ou reenvie o anexo.`,
    ],
    { type: 'text/plain;charset=utf-8' },
  )
  triggerBlobDownload(fallbackBlob, fallbackName)
}
