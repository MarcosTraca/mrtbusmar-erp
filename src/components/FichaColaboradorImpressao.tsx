import React from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import type { CollaboratorModel } from '@/services/sellers'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import { WEEK_DAYS } from '@/services/accessControl'
import type { PayrollCalculationResult } from '@/services/payrollCalculations'
import type { CommissionCalculationSummary } from '@/services/commissions'
import type { TimeTrackingModel } from '@/services/timeTracking'
import type { CollaboratorDocumentModel } from '@/services/collaboratorDocuments'

interface FichaColaboradorImpressaoProps {
  collaborator: CollaboratorModel
  payrollCalculation?: PayrollCalculationResult | null
  commissionSummary?: CommissionCalculationSummary | null
  pontoEntries?: TimeTrackingModel[]
  documents?: CollaboratorDocumentModel[]
}

export function FichaColaboradorImpressao({
  collaborator,
  payrollCalculation,
  commissionSummary,
  pontoEntries = [],
  documents = [],
}: FichaColaboradorImpressaoProps) {
  const currentDateFormatted = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date())

  const deptName = collaborator.expand?.department?.name || 'Geral'

  // Decodifica grade de horários
  let scheduleMap: Record<string, any> = {}
  if (collaborator.schedule_by_day) {
    try {
      scheduleMap = JSON.parse(collaborator.schedule_by_day)
    } catch {
      scheduleMap = {}
    }
  }

  const isTerminated = Boolean(collaborator.termination_date)
  const isBlocked = Boolean(collaborator.is_blocked)
  const statusLabel = isTerminated ? 'DESLIGADO' : isBlocked ? 'ACESSO BLOQUEADO' : 'ATIVO'

  return (
    <div className="bg-white text-black p-4 sm:p-6 print:p-0 print:m-0 w-full text-xs space-y-4">
      <ReportHeaderLogo
        title="Ficha Cadastral Completa do Colaborador"
        subtitle={`Registro Funcional & Histórico de RH · ${collaborator.name}`}
        rightInfo={
          <div className="text-right">
            <span className="font-semibold text-gray-800 text-xs block">
              Emitido em: {currentDateFormatted}
            </span>
            <span
              className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mt-1 ${
                isTerminated || isBlocked
                  ? 'bg-red-100 text-red-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              STATUS: {statusLabel}
            </span>
          </div>
        }
      />

      {/* SEÇÃO 1: DADOS CADASTRAIS & CONTRATUAIS */}
      <div className="border border-gray-300 rounded-lg p-3">
        <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
          1. Dados Pessoais & Contratuais
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Nome Completo:
            </span>
            <span className="font-bold text-gray-900">{collaborator.name}</span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Cargo / Função:
            </span>
            <span className="text-gray-900">{collaborator.role || '-'}</span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Departamento:
            </span>
            <span className="text-gray-900">{deptName}</span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">CPF:</span>
            <span className="font-mono text-gray-900">
              {collaborator.cpf ? formatCpf(collaborator.cpf) : '-'}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Nº CTPS / Série:
            </span>
            <span className="font-mono text-gray-900">{collaborator.ctps_number || '-'}</span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Data Admissão:
            </span>
            <span className="font-mono text-gray-900">
              {collaborator.admission_date ? formatDate2Digits(collaborator.admission_date) : '-'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Data Desligamento:
            </span>
            <span className="font-mono text-gray-900">
              {collaborator.termination_date
                ? formatDate2Digits(collaborator.termination_date)
                : '-'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Data Aniversário:
            </span>
            <span className="font-mono text-gray-900">
              {collaborator.birth_date ? formatDate2Digits(collaborator.birth_date) : '-'}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              WhatsApp / Celular:
            </span>
            <span className="text-gray-900">
              {collaborator.whatsapp ? formatPhone(collaborator.whatsapp) : '-'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Telefone Fixo:
            </span>
            <span className="text-gray-900">
              {collaborator.phone ? formatPhone(collaborator.phone) : '-'}
            </span>
          </div>
          <div className="col-span-2">
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">E-mail:</span>
            <span className="text-gray-900 lowercase font-mono">{collaborator.email || '-'}</span>
          </div>

          <div className="col-span-2 sm:col-span-4">
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Endereço Residencial:
            </span>
            <span className="text-gray-900">{collaborator.address || '-'}</span>
          </div>
        </div>
      </div>

      {/* SEÇÃO 2: REMUNERAÇÃO, CARGA HORÁRIA E COMISSÕES */}
      <div className="border border-gray-300 rounded-lg p-3">
        <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
          2. Remuneração, Carga Horária & Comissão
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Salário Acordado:
            </span>
            <span className="font-bold font-mono text-gray-900">
              {collaborator.agreed_salary ? formatCurrencyBRL(collaborator.agreed_salary) : '-'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Categoria Profissional:
            </span>
            <span className="text-gray-900">{collaborator.category_name || 'CLT Padrão'}</span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Carga Horária:
            </span>
            <span className="font-mono text-gray-900">
              {collaborator.weekly_hours || 44}h/sem · {collaborator.monthly_hours || 220}h/mês
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Grau de Insalubridade:
            </span>
            <span className="text-gray-900 uppercase">
              {collaborator.insalubridade_grau || 'Nenhum'}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              % Comissão Novo:
            </span>
            <span className="font-bold font-mono text-gray-900">
              {collaborator.commission_pct ?? collaborator.commission_rate ?? 0}%
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              % Comissão Migrado:
            </span>
            <span className="font-bold font-mono text-gray-900">
              {collaborator.commission_rate_migrated ?? 0}%
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Adiantamento / Vale:
            </span>
            <span className="font-mono text-gray-900">
              {collaborator.advance_salary_pct
                ? `${collaborator.advance_salary_pct}%`
                : collaborator.advance_salary_fixed
                  ? formatCurrencyBRL(collaborator.advance_salary_fixed)
                  : '-'}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-500 uppercase block font-semibold">
              Período de Férias:
            </span>
            <span className="text-gray-900 font-mono text-[11px]">
              {collaborator.vacation_start_date
                ? `${formatDate2Digits(collaborator.vacation_start_date)} a ${
                    collaborator.vacation_end_date
                      ? formatDate2Digits(collaborator.vacation_end_date)
                      : '-'
                  } (${collaborator.vacation_days || 30}d)`
                : 'Não programadas'}
            </span>
          </div>
        </div>

        {/* Resumo da Comissão se disponível */}
        {commissionSummary && (
          <div className="mt-3 pt-2 border-t border-gray-200 bg-gray-50 p-2 rounded">
            <span className="text-[10px] font-bold text-gray-700 uppercase block mb-1">
              Apuração de Comissões — Competência {commissionSummary.competence}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div>
                <span className="text-gray-500 block">Total de Vendas:</span>
                <span className="font-mono font-bold text-gray-900">
                  {formatCurrencyBRL(commissionSummary.totalSalesAmount)}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block">Comissão Bruta:</span>
                <span className="font-mono font-bold text-gray-900">
                  {formatCurrencyBRL(commissionSummary.totalGrossCommission)}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block text-red-700">Retida (Atraso Cliente):</span>
                <span className="font-mono font-bold text-red-700">
                  {formatCurrencyBRL(commissionSummary.totalWithheldCommission)}
                </span>
              </div>
              <div>
                <span className="text-gray-500 block text-emerald-800">Líquido a Pagar:</span>
                <span className="font-mono font-bold text-emerald-800">
                  {formatCurrencyBRL(commissionSummary.totalPayableCommission)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SEÇÃO 3: HOLERITE / DEMONSTRATIVO SALARIAL */}
      {payrollCalculation && (
        <div className="border border-gray-300 rounded-lg p-3">
          <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
            3. Demonstrativo Salarial Oficial CLT
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
            <div>
              <span className="text-gray-500 text-[10px] uppercase block">Salário Base:</span>
              <span className="font-mono font-bold text-gray-900">
                {formatCurrencyBRL(payrollCalculation.baseSalary)}
              </span>
            </div>
            <div>
              <span className="text-gray-500 text-[10px] uppercase block">Insalubridade:</span>
              <span className="font-mono text-gray-900">
                {formatCurrencyBRL(payrollCalculation.insalubridadeValue)}
              </span>
            </div>
            <div>
              <span className="text-gray-500 text-[10px] uppercase block">Total Bruto:</span>
              <span className="font-mono font-bold text-gray-900">
                {formatCurrencyBRL(payrollCalculation.totalGrossEarnings)}
              </span>
            </div>
            <div>
              <span className="text-red-600 text-[10px] uppercase block">Desconto INSS:</span>
              <span className="font-mono font-bold text-red-700">
                {formatCurrencyBRL(payrollCalculation.inssDiscount)}
              </span>
            </div>
            <div>
              <span className="text-red-600 text-[10px] uppercase block">Desconto IRRF:</span>
              <span className="font-mono font-bold text-red-700">
                {formatCurrencyBRL(payrollCalculation.irrfDiscount)}
              </span>
            </div>
            <div>
              <span className="text-emerald-800 text-[10px] uppercase block font-bold">
                Salário Líquido:
              </span>
              <span className="font-mono font-bold text-emerald-800 text-sm">
                {formatCurrencyBRL(payrollCalculation.netSalary)}
              </span>
            </div>
            <div>
              <span className="text-blue-800 text-[10px] uppercase block">
                FGTS a Recolher (8%):
              </span>
              <span className="font-mono font-bold text-blue-800">
                {formatCurrencyBRL(payrollCalculation.fgtsValue)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* SEÇÃO 4: GRADE SEMANAL DE HORÁRIOS & CONTROLE DE ACESSO */}
      <div className="border border-gray-300 rounded-lg p-3">
        <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
          4. Controle de Acesso & Grade Semanal de Horários
        </h3>
        <table className="w-full text-left border-collapse border border-gray-300 text-[10px]">
          <thead>
            <tr className="bg-gray-100 border-b border-gray-300 uppercase font-bold text-gray-700">
              <th className="py-1 px-2 border-r border-gray-300">Dia da Semana</th>
              <th className="py-1 px-2 text-center border-r border-gray-300">Situação</th>
              <th className="py-1 px-2 text-center border-r border-gray-300">Entrada</th>
              <th className="py-1 px-2 text-center border-r border-gray-300">Saída Almoço</th>
              <th className="py-1 px-2 text-center border-r border-gray-300">Retorno Almoço</th>
              <th className="py-1 px-2 text-center">Saída</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {WEEK_DAYS.map((w) => {
              const cfg = scheduleMap[String(w.val)]
              const isActive = cfg ? Boolean(cfg.active) : w.val >= 1 && w.val <= 5
              return (
                <tr key={w.val}>
                  <td className="py-1 px-2 font-bold border-r border-gray-200">{w.label}</td>
                  <td className="py-1 px-2 text-center border-r border-gray-200 font-semibold">
                    {isActive ? (
                      <span className="text-emerald-700">Trabalho</span>
                    ) : (
                      <span className="text-gray-500">Folga</span>
                    )}
                  </td>
                  <td className="py-1 px-2 text-center font-mono border-r border-gray-200">
                    {isActive ? cfg?.start || collaborator.allowed_start || '07:00' : '-'}
                  </td>
                  <td className="py-1 px-2 text-center font-mono border-r border-gray-200">
                    {isActive ? cfg?.lunch_start || collaborator.lunch_start || '12:00' : '-'}
                  </td>
                  <td className="py-1 px-2 text-center font-mono border-r border-gray-200">
                    {isActive ? cfg?.lunch_end || collaborator.lunch_end || '13:00' : '-'}
                  </td>
                  <td className="py-1 px-2 text-center font-mono">
                    {isActive ? cfg?.end || collaborator.allowed_end || '17:00' : '-'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* SEÇÃO 5: CARTÃO DE PONTO (RESUMO DOS REGISTROS RECENTES) */}
      <div className="border border-gray-300 rounded-lg p-3">
        <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
          5. Cartão de Ponto Eletrônico ({pontoEntries.length} Registro(s))
        </h3>
        {pontoEntries.length === 0 ? (
          <p className="text-[11px] text-gray-500 italic">
            Nenhum registro de ponto lançado para a competência ativa.
          </p>
        ) : (
          <table className="w-full text-left border-collapse border border-gray-300 text-[10px]">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-300 uppercase font-bold text-gray-700">
                <th className="py-1 px-2 border-r border-gray-300">Data</th>
                <th className="py-1 px-2 text-center border-r border-gray-300">Entrada 1</th>
                <th className="py-1 px-2 text-center border-r border-gray-300">Saída 1</th>
                <th className="py-1 px-2 text-center border-r border-gray-300">Entrada 2</th>
                <th className="py-1 px-2 text-center border-r border-gray-300">Saída 2</th>
                <th className="py-1 px-2 text-center border-r border-gray-300">Total Trab.</th>
                <th className="py-1 px-2 border-r border-gray-300">Obs.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-mono">
              {pontoEntries.slice(0, 15).map((p) => {
                const totalH = p.total_worked_minutes
                  ? `${Math.floor(p.total_worked_minutes / 60)}h${String(
                      p.total_worked_minutes % 60,
                    ).padStart(2, '0')}`
                  : '-'
                return (
                  <tr key={p.id}>
                    <td className="py-1 px-2 border-r border-gray-200 font-bold">
                      {p.date ? formatDate2Digits(p.date) : '-'}
                    </td>
                    <td className="py-1 px-2 text-center border-r border-gray-200">
                      {p.entry_1 || '-'}
                    </td>
                    <td className="py-1 px-2 text-center border-r border-gray-200">
                      {p.exit_1 || '-'}
                    </td>
                    <td className="py-1 px-2 text-center border-r border-gray-200">
                      {p.entry_2 || '-'}
                    </td>
                    <td className="py-1 px-2 text-center border-r border-gray-200">
                      {p.exit_2 || '-'}
                    </td>
                    <td className="py-1 px-2 text-center font-bold text-gray-900 border-r border-gray-200">
                      {totalH}
                    </td>
                    <td className="py-1 px-2 text-[10px] font-sans text-gray-600">
                      {p.notes || '-'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* SEÇÃO 6: DOCUMENTOS ARQUIVADOS */}
      <div className="border border-gray-300 rounded-lg p-3">
        <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
          6. Documentos Arquivados ({documents.length} Arquivo(s))
        </h3>
        {documents.length === 0 ? (
          <p className="text-[11px] text-gray-500 italic">
            Nenhum documento físico/digital arquivado na pasta do colaborador.
          </p>
        ) : (
          <table className="w-full text-left border-collapse border border-gray-300 text-[10px]">
            <thead>
              <tr className="bg-gray-100 border-b border-gray-300 uppercase font-bold text-gray-700">
                <th className="py-1 px-2 border-r border-gray-300">Categoria</th>
                <th className="py-1 px-2 border-r border-gray-300">Tipo</th>
                <th className="py-1 px-2 border-r border-gray-300">Título / Descrição</th>
                <th className="py-1 px-2 text-center border-r border-gray-300">Competência</th>
                <th className="py-1 px-2 text-center">Data Documento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {documents.map((doc) => (
                <tr key={doc.id}>
                  <td className="py-1 px-2 font-bold uppercase border-r border-gray-200">
                    {doc.category}
                  </td>
                  <td className="py-1 px-2 border-r border-gray-200">{doc.doc_type || '-'}</td>
                  <td className="py-1 px-2 border-r border-gray-200 font-medium">{doc.title}</td>
                  <td className="py-1 px-2 text-center font-mono border-r border-gray-200">
                    {doc.competence || '-'}
                  </td>
                  <td className="py-1 px-2 text-center font-mono">
                    {doc.document_date ? formatDate2Digits(doc.document_date) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* NOTA DE RODAPÉ / LGPD */}
      <div className="text-[9.5px] text-gray-500 pt-2 border-t border-gray-300 flex justify-between items-center">
        <span>MRT Busmar Soluções em Aço · Gestão de Recursos Humanos & Departamento Pessoal</span>
        <span>
          As credenciais e senhas de acesso aos sistemas foram ocultadas deste relatório para
          conformidade de segurança e LGPD.
        </span>
      </div>
    </div>
  )
}
