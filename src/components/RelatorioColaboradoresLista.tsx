import React from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import type { CollaboratorModel } from '@/services/sellers'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { formatCpf, formatPhone } from '@/services/externalLookup'

interface RelatorioColaboradoresListaProps {
  collaborators: CollaboratorModel[]
}

export function RelatorioColaboradoresLista({ collaborators }: RelatorioColaboradoresListaProps) {
  // Filtra colaboradores desligados (com termination_date preenchido)
  const nonTerminatedCollabs = collaborators.filter(
    (c) => !c.termination_date || !c.termination_date.trim(),
  )
  const activeCollabs = nonTerminatedCollabs.filter((c) => !c.is_blocked)
  const blockedCollabs = nonTerminatedCollabs.filter((c) => c.is_blocked)

  const totalAgreedSalary = nonTerminatedCollabs.reduce(
    (acc, c) => acc + (Number(c.agreed_salary) || 0),
    0,
  )

  const currentDateFormatted = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date())

  return (
    <div className="report-print-root bg-white text-black p-4 sm:p-6 print:p-0 print:m-0 w-full max-w-[194mm] mx-auto box-border text-xs">
      <table className="w-full border-collapse report-print-table max-w-[194mm]">
        <thead style={{ display: 'table-header-group' }} className="report-master-thead">
          <tr>
            <td className="p-0 border-none pb-4">
              <ReportHeaderLogo
                title="RELAÇÃO DE COLABORADORES & RH"
                subtitle="QUADRO DE FUNCIONÁRIOS E REGISTRO CADASTRAL"
                rightInfo={
                  <div className="text-right">
                    <span className="font-semibold text-gray-800 text-xs block">
                      EMITIDO EM: {currentDateFormatted}
                    </span>
                    <span className="text-[10px] text-gray-600 uppercase">
                      TOTAL: {nonTerminatedCollabs.length} COLABORADOR(ES) ATIVO(S)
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
              {/* Tabela Principal com Colunas Percentuais para não transbordar 194mm */}
              <div className="w-full overflow-hidden mt-4">
                <table className="w-full text-left border-collapse border border-gray-300 text-[10px] print:text-[9.5px]">
                  <thead>
                    <tr className="bg-gray-100 border-b border-gray-300 font-bold uppercase text-[9.5px] text-gray-800">
                      <th className="py-1.5 px-2 border-r border-gray-300 w-[24%]">COLABORADOR</th>
                      <th className="py-1.5 px-2 border-r border-gray-300 w-[18%]">
                        CARGO / FUNÇÃO
                      </th>
                      <th className="py-1.5 px-2 border-r border-gray-300 w-[14%]">DEPARTAMENTO</th>
                      <th className="py-1.5 px-1.5 text-center border-r border-gray-300 w-[10%]">
                        STATUS
                      </th>
                      <th className="py-1.5 px-1.5 border-r border-gray-300 w-[16%]">CONTATO</th>
                      <th className="py-1.5 px-1.5 text-right border-r border-gray-300 w-[10%]">
                        SALÁRIO
                      </th>
                      <th className="py-1.5 px-1.5 text-center w-[8%]">ADMISSÃO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {nonTerminatedCollabs.map((c) => {
                      const isBlocked = Boolean(c.is_blocked)
                      const statusText = isBlocked ? 'BLOQUEADO' : 'ATIVO'

                      const deptName = c.expand?.department?.name || 'Geral'

                      return (
                        <tr key={c.id} className="hover:bg-gray-50">
                          <td className="py-1.5 px-2 border-r border-gray-200">
                            <strong className="block text-gray-900 font-bold uppercase truncate">
                              {c.name}
                            </strong>
                            {c.cpf && (
                              <span className="text-[9px] text-gray-500 font-mono block">
                                CPF: {formatCpf(c.cpf)}
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 border-r border-gray-200 text-gray-800 uppercase truncate">
                            {c.role || '-'}
                          </td>
                          <td className="py-1.5 px-2 border-r border-gray-200 text-gray-700 uppercase truncate">
                            {deptName}
                          </td>
                          <td className="py-1.5 px-1.5 text-center border-r border-gray-200">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                isBlocked
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {statusText}
                            </span>
                          </td>
                          <td className="py-1.5 px-1.5 border-r border-gray-200 text-[9.5px] text-gray-700">
                            <div className="font-mono truncate">
                              {c.whatsapp
                                ? formatPhone(c.whatsapp)
                                : c.phone
                                  ? formatPhone(c.phone)
                                  : '-'}
                            </div>
                            {c.email && (
                              <div className="text-[9px] text-gray-500 lowercase font-mono truncate">
                                {c.email}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 px-1.5 text-right font-mono border-r border-gray-200 font-semibold text-gray-900">
                            {c.agreed_salary ? formatCurrencyBRL(c.agreed_salary) : '-'}
                          </td>
                          <td className="py-1.5 px-1.5 text-center text-gray-600 font-mono text-[9px]">
                            {c.admission_date ? formatDate2Digits(c.admission_date) : '-'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Totais do Rodapé */}
              <div className="report-section print-avoid-break grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t-2 border-gray-300">
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <span className="text-[10px] font-bold text-gray-600 uppercase block">
                    TOTAL ATIVOS
                  </span>
                  <span className="text-base font-bold font-mono text-gray-900">
                    {nonTerminatedCollabs.length}
                  </span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase block">
                    ACESSO LIBERADO
                  </span>
                  <span className="text-base font-bold font-mono text-emerald-900">
                    {activeCollabs.length}
                  </span>
                </div>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <span className="text-[10px] font-bold text-amber-800 uppercase block">
                    ACESSO BLOQUEADO
                  </span>
                  <span className="text-base font-bold font-mono text-amber-900">
                    {blockedCollabs.length}
                  </span>
                </div>
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                  <span className="text-[10px] font-bold text-gray-600 uppercase block">
                    MASSA SALARIAL ACORDADA
                  </span>
                  <span className="text-base font-bold font-mono text-gray-900">
                    {formatCurrencyBRL(totalAgreedSalary)}
                  </span>
                </div>
              </div>

              {/* NOTA DE RODAPÉ / LGPD */}
              <div className="text-[9.5px] text-gray-500 pt-3 border-t border-gray-300 flex justify-between items-center uppercase">
                <span>
                  MRT BUSMAR METALÚRGICA LTDA · RIO DE JANEIRO - RJ · GESTÃO DE RECURSOS HUMANOS
                </span>
                <span>RELATÓRIO CONFIDENCIAL PARA USO ADMINISTRATIVO E CONTÁBIL INTERNO</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
