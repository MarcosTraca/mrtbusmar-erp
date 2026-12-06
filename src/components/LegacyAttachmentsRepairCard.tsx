import { useState } from 'react'
import { ArchiveRestore, RefreshCw, Database } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { isUserAdmin } from '@/services/menuPermissions'
import { runLegacyBackupRestore, runLegacyRebuildFromDb } from '@/services/legacyRestore'
import type { LegacyRestoreResult } from '@/services/legacyRestore'

/** Cartão do admin: reposit os anexos legados apagados do storage (PS/OS). */
export function LegacyAttachmentsRepairCard() {
  const { user } = useAuth()
  const { toast } = useToast()
  const isAdmin = isUserAdmin(user)
  const [isRunning, setIsRunning] = useState(false)
  const [result, setResult] = useState<LegacyRestoreResult | null>(null)

  if (!isAdmin) return null

  const execute = async (fn: () => Promise<LegacyRestoreResult>, label: string) => {
    try {
      setIsRunning(true)
      const res = await fn()
      setResult(res)
      const restored = res.restored ?? 0
      const converted = res.converted ?? 0
      const errors = res.errors ?? 0
      toast({
        title: `${label} CONCLUÍDO`,
        description:
          `RESTAURADOS DE BACKUP: ${restored}. RECONSTRUÍDOS DO BASE64: ${converted}.` +
          (errors > 0 ? ` ERROS: ${errors} (VEJA O RASTRO EM MIGRATION_LOGS).` : ''),
        variant: errors > 0 ? 'destructive' : 'default',
      })
    } catch (err: any) {
      console.error('Erro na reparação de anexos legados:', err)
      toast({
        title: `ERRO — ${label}`,
        description: String(err?.message || 'FALHA NA COMUNICAÇÃO COM O SERVIDOR.').toUpperCase(),
        variant: 'destructive',
      })
    } finally {
      setIsRunning(false)
    }
  }

  const stat = (label: string, value: number | undefined, highlight = false) => (
    <div className="bg-[#F8FAFD] border border-[#D6E3EE] p-3 rounded-2xl">
      <span className="text-[10px] text-[#5A6D80] font-bold uppercase block">{label}</span>
      <span
        className={`text-xl font-bold font-mono ${highlight ? 'text-[#2070A0]' : 'text-[#1B2A38]'}`}
      >
        {value ?? 0}
      </span>
    </div>
  )

  return (
    <Card className="rounded-3xl border-[#D6E3EE] shadow-sm overflow-hidden bg-white">
      <CardHeader className="bg-[#F2F7FA] border-b border-[#D6E3EE] py-4">
        <CardTitle className="text-xs font-bold text-[#1B2A38] uppercase flex items-center gap-2">
          <ArchiveRestore className="h-4 w-4 text-[#2070A0]" />
          <span>REPARO DOS ANEXOS LEGADOS DE PS/OS (STORAGE)</span>
        </CardTitle>
        <CardDescription className="text-[11px] text-[#5A6D80] uppercase">
          VARRE OS BACKUPS DO SERVIDOR E REPÕE OS ARQUIVOS LEGADOS (LEGADO_*/ANEXO_*) QUE SUMIRAM DO
          STORAGE AO EDITAR PS/OS. SÓ ADICIONA O QUE ESTÁ AUSENTE — NADA É APAGADO OU SOBRESCRITO.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stat('BACKUPS VARRIDOS', result?.backups)}
          {stat('RESTAURADOS DE BACKUP', result?.restored, true)}
          {stat('RECONSTRUÍDOS DO BASE64', result?.converted)}
          {stat('AINDA AUSENTES', result?.missing_after?.missing_files)}
        </div>

        {result ? (
          <div className="p-3 bg-[#F2F7FA] border border-[#D6E3EE] rounded-2xl text-[11px] font-semibold text-[#1B2A38] uppercase leading-relaxed">
            ÚLTIMA EXECUÇÃO: {result.missing_records_before ?? 0} REGISTRO(S) COM ARQUIVO(S)
            AUSENTE(S) ANTES; {result.missing_after?.missing_records ?? 0} DEPOIS. RASTRO DETALHADO
            NA COLEÇÃO MIGRATION_LOGS (RUN_KEY RESTORE-LEGACY-BACKUP-*).
          </div>
        ) : null}

        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            type="button"
            disabled={isRunning}
            onClick={() => execute(runLegacyBackupRestore, 'RESTAURAÇÃO DE BACKUP')}
            className="h-11 rounded-2xl bg-[#2070A0] hover:bg-[#17567E] text-white font-bold text-xs uppercase shadow-md flex items-center justify-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isRunning ? 'animate-spin' : ''}`} />
            <span>RESTAURAR DO BACKUP AGORA</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isRunning}
            onClick={() => execute(runLegacyRebuildFromDb, 'RECONSTRUÇÃO DO BASE64')}
            className="h-11 rounded-2xl border-[#D6E3EE] text-[#1B2A38] font-bold text-xs uppercase flex items-center justify-center gap-2 hover:bg-[#F2F7FA]"
          >
            <Database className="h-4 w-4" />
            <span>RECONSTRUIR DO BASE64 (FALLBACK)</span>
          </Button>
          <Badge
            variant="outline"
            className="bg-amber-50 text-amber-800 border-amber-200 text-[10px] font-bold uppercase py-1.5 px-3 self-center"
          >
            AÇÃO SEGURA — NÃO APAGA DADOS
          </Badge>
        </div>
      </CardContent>
    </Card>
  )
}
