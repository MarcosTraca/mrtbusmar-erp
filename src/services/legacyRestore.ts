import pb from '@/lib/pocketbase/client'

/**
 * Restauração dos anexos legados de PS/OS apagados do storage do PocketBase
 * (campo `files` substituído por saves antigos do formulário).
 *
 * Duas rotas de hook (pb_hooks), ambas POST com requireAuth:
 * - /backend/v1/mrt/restore-legacy-backup — varre os zips de backup do disco,
 *   extrai os arquivos legados (prefixo "legado_" ou "anexo_") e os repõe no
 *   storage e no campo `files` dos registros (só o que está ausente — idempotente).
 * - /backend/v1/mrt/rebuild-legacy-from-db — recria os arquivos a partir do
 *   base64 ainda presente em attachments_data (fallback sem backup).
 *
 * Rastro detalhado: coleção migration_logs (run_key restore-legacy-backup-*).
 */

export interface LegacyRestoreResult {
  ok?: boolean
  scanned?: Record<string, number>
  missing_records_before?: number
  missing_files_before?: number
  backups?: number
  restored?: number
  noBackup?: number
  errors?: number
  missing_after?: { missing_records?: number; missing_files?: number }
  converted?: number
  convertedFiles?: number
  error?: string
  message?: string
}

async function postMrtRoute(
  path: string,
  body: Record<string, unknown>,
): Promise<LegacyRestoreResult> {
  const baseUrl = (import.meta.env.VITE_POCKETBASE_URL || pb.baseUrl || '').replace(/\/+$/, '')
  const token = pb.authStore.token

  if (!token) {
    throw new Error('NÃO AUTORIZADO: USUÁRIO NÃO AUTENTICADO NO SISTEMA.')
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  })

  const data = (await response.json().catch(() => null)) as LegacyRestoreResult | null

  if (response.status === 401 || response.status === 403) {
    throw new Error('ÁREA EXCLUSIVA DO ADMINISTRADOR: USUÁRIO SEM PERMISSÃO PARA ESTA AÇÃO.')
  }

  if (!response.ok) {
    throw new Error(
      String(data?.error || data?.message || `ERRO NO SERVIDOR (STATUS ${response.status}).`),
    )
  }

  return data || {}
}

/** Varre os backups do disco e restaura os arquivos legados ausentes. */
export function runLegacyBackupRestore(): Promise<LegacyRestoreResult> {
  return postMrtRoute('/backend/v1/mrt/restore-legacy-backup', {})
}

/** Fallback: recria dos base64 ainda existentes em attachments_data. */
export function runLegacyRebuildFromDb(): Promise<LegacyRestoreResult> {
  return postMrtRoute('/backend/v1/mrt/rebuild-legacy-from-db', {})
}
