import { useState } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { minutesToDisplay, type TimeTrackingModel } from '@/services/timeTracking'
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

// Paleta EXATA do HoleriteVisual.tsx (referência) — não trocar por outros tons
const HOLERITE = {
  barBg: '#F4F8F2',
  barBorder: '#DCE8D6',
  title: '#22301E',
  info: '#2E4B25',
  muted: '#6E7A68',
  accent: '#2D5A27',
  btnBg: '#5B8C51',
  btnHover: '#3F6B37',
  white: '#FFFFFF',
  headBg: '#f9fafb', // gray-50 (cabeçalho de tabela do holerite)
  headText: '#374151', // gray-700
  strongText: '#111827', // gray-900 (valores de proventos)
  stripBg: '#f3f4f6', // gray-100 (faixa de identificação)
  stripBorder: '#9ca3af', // gray-400
  badgeBorder: '#d1d5db', // gray-300
  totalRowBg: '#f3f4f6', // gray-100 (linha de totais)
  highlightText: '#064e3b', // emerald-900 (LÍQUIDO A RECEBER do holerite)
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
        <div
          className="flex items-center justify-between gap-3 p-3 rounded-2xl border print:hidden"
          style={{ backgroundColor: HOLERITE.barBg, borderColor: HOLERITE.barBorder }}
        >
          <div>
            <h4 className="text-xs font-bold uppercase" style={{ color: HOLERITE.title }}>
              ESPELHO DE PONTO INDIVIDUAL — {collaborator.name.toUpperCase()}
            </h4>
            <p className="text-[11px] uppercase" style={{ color: HOLERITE.muted }}>
              COMPETÊNCIA {monthLabel.toUpperCase()} / {year} · TOTAL REGISTRADO:{' '}
              <strong style={{ color: HOLERITE.title }}>{minutesToDisplay(totalWorked)}</strong>
            </p>
          </div>
          {onPrint && (
            <Button
              type="button"
              onClick={onPrint}
              size="sm"
              className="h-9 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 uppercase shadow-xs"
              style={{ backgroundColor: HOLERITE.btnBg }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = HOLERITE.btnHover
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = HOLERITE.btnBg
              }}
            >
              <Printer className="h-3.5 w-3.5" style={{ color: HOLERITE.white }} />
              <span style={{ color: HOLERITE.white }}>IMPRIMIR ESPELHO DE PONTO</span>
            </Button>
          )}
        </div>
      )}

      <div
        className="report-print-root bg-white border-2 rounded-xl p-5 text-gray-900 font-sans shadow-xs w-full max-w-[194mm] mx-auto box-border print:m-0 print:border-none print:p-0 print:w-full print:max-w-[194mm]"
        style={{ borderColor: HOLERITE.stripBorder }}
      >
        <table className="w-full border-collapse report-print-table max-w-[194mm]">
          <thead className="print:table-header-group report-master-thead">
            <tr>
              {/* Bloco de topo em fundo CLARO (igual ao holerite). O td cobre o tr do cabeçalho,
                  cuja cor azul global (main.css "table thead tr") não é sobrescrita por inline sem !important. */}
              <td
                className="p-0 border-none pb-4"
                style={{ backgroundColor: HOLERITE.white, color: HOLERITE.title }}
              >
                <ReportHeaderLogo
                  title="ESPELHO DE PONTO ELETRÔNICO"
                  subtitle="FOLHA DE FREQUÊNCIA INDIVIDUAL (CLT)"
                  accentColor={HOLERITE.accent}
                  rightInfo={
                    <div className="text-right uppercase">
                      <span
                        className="inline-block px-2.5 py-1 border rounded font-bold text-xs uppercase tracking-wider"
                        style={{
                          backgroundColor: HOLERITE.stripBg,
                          borderColor: HOLERITE.badgeBorder,
                          color: '#1f2937',
                        }}
                      >
                        ESPELHO DE PONTO
                      </span>
                      <p
                        className="text-[11px] font-semibold mt-0.5 uppercase"
                        style={{ color: HOLERITE.headText }}
                      >
                        COMPETÊNCIA:{' '}
                        <strong style={{ color: HOLERITE.title }}>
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
                  className="grid grid-cols-12 gap-2 py-2 border-b text-[10.5px] mb-3 uppercase w-full report-group-block print:hidden"
                  style={{
                    breakInside: 'avoid',
                    pageBreakInside: 'avoid',
                    borderColor: HOLERITE.badgeBorder,
                  }}
                >
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span
                      className="uppercase text-[9px] font-bold block"
                      style={{ color: HOLERITE.muted }}
                    >
                      COLABORADOR
                    </span>
                    <strong
                      className="block break-words uppercase"
                      style={{ color: HOLERITE.strongText }}
                    >
                      {collaborator.name.toUpperCase()}
                    </strong>
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span
                      className="uppercase text-[9px] font-bold block"
                      style={{ color: HOLERITE.muted }}
                    >
                      CARGO
                    </span>
                    <span
                      className="block break-words uppercase"
                      style={{ color: HOLERITE.strongText }}
                    >
                      {(collaborator.role || 'GERAL').toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span
                      className="uppercase text-[9px] font-bold block"
                      style={{ color: HOLERITE.muted }}
                    >
                      DEPARTAMENTO
                    </span>
                    <span
                      className="block break-words uppercase"
                      style={{ color: HOLERITE.strongText }}
                    >
                      {(collaborator.expand?.department?.name || 'GERAL').toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span
                      className="uppercase text-[9px] font-bold block"
                      style={{ color: HOLERITE.muted }}
                    >
                      JORNADA (CONVENÇÃO)
                    </span>
                    <span className="block truncate" style={{ color: HOLERITE.strongText }}>
                      {collaborator.weekly_hours || CONVENCAO_CARGA_HORARIA_SEMANAL}H SEMANAIS
                    </span>
                  </div>
                </div>

                {/* Strip / linha interna de identificação do colaborador DENTRO do cartão de ponto (visível em tela e na folha impressa) */}
                <div
                  className="w-full border px-2.5 py-1.5 mb-1.5 text-[9.5px] font-bold uppercase tracking-wide rounded-sm flex flex-wrap items-center gap-x-2 gap-y-1"
                  style={{
                    backgroundColor: HOLERITE.stripBg,
                    borderColor: HOLERITE.stripBorder,
                    color: HOLERITE.strongText,
                  }}
                >
                  <span className="break-words">
                    COLABORADOR: {collaborator.name.toUpperCase()}
                  </span>
                  <span className="hidden sm:inline" style={{ color: HOLERITE.stripBorder }}>
                    •
                  </span>
                  <span className="break-words">
                    CARGO: {(collaborator.role || 'GERAL').toUpperCase()}
                  </span>
                  <span className="hidden sm:inline" style={{ color: HOLERITE.stripBorder }}>
                    •
                  </span>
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
                      <tr
                        className="uppercase font-bold"
                        style={{
                          backgroundColor: HOLERITE.headBg,
                          color: HOLERITE.headText,
                          borderBottom: `2px solid ${HOLERITE.stripBorder}`,
                        }}
                      >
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
                            className="py-4 text-center italic uppercase"
                            style={{ color: HOLERITE.muted }}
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
                              <td
                                className="py-1 px-1.5 font-mono font-medium overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {dDisplay}
                              </td>
                              <td
                                className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {entry.entry_1 || '-'}
                              </td>
                              <td
                                className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {entry.exit_1 || '-'}
                              </td>
                              <td
                                className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {entry.entry_2 || '-'}
                              </td>
                              <td
                                className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {entry.exit_2 || '-'}
                              </td>
                              <td
                                className="py-1 px-1.5 text-center font-mono overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {entry.entry_3 && entry.exit_3
                                  ? `${entry.entry_3} - ${entry.exit_3}`
                                  : '-'}
                              </td>
                              <td
                                className="py-1 px-1.5 text-right font-mono font-bold overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.strongText }}
                              >
                                {minutesToDisplay(entry.total_worked_minutes)}
                              </td>
                              <td
                                className="py-1 px-1.5 text-[9px] uppercase overflow-hidden text-ellipsis whitespace-nowrap"
                                style={{ color: HOLERITE.muted }}
                              >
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
                        className="font-bold text-[10.5px] uppercase"
                        style={{
                          backgroundColor: HOLERITE.totalRowBg,
                          borderTop: `2px solid ${HOLERITE.stripBorder}`,
                          breakInside: 'avoid',
                          pageBreakInside: 'avoid',
                        }}
                      >
                        <td
                          colSpan={6}
                          className="py-1.5 px-2"
                          style={{ color: HOLERITE.strongText }}
                        >
                          TOTAL HORAS TRABALHADAS NO MÊS
                        </td>
                        <td
                          className="py-1.5 px-2 text-right font-mono overflow-hidden text-ellipsis whitespace-nowrap"
                          style={{ color: HOLERITE.highlightText }}
                        >
                          {minutesToDisplay(totalWorked)}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Assinatura das partes do espelho de ponto */}
                <div
                  className="report-section print-avoid-break border-t border-dashed mt-6 pt-3 text-[10px] flex justify-between gap-6 uppercase"
                  style={{ borderColor: HOLERITE.stripBorder, color: '#4b5563' }}
                >
                  <div className="w-64 text-center border-t border-gray-800 pt-1 mt-6">
                    <span
                      className="font-bold block uppercase"
                      style={{ color: HOLERITE.strongText }}
                    >
                      {collaborator.name.toUpperCase()}
                    </span>
                    <span
                      className="text-[8.5px] uppercase font-bold"
                      style={{ color: HOLERITE.muted }}
                    >
                      ASSINATURA DO COLABORADOR
                    </span>
                  </div>
                  <div className="w-64 text-center border-t border-gray-800 pt-1 mt-6">
                    <span
                      className="font-bold block uppercase"
                      style={{ color: HOLERITE.strongText }}
                    >
                      {companyName.toUpperCase()}
                    </span>
                    <span
                      className="text-[8.5px] uppercase font-bold"
                      style={{ color: HOLERITE.muted }}
                    >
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
