import { useState } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import { Printer, Download, Users, FileText, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrencyBRL } from '@/lib/formatters'
import type { CollaboratorModel } from '@/services/sellers'
import { calculateFullPayroll, type PayrollCalculationResult } from '@/services/payrollCalculations'
import { formatCpf } from '@/services/externalLookup'

interface RelatorioFolhaConsolidadaProps {
  collaborators: CollaboratorModel[]
  competence: string
  companyName?: string
}

export function RelatorioFolhaConsolidada({
  collaborators,
  competence,
  companyName = 'MRT BUSMAR COMÉRCIO E SERVIÇOS EM AÇO LTDA',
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

  // Calcula para cada colaborador os totais da folha
  const list = collaborators.map((c) => {
    const calc = calculateFullPayroll({
      agreedSalary: c.agreed_salary || 0,
      weeklyHours: c.weekly_hours || 42,
      monthlyHours: c.monthly_hours || 184,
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
          <h4 className="text-xs font-bold text-[#22301E]">
            Folha de Pagamento Consolidada — {monthLabel} / {yearStr}
          </h4>
          <p className="text-[11px] text-[#6E7A68]">
            Resumo contábil e de encargos de todos os {collaborators.length} colaboradores
            cadastrados.
          </p>
        </div>
        <Button
          type="button"
          onClick={handlePrint}
          size="sm"
          className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Imprimir Relatório</span>
        </Button>
      </div>

      <div className="bg-white border border-[#DCE8D6] rounded-2xl p-5 shadow-xs print:border-none print:shadow-none print:p-0">
        <ReportHeaderLogo
          title="Relatório Consolidado de Folha de Pagamento"
          subtitle="Resumo Contábil e de Encargos Trabalhistas"
          rightInfo={
            <div className="text-right">
              <span className="font-semibold text-gray-800 text-xs block">
                Competência: {monthLabel} / {yearStr}
              </span>
              <span className="text-[10px] text-gray-500">{list.length} colaborador(es)</span>
            </div>
          }
        />

        {/* Tabela de Colaboradores */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b-2 border-gray-300 bg-gray-50 text-[10px] uppercase font-bold text-gray-700">
                <th className="py-2 px-2">Colaborador / Cargo</th>
                <th className="py-2 px-2 text-center">CPF</th>
                <th className="py-2 px-2 text-right">Salário Base</th>
                <th className="py-2 px-2 text-right">Insalubridade</th>
                <th className="py-2 px-2 text-right">Total Bruto</th>
                <th className="py-2 px-2 text-right">INSS (Prog.)</th>
                <th className="py-2 px-2 text-right">IRRF</th>
                <th className="py-2 px-2 text-right font-bold text-emerald-900">Líquido</th>
                <th className="py-2 px-2 text-right text-blue-900">FGTS (8%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-[11px]">
              {list.map(({ collab, calc }) => (
                <tr key={collab.id} className="hover:bg-gray-50">
                  <td className="py-2 px-2">
                    <strong className="block text-gray-900">{collab.name}</strong>
                    <span className="text-[10px] text-gray-500">
                      {collab.role || 'Sem cargo'} · {collab.expand?.department?.name || 'Geral'}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-center font-mono text-[10px] text-gray-600">
                    {collab.cpf ? formatCpf(collab.cpf) : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono">
                    {formatCurrencyBRL(calc.baseSalary)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-gray-600">
                    {calc.insalubridadeValue > 0 ? formatCurrencyBRL(calc.insalubridadeValue) : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-medium">
                    {formatCurrencyBRL(calc.totalGrossEarnings)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-red-700">
                    {calc.inssDiscount > 0 ? formatCurrencyBRL(calc.inssDiscount) : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-red-700">
                    {calc.irrfDiscount > 0 ? formatCurrencyBRL(calc.irrfDiscount) : '-'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono font-bold text-emerald-800">
                    {formatCurrencyBRL(calc.netSalary)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono text-blue-900">
                    {formatCurrencyBRL(calc.fgtsValue)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-gray-400 bg-gray-100 font-bold text-[11px] text-gray-900">
                <td className="py-2 px-2" colSpan={2}>
                  TOTAL GERAL ({list.length} colaboradores)
                </td>
                <td className="py-2 px-2 text-right font-mono">{formatCurrencyBRL(totalBase)}</td>
                <td className="py-2 px-2 text-right font-mono">
                  {formatCurrencyBRL(totalInsalubridade)}
                </td>
                <td className="py-2 px-2 text-right font-mono">{formatCurrencyBRL(totalBruto)}</td>
                <td className="py-2 px-2 text-right font-mono text-red-800">
                  {formatCurrencyBRL(totalInss)}
                </td>
                <td className="py-2 px-2 text-right font-mono text-red-800">
                  {formatCurrencyBRL(totalIrrf)}
                </td>
                <td className="py-2 px-2 text-right font-mono text-emerald-900">
                  {formatCurrencyBRL(totalLiquido)}
                </td>
                <td className="py-2 px-2 text-right font-mono text-blue-900">
                  {formatCurrencyBRL(totalFgts)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Quadro Resumo para o Financeiro */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-4 border-t border-gray-300">
          <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
            <span className="text-[10px] font-bold text-gray-500 uppercase block">
              Folha Bruta Total
            </span>
            <span className="text-sm font-bold font-mono text-gray-900">
              {formatCurrencyBRL(totalBruto)}
            </span>
          </div>
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
            <span className="text-[10px] font-bold text-red-600 uppercase block">
              Retenções Previdenciárias / Fiscais
            </span>
            <span className="text-sm font-bold font-mono text-red-800">
              {formatCurrencyBRL(totalInss + totalIrrf)}
            </span>
          </div>
          <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl">
            <span className="text-[10px] font-bold text-emerald-700 uppercase block">
              Desembolso Líquido Funcionários
            </span>
            <span className="text-sm font-bold font-mono text-emerald-900">
              {formatCurrencyBRL(totalLiquido)}
            </span>
          </div>
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
            <span className="text-[10px] font-bold text-blue-700 uppercase block">
              FGTS a Recolher (Guia GRF/eSocial)
            </span>
            <span className="text-sm font-bold font-mono text-blue-900">
              {formatCurrencyBRL(totalFgts)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
