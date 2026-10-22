import React from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import type { CollaboratorModel } from '@/services/sellers'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { formatCpf, formatPhone } from '@/services/externalLookup'

interface RelatorioColaboradoresListaProps {
  collaborators: CollaboratorModel[]
}

export function RelatorioColaboradoresLista({ collaborators }: RelatorioColaboradoresListaProps) {
  const activeCollabs = collaborators.filter((c) => !c.is_blocked && !c.termination_date)
  const terminatedOrBlockedCollabs = collaborators.filter(
    (c) => c.is_blocked || Boolean(c.termination_date),
  )

  const totalAgreedSalary = collaborators.reduce(
    (acc, c) => acc + (Number(c.agreed_salary) || 0),
    0,
  )

  const currentDateFormatted = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date())

  return (
    <div className="bg-white text-black p-4 sm:p-6 print:p-0 print:m-0 w-full text-xs">
      <ReportHeaderLogo
        title="Relação de Colaboradores & RH"
        subtitle="Quadro de Funcionários e Registro Cadastral"
        rightInfo={
          <div className="text-right">
            <span className="font-semibold text-gray-800 text-xs block">
              Emitido em: {currentDateFormatted}
            </span>
            <span className="text-[10px] text-gray-600">
              Total: {collaborators.length} colaborador(es)
            </span>
          </div>
        }
      />

      {/* Tabela Principal */}
      <div className="overflow-x-auto mt-4">
        <table className="w-full text-left border-collapse border border-gray-300 text-xs">
          <thead>
            <tr className="bg-gray-100 border-b border-gray-300 font-bold uppercase text-[10px] text-gray-800">
              <th className="py-2 px-2.5 border-r border-gray-300">Colaborador</th>
              <th className="py-2 px-2.5 border-r border-gray-300">Cargo / Função</th>
              <th className="py-2 px-2.5 border-r border-gray-300">Departamento</th>
              <th className="py-2 px-2 text-center border-r border-gray-300">Status</th>
              <th className="py-2 px-2 border-r border-gray-300">Contato / E-mail</th>
              <th className="py-2 px-2.5 text-right border-r border-gray-300">Salário Acordado</th>
              <th className="py-2 px-2 text-center">Admissão</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {collaborators.map((c) => {
              const isTerminated = Boolean(c.termination_date)
              const isBlocked = Boolean(c.is_blocked)
              const statusText = isTerminated
                ? 'Desligado'
                : isBlocked
                  ? 'Acesso Bloqueado'
                  : 'Ativo'

              const deptName = c.expand?.department?.name || 'Geral'

              return (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="py-2 px-2.5 border-r border-gray-200">
                    <strong className="block text-gray-900 font-bold">{c.name}</strong>
                    {c.cpf && (
                      <span className="text-[10px] text-gray-500 font-mono">
                        CPF: {formatCpf(c.cpf)}
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2.5 border-r border-gray-200 text-gray-800">
                    {c.role || '-'}
                  </td>
                  <td className="py-2 px-2.5 border-r border-gray-200 text-gray-700">{deptName}</td>
                  <td className="py-2 px-2 text-center border-r border-gray-200">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                        isTerminated || isBlocked
                          ? 'bg-red-100 text-red-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {statusText}
                    </span>
                  </td>
                  <td className="py-2 px-2 border-r border-gray-200 text-[11px] text-gray-700">
                    <div>
                      {c.whatsapp ? formatPhone(c.whatsapp) : c.phone ? formatPhone(c.phone) : '-'}
                    </div>
                    {c.email && (
                      <div className="text-[10px] text-gray-500 lowercase font-mono">{c.email}</div>
                    )}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono border-r border-gray-200 font-semibold text-gray-900">
                    {c.agreed_salary ? formatCurrencyBRL(c.agreed_salary) : '-'}
                  </td>
                  <td className="py-2 px-2 text-center text-gray-600 font-mono text-[10px]">
                    {c.admission_date ? formatDate2Digits(c.admission_date) : '-'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Totais do Rodapé */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t-2 border-gray-300">
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <span className="text-[10px] font-bold text-gray-600 uppercase block">
            Total de Colaboradores
          </span>
          <span className="text-base font-bold font-mono text-gray-900">
            {collaborators.length}
          </span>
        </div>
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
          <span className="text-[10px] font-bold text-emerald-700 uppercase block">
            Colaboradores Ativos
          </span>
          <span className="text-base font-bold font-mono text-emerald-900">
            {activeCollabs.length}
          </span>
        </div>
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
          <span className="text-[10px] font-bold text-red-700 uppercase block">
            Desligados / Bloqueados
          </span>
          <span className="text-base font-bold font-mono text-red-900">
            {terminatedOrBlockedCollabs.length}
          </span>
        </div>
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <span className="text-[10px] font-bold text-gray-600 uppercase block">
            Massa Salarial Acordada
          </span>
          <span className="text-base font-bold font-mono text-gray-900">
            {formatCurrencyBRL(totalAgreedSalary)}
          </span>
        </div>
      </div>
    </div>
  )
}
