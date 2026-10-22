import { useState, useRef } from 'react'
import {
  Printer,
  Calendar,
  Building2,
  User,
  ShieldCheck,
  FileSpreadsheet,
  Download,
  Info,
} from 'lucide-react'
import { ReportHeaderLogo } from '@/components/ReportHeaderLogo'
import { Button } from '@/components/ui/button'
import { formatCurrencyBRL } from '@/lib/formatters'
import type { CollaboratorModel } from '@/services/sellers'
import {
  INSALUBRIDADE_LABELS,
  type PayrollCalculationResult,
  type InsalubridadeGrau,
} from '@/services/payrollCalculations'
import { formatCpf } from '@/services/externalLookup'

interface HoleriteVisualProps {
  collaborator: CollaboratorModel
  calculation: PayrollCalculationResult
  competence: string // "YYYY-MM"
  companyName?: string
  companyCnpj?: string
  insalubridadeGrau?: InsalubridadeGrau
  onPrint?: () => void
}

export function HoleriteVisual({
  collaborator,
  calculation,
  competence,
  companyName = 'MRT BUSMAR COMÉRCIO E SERVIÇOS EM AÇO LTDA',
  companyCnpj = '47.581.423/0001-92',
  insalubridadeGrau = 'nenhum',
  onPrint,
}: HoleriteVisualProps) {
  const printRef = useRef<HTMLDivElement>(null)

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
  const competenceDisplay = monthLabel ? `${monthLabel} / ${yearStr}` : competence

  const handleNativePrint = () => {
    if (onPrint) {
      onPrint()
      return
    }
    window.print()
  }

  // Monta lista de itens do holerite (Proventos e Descontos)
  interface HoleriteItem {
    code: string
    description: string
    reference: string
    earnings: number | null
    discounts: number | null
  }

  const items: HoleriteItem[] = [
    {
      code: '001',
      description: 'Salário Base Mensal',
      reference: '30 dias',
      earnings: calculation.salaryProportional,
      discounts: null,
    },
  ]

  if (calculation.insalubridadeValue > 0) {
    items.push({
      code: '020',
      description: `Adicional de Insalubridade (${INSALUBRIDADE_LABELS[insalubridadeGrau].split('—')[1]?.trim() || ''})`,
      reference:
        insalubridadeGrau === 'maximo' ? '40%' : insalubridadeGrau === 'minimo' ? '10%' : '20%',
      earnings: calculation.insalubridadeValue,
      discounts: null,
    })
  }

  if (calculation.overtime50Value > 0) {
    items.push({
      code: '050',
      description: 'Horas Extras 50%',
      reference: 'Adic. 50%',
      earnings: calculation.overtime50Value,
      discounts: null,
    })
  }

  if (calculation.overtime100Value > 0) {
    items.push({
      code: '051',
      description: 'Horas Extras 100% (DSR/Feriado)',
      reference: 'Adic. 100%',
      earnings: calculation.overtime100Value,
      discounts: null,
    })
  }

  if (calculation.dsrOvertimeValue > 0) {
    items.push({
      code: '052',
      description: 'D.S.R. s/ Horas Extras',
      reference: 'Repouso Semanal',
      earnings: calculation.dsrOvertimeValue,
      discounts: null,
    })
  }

  if (calculation.otherEarnings > 0) {
    items.push({
      code: '090',
      description: 'Outros Proventos / Gratificação',
      reference: '-',
      earnings: calculation.otherEarnings,
      discounts: null,
    })
  }

  // Descontos
  if (calculation.absenceDiscountValue > 0) {
    items.push({
      code: '101',
      description: 'Faltas Injustificadas',
      reference: 'Desc. dias',
      earnings: null,
      discounts: calculation.absenceDiscountValue,
    })
  }

  if (calculation.delayDiscountValue > 0) {
    items.push({
      code: '102',
      description: 'Atrasos / Saídas Antecipadas',
      reference: 'Desc. horas',
      earnings: null,
      discounts: calculation.delayDiscountValue,
    })
  }

  if (calculation.inssDiscount > 0) {
    items.push({
      code: '201',
      description: `INSS Previdência Social (${calculation.inssEffectiveRate}% efetiva)`,
      reference: `${calculation.inssEffectiveRate}%`,
      earnings: null,
      discounts: calculation.inssDiscount,
    })
  }

  if (calculation.irrfDiscount > 0) {
    items.push({
      code: '205',
      description: `IRRF Retido na Fonte (${calculation.irrfDetails.aliquota}%)`,
      reference: `${calculation.irrfDetails.aliquota}%`,
      earnings: null,
      discounts: calculation.irrfDiscount,
    })
  }

  if (calculation.advanceSalaryDiscount > 0) {
    items.push({
      code: '210',
      description: 'Adiantamento Salarial (Vale)',
      reference: 'Adiantamento',
      earnings: null,
      discounts: calculation.advanceSalaryDiscount,
    })
  }

  if (calculation.thirteenthFirstHalf > 0) {
    items.push({
      code: '060',
      description: `Adiantamento 13º Salário (50% 1ª Parcela)${calculation.thirteenthAdvanceDate ? ` [PG: ${calculation.thirteenthAdvanceDate}]` : ''}`,
      reference: '50% 13º',
      earnings: calculation.thirteenthFirstHalf,
      discounts: null,
    })
  }

  if ((calculation.thirteenthFinalPay || 0) > 0) {
    items.push({
      code: '061',
      description: `13º Salário (2ª Parcela / Integral)${calculation.thirteenthFinalDate ? ` [PG: ${calculation.thirteenthFinalDate}]` : ''}`,
      reference: '13º Sal.',
      earnings: calculation.thirteenthFinalPay || 0,
      discounts: null,
    })
  }

  if (calculation.vacationPay > 0) {
    items.push({
      code: '070',
      description: `Férias ${calculation.vacationIsCollective ? 'Coletivas ' : ''}Gozadas no Mês`,
      reference: 'Férias',
      earnings: calculation.vacationPay,
      discounts: null,
    })
  }

  if (calculation.vacationOneThird > 0) {
    items.push({
      code: '071',
      description: '1/3 Constitucional de Férias',
      reference: '1/3 Férias',
      earnings: calculation.vacationOneThird,
      discounts: null,
    })
  }

  if ((calculation.vacationAbonoPecuniario || 0) > 0) {
    items.push({
      code: '072',
      description: 'Abono Pecuniário de Férias (Art. 143 CLT)',
      reference: 'Abono 1/3',
      earnings: calculation.vacationAbonoPecuniario || 0,
      discounts: null,
    })
  }

  if ((calculation.vtDiscountValue || 0) > 0) {
    items.push({
      code: '215',
      description: `Vale Transporte (${calculation.vtDiscountPct || 6}%)${calculation.vtOperator ? ` [${calculation.vtOperator.toUpperCase()}]` : ''}`,
      reference: `${calculation.vtDiscountPct || 6}% VT`,
      earnings: null,
      discounts: calculation.vtDiscountValue || 0,
    })
  }

  if (calculation.otherDiscounts > 0) {
    items.push({
      code: '299',
      description: 'Outros Descontos em Folha',
      reference: '-',
      earnings: null,
      discounts: calculation.otherDiscounts,
    })
  }

  // Render de uma via do recibo do holerite (para permitir 2 recibos por folha A4 na impressão)
  const renderReceiptContent = (receiptTitle: string) => (
    <div className="holerite-receipt bg-white border border-gray-400 rounded-lg p-3 text-gray-900 font-sans shadow-none text-[10px] space-y-2">
      {/* Topo do Recibo com identificação da empresa e via */}
      <div className="flex items-center justify-between border-b pb-1.5 border-gray-300">
        <div>
          <span className="font-bold text-xs text-[#22301E] tracking-tight block">MRT BUSMAR METALÚRGICA LTDA</span>
          <span className="text-[9px] text-gray-500 font-mono">RECIBO DE PAGAMENTO DE SALÁRIO · CLT 2025</span>
        </div>
        <div className="text-right">
          <span className="inline-block px-2 py-0.5 bg-gray-100 border border-gray-300 rounded font-bold text-[9px] uppercase tracking-wider text-gray-800">
            {receiptTitle}
          </span>
          <p className="text-[9.5px] font-semibold text-gray-700 mt-0.5">
            COMPETÊNCIA: <strong className="text-black">{competenceDisplay}</strong>
          </p>
        </div>
      </div>

      {/* Dados do Empregado */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 py-1.5 border-b border-gray-200 text-[9.5px]">
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">COLABORADOR</span>
          <strong className="text-gray-900 truncate block">{collaborator.name}</strong>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CARGO / FUNÇÃO</span>
          <span className="truncate block">{collaborator.role || 'NÃO ESPECIFICADO'}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CPF</span>
          <span className="font-mono">{collaborator.cpf ? formatCpf(collaborator.cpf) : '-'}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CTPS / SÉRIE</span>
          <span>{collaborator.ctps_number || 'ESOCIAL'}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">DEPARTAMENTO</span>
          <span>{collaborator.expand?.department?.name || 'GERAL'}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">ADMISSÃO</span>
          <span>
            {collaborator.admission_date
              ? new Date(collaborator.admission_date).toLocaleDateString('pt-BR')
              : '-'}
          </span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CATEGORIA</span>
          <span className="truncate block font-semibold">{collaborator.category_name || 'INDUSTRIAL CLT'}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CARGA HORÁRIA</span>
          <span className="truncate block font-semibold">{calculation.weeklyHours}H SEM / {calculation.monthlyHours}H MÊS</span>
        </div>
      </div>

      {/* Tabela de Lançamentos */}
      <div>
        <table className="w-full text-left text-[9.5px] border-collapse">
          <thead>
            <tr className="border-b border-gray-400 text-[8.5px] uppercase font-bold text-gray-700 bg-gray-50">
              <th className="py-1 px-1.5 w-10">CÓD.</th>
              <th className="py-1 px-1.5">DESCRIÇÃO</th>
              <th className="py-1 px-1.5 text-center w-20">REF.</th>
              <th className="py-1 px-1.5 text-right w-24">PROVENTOS</th>
              <th className="py-1 px-1.5 text-right w-24">DESCONTOS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="py-0.5 px-1.5 font-mono text-gray-500 text-[8.5px]">{item.code}</td>
                <td className="py-0.5 px-1.5 font-medium text-gray-900">{item.description}</td>
                <td className="py-0.5 px-1.5 text-center text-gray-600 text-[8.5px]">{item.reference}</td>
                <td className="py-0.5 px-1.5 text-right font-mono font-medium text-gray-900">
                  {item.earnings !== null ? formatCurrencyBRL(item.earnings) : ''}
                </td>
                <td className="py-0.5 px-1.5 text-right font-mono font-medium text-red-700">
                  {item.discounts !== null ? formatCurrencyBRL(item.discounts) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totais do Recibo */}
      <div className="grid grid-cols-3 gap-1.5 text-center pt-1 border-t border-gray-300">
        <div className="p-1 bg-gray-50 border border-gray-200 rounded">
          <span className="text-[8px] font-bold text-gray-600 uppercase block">TOTAL PROVENTOS</span>
          <span className="text-xs font-bold font-mono text-emerald-800">{formatCurrencyBRL(calculation.totalGrossEarnings)}</span>
        </div>
        <div className="p-1 bg-gray-50 border border-gray-200 rounded">
          <span className="text-[8px] font-bold text-gray-600 uppercase block">TOTAL DESCONTOS</span>
          <span className="text-xs font-bold font-mono text-red-700">{formatCurrencyBRL(calculation.totalDiscounts)}</span>
        </div>
        <div className="p-1 bg-emerald-50 border border-emerald-400 rounded">
          <span className="text-[8px] font-bold text-emerald-900 uppercase block">LÍQUIDO A RECEBER</span>
          <span className="text-xs font-extrabold font-mono text-emerald-900">{formatCurrencyBRL(calculation.netSalary)}</span>
        </div>
      </div>

      {/* Bases fiscais */}
      <div className="grid grid-cols-5 gap-1 border border-gray-200 bg-gray-50 p-1 text-[8px] rounded text-center">
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">SALÁRIO BASE</span>
          <span className="font-mono font-semibold">{formatCurrencyBRL(calculation.baseSalary)}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">BASE INSS</span>
          <span className="font-mono font-semibold">{formatCurrencyBRL(calculation.fgtsBase)}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">BASE FGTS</span>
          <span className="font-mono font-semibold">{formatCurrencyBRL(calculation.fgtsBase)}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">FGTS DO MÊS</span>
          <span className="font-mono font-semibold text-blue-900">{formatCurrencyBRL(calculation.fgtsValue)}</span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">BASE IRRF</span>
          <span className="font-mono font-semibold">{formatCurrencyBRL(calculation.irrfDetails.baseIrrf)}</span>
        </div>
      </div>

      {/* Observações CLT */}
      {(calculation.vacationIsCollective ||
        calculation.vacationAcquisitivePeriod ||
        calculation.vacationConcessivePeriod ||
        calculation.thirteenthAdvanceDate ||
        calculation.thirteenthFinalDate ||
        calculation.vtOperator) && (
        <div className="p-1 bg-gray-50 border border-gray-200 rounded text-[8px] text-gray-700 uppercase space-y-0.5">
          <span className="font-bold text-[#22301E] block">OBSERVAÇÕES CLT:</span>
          {calculation.vacationIsCollective && <div>• FÉRIAS COLETIVAS (ART. 139 CLT).</div>}
          {calculation.vacationAcquisitivePeriod && <div>• AQUISITIVO: {calculation.vacationAcquisitivePeriod}</div>}
          {calculation.vacationConcessivePeriod && <div>• CONCESSIVO: {calculation.vacationConcessivePeriod}</div>}
          {calculation.vtOperator && <div>• VT OPERADORA(S): {calculation.vtOperator.toUpperCase()} (DESCONTO MÁX. 6%).</div>}
          {calculation.thirteenthAdvanceDate && <div>• ADIANT. 13º PAGO EM {calculation.thirteenthAdvanceDate}.</div>}
          {calculation.thirteenthFinalDate && <div>• 13º SALÁRIO PAGO EM {calculation.thirteenthFinalDate}.</div>}
        </div>
      )}

      {/* Canhoto de Quitação */}
      <div className="border-t border-dashed border-gray-400 pt-1 text-[8.5px] text-gray-600">
        <p className="italic text-[8px]">
          DECLARO TER RECEBIDO A IMPORTÂNCIA LÍQUIDA DESTE RECIBO, NADA MAIS TENDO A RECLAMAR.
        </p>
        <div className="flex items-end justify-between gap-4 mt-2">
          <div>
            <p className="text-[8px] font-mono">DATA: _____/_____/_________</p>
          </div>
          <div className="text-center w-52 border-t border-gray-800 pt-0.5">
            <p className="text-[8.5px] font-semibold text-gray-800">{collaborator.name}</p>
            <p className="text-[7.5px] uppercase text-gray-500 font-bold">ASSINATURA DO COLABORADOR</p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
        <div className="flex items-center gap-2 text-xs text-[#2E4B25]">
          <ShieldCheck className="h-4 w-4 text-[#5B8C51]" />
          <span>Demonstrativo de Pagamento de Salário emitido conforme CLT e legislação 2025.</span>
        </div>
        <Button
          type="button"
          onClick={handleNativePrint}
          size="sm"
          className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2 shadow-xs"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Imprimir Holerite</span>
        </Button>
      </div>

      {/* Recibo / Holerite Imprimível (2 Vias por folha A4 na impressão, sem cabeçalho institucional grande) */}
      <div
        ref={printRef}
        className="bg-white border-2 border-gray-400 rounded-xl p-4 sm:p-5 text-gray-900 font-sans shadow-xs print:m-0 print:p-2 print:border-none print:shadow-none space-y-3"
        style={{ maxWidth: '820px', margin: '0 auto' }}
      >
        {/* Na visualização em tela, mostra o cabeçalho completo institucional */}
        <div className="print:hidden">
          <ReportHeaderLogo
            title="Recibo de Pagamento de Salário"
            subtitle="Holerite Oficial CLT"
            rightInfo={
              <div>
                <span className="inline-block px-2.5 py-1 bg-gray-100 border border-gray-300 rounded font-bold text-xs uppercase tracking-wider text-gray-800">
                  Recibo de Pagamento a Empregado
                </span>
                <p className="text-[11px] font-semibold text-gray-700 mt-0.5">
                  Competência: <strong className="text-black">{competenceDisplay}</strong>
                </p>
              </div>
            }
          />
        </div>

        {/* 1ª VIA (EMPREGADO) */}
        <div className="print-avoid-break">
          {renderReceiptContent('1ª VIA — COLABORADOR')}
        </div>

        {/* Linha pontilhada divisória de corte entre as 2 vias no A4 */}
        <div className="hidden print:flex items-center justify-center my-2 text-[8px] text-gray-500 uppercase tracking-widest border-t-2 border-dashed border-gray-400 pt-1">
          ✂ CORTE AQUI — MRT BUSMAR METALÚRGICA LTDA ✂
        </div>

        {/* 2ª VIA (EMPREGADOR / ARQUIVO RH) — emitida na mesma folha A4 na impressão */}
        <div className="hidden print:block print-avoid-break">
          {renderReceiptContent('2ª VIA — EMPRESA / ARQUIVO RH')}
        </div>
      </div>

        {/* Dados do Empregado */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-3 border-b border-gray-300 text-[11px]">
          <div>
            <span className="text-gray-500 block uppercase text-[9px] font-bold">Colaborador</span>
            <strong className="text-gray-900">{collaborator.name}</strong>
          </div>
          <div>
            <span className="text-gray-500 block uppercase text-[9px] font-bold">
              Cargo / Função
            </span>
            <span>{collaborator.role || 'Não especificado'}</span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase text-[9px] font-bold">CPF</span>
            <span className="font-mono">
              {collaborator.cpf ? formatCpf(collaborator.cpf) : '-'}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase text-[9px] font-bold">CTPS / Série</span>
            <span>{collaborator.ctps_number || 'Conforme eSocial'}</span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase text-[9px] font-bold">Departamento</span>
            <span>{collaborator.expand?.department?.name || 'Geral'}</span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase text-[9px] font-bold">
              Data Admissão
            </span>
            <span>
              {collaborator.admission_date
                ? new Date(collaborator.admission_date).toLocaleDateString('pt-BR')
                : '-'}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-gray-500 block uppercase text-[9px] font-bold">Categoria</span>
            <span
              className="truncate block font-semibold"
              title={collaborator.category_name || 'Industrial CLT'}
            >
              {collaborator.category_name || 'Industrial CLT'}
            </span>
          </div>
          <div className="min-w-0">
            <span className="text-gray-500 block uppercase text-[9px] font-bold">
              JORNADA SEMANAL (CONVENÇÃO)
            </span>
            <span className="uppercase block font-semibold truncate">
              {calculation.weeklyHours}H SEM / {calculation.monthlyHours}H MÊS
            </span>
          </div>
        </div>

        {/* Tabela de Lançamentos do Holerite */}
        <div className="pt-2">
          <table className="w-full text-left text-[11px] border-collapse">
            <thead>
              <tr className="border-b-2 border-gray-400 text-[10px] uppercase font-bold text-gray-700 bg-gray-50">
                <th className="py-1.5 px-2 w-12">Cód.</th>
                <th className="py-1.5 px-2">Descrição</th>
                <th className="py-1.5 px-2 text-center w-24">Referência</th>
                <th className="py-1.5 px-2 text-right w-28">Vencimentos (R$)</th>
                <th className="py-1.5 px-2 text-right w-28">Descontos (R$)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {items.map((item, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="py-1.5 px-2 font-mono text-gray-500">{item.code}</td>
                  <td className="py-1.5 px-2 font-medium text-gray-900">{item.description}</td>
                  <td className="py-1.5 px-2 text-center text-gray-600 text-[10px]">
                    {item.reference}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-medium text-gray-900">
                    {item.earnings !== null ? formatCurrencyBRL(item.earnings) : ''}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-medium text-red-700">
                    {item.discounts !== null ? formatCurrencyBRL(item.discounts) : ''}
                  </td>
                </tr>
              ))}
              {/* Linhas vazias visuais para padrão de holerite contábil */}
              {Array.from({ length: Math.max(0, 6 - items.length) }).map((_, i) => (
                <tr key={`pad-${i}`} className="h-6">
                  <td className="py-1 px-2">&nbsp;</td>
                  <td className="py-1 px-2">&nbsp;</td>
                  <td className="py-1 px-2">&nbsp;</td>
                  <td className="py-1 px-2">&nbsp;</td>
                  <td className="py-1 px-2">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totais: Vencimentos, Descontos e Líquido */}
        <div className="border-t-2 border-gray-400 mt-2 pt-2">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 bg-gray-50 border border-gray-300 rounded">
              <span className="text-[10px] font-bold text-gray-600 uppercase block">
                Total Vencimentos
              </span>
              <span className="text-sm font-bold font-mono text-emerald-800">
                {formatCurrencyBRL(calculation.totalGrossEarnings)}
              </span>
            </div>
            <div className="p-2 bg-gray-50 border border-gray-300 rounded">
              <span className="text-[10px] font-bold text-gray-600 uppercase block">
                Total Descontos
              </span>
              <span className="text-sm font-bold font-mono text-red-700">
                {formatCurrencyBRL(calculation.totalDiscounts)}
              </span>
            </div>
            <div className="p-2 bg-emerald-50 border-2 border-emerald-500 rounded">
              <span className="text-[10px] font-bold text-emerald-900 uppercase block">
                Valor Líquido a Receber
              </span>
              <span className="text-base font-extrabold font-mono text-emerald-900">
                {formatCurrencyBRL(calculation.netSalary)}
              </span>
            </div>
          </div>
        </div>

        {/* Rodapé Fiscal / Bases de Cálculo Oficiais */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 border border-gray-300 bg-gray-50 p-2 mt-3 text-[10px] rounded text-center">
          <div>
            <span className="text-gray-500 block uppercase font-bold text-[8.5px]">
              Salário Base
            </span>
            <span className="font-mono font-semibold">
              {formatCurrencyBRL(calculation.baseSalary)}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase font-bold text-[8.5px]">
              Base Cálc. INSS
            </span>
            <span className="font-mono font-semibold">
              {formatCurrencyBRL(calculation.fgtsBase)}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase font-bold text-[8.5px]">
              Base Cálc. FGTS
            </span>
            <span className="font-mono font-semibold">
              {formatCurrencyBRL(calculation.fgtsBase)}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase font-bold text-[8.5px]">
              FGTS do Mês (8%)
            </span>
            <span className="font-mono font-semibold text-blue-900">
              {formatCurrencyBRL(calculation.fgtsValue)}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block uppercase font-bold text-[8.5px]">
              Base Cálc. IRRF
            </span>
            <span className="font-mono font-semibold">
              {formatCurrencyBRL(calculation.irrfDetails.baseIrrf)}
            </span>
          </div>
        </div>

        {/* Informações Complementares (CLT Férias Coletivas, Prazos e Operadora VT) */}
        {(calculation.vacationIsCollective ||
          calculation.vacationAcquisitivePeriod ||
          calculation.vacationConcessivePeriod ||
          calculation.thirteenthAdvanceDate ||
          calculation.thirteenthFinalDate ||
          calculation.vtOperator) && (
          <div className="mt-3 p-2 bg-gray-50 border border-gray-300 rounded text-[9.5px] text-gray-700 uppercase space-y-0.5">
            <span className="font-bold text-[#22301E] block">INFORMAÇÕES COMPLEMENTARES / OBSERVAÇÕES CLT:</span>
            {calculation.vacationIsCollective && (
              <div>• FÉRIAS COLETIVAS (ART. 139 CLT) CONFORME COMUNICAÇÃO OFICIAL.</div>
            )}
            {calculation.vacationAcquisitivePeriod && (
              <div>• PERÍODO AQUISITIVO DE FÉRIAS: {calculation.vacationAcquisitivePeriod}</div>
            )}
            {calculation.vacationConcessivePeriod && (
              <div>• PERÍODO CONCESSIVO: {calculation.vacationConcessivePeriod}</div>
            )}
            {calculation.vtOperator && (
              <div>• VALE TRANSPORTE: OPERADORA(S) {calculation.vtOperator.toUpperCase()} (DESCONTO MÁXIMO LEGAL DE 6%).</div>
            )}
            {calculation.thirteenthAdvanceDate && (
              <div>• ADIANTAMENTO 13º SALÁRIO (1ª PARCELA): PAGO EM {calculation.thirteenthAdvanceDate}.</div>
            )}
            {calculation.thirteenthFinalDate && (
              <div>• 13º SALÁRIO (2ª PARCELA / INTEGRAL): PAGO EM {calculation.thirteenthFinalDate}.</div>
            )}
          </div>
        )}

        {/* Canhoto de Quitação */}
        <div className="border-t border-dashed border-gray-400 mt-5 pt-3 text-[10px] text-gray-600">
          <p className="italic">
            DECLARO TER RECEBIDO A IMPORTÂNCIA LÍQUIDA DISCRIMINADA NESTE RECIBO, NADA MAIS TENDO A
            RECLAMAR QUANTO À RESPECTIVA COMPETÊNCIA.
          </p>
          <div className="flex flex-col sm:flex-row items-end justify-between gap-6 mt-4 pt-2">
            <div>
              <p>____/____/________</p>
              <p className="text-[9px] uppercase text-gray-500 font-bold">Data</p>
            </div>
            <div className="text-center w-64 border-t border-gray-800 pt-1">
              <p className="text-[10px] font-semibold text-gray-800">{collaborator.name}</p>
              <p className="text-[8.5px] uppercase text-gray-500 font-bold">
                Assinatura do Colaborador
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
