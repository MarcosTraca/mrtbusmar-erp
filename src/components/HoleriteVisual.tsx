import { useState, useRef, useEffect } from 'react'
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
import { getCompanyProfile, type CompanyProfileModel } from '@/services/companyProfile'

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
  companyName,
  companyCnpj,
  insalubridadeGrau = 'nenhum',
  onPrint,
}: HoleriteVisualProps) {
  const printRef = useRef<HTMLDivElement>(null)
  const [profile, setProfile] = useState<CompanyProfileModel | null>(null)

  useEffect(() => {
    let active = true
    getCompanyProfile()
      .then((p) => {
        if (active && p) setProfile(p)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const resolvedCompanyName = (
    companyName ||
    profile?.trade_name ||
    profile?.company_name ||
    profile?.legal_name ||
    ''
  ).toUpperCase()
  const resolvedCompanyCnpj = companyCnpj || profile?.cnpj || ''
  const resolvedCityState = (
    profile?.city && profile?.state
      ? `${profile.city} - ${profile.state}`
      : profile?.address_city
        ? `${profile.address_city} - ${profile.address_state || 'RJ'}`
        : ''
  ).toUpperCase()
  const resolvedSegment = (profile?.segment || '').toUpperCase()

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
      description: 'SALÁRIO BASE MENSAL',
      reference: '30 DIAS',
      earnings: calculation.salaryProportional,
      discounts: null,
    },
  ]

  if (calculation.insalubridadeValue > 0) {
    items.push({
      code: '020',
      description:
        `ADICIONAL DE INSALUBRIDADE (${INSALUBRIDADE_LABELS[insalubridadeGrau].split('—')[1]?.trim() || ''})`.toUpperCase(),
      reference:
        insalubridadeGrau === 'maximo' ? '40%' : insalubridadeGrau === 'minimo' ? '10%' : '20%',
      earnings: calculation.insalubridadeValue,
      discounts: null,
    })
  }

  if (calculation.overtime50Value > 0) {
    items.push({
      code: '050',
      description: 'HORAS EXTRAS 50%',
      reference: 'ADIC. 50%',
      earnings: calculation.overtime50Value,
      discounts: null,
    })
  }

  if (calculation.overtime100Value > 0) {
    items.push({
      code: '051',
      description: 'HORAS EXTRAS 100% (DSR/FERIADO)',
      reference: 'ADIC. 100%',
      earnings: calculation.overtime100Value,
      discounts: null,
    })
  }

  if (calculation.dsrOvertimeValue > 0) {
    items.push({
      code: '052',
      description: 'D.S.R. S/ HORAS EXTRAS',
      reference: 'REPOUSO SEMANAL',
      earnings: calculation.dsrOvertimeValue,
      discounts: null,
    })
  }

  if (calculation.otherEarnings > 0) {
    items.push({
      code: '090',
      description: 'OUTROS PROVENTOS / GRATIFICAÇÃO',
      reference: '-',
      earnings: calculation.otherEarnings,
      discounts: null,
    })
  }

  // Descontos
  if (calculation.absenceDiscountValue > 0) {
    items.push({
      code: '101',
      description: 'FALTAS INJUSTIFICADAS',
      reference: 'DESC. DIAS',
      earnings: null,
      discounts: calculation.absenceDiscountValue,
    })
  }

  if (calculation.delayDiscountValue > 0) {
    items.push({
      code: '102',
      description: 'ATRASOS / SAÍDAS ANTECIPADAS',
      reference: 'DESC. HORAS',
      earnings: null,
      discounts: calculation.delayDiscountValue,
    })
  }

  if (calculation.inssDiscount > 0) {
    items.push({
      code: '201',
      description: `INSS PREVIDÊNCIA SOCIAL (${calculation.inssEffectiveRate}% EFETIVA)`,
      reference: `${calculation.inssEffectiveRate}%`,
      earnings: null,
      discounts: calculation.inssDiscount,
    })
  }

  if (calculation.irrfDiscount > 0) {
    items.push({
      code: '205',
      description: `IRRF RETIDO NA FONTE (${calculation.irrfDetails.aliquota}%)`,
      reference: `${calculation.irrfDetails.aliquota}%`,
      earnings: null,
      discounts: calculation.irrfDiscount,
    })
  }

  if (calculation.advanceSalaryDiscount > 0) {
    items.push({
      code: '210',
      description: 'ADIANTAMENTO SALARIAL (VALE)',
      reference: 'ADIANTAMENTO',
      earnings: null,
      discounts: calculation.advanceSalaryDiscount,
    })
  }

  if (calculation.thirteenthFirstHalf > 0) {
    items.push({
      code: '060',
      description:
        `ADIANTAMENTO 13º SALÁRIO (50% 1ª PARCELA)${calculation.thirteenthAdvanceDate ? ` [PG: ${calculation.thirteenthAdvanceDate}]` : ''}`.toUpperCase(),
      reference: '50% 13º',
      earnings: calculation.thirteenthFirstHalf,
      discounts: null,
    })
  }

  if ((calculation.thirteenthFinalPay || 0) > 0) {
    items.push({
      code: '061',
      description:
        `13º SALÁRIO (2ª PARCELA / INTEGRAL)${calculation.thirteenthFinalDate ? ` [PG: ${calculation.thirteenthFinalDate}]` : ''}`.toUpperCase(),
      reference: '13º SAL.',
      earnings: calculation.thirteenthFinalPay || 0,
      discounts: null,
    })
  }

  if (calculation.vacationPay > 0) {
    items.push({
      code: '070',
      description:
        `FÉRIAS ${calculation.vacationIsCollective ? 'COLETIVAS ' : ''}GOZADAS NO MÊS`.toUpperCase(),
      reference: 'FÉRIAS',
      earnings: calculation.vacationPay,
      discounts: null,
    })
  }

  if (calculation.vacationOneThird > 0) {
    items.push({
      code: '071',
      description: '1/3 CONSTITUCIONAL DE FÉRIAS',
      reference: '1/3 FÉRIAS',
      earnings: calculation.vacationOneThird,
      discounts: null,
    })
  }

  if ((calculation.vacationAbonoPecuniario || 0) > 0) {
    items.push({
      code: '072',
      description: 'ABONO PECUNIÁRIO DE FÉRIAS (ART. 143 CLT)',
      reference: 'ABONO 1/3',
      earnings: calculation.vacationAbonoPecuniario || 0,
      discounts: null,
    })
  }

  if ((calculation.vtDiscountValue || 0) > 0) {
    const isFixed = Boolean(
      calculation.vtDiscountPct === 0 && (calculation.vtDiscountValue || 0) > 0,
    )
    const refLabel = isFixed ? 'VT FIXO' : `${calculation.vtDiscountPct || 6}% VT`
    const descLabel = isFixed
      ? `VALE TRANSPORTE FIXO${calculation.vtOperator ? ` [${calculation.vtOperator.toUpperCase()}]` : ''}`.toUpperCase()
      : `VALE TRANSPORTE (${calculation.vtDiscountPct || 6}%)${calculation.vtOperator ? ` [${calculation.vtOperator.toUpperCase()}]` : ''}`.toUpperCase()

    items.push({
      code: '215',
      description: descLabel,
      reference: refLabel,
      earnings: null,
      discounts: calculation.vtDiscountValue || 0,
    })
  }

  if (calculation.otherDiscounts > 0) {
    items.push({
      code: '299',
      description: 'OUTROS DESCONTOS EM FOLHA',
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
          {resolvedCompanyName && (
            <span className="font-bold text-xs text-[#22301E] tracking-tight block uppercase">
              {resolvedCompanyName}
            </span>
          )}
          {(resolvedCompanyCnpj || resolvedCityState || resolvedSegment) && (
            <span className="text-[8.5px] text-gray-600 font-mono block uppercase">
              {[
                resolvedCompanyCnpj ? `CNPJ: ${resolvedCompanyCnpj}` : '',
                resolvedCityState,
                resolvedSegment,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
          <span className="text-[9px] text-gray-500 font-mono block uppercase mt-0.5">
            RECIBO DE PAGAMENTO DE SALÁRIO · CLT 2025
          </span>
        </div>
        <div className="text-right">
          <span className="inline-block px-2 py-0.5 bg-gray-100 border border-gray-300 rounded font-bold text-[9px] uppercase tracking-wider text-gray-800">
            {receiptTitle}
          </span>
          <p className="text-[9.5px] font-semibold text-gray-700 mt-0.5 uppercase">
            COMPETÊNCIA: <strong className="text-black">{competenceDisplay.toUpperCase()}</strong>
          </p>
        </div>
      </div>

      {/* Dados do Empregado */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 py-1.5 border-b border-gray-200 text-[9.5px]">
        <div className="min-w-0 min-w-[35mm] col-span-2 sm:col-span-1">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">COLABORADOR</span>
          <strong className="text-gray-900 uppercase break-words block leading-snug">
            {(collaborator.name || '').toUpperCase()}
          </strong>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CARGO / FUNÇÃO</span>
          <span className="break-words block uppercase leading-snug">
            {(collaborator.role || 'NÃO ESPECIFICADO').toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CPF</span>
          <span className="font-mono uppercase">
            {collaborator.cpf ? formatCpf(collaborator.cpf) : '-'}
          </span>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CTPS / SÉRIE</span>
          <span className="uppercase">{collaborator.ctps_number || 'ESOCIAL'}</span>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">DEPARTAMENTO</span>
          <span className="uppercase break-words">
            {(collaborator.expand?.department?.name || 'GERAL').toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">ADMISSÃO</span>
          <span className="font-mono uppercase">
            {collaborator.admission_date
              ? new Date(collaborator.admission_date).toLocaleDateString('pt-BR')
              : '-'}
          </span>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CATEGORIA</span>
          <span className="break-words block font-semibold uppercase leading-snug">
            {(collaborator.category_name || 'INDUSTRIAL CLT').toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <span className="text-gray-500 block uppercase text-[8px] font-bold">CARGA HORÁRIA</span>
          <span className="break-words block font-semibold uppercase leading-snug">
            {calculation.weeklyHours}H SEM / {calculation.monthlyHours}H MÊS
          </span>
        </div>
      </div>

      {/* Tabela de Lançamentos */}
      <div>
        <table className="w-full text-left text-[9.5px] border-collapse">
          <thead>
            <tr
              className="border-b border-gray-400 text-[8.5px] uppercase font-bold"
              style={{
                backgroundColor: '#2070A0',
                color: '#FFFFFF',
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              }}
            >
              <th className="py-1 px-1.5 w-10" style={{ color: '#FFFFFF' }}>
                CÓD.
              </th>
              <th className="py-1 px-1.5" style={{ color: '#FFFFFF' }}>
                DESCRIÇÃO
              </th>
              <th className="py-1 px-1.5 text-center w-20" style={{ color: '#FFFFFF' }}>
                REF.
              </th>
              <th className="py-1 px-1.5 text-right w-24" style={{ color: '#FFFFFF' }}>
                PROVENTOS (R$)
              </th>
              <th className="py-1 px-1.5 text-right w-24" style={{ color: '#FFFFFF' }}>
                DESCONTOS (R$)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 uppercase">
            {items.map((item, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="py-0.5 px-1.5 font-mono text-gray-500 text-[8.5px]">{item.code}</td>
                <td className="py-0.5 px-1.5 font-medium text-gray-900 uppercase">
                  {item.description.toUpperCase()}
                </td>
                <td className="py-0.5 px-1.5 text-center text-gray-600 text-[8.5px]">
                  {item.reference}
                </td>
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
          <span className="text-[8px] font-bold text-gray-600 uppercase block">
            TOTAL PROVENTOS
          </span>
          <span className="text-xs font-bold font-mono text-emerald-800">
            {formatCurrencyBRL(calculation.totalGrossEarnings)}
          </span>
        </div>
        <div className="p-1 bg-gray-50 border border-gray-200 rounded">
          <span className="text-[8px] font-bold text-gray-600 uppercase block">
            TOTAL DESCONTOS
          </span>
          <span className="text-xs font-bold font-mono text-red-700">
            {formatCurrencyBRL(calculation.totalDiscounts)}
          </span>
        </div>
        <div className="p-1 bg-emerald-50 border border-emerald-400 rounded">
          <span className="text-[8px] font-bold text-emerald-900 uppercase block">
            LÍQUIDO A RECEBER
          </span>
          <span className="text-xs font-extrabold font-mono text-emerald-900">
            {formatCurrencyBRL(calculation.netSalary)}
          </span>
        </div>
      </div>

      {/* Bases fiscais */}
      <div className="grid grid-cols-5 gap-1 border border-gray-200 bg-gray-50 p-1 text-[8px] rounded text-center">
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">SALÁRIO BASE</span>
          <span className="font-mono font-semibold">
            {formatCurrencyBRL(calculation.baseSalary)}
          </span>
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
          <span className="font-mono font-semibold text-blue-900">
            {formatCurrencyBRL(calculation.fgtsValue)}
          </span>
        </div>
        <div>
          <span className="text-gray-500 block uppercase font-bold text-[7.5px]">BASE IRRF</span>
          <span className="font-mono font-semibold">
            {formatCurrencyBRL(calculation.irrfDetails.baseIrrf)}
          </span>
        </div>
      </div>

      {/* Canhoto de Quitação */}
      <div className="border-t border-dashed border-gray-400 pt-1 text-[8.5px] text-gray-600 uppercase">
        <p className="text-[8px] font-semibold">
          DECLARO TER RECEBIDO A IMPORTÂNCIA LÍQUIDA DISCRIMINADA NESTE RECIBO, REFERENTE AOS MEUS
          SERVIÇOS PRESTADOS, DANDO PLENA E GERAL QUITAÇÃO.
        </p>
        <div className="flex items-end justify-between gap-4 mt-2">
          <div>
            <p className="text-[8px] font-mono font-bold">DATA: _____/_____/_________</p>
          </div>
          <div className="text-center w-60 border-t border-gray-900 pt-0.5">
            <p className="text-[8.5px] font-bold text-gray-900 uppercase">
              {collaborator.name.toUpperCase()}
            </p>
            <p className="text-[7.5px] uppercase text-gray-500 font-bold">
              ASSINATURA DO COLABORADOR
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 bg-[#F4F8F2] p-3 rounded-2xl border border-[#DCE8D6] print:hidden">
        <div className="flex items-center gap-2 text-xs text-[#2E4B25] uppercase">
          <ShieldCheck className="h-4 w-4 text-[#5B8C51]" />
          <span>DEMONSTRATIVO DE PAGAMENTO DE SALÁRIO EMITIDO CONFORME CLT E LEGISLAÇÃO 2025.</span>
        </div>
        <Button
          type="button"
          onClick={handleNativePrint}
          size="sm"
          className="h-9 px-4 rounded-xl bg-[#5B8C51] hover:bg-[#3F6B37] text-white text-xs font-semibold flex items-center gap-2 shadow-xs uppercase"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>IMPRIMIR HOLERITE</span>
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
            title="RECIBO DE PAGAMENTO DE SALÁRIO"
            subtitle="HOLERITE OFICIAL CLT"
            rightInfo={
              <div className="uppercase">
                <span className="inline-block px-2.5 py-1 bg-gray-100 border border-gray-300 rounded font-bold text-xs uppercase tracking-wider text-gray-800">
                  RECIBO DE PAGAMENTO A EMPREGADO
                </span>
                <p className="text-[11px] font-semibold text-gray-700 mt-0.5 uppercase">
                  COMPETÊNCIA:{' '}
                  <strong className="text-black">{competenceDisplay.toUpperCase()}</strong>
                </p>
              </div>
            }
          />
        </div>

        {/* 1ª VIA (COLABORADOR) */}
        <div className="print-avoid-break">{renderReceiptContent('1ª VIA — COLABORADOR')}</div>

        {/* Linha pontilhada divisória de corte entre as 2 vias no A4 */}
        <div className="hidden print:flex items-center justify-center my-2 text-[8px] text-gray-500 uppercase tracking-widest border-t-2 border-dashed border-gray-400 pt-1">
          ✂ CORTE AQUI — {resolvedCompanyName} ✂
        </div>

        {/* 2ª VIA (EMPREGADOR / ARQUIVO RH) — emitida na mesma folha A4 na impressão */}
        <div className="hidden print:block print-avoid-break">
          {renderReceiptContent('2ª VIA — EMPRESA / ARQUIVO RH')}
        </div>
      </div>
    </div>
  )
}
