import { useState, useEffect } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import { Clock, Plus, Trash2, Calendar, CheckCircle2, User, Printer, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  getAllTimeTrackingForMonth,
  minutesToDisplay,
  type TimeTrackingModel,
} from '@/services/timeTracking'
import { CONVENCAO_CARGA_HORARIA_MENSAL } from '@/services/payrollCalculations'
import type { CollaboratorModel } from '@/services/sellers'

interface RelatorioGeralBancoHorasProps {
  collaborators: CollaboratorModel[]
  monthStr: string // "YYYY-MM"
  companyName?: string
}

export function RelatorioGeralBancoHoras({
  collaborators,
  monthStr,
  companyName = 'MRT BUSMAR COMÉRCIO E SERVIÇOS EM AÇO LTDA',
}: RelatorioGeralBancoHorasProps) {
  const [entries, setEntries] = useState<TimeTrackingModel[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true
    const load = async () => {
      try {
        setLoading(true)
        const data = await getAllTimeTrackingForMonth(monthStr)
        if (isMounted) setEntries(data)
      } catch (err) {
        console.error('Erro ao buscar lançamentos gerais de ponto:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    load()
    return () => {
      isMounted = false
    }
  }, [monthStr])

  const [year, month] = monthStr.split('-')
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

  // Agrupa por colaborador
  const summaryByCollab = collaborators.map((c) => {
    const collabEntries = entries.filter((e) => e.seller === c.id)
    const workedMinutes = collabEntries.reduce(
      (acc, curr) => acc + (curr.total_worked_minutes || 0),
      0,
    )
    const overtimeMinutes = collabEntries.reduce(
      (acc, curr) => acc + (curr.overtime_minutes || 0),
      0,
    )
    const expectedMinutes = (c.monthly_hours || CONVENCAO_CARGA_HORARIA_MENSAL) * 60
    const balanceMinutes = workedMinutes - expectedMinutes

    return {
      collab: c,
      entriesCount: collabEntries.length,
      workedMinutes,
      expectedMinutes,
      balanceMinutes,
      overtimeMinutes,
    }
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
        <div>
          <h4 className="text-xs font-bold text-[#22301E] uppercase">
            RELATÓRIO GERAL DE PONTO & BANCO DE HORAS — {monthLabel.toUpperCase()} / {year}
          </h4>
          <p className="text-[11px] text-[#6E7A68] uppercase">
            VISÃO CONSOLIDADA DE FREQUÊNCIA E SALDO DE HORAS (CONVENÇÃO MRT: 42H SEMANAIS / 210H
            MENSAIS).
          </p>
        </div>
        <Button
          type="button"
          onClick={() => window.print()}
          size="sm"
          className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2 uppercase"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>IMPRIMIR RELATÓRIO</span>
        </Button>
      </div>

      <div className="report-print-root bg-white border border-[#DCE8D6] rounded-2xl p-5 shadow-xs print:border-none print:shadow-none print:p-0">
        <ReportHeaderLogo
          title="RELATÓRIO GERAL DE PONTO & BANCO DE HORAS"
          subtitle="VISÃO CONSOLIDADA DE FREQUÊNCIA, SALDOS E CONVENÇÃO 42H SEMANAIS"
          rightInfo={
            <div className="text-right uppercase">
              <span className="font-semibold text-gray-800 text-xs block">
                COMPETÊNCIA: {monthLabel.toUpperCase()} / {year}
              </span>
              <span className="text-[10px] text-gray-500 block">
                {summaryByCollab.length} COLABORADOR(ES) · CONVENÇÃO PADRÃO: 210H/MÊS
              </span>
            </div>
          }
        />

        {loading ? (
          <div className="py-8 text-center text-xs text-gray-500">
            Carregando apontamentos do mês...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-gray-300 bg-gray-50 text-[10px] uppercase font-bold text-gray-700">
                  <th className="py-2 px-2">COLABORADOR</th>
                  <th className="py-2 px-2">CARGO / DEPTO</th>
                  <th className="py-2 px-2 text-center">DIAS REGISTRADOS</th>
                  <th className="py-2 px-2 text-right">HORAS PREVISTAS</th>
                  <th className="py-2 px-2 text-right">HORAS TRABALHADAS</th>
                  <th className="py-2 px-2 text-right">H. EXTRAS LANÇADAS</th>
                  <th className="py-2 px-2 text-right font-bold">SALDO BANCO DE HORAS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-[11px]">
                {summaryByCollab.map((item) => {
                  const isPositive = item.balanceMinutes >= 0
                  return (
                    <tr key={item.collab.id} className="hover:bg-gray-50">
                      <td className="py-2 px-2 font-medium text-gray-900">{item.collab.name}</td>
                      <td className="py-2 px-2 text-gray-600 text-[10.5px]">
                        {item.collab.role || '-'} ·{' '}
                        {item.collab.expand?.department?.name || 'Geral'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono">
                        {item.entriesCount} dia(s)
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-gray-600">
                        {minutesToDisplay(item.expectedMinutes)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-medium text-gray-900">
                        {minutesToDisplay(item.workedMinutes)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-emerald-700 font-semibold">
                        {item.overtimeMinutes > 0 ? minutesToDisplay(item.overtimeMinutes) : '-'}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-mono font-bold ${
                          isPositive ? 'text-emerald-800' : 'text-red-700'
                        }`}
                      >
                        {item.entriesCount === 0 ? '-' : minutesToDisplay(item.balanceMinutes)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
