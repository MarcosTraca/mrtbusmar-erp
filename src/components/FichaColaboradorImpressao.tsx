import React, { useEffect, useState } from 'react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import type { CollaboratorModel } from '@/services/sellers'
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'
import { formatCurrencyBRL, formatDate2Digits } from '@/lib/formatters'
import { formatCpf, formatPhone } from '@/services/externalLookup'
import { WEEK_DAYS } from '@/services/accessControl'
import type { PayrollCalculationResult } from '@/services/payrollCalculations'
import type { CommissionCalculationSummary } from '@/services/commissions'
import type { TimeTrackingModel } from '@/services/timeTracking'
import type { CollaboratorDocumentModel } from '@/services/collaboratorDocuments'

// Paleta EXATA do cabeçalho do Espelho de Ponto (RelatorioPontoConsolidado.tsx) /
// HoleriteVisual.tsx — régua visual aprovada pela usuária para a ficha impressa.
const HOLERITE = {
  title: '#22301E',
  headText: '#374151',
  white: '#FFFFFF',
  stripBg: '#f3f4f6', // gray-100 (faixa/badge de identificação)
  badgeBorder: '#d1d5db', // gray-300
}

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

  // Dados da empresa SEMPRE do company_profile (nunca fixados no código)
  const [companyProfile, setCompanyProfile] = useState<CompanyProfileModel | null>(null)
  useEffect(() => {
    getCompanyProfile().then((p) => {
      if (p) setCompanyProfile(p)
    })
  }, [])
  const footerCompanyName = (
    companyProfile?.legal_name ||
    companyProfile?.trade_name ||
    companyProfile?.company_name ||
    'MRT BUSMAR METALÚRGICA LTDA'
  ).toUpperCase()
  const footerCityState =
    companyProfile?.city && companyProfile?.state
      ? `${companyProfile.city} - ${companyProfile.state}`.toUpperCase()
      : 'RIO DE JANEIRO - RJ'

  return (
    <div className="report-print-root ficha-colaborador-print bg-white text-black p-4 sm:p-6 print:p-0 print:m-0 w-full max-w-[194mm] mx-auto text-xs box-border">
      <table className="w-full border-collapse report-print-table max-w-[194mm]">
        <thead className="print:table-header-group report-master-thead">
          <tr>
            {/* Bloco de topo em fundo CLARO (igual ao Espelho de Ponto/Holerite). O td cobre o tr
                do cabeçalho, cuja cor azul global (main.css "table thead tr") não é sobrescrita
                por inline sem !important. */}
            <td
              className="p-0 border-none pb-4"
              style={{ backgroundColor: HOLERITE.white, color: HOLERITE.title }}
            >
              <ReportHeaderLogo
                title="FICHA CADASTRAL COMPLETA DO COLABORADOR"
                subtitle="REGISTRO FUNCIONAL & HISTÓRICO DE RH (CLT)"
                rightInfo={
                  <div className="text-right uppercase">
                    <span
                      className="inline-block px-2.5 py-1 border rounded font-bold text-xs uppercase tracking-wider text-gray-800"
                      style={{
                        backgroundColor: HOLERITE.stripBg,
                        borderColor: HOLERITE.badgeBorder,
                      }}
                    >
                      FICHA DO COLABORADOR
                    </span>
                    <p
                      className="text-[11px] font-semibold mt-0.5 uppercase"
                      style={{ color: HOLERITE.headText }}
                    >
                      EMITIDO EM:{' '}
                      <strong style={{ color: HOLERITE.title }}>{currentDateFormatted}</strong>
                    </p>
                    <p
                      className="text-[11px] font-semibold mt-0.5 uppercase"
                      style={{ color: HOLERITE.headText }}
                    >
                      COLABORADOR:{' '}
                      <strong style={{ color: HOLERITE.title }}>
                        {(collaborator.name || '').toUpperCase()}
                      </strong>
                    </p>
                    <span
                      className="inline-block px-2 py-0.5 rounded text-[10px] font-bold mt-1 border"
                      style={
                        isTerminated || isBlocked
                          ? {
                              backgroundColor: '#fee2e2',
                              color: '#991b1b',
                              borderColor: HOLERITE.badgeBorder,
                            }
                          : {
                              backgroundColor: HOLERITE.stripBg,
                              color: '#065f46',
                              borderColor: HOLERITE.badgeBorder,
                            }
                      }
                    >
                      STATUS: {statusLabel}
                    </span>
                  </div>
                }
              />
            </td>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="p-0 border-none space-y-4">
              <div className="ficha-bloco border border-gray-300 rounded-lg p-3 print:p-2 print:border-gray-400 w-full box-border">
                <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
                  1. DADOS PESSOAIS & CONTRATUAIS
                </h3>
                <div className="grid grid-cols-12 gap-2 w-full max-w-full">
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      NOME COMPLETO:
                    </span>
                    <span className="font-bold text-gray-900 uppercase break-words block">
                      {(collaborator.name || '').toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      CARGO / FUNÇÃO:
                    </span>
                    <span className="text-gray-900 uppercase break-words block">
                      {(collaborator.role || '-').toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3 min-w-0">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      DEPARTAMENTO:
                    </span>
                    <span className="text-gray-900 uppercase break-words block">
                      {deptName.toUpperCase()}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      CPF:
                    </span>
                    <span className="font-mono text-gray-900 block">
                      {collaborator.cpf ? formatCpf(collaborator.cpf) : '-'}
                    </span>
                  </div>

                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      Nº CTPS / SÉRIE:
                    </span>
                    <span className="font-mono text-gray-900 block">
                      {collaborator.ctps_number || '-'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      DATA ADMISSÃO:
                    </span>
                    <span className="font-mono text-gray-900 block">
                      {collaborator.admission_date
                        ? formatDate2Digits(collaborator.admission_date)
                        : '-'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      DATA DESLIGAMENTO:
                    </span>
                    <span className="font-mono text-gray-900 block">
                      {collaborator.termination_date
                        ? formatDate2Digits(collaborator.termination_date)
                        : '-'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      DATA ANIVERSÁRIO:
                    </span>
                    <span className="font-mono text-gray-900 block">
                      {collaborator.birth_date ? formatDate2Digits(collaborator.birth_date) : '-'}
                    </span>
                  </div>

                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      WHATSAPP / CELULAR:
                    </span>
                    <span className="text-gray-900 font-mono block">
                      {collaborator.whatsapp ? formatPhone(collaborator.whatsapp) : '-'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      TELEFONE FIXO:
                    </span>
                    <span className="text-gray-900 font-mono block">
                      {collaborator.phone ? formatPhone(collaborator.phone) : '-'}
                    </span>
                  </div>
                  <div className="col-span-12 sm:col-span-6">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      E-MAIL:
                    </span>
                    <span className="text-gray-900 lowercase font-mono block truncate">
                      {collaborator.email || '-'}
                    </span>
                  </div>

                  <div className="col-span-12">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      ENDEREÇO RESIDENCIAL:
                    </span>
                    <span className="text-gray-900 uppercase block">
                      {collaborator.address || '-'}
                    </span>
                  </div>
                </div>
              </div>

              {/* SEÇÃO 2: REMUNERAÇÃO, CARGA HORÁRIA E COMISSÕES */}
              <div className="ficha-bloco border border-gray-300 rounded-lg p-3 print:p-2 print:border-gray-400 w-full box-border">
                <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
                  2. REMUNERAÇÃO, CARGA HORÁRIA & COMISSÃO
                </h3>
                <div className="grid grid-cols-12 gap-2 w-full max-w-full">
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      SALÁRIO ACORDADO:
                    </span>
                    <span className="font-bold font-mono text-gray-900 block">
                      {collaborator.agreed_salary
                        ? formatCurrencyBRL(collaborator.agreed_salary)
                        : '-'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      CATEGORIA PROFISSIONAL:
                    </span>
                    <span className="text-gray-900 uppercase block">
                      {collaborator.category_name || 'CLT PADRÃO'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      CARGA HORÁRIA (CONVENÇÃO 42H):
                    </span>
                    <span className="font-mono text-gray-900 uppercase block">
                      {collaborator.weekly_hours || 42}H/SEM · {collaborator.monthly_hours || 210}
                      H/MÊS
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      GRAU DE INSALUBRIDADE:
                    </span>
                    <span className="text-gray-900 uppercase block">
                      {collaborator.insalubridade_grau || 'NENHUM'}
                    </span>
                  </div>

                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      % COMISSÃO NOVO:
                    </span>
                    <span className="font-bold font-mono text-gray-900 block">
                      {collaborator.commission_pct ?? collaborator.commission_rate ?? 0}%
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      % COMISSÃO MIGRADO:
                    </span>
                    <span className="font-bold font-mono text-gray-900 block">
                      {collaborator.commission_rate_migrated ?? 0}%
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      ADIANTAMENTO / VALE:
                    </span>
                    <span className="font-mono text-gray-900 uppercase block">
                      {collaborator.advance_salary_pct
                        ? `${collaborator.advance_salary_pct}%`
                        : collaborator.advance_salary_fixed
                          ? formatCurrencyBRL(collaborator.advance_salary_fixed)
                          : '-'}
                    </span>
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <span className="text-[10px] text-gray-500 uppercase block font-semibold">
                      PERÍODO DE FÉRIAS:
                    </span>
                    <span className="text-gray-900 font-mono text-[11px] uppercase block">
                      {collaborator.vacation_start_date
                        ? `${formatDate2Digits(collaborator.vacation_start_date)} A ${
                            collaborator.vacation_end_date
                              ? formatDate2Digits(collaborator.vacation_end_date)
                              : '-'
                          } (${collaborator.vacation_days || 30}D)`
                        : 'NÃO PROGRAMADAS'}
                    </span>
                  </div>
                </div>

                {/* Resumo da Comissão se disponível */}
                {commissionSummary && (
                  <div className="mt-3 pt-2 border-t border-gray-200 bg-gray-50 p-2 rounded">
                    <span className="text-[10px] font-bold text-gray-700 uppercase block mb-1">
                      APURAÇÃO DE COMISSÕES — COMPETÊNCIA {commissionSummary.competence}
                    </span>
                    <div className="grid grid-cols-12 gap-2 text-[11px]">
                      <div className="col-span-6 sm:col-span-3">
                        <span className="text-gray-500 block uppercase">TOTAL DE VENDAS:</span>
                        <span className="font-mono font-bold text-gray-900">
                          {formatCurrencyBRL(commissionSummary.totalSales)}
                        </span>
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <span className="text-gray-500 block uppercase">COMISSÃO BRUTA:</span>
                        <span className="font-mono font-bold text-gray-900">
                          {formatCurrencyBRL(commissionSummary.totalCommissionGross)}
                        </span>
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <span className="text-gray-500 block text-red-700 uppercase">
                          RETIDA (ATRASO CLIENTE):
                        </span>
                        <span className="font-mono font-bold text-red-700">
                          {formatCurrencyBRL(commissionSummary.totalCommissionWithheld)}
                        </span>
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <span className="text-gray-500 block text-emerald-800 uppercase">
                          LÍQUIDO A PAGAR:
                        </span>
                        <span className="font-mono font-bold text-emerald-800">
                          {formatCurrencyBRL(commissionSummary.totalCommissionNetPayable)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* SEÇÃO 3: HOLERITE / DEMONSTRATIVO SALARIAL */}
              {payrollCalculation && (
                <div className="ficha-bloco border border-gray-300 rounded-lg p-3 print:p-2 print:border-gray-400 w-full box-border">
                  <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
                    3. DEMONSTRATIVO SALARIAL OFICIAL CLT
                  </h3>
                  <div className="grid grid-cols-12 gap-2 text-[11px] w-full max-w-full">
                    <div className="col-span-6 sm:col-span-2">
                      <span className="text-gray-500 text-[10px] uppercase block">
                        SALÁRIO BASE:
                      </span>
                      <span className="font-mono font-bold text-gray-900">
                        {formatCurrencyBRL(payrollCalculation.baseSalary)}
                      </span>
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <span className="text-gray-500 text-[10px] uppercase block">
                        INSALUBRIDADE:
                      </span>
                      <span className="font-mono text-gray-900">
                        {formatCurrencyBRL(payrollCalculation.insalubridadeValue)}
                      </span>
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <span className="text-gray-500 text-[10px] uppercase block">
                        TOTAL BRUTO:
                      </span>
                      <span className="font-mono font-bold text-gray-900">
                        {formatCurrencyBRL(payrollCalculation.totalGrossEarnings)}
                      </span>
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <span className="text-red-600 text-[10px] uppercase block">
                        DESCONTO INSS:
                      </span>
                      <span className="font-mono font-bold text-red-700">
                        {formatCurrencyBRL(payrollCalculation.inssDiscount)}
                      </span>
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <span className="text-red-600 text-[10px] uppercase block">
                        DESCONTO IRRF:
                      </span>
                      <span className="font-mono font-bold text-red-700">
                        {formatCurrencyBRL(payrollCalculation.irrfDiscount)}
                      </span>
                    </div>
                    <div className="col-span-6 sm:col-span-2">
                      <span className="text-emerald-800 text-[10px] uppercase block font-bold">
                        SALÁRIO LÍQUIDO:
                      </span>
                      <span className="font-mono font-bold text-emerald-800 text-sm">
                        {formatCurrencyBRL(payrollCalculation.netSalary)}
                      </span>
                    </div>
                    <div className="col-span-12 sm:col-span-12 pt-1 border-t border-gray-100">
                      <span className="text-blue-800 text-[10px] uppercase inline-block font-semibold mr-2">
                        FGTS A RECOLHER (8%):
                      </span>
                      <span className="font-mono font-bold text-blue-800">
                        {formatCurrencyBRL(payrollCalculation.fgtsValue)}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* SEÇÃO 4: GRADE SEMANAL DE HORÁRIOS & CONTROLE DE ACESSO */}
              <div className="ficha-bloco grade-horarios-container border border-gray-300 rounded-lg p-3 print:p-2 print:border-gray-400 w-full max-w-full box-border">
                <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
                  4. CONTROLE DE ACESSO & GRADE SEMANAL DE HORÁRIOS (7 DIAS)
                </h3>

                {/* Versão Tabela Linear Compacta (100% da largura útil, repete thead se quebrar) */}
                <table className="w-full text-left border-collapse border border-gray-300 text-[10px] print:text-[9.5px]">
                  <thead>
                    <tr className="bg-gray-100 border-b border-gray-300 uppercase font-bold text-gray-700">
                      <th className="py-1 px-1.5 border-r border-gray-300 w-[20%]">
                        DIA DA SEMANA
                      </th>
                      <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[16%]">
                        SITUAÇÃO
                      </th>
                      <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[16%]">
                        ENTRADA
                      </th>
                      <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[16%]">
                        SAÍDA ALMOÇO
                      </th>
                      <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[16%]">
                        RETORNO ALMOÇO
                      </th>
                      <th className="py-1 px-1.5 text-center w-[16%]">SAÍDA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {WEEK_DAYS.map((w) => {
                      const cfg = scheduleMap[String(w.val)]
                      const isActive = cfg ? Boolean(cfg.active) : w.val >= 1 && w.val <= 5
                      return (
                        <tr key={w.val}>
                          <td className="py-1 px-1.5 font-bold border-r border-gray-200 uppercase">
                            {w.label}
                          </td>
                          <td className="py-1 px-1.5 text-center border-r border-gray-200 font-semibold uppercase">
                            {isActive ? (
                              <span className="text-emerald-700">TRABALHO</span>
                            ) : (
                              <span className="text-gray-500">FOLGA</span>
                            )}
                          </td>
                          <td className="py-1 px-1.5 text-center font-mono border-r border-gray-200">
                            {isActive ? cfg?.start || collaborator.allowed_start || '07:00' : '-'}
                          </td>
                          <td className="py-1 px-1.5 text-center font-mono border-r border-gray-200">
                            {isActive
                              ? cfg?.lunch_start || collaborator.lunch_start || '12:00'
                              : '-'}
                          </td>
                          <td className="py-1 px-1.5 text-center font-mono border-r border-gray-200">
                            {isActive ? cfg?.lunch_end || collaborator.lunch_end || '13:00' : '-'}
                          </td>
                          <td className="py-1 px-1.5 text-center font-mono">
                            {isActive ? cfg?.end || collaborator.allowed_end || '17:00' : '-'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                {/* Grade Visual 7 Colunas Percentuais Exatas (cada dia w-[14.28%], soma 100% da área útil ~27,7mm por dia sem transbordo) */}
                <div className="mt-2.5 pt-2 border-t border-gray-200">
                  <span className="text-[9px] font-bold text-gray-500 uppercase block mb-1">
                    VISÃO EM GRADE SEMANAL (7 DIAS · ESCALA 100% A4):
                  </span>
                  <div className="grid grid-cols-7 w-full max-w-[194mm] border border-gray-300 rounded overflow-hidden box-border">
                    {WEEK_DAYS.map((w) => {
                      const cfg = scheduleMap[String(w.val)]
                      const isActive = cfg ? Boolean(cfg.active) : w.val >= 1 && w.val <= 5
                      const start = isActive
                        ? cfg?.start || collaborator.allowed_start || '07:00'
                        : ''
                      const end = isActive ? cfg?.end || collaborator.allowed_end || '17:00' : ''
                      const lunchStart = isActive
                        ? cfg?.lunch_start || collaborator.lunch_start || '12:00'
                        : ''
                      const lunchEnd = isActive
                        ? cfg?.lunch_end || collaborator.lunch_end || '13:00'
                        : ''

                      return (
                        <div
                          key={w.val}
                          className={`grade-dia-bloco col-span-1 border-r last:border-r-0 border-gray-300 p-1 box-border text-center flex flex-col justify-between ${
                            isActive ? 'bg-white' : 'bg-gray-50 text-gray-400'
                          }`}
                          style={{
                            breakInside: 'avoid',
                            pageBreakInside: 'avoid',
                            boxSizing: 'border-box',
                            width: '100%',
                          }}
                        >
                          <div className="border-b border-gray-200 pb-0.5 mb-1">
                            <span className="font-bold uppercase text-[9.5px] block truncate text-gray-800">
                              {w.short}
                            </span>
                            <span
                              className={`text-[8px] font-bold uppercase block ${
                                isActive ? 'text-emerald-700' : 'text-gray-400'
                              }`}
                            >
                              {isActive ? 'TRABALHO' : 'FOLGA'}
                            </span>
                          </div>

                          {isActive ? (
                            <div className="space-y-0.5 text-[8.5px] font-mono leading-tight">
                              <div>
                                <span className="text-[7.5px] text-gray-500 block uppercase font-sans">
                                  JORNADA
                                </span>
                                <span className="font-bold text-gray-900 block truncate">
                                  {start}-{end}
                                </span>
                              </div>
                              <div className="pt-0.5 border-t border-gray-100">
                                <span className="text-[7.5px] text-amber-800 block uppercase font-sans">
                                  ALMOÇO
                                </span>
                                <span className="text-gray-700 block truncate">
                                  {lunchStart}-{lunchEnd}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="py-2 text-[8px] italic text-gray-400 uppercase">
                              SEM ESCALA
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* SEÇÃO 5: CARTÃO DE PONTO (ESPELHO DE MARCAÇÕES) */}
              <div className="ficha-bloco border border-gray-300 rounded-lg p-3 print:p-2 print:border-gray-400 w-full box-border">
                <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
                  5. ESPELHO DO CARTÃO DE PONTO ELETRÔNICO ({pontoEntries.length} REGISTRO(S))
                </h3>
                {pontoEntries.length === 0 ? (
                  <p className="text-[11px] text-gray-500 italic uppercase">
                    NENHUM REGISTRO DE PONTO LANÇADO PARA A COMPETÊNCIA ATIVA.
                  </p>
                ) : (
                  <div className="w-full overflow-hidden">
                    <table
                      className="w-full text-left border-collapse border border-gray-300 text-[10px] print:text-[9.5px]"
                      style={{ tableLayout: 'fixed', width: '100%', maxWidth: '194mm' }}
                    >
                      <thead style={{ display: 'table-header-group' }}>
                        <tr className="bg-gray-100 border-b border-gray-300 uppercase font-bold text-gray-700">
                          <th className="py-1 px-1.5 border-r border-gray-300 w-[14%] overflow-hidden text-ellipsis whitespace-nowrap">
                            DATA
                          </th>
                          <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                            ENTRADA 1
                          </th>
                          <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                            SAÍDA 1
                          </th>
                          <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                            ENTRADA 2
                          </th>
                          <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[12%] overflow-hidden text-ellipsis whitespace-nowrap">
                            SAÍDA 2
                          </th>
                          <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[14%] overflow-hidden text-ellipsis whitespace-nowrap">
                            TOTAL TRAB.
                          </th>
                          <th className="py-1 px-1.5 border-r border-gray-300 w-[24%] overflow-hidden text-ellipsis whitespace-nowrap">
                            OBS.
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 font-mono">
                        {pontoEntries.map((p) => {
                          const totalH = p.total_worked_minutes
                            ? `${Math.floor(p.total_worked_minutes / 60)}h${String(
                                p.total_worked_minutes % 60,
                              ).padStart(2, '0')}`
                            : '-'
                          return (
                            <tr
                              key={p.id}
                              style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}
                            >
                              <td className="py-1 px-1.5 border-r border-gray-200 font-bold overflow-hidden text-ellipsis whitespace-nowrap">
                                {p.date ? formatDate2Digits(p.date) : '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center border-r border-gray-200 overflow-hidden text-ellipsis whitespace-nowrap">
                                {p.entry_1 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center border-r border-gray-200 overflow-hidden text-ellipsis whitespace-nowrap">
                                {p.exit_1 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center border-r border-gray-200 overflow-hidden text-ellipsis whitespace-nowrap">
                                {p.entry_2 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center border-r border-gray-200 overflow-hidden text-ellipsis whitespace-nowrap">
                                {p.exit_2 || '-'}
                              </td>
                              <td className="py-1 px-1.5 text-center font-bold text-gray-900 border-r border-gray-200 overflow-hidden text-ellipsis whitespace-nowrap">
                                {totalH}
                              </td>
                              <td className="py-1 px-1.5 text-[10px] print:text-[9px] font-sans text-gray-600 uppercase overflow-hidden text-ellipsis whitespace-nowrap">
                                {p.notes || '-'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* SEÇÃO 6: DOCUMENTOS ARQUIVADOS */}
              <div className="report-section print-avoid-break ficha-bloco border border-gray-300 rounded-lg p-3 print:p-2 print:border-gray-400 w-full box-border">
                <h3 className="font-bold uppercase text-[11px] text-[#3F6B37] border-b border-gray-200 pb-1 mb-2">
                  6. DOCUMENTOS ARQUIVADOS ({documents.length} ARQUIVO(S))
                </h3>
                {documents.length === 0 ? (
                  <p className="text-[11px] text-gray-500 italic uppercase">
                    NENHUM DOCUMENTO FÍSICO/DIGITAL ARQUIVADO NA PASTA DO COLABORADOR.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse border border-gray-300 text-[10px] print:text-[9.5px]">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-300 uppercase font-bold text-gray-700">
                        <th className="py-1 px-1.5 border-r border-gray-300 w-[20%]">CATEGORIA</th>
                        <th className="py-1 px-1.5 border-r border-gray-300 w-[15%]">TIPO</th>
                        <th className="py-1 px-1.5 border-r border-gray-300 w-[35%]">
                          TÍTULO / DESCRIÇÃO
                        </th>
                        <th className="py-1 px-1.5 text-center border-r border-gray-300 w-[15%]">
                          COMPETÊNCIA
                        </th>
                        <th className="py-1 px-1.5 text-center w-[15%]">DATA DOCUMENTO</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {documents.map((doc) => (
                        <tr key={doc.id}>
                          <td className="py-1 px-1.5 font-bold uppercase border-r border-gray-200 truncate">
                            {doc.category}
                          </td>
                          <td className="py-1 px-1.5 border-r border-gray-200 uppercase truncate">
                            {doc.doc_type || '-'}
                          </td>
                          <td className="py-1 px-1.5 border-r border-gray-200 font-medium uppercase truncate">
                            {doc.title}
                          </td>
                          <td className="py-1 px-1.5 text-center font-mono border-r border-gray-200">
                            {doc.competence || '-'}
                          </td>
                          <td className="py-1 px-1.5 text-center font-mono">
                            {doc.document_date ? formatDate2Digits(doc.document_date) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* NOTA DE RODAPÉ / LGPD */}
              <div className="text-[9.5px] text-gray-500 pt-2 border-t border-gray-300 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-1 uppercase">
                <span>
                  {footerCompanyName} · {footerCityState} · USINAGEM, CORTE E DOBRA DE CHAPAS
                  METÁLICAS
                </span>
                <span>AS CREDENCIAIS E SENHAS DE ACESSO FORAM OCULTADAS CONFORME LGPD.</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
