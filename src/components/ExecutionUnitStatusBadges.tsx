import { Factory, Truck } from 'lucide-react'
import type { ExecutionUnitSummary } from '@/lib/executionUnitStatus'

interface ExecutionUnitStatusBadgesProps {
  summary: ExecutionUnitSummary
}

const DONE_CLASS = 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
const PENDING_CLASS = 'bg-[#F3E9DD] text-[#7A4A1F] border-[#B98A5E]'
const LABEL_CLASS = 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
const TERC_CLASS = 'bg-[#EFF6FA] text-[#2070A0] border-[#A5CBE3]'
const CHIP_BASE =
  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border uppercase whitespace-nowrap'

// Unidade de execução: MATRIZ / FILIAL / MATRIZ E FILIAL, com verde (finalizada) e marrom (pendente) por unidade.
// Quando as duas unidades estão finalizadas, a indicação inteira fica verde.
export function ExecutionUnitStatusBadges({ summary }: ExecutionUnitStatusBadgesProps) {
  const units: Array<{ label: string; done: boolean }> = []
  if (summary.hasMatriz) units.push({ label: 'MATRIZ', done: summary.matrizDone })
  if (summary.hasFilial) units.push({ label: 'FILIAL', done: summary.filialDone })
  if (units.length === 0 && !summary.hasTerc) {
    units.push({ label: 'MATRIZ', done: summary.matrizDone })
  }

  const bothUnits = units.length === 2
  const allDone = units.length > 0 && units.every((u) => u.done)

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {bothUnits && allDone ? (
        <span className={`${CHIP_BASE} ${DONE_CLASS}`}>
          <Factory className="h-3 w-3" />
          MATRIZ E FILIAL · FINALIZADA
        </span>
      ) : (
        <>
          {bothUnits && (
            <span className={`${CHIP_BASE} ${LABEL_CLASS}`}>
              <Factory className="h-3 w-3" />
              MATRIZ E FILIAL
            </span>
          )}
          {units.map((u) => (
            <span
              key={u.label}
              className={`${CHIP_BASE} ${u.done ? DONE_CLASS : PENDING_CLASS}`}
              title={`${u.label} ${u.done ? 'FINALIZADA' : 'PENDENTE'}`}
            >
              <Factory className="h-3 w-3" />
              {u.label} · {u.done ? 'FINALIZADA' : 'PENDENTE'}
            </span>
          ))}
        </>
      )}
      {summary.hasTerc && (
        <span className={`${CHIP_BASE} ${TERC_CLASS}`}>
          <Truck className="h-3 w-3" />
          TERCEIRIZADO
        </span>
      )}
    </div>
  )
}
