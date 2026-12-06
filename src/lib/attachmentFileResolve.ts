import pb from '@/lib/pocketbase/client'

/**
 * [0.0.1195] Resolução em tempo de render da URL real de um anexo de PS/OS.
 *
 * Contexto: o hook legacy_attachments_convert (0.0.1194) gravou o conteúdo base64
 * legado como arquivos reais no campo 'files', mas em vários registros o anexo em
 * attachments_data ficou com file_url "" (ou file_data ""). O conteúdo existe no
 * servidor — só falta reconstruir o link /api/files/{collectionId}/{recordId}/{arquivo}.
 *
 * Casamentos suportados entre o anexo (att.id) e o nome do arquivo convertido:
 * - Novo padrão:    anexo_(timestamp)_(i)_(attIdSemHifens).(ext)
 * - Padrão legado:  legado_(recordId)_(attIdSemHifens)_(timestamp).(ext)
 * - Fallback único: 1 anexo e 1 arquivo no registro casam direto.
 */
export interface AttachmentRecordRef {
  id: string
  collectionId?: string
  collectionName?: string
  files?: string[] | string | null
}

const onlyAlnum = (s: string) =>
  String(s || '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase()

function toFileList(files: AttachmentRecordRef['files']): string[] {
  if (Array.isArray(files)) return files.filter((f) => typeof f === 'string' && f.trim() !== '')
  if (typeof files === 'string' && files.trim() !== '') {
    try {
      const parsed = JSON.parse(files)
      if (Array.isArray(parsed)) return parsed.filter((f) => typeof f === 'string')
      return [String(parsed)]
    } catch {
      return [files]
    }
  }
  return []
}

function buildFileUrl(record: AttachmentRecordRef, filename: string): string {
  try {
    const rec: any = {
      id: record.id,
      collectionId: record.collectionId || '',
      collectionName: record.collectionName || '',
    }
    if (rec.collectionId) return pb.files.getUrl(rec, filename)
  } catch {
    /* cai no construtor manual */
  }
  const base = (pb.baseUrl || '').replace(/\/$/, '')
  return `${base}/api/files/pbc_desconhecido/${record.id}/${encodeURIComponent(filename)}`
}

/** True quando o nome do arquivo corresponde ao id do anexo (padroes anexo / legado). */
function filenameMatchesAttachment(filename: string, attId: string, recordId: string): boolean {
  const base = (filename.split('/').pop() || filename).replace(/\.[^.]*$/, '')
  const parts = base.split('_')
  const normAtt = onlyAlnum(attId)
  if (!normAtt) return false
  // Qualquer segmento do nome (anexo_1796427892233_0_att1796412078671j281 / legado_{recId}_{attId})
  // carrega o id do anexo sem hífens.
  if (parts.some((p) => p !== '' && onlyAlnum(p) === normAtt)) return true
  // legado_{recordId}_{attIdSemHifens} pode ter o recId colado no segmento? Não — recId é
  // alfanumérico também, mas nunca IGUAL ao attId; comparação por segmento já cobre.
  void recordId
  return false
}

/**
 * Devolve a URL pública/autenticável do anexo, reconstruindo-a a partir do campo
 * 'files' quando os campos de referência (file_url/file_data) vieram vazios.
 * Retorna '' quando não há como resolver.
 */
export function resolveAttachmentFileUrl(
  att: { file_data?: string; file_url?: string; name?: string; id?: string },
  record?: AttachmentRecordRef | null,
): string {
  const fd = (att.file_data || '').trim()
  const fu = (att.file_url || '').trim()
  if (fd.startsWith('data:') || fd.startsWith('http') || fd.startsWith('/api/')) return fd
  if (fu.startsWith('http') || fu.startsWith('/api/') || fu.startsWith('blob:')) return fu
  if (!record || !record.id) return ''

  const list = toFileList(record.files)
  if (list.length === 0) return ''
  const attId = String(att.id || '')
  const candidates = list.filter((f) => filenameMatchesAttachment(f, attId, record.id))
  if (candidates.length === 1) return buildFileUrl(record, candidates[0])
  // Fallback por extensão: casa o anexo com o arquivo de mesma extensão
  const ext = (att.name || '').split('.').pop()?.toLowerCase() || ''
  if (candidates.length === 0 && ext) {
    const byExt = list.filter((f) => (f.split('.').pop() || '').toLowerCase() === ext)
    if (byExt.length === 1) return buildFileUrl(record, byExt[0])
  }
  if (list.length === 1) return buildFileUrl(record, list[0])
  return ''
}

/**
 * Enrichment da lista de anexos parseada: preenche file_url (e file_data, quando
 * vazio) com a URL resolvida do campo 'files' — sem tocar nos dados do banco.
 */
export function enrichAttachmentsWithResolvedFiles<
  T extends { file_data?: string; file_url?: string; name?: string; id?: string },
>(attachments: T[], record?: AttachmentRecordRef | null): T[] {
  if (!Array.isArray(attachments) || attachments.length === 0) return attachments
  return attachments.map((a) => {
    const url = resolveAttachmentFileUrl(a, record)
    if (!url) return a
    const next: any = { ...a }
    if (!next.file_url) next.file_url = url
    if (!next.file_data) next.file_data = url
    return next as T
  })
}
