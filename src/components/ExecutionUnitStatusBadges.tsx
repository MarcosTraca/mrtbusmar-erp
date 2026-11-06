import { CheckCircle2, Factory, Truck } from 'lucide-react'
import {
  EXECUTION_READY_LABEL,
  isExecutionUnitReady,
  type ExecutionUnitSummary,
} from '@/lib/executionUnitStatus'

interface ExecutionUnitStatusBadgesProps {
  summary: ExecutionUnitSummary
  hideReadyLabel?: boolean
}

const DONE_CLASS = 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
const PENDING_CLASS = 'bg-[#F3E9DD] text-[#7A4A1F] border-[#B98A5E]'
const TERC_CLASS = 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
const CHIP_BASE =
  'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold border uppercase whitespace-nowrap'

// Unidade de execução: MATRIZ / FILIAL / MATRIZ E FILIAL, com verde (finalizada) e marrom (pendente) por unidade.
// Mantém leitura em uma linha compacta com tooltip nativo e visual organizado sem estourar tabelas.
export function ExecutionUnitStatusBadges({
  summary,
  hideReadyLabel = false,
}: ExecutionUnitStatusBadgesProps) {
  const ready = isExecutionUnitReady(summary)
  const units: Array<{ label: string; done: boolean }> = []
  if (summary.hasMatriz) units.push({ label: 'MATRIZ', done: summary.matrizDone })
  if (summary.hasFilial) units.push({ label: 'FILIAL', done: summary.filialDone })
  if (units.length === 0 && !summary.hasTerc) {
    units.push({ label: 'MATRIZ', done: summary.matrizDone })
  }

  const bothUnits = units.length === 2
  const allDone = units.length > 0 && units.every((u) => u.done)

  return (
    <div className="inline-flex items-center gap-1 max-w-full">
      {ready && !hideReadyLabel && (
        <span
          className={`${CHIP_BASE} ${DONE_CLASS}`}
          title="TODAS AS UNIDADES DE EXECUÇÃO FINALIZADAS"
        >
          <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
          <span>{EXECUTION_READY_LABEL}</span>
        </span>
      )}
      {(hideReadyLabel ? bothUnits && allDone : !ready && bothUnits && allDone) ? (
        <span
          className={`${CHIP_BASE} ${DONE_CLASS}`}
          title="MATRIZ E FILIAL · PRODUÇÃO FINALIZADA"
        >
          <Factory className="h-2.5 w-2.5 shrink-0" />
          <span>MATRIZ E FILIAL · OK</span>
        </span>
      ) : (
        <>
          {units.map((u) => (
            <span
              key={u.label}
              className={`${CHIP_BASE} ${u.done ? DONE_CLASS : PENDING_CLASS}`}
              title={`${u.label}: ${u.done ? 'PRODUÇÃO FINALIZADA' : 'PRODUÇÃO PENDENTE'}`}
            >
              <Factory className="h-2.5 w-2.5 shrink-0" />
              <span>
                {u.label} · {u.done ? 'OK' : 'PEND'}
              </span>
            </span>
          ))}
        </>
      )}
      {summary.hasTerc && (
        <span className={`${CHIP_BASE} ${TERC_CLASS}`} title="SERVIÇO TERCEIRIZADO VINCULADO">
          <Truck className="h-2.5 w-2.5 shrink-0" />
          <span>TERC</span>
        </span>
      )}
    </div>
  )
}
