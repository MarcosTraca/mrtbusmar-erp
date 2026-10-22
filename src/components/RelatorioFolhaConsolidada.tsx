import { useState } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import { Printer, Download, Users, FileText, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrencyBRL } from '@/lib/formatters'
import type { CollaboratorModel } from '@/services/sellers'
import {
  calculateFullPayroll,
  CONVENCAO_CARGA_HORARIA_SEMANAL,
  CONVENCAO_CARGA_HORARIA_MENSAL,
  type PayrollCalculationResult,
} from '@/services/payrollCalculations'
import { formatCpf } from '@/services/externalLookup'

interface RelatorioFolhaConsolidadaProps {
  collaborators: CollaboratorModel[]
  competence: string
  companyName?: string
}

export function RelatorioFolhaConsolidada({
  collaborators,
  competence,
  companyName = 'MRT BUSMAR METALÚRGICA LTDA',
}: RelatorioFolhaConsolidadaProps) {
  const [yearStr, monthStr] = competence.split('-')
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
  const monthLabel = monthStr ? monthNames[Number(monthStr) - 1] || monthStr : ''

  // Filtra colaboradores desligados (com termination_date preenchido)
  const activeCollaborators = collaborators.filter(
    (c) => !c.termination_date || !c.termination_date.trim(),
  )

  // Calcula para cada colaborador ativo os totais da folha
  const list = activeCollaborators.map((c) => {
    const calc = calculateFullPayroll({
      agreedSalary: c.agreed_salary || 0,
      weeklyHours: c.weekly_hours || CONVENCAO_CARGA_HORARIA_SEMANAL,
      monthlyHours: c.monthly_hours || CONVENCAO_CARGA_HORARIA_MENSAL,
      insalubridadeGrau: c.insalubridade_grau || 'nenhum',
    })
    return {
      collab: c,
      calc,
    }
  })

  const totalBase = list.reduce((acc, item) => acc + item.calc.baseSalary, 0)
  const totalInsalubridade = list.reduce((acc, item) => acc + item.calc.insalubridadeValue, 0)
  const totalBruto = list.reduce((acc, item) => acc + item.calc.totalGrossEarnings, 0)
  const totalInss = list.reduce((acc, item) => acc + item.calc.inssDiscount, 0)
  const totalIrrf = list.reduce((acc, item) => acc + item.calc.irrfDiscount, 0)
  const totalLiquido = list.reduce((acc, item) => acc + item.calc.netSalary, 0)
  const totalFgts = list.reduce((acc, item) => acc + item.calc.fgtsValue, 0)

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
        <div>
          <h4 className="text-xs font-bold text-[#22301E] uppercase">
            FOLHA DE PAGAMENTO CONSOLIDADA — {monthLabel.toUpperCase()} / {yearStr}
          </h4>
          <p className="text-[11px] text-[#6E7A68] uppercase">
            RESUMO CONTÁBIL E DE ENCARGOS DE TODOS OS {activeCollaborators.length} COLABORADORES
            ATIVOS (CONVENÇÃO PADRÃO: 42H SEMANAIS / 210H MENSAIS).
          </p>
        </div>
        <Button
          type="button"
          onClick={handlePrint}
          size="sm"
          className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2 uppercase"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>IMPRIMIR RELATÓRIO</span>
        </Button>
      </div>

      <div className="report-print-root bg-white border border-[#DCE8D6] rounded-2xl p-5 shadow-xs w-full max-w-[194mm] mx-auto box-border print:border-none print:shadow-none print:p-0 print:w-full print:max-w-[194mm]">
        <table className="w-full border-collapse report-print-table max-w-[194mm]">
          <thead style={{ display: 'table-header-group' }} className="report-master-thead">
            <tr>
              <td className="p-0 border-none pb-4">
                <ReportHeaderLogo
                  title="RELATÓRIO CONSOLIDADO DE FOLHA DE PAGAMENTO"
                  subtitle="RESUMO CONTÁBIL, ENCARGOS TRABALHISTAS & CONVENÇÃO 42H SEMANAIS"
                  rightInfo={
                    <div className="text-right uppercase">
                      <span className="text-xs font-bold text-gray-900 block">
                        COMPETÊNCIA: {monthLabel.toUpperCase()} / {year}
                      </span>
                      <span className="text-[11px] text-[#3F6B37] font-semibold">
                        TOTAL: {collaboratorList.length} COLABORADOR(ES)
                      </span>
                    </div>
                  }
                />
              </td>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="p-0 border-none">
                {/* Tabela de Colaboradores com Colunas Percentuais */}
                <div className="w-full overflow-hidden">
                  <table className="w-full text-left text-[10px] print:text-[9.5px] border-collapse">
                    <thead>
                      <tr className="border-b-2 border-gray-300 bg-gray-50 text-[9.5px] uppercase font-bold text-gray-700">
                        <th className="py-1.5 px-1.5 w-[22%]">COLABORADOR / CARGO</th>
                        <th className="py-1.5 px-1 text-center w-[11%]">CPF</th>
                        <th className="py-1.5 px-1 text-center w-[8%]">JORNADA</th>
                        <th className="py-1.5 px-1.5 text-right w-[10%]">SALÁRIO BASE</th>
                        <th className="py-1.5 px-1.5 text-right w-[8%]">INSALUB.</th>
                        <th className="py-1.5 px-1.5 text-right w-[10%]">BRUTO</th>
                        <th className="py-1.5 px-1.5 text-right w-[8%]">INSS</th>
                        <th className="py-1.5 px-1.5 text-right w-[7%]">IRRF</th>
                        <th className="py-1.5 px-1.5 text-right font-bold text-emerald-900 w-[10%]">
                          LÍQUIDO
                        </th>
                        <th className="py-1.5 px-1.5 text-right text-blue-900 w-[6%]">FGTS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-[10px] print:text-[9px]">
                      {list.map(({ collab, calc }) => (
                        <tr key={collab.id} className="hover:bg-gray-50">
                          <td className="py-1.5 px-1.5">
                            <strong className="block text-gray-900 uppercase truncate">
                              {collab.name}
                            </strong>
                            <span className="text-[9px] text-gray-500 uppercase block truncate">
                              {collab.role || 'SEM CARGO'} ·{' '}
                              {collab.expand?.department?.name?.toUpperCase() || 'GERAL'}
                            </span>
                          </td>
                          <td className="py-1.5 px-1 text-center font-mono text-[9px] text-gray-600">
                            {collab.cpf ? formatCpf(collab.cpf) : '-'}
                          </td>
                          <td className="py-1.5 px-1 text-center font-mono text-[9px] text-gray-700 uppercase">
                            {collab.weekly_hours || CONVENCAO_CARGA_HORARIA_SEMANAL}H
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono">
                            {formatCurrencyBRL(calc.baseSalary)}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono text-gray-600">
                            {calc.insalubridadeValue > 0
                              ? formatCurrencyBRL(calc.insalubridadeValue)
                              : '-'}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono font-medium">
                            {formatCurrencyBRL(calc.totalGrossEarnings)}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono text-red-700">
                            {calc.inssDiscount > 0 ? formatCurrencyBRL(calc.inssDiscount) : '-'}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono text-red-700">
                            {calc.irrfDiscount > 0 ? formatCurrencyBRL(calc.irrfDiscount) : '-'}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono font-bold text-emerald-800">
                            {formatCurrencyBRL(calc.netSalary)}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono text-blue-900">
                            {formatCurrencyBRL(calc.fgtsValue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-gray-400 bg-gray-100 font-bold text-[10px] text-gray-900 uppercase">
                        <td className="py-2 px-1.5" colSpan={3}>
                          TOTAL GERAL ({list.length} COLABORADORES)
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono">
                          {formatCurrencyBRL(totalBase)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono">
                          {formatCurrencyBRL(totalInsalubridade)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono">
                          {formatCurrencyBRL(totalBruto)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono text-red-800">
                          {formatCurrencyBRL(totalInss)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono text-red-800">
                          {formatCurrencyBRL(totalIrrf)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono text-emerald-900">
                          {formatCurrencyBRL(totalLiquido)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-mono text-blue-900">
                          {formatCurrencyBRL(totalFgts)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Quadro Resumo para o Financeiro */}
                <div className="report-section print-avoid-break grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-4 border-t border-gray-300">
                  <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
                    <span className="text-[10px] font-bold text-gray-500 uppercase block">
                      FOLHA BRUTA TOTAL
                    </span>
                    <span className="text-sm font-bold font-mono text-gray-900">
                      {formatCurrencyBRL(totalBruto)}
                    </span>
                  </div>
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                    <span className="text-[10px] font-bold text-red-600 uppercase block">
                      RETENÇÕES PREVIDENCIÁRIAS / FISCAIS
                    </span>
                    <span className="text-sm font-bold font-mono text-red-800">
                      {formatCurrencyBRL(totalInss + totalIrrf)}
                    </span>
                  </div>
                  <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase block">
                      DESEMBOLSO LÍQUIDO FUNCIONÁRIOS
                    </span>
                    <span className="text-sm font-bold font-mono text-emerald-900">
                      {formatCurrencyBRL(totalLiquido)}
                    </span>
                  </div>
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                    <span className="text-[10px] font-bold text-blue-700 uppercase block">
                      FGTS A RECOLHER (GUIA GRF/ESOCIAL)
                    </span>
                    <span className="text-sm font-bold font-mono text-blue-900">
                      {formatCurrencyBRL(totalFgts)}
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
