import { useState } from 'react'
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Printer,
  Trash2,
  FileSpreadsheet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  minutesToDisplay,
  calculateDayWorkedMinutes,
  type TimeTrackingModel,
} from '@/services/timeTracking'
import type { CollaboratorModel } from '@/services/sellers'

interface RelatorioPontoConsolidadoProps {
  collaborator: CollaboratorModel
  entries: TimeTrackingModel[]
  monthStr: string // "YYYY-MM"
  onPrint?: () => void
}

export function RelatorioPontoConsolidado({
  collaborator,
  entries,
  monthStr,
  onPrint,
}: RelatorioPontoConsolidadoProps) {
  const [year, month] = monthStr.split('-')
  const totalWorked = entries.reduce((acc, curr) => acc + (curr.total_worked_minutes || 0), 0)

  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ]
  const monthLabel = month ? monthNames[Number(month) - 1] || month : ''

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
        <div>
          <h4 className="text-xs font-bold text-[#22301E]">
            Espelho de Ponto Individual — {collaborator.name}
          </h4>
          <p className="text-[11px] text-[#6E7A68]">
            Competência {monthLabel} / {year} · Total registrado no período:{' '}
            <strong>{minutesToDisplay(totalWorked)}</strong>
          </p>
        </div>
        <Button
          type="button"
          onClick={() => (onPrint ? onPrint() : window.print())}
          size="sm"
          className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Imprimir Espelho de Ponto</span>
        </Button>
      </div>

      <div
        className="bg-white border-2 border-gray-400 rounded-xl p-5 text-gray-900 font-sans shadow-xs print:m-0 print:border-black print:p-2"
        style={{ maxWidth: '820px', margin: '0 auto' }}
      >
        <div className="border-b-2 border-gray-400 pb-2 mb-3 flex items-start justify-between">
          <div>
            <h3 className="font-bold text-xs uppercase tracking-wide">
              MRT BUSMAR COMÉRCIO E SERVIÇOS EM AÇO LTDA
            </h3>
            <p className="text-[10px] text-gray-600">
              Folha de Ponto e Controle de Frequência Individual (CLT)
            </p>
          </div>
          <div className="text-right">
            <span className="font-bold text-xs uppercase text-gray-800">Espelho de Ponto</span>
            <p className="text-[10px] font-semibold text-gray-600">
              {monthLabel} / {year}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2 border-b border-gray-300 text-[10.5px] mb-3">
          <div>
            <span className="text-gray-500 uppercase text-[9px] font-bold block">Colaborador</span>
            <strong>{collaborator.name}</strong>
          </div>
          <div>
            <span className="text-gray-500 uppercase text-[9px] font-bold block">Cargo</span>
            <span>{collaborator.role || 'Geral'}</span>
          </div>
          <div>
            <span className="text-gray-500 uppercase text-[9px] font-bold block">Departamento</span>
            <span>{collaborator.expand?.department?.name || 'Geral'}</span>
          </div>
          <div>
            <span className="text-gray-500 uppercase text-[9px] font-bold block">Jornada</span>
            <span>{collaborator.weekly_hours || 44}h semanais</span>
          </div>
        </div>

        <table className="w-full text-left text-[10px] border-collapse">
          <thead>
            <tr className="border-b-2 border-gray-400 bg-gray-50 uppercase font-bold text-gray-700">
              <th className="py-1 px-1.5 w-20">Data</th>
              <th className="py-1 px-1.5 text-center">Entr. 1</th>
              <th className="py-1 px-1.5 text-center">Saída 1 (Alm.)</th>
              <th className="py-1 px-1.5 text-center">Entr. 2</th>
              <th className="py-1 px-1.5 text-center">Saída 2</th>
              <th className="py-1 px-1.5 text-center">H. Extra</th>
              <th className="py-1 px-1.5 text-right font-bold">Total Trab.</th>
              <th className="py-1 px-1.5">Obs.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-4 text-center text-gray-500 italic">
                  Nenhum registro de ponto lançado para este mês.
                </td>
              </tr>
            ) : (
              entries.map((entry) => {
                const dateParts = entry.date.substring(0, 10).split('-')
                const dDisplay = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`
                return (
                  <tr key={entry.id} className="hover:bg-gray-50">
                    <td className="py-1 px-1.5 font-mono font-medium">{dDisplay}</td>
                    <td className="py-1 px-1.5 text-center font-mono">{entry.entry_1 || '-'}</td>
                    <td className="py-1 px-1.5 text-center font-mono">{entry.exit_1 || '-'}</td>
                    <td className="py-1 px-1.5 text-center font-mono">{entry.entry_2 || '-'}</td>
                    <td className="py-1 px-1.5 text-center font-mono">{entry.exit_2 || '-'}</td>
                    <td className="py-1 px-1.5 text-center font-mono text-emerald-700">
                      {entry.entry_3 && entry.exit_3 ? `${entry.entry_3} - ${entry.exit_3}` : '-'}
                    </td>
                    <td className="py-1 px-1.5 text-right font-mono font-bold text-gray-900">
                      {minutesToDisplay(entry.total_worked_minutes)}
                    </td>
                    <td className="py-1 px-1.5 text-[9px] text-gray-500">
                      {entry.is_day_off ? 'Folga' : entry.is_absent ? 'Falta' : entry.notes || ''}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-400 bg-gray-100 font-bold text-[10.5px]">
              <td colSpan={6} className="py-1.5 px-2">
                TOTAL HORAS TRABALHADAS NO MÊS
              </td>
              <td className="py-1.5 px-2 text-right font-mono text-emerald-900">
                {minutesToDisplay(totalWorked)}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>

        {/* Assinatura */}
        <div className="border-t border-dashed border-gray-400 mt-6 pt-3 text-[10px] text-gray-600 flex justify-between gap-6">
          <div className="w-56 text-center border-t border-gray-800 pt-1 mt-6">
            <span className="font-semibold block">{collaborator.name}</span>
            <span className="text-[8.5px] uppercase font-bold text-gray-500">
              Assinatura do Colaborador
            </span>
          </div>
          <div className="w-56 text-center border-t border-gray-800 pt-1 mt-6">
            <span className="font-semibold block">MRT BUSMAR LTDA</span>
            <span className="text-[8.5px] uppercase font-bold text-gray-500">
              Responsável / DP / RH
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
