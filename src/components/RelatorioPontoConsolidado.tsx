import { useState } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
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
import { CONVENCAO_CARGA_HORARIA_SEMANAL } from '@/services/payrollCalculations'
import type { CollaboratorModel } from '@/services/sellers'

interface RelatorioPontoConsolidadoProps {
  collaborator: CollaboratorModel
  entries: TimeTrackingModel[]
  monthStr: string // "YYYY-MM"
  onPrint?: () => void
  companyName?: string
  showTopBar?: boolean
}

export function RelatorioPontoConsolidado({
  collaborator,
  entries,
  monthStr,
  onPrint,
  companyName = 'MRT BUSMAR METALÚRGICA LTDA',
  showTopBar = false,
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
      {showTopBar && (
        <div className="flex items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
          <div>
            <h4 className="text-xs font-bold text-[#2D5A27] uppercase">
              ESPELHO DE PONTO INDIVIDUAL — {collaborator.name.toUpperCase()}
            </h4>
            <p className="text-[11px] text-[#6E7A68] uppercase">
              COMPETÊNCIA {monthLabel.toUpperCase()} / {year} · TOTAL REGISTRADO:{' '}
              <strong className="text-[#2D5A27]">{minutesToDisplay(totalWorked)}</strong>
            </p>
          </div>
          {onPrint && (
            <Button
              type="button"
              onClick={onPrint}
              size="sm"
              className="h-9 px-4 rounded-xl bg-[#2D5A27] hover:bg-[#20401C] text-white text-xs font-semibold flex items-center gap-2 uppercase shadow-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>IMPRIMIR ESPELHO DE PONTO</span>
            </Button>
          )}
        </div>
      )}

      <div className="report-print-root bg-white border-2 border-gray-400 rounded-xl p-5 text-gray-900 font-sans shadow-xs w-full max-w-[194mm] mx-auto box-border print:m-0 print:border-none print:p-0 print:w-full print:max-w-[194mm]">
        <table className="w-full border-collapse report-print-table max-w-[194mm]">
          <thead className="print:table-header-group report-master-thead">
            <tr>
              <td className="p-0 border-none pb-4">
                <ReportHeaderLogo
                  title="ESPELHO DE PONTO ELETRÔNICO"
                  subtitle="FOLHA DE FREQUÊNCIA INDIVIDUAL (CLT)"
                  accentColor="#2D5A27"
                  rightInfo={
                    <div className="text-right uppercase">
                      <span className="inline-block px-2.5 py-1 bg-[#F4F8F2] border border-[#BCD4B4] rounded font-bold text-xs uppercase tracking-wider text-[#2D5A27]">
                        ESPELHO DE PONTO
                      </span>
                      <p className="text-[11px] font-semibold text-gray-700 mt-0.5 uppercase">
                        COMPETÊNCIA:{' '}
                        <strong className="text-black">
                          {monthLabel.toUpperCase()} / {year}
                        </strong>
                      </p>
                    </div>
                  }
                />
              </td>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-0 border-none">
                {/* Identificação sintética do colaborador na visualização em tela; 100% oculto na impressão */}
                <div
                  className="grid grid-cols-12 gap-2 py-2 border-b border-gray-300 text-[10.5px] mb-3 uppercase w-full report-group-block print:hidden"
                  style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                >
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span className="text-gray-500 uppercase text-[9px] font-bold block">
                      COLABORADOR
                    </span>
                    <strong className="block break-words uppercase">
                      {collaborator.name.toUpperCase()}
                    </strong>
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span className="text-gray-500 uppercase text-[9px] font-bold block">
                      CARGO
                    </span>
                    <span className="block break-words uppercase">
                      {(collaborator.role || 'GERAL').toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span className="text-gray-500 uppercase text-[9px] font-bold block">
                      DEPARTAMENTO
                    </span>
                    <span className="block break-words uppercase">
                      {(collaborator.expand?.department?.name || 'GERAL').toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-gray-500 uppercase text-[9px] font-bold block">
                      JORNADA (CONVENÇÃO)
                    </span>
                    <span className="block truncate">
                      {collaborator.weekly_hours || CONVENCAO_CARGA_HORARIA_SEMANAL}H SEMANAIS
                    </span>
                  </div>
                </div>

                {/* Strip / linha interna de identificação do colaborador DENTRO do cartão de ponto (visível em tela e na folha impressa) */}
                <div className="w-full bg-gray-100 border border-gray-400 px-2.5 py-1.5 mb-1.5 text-[9.5px] font-bold uppercase tracking-wide text-gray-900 rounded-sm flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="break-words">
                    COLABORADOR: {collaborator.name.toUpperCase()}
                  </span>
                  <span className="text-gray-400 hidden sm:inline">•</span>
                  <span className="break-words">
                    CARGO: {(collaborator.role || 'GERAL').toUpperCase()}
                  </span>
                  <span className="text-gray-400 hidden sm:inline">•</span>
                  <span className="break-words">
                    COMPETÊNCIA: {monthLabel.toUpperCase()} / {year}
                  </span>
                </div>

                {/* Tabela do espelho de ponto */}
                <div className="w-full overflow-hidden">
                  <table
                    className="w-full text-left text-[10px] border-collapse"
                    style={{ tableLayout: 'fixed', width: '100%', maxWidth: '194mm' }}
                  >
                    <thead style={{ display: 'table-header-group' }}>
                      <tr className="border-b-2 border-gray-400 bg-gray-50 uppercase font-bold text-gray-700">
                        <th className="py-1 px-1.5 w-[14%] overflow-hidden text-ellipsis whitespace-nowrap">
                          DATA
                        </th>
                        <th className="py-1 px-1.5 text-center w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                          ENTR. 1
                        </th>
                        <th className="py-1 px-1.5 text-center w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                          SAÍDA 1 (ALM.)
                        </th>
                        <th className="py-1 px-1.5 text-center w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                          ENTR. 2
                        </th>
                        <th className="py-1 px-1.5 text-center w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                          SAÍDA 2
                        </th>
                        <th className="py-1 px-1.5 text-center w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                          H. EXTRA
                        </th>
                        <th className="py-1 px-1.5 text-right font-bold w-[13%] overflow-hidden text-ellipsis whitespace-nowrap">
                          TOTAL TRAB.
                        </th>
                        <th className="py-1 px-1.5 w-[13%] overflow-hidden text-ellipsis whitespace-nowrap">
                          OBS.
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {entries.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-4 text-center text-gray-500 italic uppercase"
                          >
                            NENHUM REGISTRO DE PONTO LANÇADO PARA ESTE MÊS.
                          </td>
                        </tr>
                      ) : (
                        entries.map((entry) => {
                          const dateParts = entry.date.substring(0, 10).split('-')
                          const dDisplay = `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`
                          return (
                            <tr
                              key={entry.id}
                              className="hover:bg-gray-50"
                              style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                            >
                              <td className="py-1 px-1.5 font-mono font-medium overflow-hidden text-ellipsis whitespace-nowrap">
                                {dDisplay}
                              </td>
                              <td className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                {entry.entry_1 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                {entry.exit_1 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                {entry.entry_2 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap">
                                {entry.exit_2 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center font-mono text-emerald-700 overflow-hidden text-ellipsis whitespace-nowrap">
                                {entry.entry_3 && entry.exit_3
                                  ? `${entry.entry_3} - ${entry.exit_3}`
                                  : '-'}
                              </td>
                              <td className="py-1 px-1.5 text-right font-mono font-bold text-gray-900 overflow-hidden text-ellipsis whitespace-nowrap">
                                {minutesToDisplay(entry.total_worked_minutes)}
                              </td>
                              <td className="py-1 px-1.5 text-[9px] text-gray-500 uppercase overflow-hidden text-ellipsis whitespace-nowrap">
                                {entry.is_day_off
                                  ? 'FOLGA'
                                  : entry.is_absent
                                    ? 'FALTA'
                                    : (entry.notes || '').toUpperCase()}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr
                        className="border-t-2 border-gray-400 bg-gray-100 font-bold text-[10.5px] uppercase"
                        style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                      >
                        <td colSpan={6} className="py-1.5 px-2">
                          TOTAL HORAS TRABALHADAS NO MÊS
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono text-emerald-900 overflow-hidden text-ellipsis whitespace-nowrap">
                          {minutesToDisplay(totalWorked)}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Assinatura das partes do espelho de ponto */}
                <div className="report-section print-avoid-break border-t border-dashed border-gray-400 mt-6 pt-3 text-[10px] text-gray-600 flex justify-between gap-6 uppercase">
                  <div className="w-64 text-center border-t border-gray-800 pt-1 mt-6">
                    <span className="font-bold block uppercase text-gray-900">
                      {collaborator.name.toUpperCase()}
                    </span>
                    <span className="text-[8.5px] uppercase font-bold text-gray-500">
                      ASSINATURA DO COLABORADOR
                    </span>
                  </div>
                  <div className="w-64 text-center border-t border-gray-800 pt-1 mt-6">
                    <span className="font-bold block uppercase text-gray-900">
                      {companyName.toUpperCase()}
                    </span>
                    <span className="text-[8.5px] uppercase font-bold text-gray-500">
                      RESPONSÁVEL / DP / RH
                    </span>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
