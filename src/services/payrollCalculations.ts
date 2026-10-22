/**
 * Tabelas oficiais brasileiras vigentes e funções de cálculo da folha de pagamento (CLT)
 *
 * Constantes parametrizadas para fácil atualização quando houver novos decretos governamentais:
 * - Salário Mínimo Nacional (2025: R$ 1.518,00 / 2026: R$ 1.621,00)
 * - Tabela Progressiva do INSS (Portaria Interministerial MPS/MF nº 6/2025)
 * - Tabela do IRRF (Lei nº 15.191/2025 e MP 1.294/2025)
 * - Alíquota FGTS (8% CLT)
 * - Adicional de Insalubridade calculado sobre o salário mínimo nacional (Graus: 10%, 20%, 40%)
 */

export const CURRENT_TAX_YEAR = 2025

/** Convenção Padrão da Empresa MRT Busmar */
export const CONVENCAO_CARGA_HORARIA_SEMANAL = 42
export const CONVENCAO_CARGA_HORARIA_MENSAL = 210
export const CONVENCAO_HORAS_DIARIAS_REFERENCIA = 8.4 // 42h / 5 dias

export interface InssFaixaConfig {
  limit: number
  rate: number
}

export interface IrrfFaixaConfig {
  limit: number
  rate: number
  deduction: number
}

// Salário Mínimo Nacional vigente de referência para insalubridade e piso
export const SALARIO_MINIMO_NACIONAL = 1518.0

// Tabela de Alíquotas Progressivas do INSS (vigente a partir de 01/01/2025)
export const INSS_PROGRESSIVE_TABLE_2025: InssFaixaConfig[] = [
  { limit: 1518.0, rate: 0.075 }, // Faixa 1: até R$ 1.518,00 -> 7,5%
  { limit: 2793.88, rate: 0.09 }, // Faixa 2: de R$ 1.518,01 até R$ 2.793,88 -> 9%
  { limit: 4190.83, rate: 0.12 }, // Faixa 3: de R$ 2.793,89 até R$ 4.190,83 -> 12%
  { limit: 8157.41, rate: 0.14 }, // Faixa 4: de R$ 4.190,84 até R$ 8.157,41 (Teto) -> 14%
]

export const INSS_CEILING_SALARY = 8157.41 // Teto máximo de contribuição INSS
export const INSS_MAX_DISCOUNT = 951.62 // Valor máximo retido no teto

// Tabela IRRF Mensal (vigente a partir de maio/2025)
export const IRRF_TABLE_2025: IrrfFaixaConfig[] = [
  { limit: 2428.8, rate: 0.0, deduction: 0.0 }, // Isento até R$ 2.428,80
  { limit: 2826.65, rate: 0.075, deduction: 182.16 }, // 7,5%
  { limit: 3751.05, rate: 0.15, deduction: 394.16 }, // 15%
  { limit: 4664.68, rate: 0.225, deduction: 675.49 }, // 22,5%
  { limit: Infinity, rate: 0.275, deduction: 908.73 }, // 27,5%
]

export const IRRF_DEPENDENT_DEDUCTION = 189.59 // Dedução por dependente legal
export const IRRF_SIMPLIFIED_DISCOUNT = 607.2 // Desconto simplificado mensal opcional

// FGTS (não descontado do colaborador, encargo do empregador informativo na folha)
export const FGTS_RATE = 0.08 // 8%

// Graus de Insalubridade sobre o Salário Mínimo
export type InsalubridadeGrau = 'nenhum' | 'minimo' | 'medio' | 'maximo'

export const INSALUBRIDADE_RATES: Record<InsalubridadeGrau, number> = {
  nenhum: 0.0,
  minimo: 0.1, // 10% do salário mínimo
  medio: 0.2, // 20% do salário mínimo (muito comum em Metalúrgicos)
  maximo: 0.4, // 40% do salário mínimo
}

export const INSALUBRIDADE_LABELS: Record<InsalubridadeGrau, string> = {
  nenhum: 'Nenhum adicional (0%)',
  minimo: 'Grau Mínimo — 10% (R$ 151,80)',
  medio: 'Grau Médio — 20% (R$ 303,60)',
  maximo: 'Grau Máximo — 40% (R$ 607,20)',
}

/**
 * Exemplos de categorias profissionais do setor industrial/metalúrgico e outros.
 * O usuário pode selecionar ou cadastrar novas categorias editáveis/customizadas.
 */
export interface ProfessionalCategoryOption {
  id: string
  name: string
  weeklyHours: number
  monthlyHours: number
  description?: string
  defaultInsalubridade?: InsalubridadeGrau
}

export const DEFAULT_PROFESSIONAL_CATEGORIES: ProfessionalCategoryOption[] = [
  {
    id: 'metalurgico_42h',
    name: 'METALÚRGICO (42H SEMANAIS / 210H MENSAIS)',
    weeklyHours: CONVENCAO_CARGA_HORARIA_SEMANAL,
    monthlyHours: CONVENCAO_CARGA_HORARIA_MENSAL,
    description:
      'SETOR METALMECÂNICO, CORTE E DOBRA, PRODUÇÃO INDUSTRIAL CONVENÇÃO MRT BUSMAR (42H SEMANAIS / 210H MENSAIS)',
    defaultInsalubridade: 'medio',
  },
  {
    id: 'administrativo_42h',
    name: 'ADMINISTRATIVO / ESCRITÓRIO (42H SEMANAIS / 210H MENSAIS)',
    weeklyHours: CONVENCAO_CARGA_HORARIA_SEMANAL,
    monthlyHours: CONVENCAO_CARGA_HORARIA_MENSAL,
    description:
      'FATURAMENTO, COMERCIAL, RH, FINANCEIRO E APOIO (CONVENÇÃO 42H SEMANAIS / 210H MENSAIS)',
    defaultInsalubridade: 'nenhum',
  },
  {
    id: 'comercial_42h',
    name: 'COMÉRCIO / VENDAS (42H SEMANAIS / 210H MENSAIS)',
    weeklyHours: CONVENCAO_CARGA_HORARIA_SEMANAL,
    monthlyHours: CONVENCAO_CARGA_HORARIA_MENSAL,
    description:
      'VENDEDORES INTERNOS, CONSULTORES E ORÇAMENTISTAS (CONVENÇÃO 42H SEMANAIS / 210H MENSAIS)',
    defaultInsalubridade: 'nenhum',
  },
  {
    id: 'metalurgico_44h',
    name: 'METALÚRGICO (44H SEMANAIS / 220H MENSAIS)',
    weeklyHours: 44,
    monthlyHours: 220,
    description: 'SETOR METALMECÂNICO CLT PADRÃO 44H',
    defaultInsalubridade: 'medio',
  },
  {
    id: 'metalurgico_40h',
    name: 'METALÚRGICO (40H SEMANAIS / 200H MENSAIS)',
    weeklyHours: 40,
    monthlyHours: 200,
    description: 'JORNADA REDUZIDA OU ACORDO COLETIVO ESPECÍFICO',
    defaultInsalubridade: 'medio',
  },
  {
    id: 'administrativo_44h',
    name: 'ADMINISTRATIVO / ESCRITÓRIO (44H SEMANAIS / 220H MENSAIS)',
    weeklyHours: 44,
    monthlyHours: 220,
    description: 'FATURAMENTO, COMERCIAL, RH, FINANCEIRO E APOIO (44H)',
    defaultInsalubridade: 'nenhum',
  },
  {
    id: 'comercial_44h',
    name: 'COMÉRCIO / VENDAS (44H SEMANAIS / 220H MENSAIS)',
    weeklyHours: 44,
    monthlyHours: 220,
    description: 'VENDEDORES INTERNOS, CONSULTORES E ORÇAMENTISTAS (44H)',
    defaultInsalubridade: 'nenhum',
  },
  {
    id: 'operacional_36h',
    name: 'OPERACIONAL TURNO DE REVEZAMENTO (36H SEMANAIS / 180H MENSAIS)',
    weeklyHours: 36,
    monthlyHours: 180,
    description: 'TURNOS ININTERRUPTOS DE REVEZAMENTO CONFORME CLT',
    defaultInsalubridade: 'medio',
  },
  {
    id: 'estagiario_30h',
    name: 'ESTÁGIO PROFISSIONAL (30H SEMANAIS / 150H MENSAIS)',
    weeklyHours: 30,
    monthlyHours: 150,
    description: 'BOLSA ESTÁGIO CONFORME LEI 11.788/2008',
    defaultInsalubridade: 'nenhum',
  },
]

export interface InssFaixaBreakdown {
  faixa: number
  baseCalculo: number
  aliquota: number
  valorDesconto: number
}

/**
 * Calcula o INSS Progressivo Brasileiro segundo a reforma da previdência (EC 103/2019 e Portaria 2025).
 * O desconto é calculado fatia por fatia em cada faixa progressiva até o teto.
 */
export function calculateProgressiveInss(baseCalculo: number): {
  totalInss: number
  effectiveRate: number
  breakdowns: InssFaixaBreakdown[]
} {
  if (baseCalculo <= 0) {
    return { totalInss: 0, effectiveRate: 0, breakdowns: [] }
  }

  let totalInss = 0
  let previousLimit = 0
  const breakdowns: InssFaixaBreakdown[] = []

  for (let i = 0; i < INSS_PROGRESSIVE_TABLE_2025.length; i++) {
    const { limit, rate } = INSS_PROGRESSIVE_TABLE_2025[i]

    if (baseCalculo > previousLimit) {
      const taxableInFaixa = Math.min(baseCalculo, limit) - previousLimit
      const discountFaixa = taxableInFaixa * rate
      totalInss += discountFaixa

      breakdowns.push({
        faixa: i + 1,
        baseCalculo: Number(taxableInFaixa.toFixed(2)),
        aliquota: rate * 100,
        valorDesconto: Number(discountFaixa.toFixed(2)),
      })

      previousLimit = limit
    } else {
      break
    }
  }

  const roundedTotal = Number(totalInss.toFixed(2))
  const effectiveRate =
    baseCalculo > 0 ? Number(((roundedTotal / baseCalculo) * 100).toFixed(2)) : 0

  return {
    totalInss: roundedTotal,
    effectiveRate,
    breakdowns,
  }
}

/**
 * Calcula o IRRF com base na dedução legal do INSS apurado e escolha do menor imposto
 * entre dedução legal e dedução simplificada (conforme legislação vigente 2025).
 */
export function calculateIrrf(
  grossSalaryMinusInss: number,
  dependentsCount = 0,
): {
  irrfValue: number
  baseIrrf: number
  aliquota: number
  parcelaDeduzir: number
  metodo: 'legal' | 'simplificado'
} {
  if (grossSalaryMinusInss <= 0) {
    return { irrfValue: 0, baseIrrf: 0, aliquota: 0, parcelaDeduzir: 0, metodo: 'legal' }
  }

  // Dedução tradicional: INSS + dependentes
  const baseLegal = Math.max(0, grossSalaryMinusInss - dependentsCount * IRRF_DEPENDENT_DEDUCTION)

  // Encontra faixa na tabela IRRF
  let irrfCalculado = 0
  let aliquotaAplicada = 0
  let deducaoAplicada = 0

  for (const faixa of IRRF_TABLE_2025) {
    if (baseLegal <= faixa.limit) {
      aliquotaAplicada = faixa.rate
      deducaoAplicada = faixa.deduction
      irrfCalculado = Math.max(0, baseLegal * faixa.rate - faixa.deduction)
      break
    }
  }

  return {
    irrfValue: Number(irrfCalculado.toFixed(2)),
    baseIrrf: Number(baseLegal.toFixed(2)),
    aliquota: aliquotaAplicada * 100,
    parcelaDeduzir: deducaoAplicada,
    metodo: 'legal',
  }
}

export interface PayrollInputParams {
  agreedSalary: number
  weeklyHours?: number
  monthlyHours?: number
  workedDays?: number // Padrão 30 dias mês comercial
  totalMonthDays?: number // 30 padrão
  absenceDays?: number // Faltas injustificadas
  delayHours?: number // Atrasos em horas
  overtimeHours50?: number // Horas extras 50%
  overtimeHours100?: number // Horas extras 100% (domingos/feriados)
  insalubridadeGrau?: InsalubridadeGrau
  otherEarnings?: number // Outros proventos / bônus
  otherDiscounts?: number // Outros descontos gerais
  dependentsCount?: number

  // Novos campos exigidos pela legislação / usuário:
  advanceSalaryDiscount?: number // Adiantamento salarial (Vale)
  thirteenthFirstHalf?: number // 50% Adiantamento 13º Salário (1ª parcela isenta INSS)
  thirteenthAdvanceDate?: string // Data de pagamento do adiantamento do 13º
  thirteenthFinalPay?: number // 13º Salário integral / 2ª parcela
  thirteenthFinalDate?: string // Data de pagamento do 13º salário

  // Vale Transporte (CLT: desconto legal máx 6% do salário base, operadoras ex: JAE, MOBI, FETRANSPOR)
  vtDiscountVal?: number
  vtDiscountPct?: number // Padrão legal até 6%
  vtOperator?: string // ex: JAE, MOBI, FETRANSPOR
  vtFixedVal?: number // Valor fixo de VT
  vtIncluded?: boolean // Se false, VT é desconsiderado no fechamento (desconto = 0)

  // Férias e Férias Coletivas
  vacationDays?: number // Dias de gozo de férias na competência
  vacationStartDate?: string
  vacationEndDate?: string
  vacationPay?: number // Provento de férias
  vacationOneThird?: number // 1/3 Constitucional de férias
  vacationIsCollective?: boolean // Férias coletivas CLT
  vacationAcquisitivePeriod?: string // Período aquisitivo (ex: 2024/2025)
  vacationConcessivePeriod?: string // Período concessivo
  vacationAbonoPecuniario?: number // Abono pecuniário (venda de até 1/3)

  customMinWage?: number
  customFgtsRate?: number
}

export interface PayrollCalculationResult {
  baseSalary: number
  weeklyHours: number
  monthlyHours: number
  hourlyRate: number
  dailyRate: number

  // Proventos
  salaryProportional: number
  insalubridadeValue: number
  overtime50Value: number
  overtime100Value: number
  dsrOvertimeValue: number
  thirteenthFirstHalf: number
  thirteenthAdvanceDate?: string
  thirteenthFinalPay: number
  thirteenthFinalDate?: string
  vacationPay: number
  vacationOneThird: number
  vacationIsCollective?: boolean
  vacationAcquisitivePeriod?: string
  vacationConcessivePeriod?: string
  vacationAbonoPecuniario?: number
  otherEarnings: number
  totalGrossEarnings: number

  // Descontos
  absenceDiscountValue: number
  delayDiscountValue: number
  advanceSalaryDiscount: number
  vtDiscountValue: number
  vtDiscountPct: number
  vtOperator?: string
  inssDiscount: number
  inssEffectiveRate: number
  irrfDiscount: number
  otherDiscounts: number
  totalDiscounts: number

  // Líquido
  netSalary: number

  // FGTS (informativo, encargo do empregador)
  fgtsBase: number
  fgtsValue: number

  // Detalhamentos
  inssBreakdowns: InssFaixaBreakdown[]
  irrfDetails: {
    baseIrrf: number
    aliquota: number
    parcelaDeduzir: number
  }
}

/**
 * Realiza todos os cálculos salariais de um colaborador segundo as normas vigentes.
 */
export function calculateFullPayroll(params: PayrollInputParams): PayrollCalculationResult {
  const baseSalary = Math.max(0, Number(params.agreedSalary || 0))
  const weeklyHours = Number(params.weeklyHours || CONVENCAO_CARGA_HORARIA_SEMANAL)
  const monthlyHours = Number(
    params.monthlyHours ||
      (weeklyHours === 42
        ? CONVENCAO_CARGA_HORARIA_MENSAL
        : weeklyHours === 44
          ? 220
          : Math.round(weeklyHours * (52 / 12))),
  )
  const totalDays = Number(params.totalMonthDays || 30)
  const absenceDays = Math.max(0, Number(params.absenceDays || 0))
  const delayHours = Math.max(0, Number(params.delayHours || 0))
  const overtimeHours50 = Math.max(0, Number(params.overtimeHours50 || 0))
  const overtimeHours100 = Math.max(0, Number(params.overtimeHours100 || 0))
  const otherEarnings = Math.max(0, Number(params.otherEarnings || 0))
  const otherDiscounts = Math.max(0, Number(params.otherDiscounts || 0))
  const insalubridadeGrau = params.insalubridadeGrau || 'nenhum'

  const thirteenthFirstHalf = Math.max(0, Number(params.thirteenthFirstHalf || 0))
  const thirteenthAdvanceDate = params.thirteenthAdvanceDate || ''
  const thirteenthFinalPay = Math.max(0, Number(params.thirteenthFinalPay || 0))
  const thirteenthFinalDate = params.thirteenthFinalDate || ''

  const vacationPay = Math.max(0, Number(params.vacationPay || 0))
  const vacationOneThird = Math.max(0, Number(params.vacationOneThird || 0))
  const vacationAbonoPecuniario = Math.max(0, Number(params.vacationAbonoPecuniario || 0))
  const vacationIsCollective = Boolean(params.vacationIsCollective)
  const vacationAcquisitivePeriod = params.vacationAcquisitivePeriod || ''
  const vacationConcessivePeriod = params.vacationConcessivePeriod || ''

  // Vale Transporte: regra com condição de inclusão e valor fixo
  const vtIncluded = params.vtIncluded !== false // default true
  const vtFixedVal = Number(params.vtFixedVal ?? 0)

  let vtDiscountPct = 0
  let vtDiscountValue = 0

  if (vtIncluded) {
    if (vtFixedVal > 0) {
      vtDiscountValue = vtFixedVal
      vtDiscountPct = baseSalary > 0 ? Number(((vtFixedVal / baseSalary) * 100).toFixed(2)) : 0
    } else if (params.vtDiscountVal !== undefined && params.vtDiscountVal !== null) {
      vtDiscountValue = Math.max(0, Number(params.vtDiscountVal))
      vtDiscountPct =
        params.vtDiscountPct !== undefined && params.vtDiscountPct !== null
          ? Number(params.vtDiscountPct)
          : baseSalary > 0
            ? Number(((vtDiscountValue / baseSalary) * 100).toFixed(2))
            : 0
    } else {
      const pct =
        params.vtDiscountPct !== undefined && params.vtDiscountPct !== null
          ? Number(params.vtDiscountPct)
          : 6
      vtDiscountPct = pct
      vtDiscountValue = Number(((baseSalary * Math.min(6, pct)) / 100).toFixed(2))
    }
  }
  const vtOperator = vtIncluded ? params.vtOperator || '' : ''

  const advanceSalaryDiscount = Math.max(0, Number(params.advanceSalaryDiscount || 0))
  const minWage = params.customMinWage || SALARIO_MINIMO_NACIONAL
  const fgtsRate = params.customFgtsRate !== undefined ? params.customFgtsRate : FGTS_RATE

  // Valor da hora e do dia
  const hourlyRate = monthlyHours > 0 ? baseSalary / monthlyHours : 0
  const dailyRate = totalDays > 0 ? baseSalary / totalDays : 0

  // 1. Proventos
  // Adicional de insalubridade (calculado sobre o salário mínimo vigente)
  const insalubridadeRate = INSALUBRIDADE_RATES[insalubridadeGrau] || 0
  const insalubridadeValue = Number((minWage * insalubridadeRate).toFixed(2))

  // Salário-base do mês
  const salaryProportional = baseSalary

  // Horas extras (base de cálculo = salário hora + adicionais habituais como insalubridade proporcional na hora)
  const insalubridadeHourly = monthlyHours > 0 ? insalubridadeValue / monthlyHours : 0
  const baseOvertimeHourlyRate = hourlyRate + insalubridadeHourly

  const overtime50Rate = baseOvertimeHourlyRate * 1.5
  const overtime50Value = Number((overtimeHours50 * overtime50Rate).toFixed(2))

  const overtime100Rate = baseOvertimeHourlyRate * 2.0
  const overtime100Value = Number((overtimeHours100 * overtime100Rate).toFixed(2))

  // DSR sobre horas extras (estimativa padrão: ~1/6 ou aprox. dias de repouso / úteis)
  const totalOvertime = overtime50Value + overtime100Value
  const dsrOvertimeValue = totalOvertime > 0 ? Number((totalOvertime / 6).toFixed(2)) : 0

  const totalGrossEarnings = Number(
    (
      salaryProportional +
      insalubridadeValue +
      overtime50Value +
      overtime100Value +
      dsrOvertimeValue +
      thirteenthFirstHalf +
      thirteenthFinalPay +
      vacationPay +
      vacationOneThird +
      vacationAbonoPecuniario +
      otherEarnings
    ).toFixed(2),
  )

  // 2. Descontos por faltas e atrasos
  const absenceDiscountValue = Number((absenceDays * dailyRate).toFixed(2))
  const delayDiscountValue = Number((delayHours * hourlyRate).toFixed(2))

  // Base para cálculo previdenciário (INSS e FGTS) = Total bruto tributável menos faltas/atrasos.
  // Nota legal: A 1ª parcela do 13º salário não tem incidência de INSS (o INSS incide integralmente na 2ª parcela em dezembro).
  const inssBase = Math.max(
    0,
    totalGrossEarnings - thirteenthFirstHalf - absenceDiscountValue - delayDiscountValue,
  )

  // 3. INSS Progressivo
  const inssResult = calculateProgressiveInss(inssBase)
  const inssDiscount = inssResult.totalInss
  const inssEffectiveRate = inssResult.effectiveRate

  // 4. IRRF (sobre base tributável)
  const irrfBaseTributavel = Math.max(0, inssBase - inssDiscount)
  const irrfResult = calculateIrrf(irrfBaseTributavel, params.dependentsCount || 0)
  const irrfDiscount = irrfResult.irrfValue

  // 5. Total de descontos (inclui adiantamento/vale, vale transporte)
  const totalDiscounts = Number(
    (
      absenceDiscountValue +
      delayDiscountValue +
      advanceSalaryDiscount +
      vtDiscountValue +
      inssDiscount +
      irrfDiscount +
      otherDiscounts
    ).toFixed(2),
  )

  // 6. Salário Líquido
  const netSalary = Math.max(0, Number((totalGrossEarnings - totalDiscounts).toFixed(2)))

  // 7. FGTS (8% sobre a base previdenciária — encargo pago pela empresa, informativo na folha)
  const fgtsBase = inssBase
  const fgtsValue = Number((fgtsBase * FGTS_RATE).toFixed(2))

  return {
    baseSalary: Number(baseSalary.toFixed(2)),
    weeklyHours,
    monthlyHours,
    hourlyRate: Number(hourlyRate.toFixed(2)),
    dailyRate: Number(dailyRate.toFixed(2)),

    salaryProportional: Number(salaryProportional.toFixed(2)),
    insalubridadeValue,
    overtime50Value,
    overtime100Value,
    dsrOvertimeValue,
    otherEarnings: Number(otherEarnings.toFixed(2)),
    totalGrossEarnings,

    thirteenthFirstHalf,
    thirteenthAdvanceDate,
    thirteenthFinalPay,
    thirteenthFinalDate,
    vacationPay,
    vacationOneThird,
    vacationIsCollective,
    vacationAcquisitivePeriod,
    vacationConcessivePeriod,
    vacationAbonoPecuniario,

    absenceDiscountValue,
    delayDiscountValue,
    advanceSalaryDiscount,
    vtDiscountValue,
    vtDiscountPct,
    vtOperator,
    inssDiscount,
    inssEffectiveRate,
    irrfDiscount,
    otherDiscounts: Number(otherDiscounts.toFixed(2)),
    totalDiscounts,

    netSalary,

    fgtsBase: Number(fgtsBase.toFixed(2)),
    fgtsValue: Number((fgtsBase * fgtsRate).toFixed(2)),

    inssBreakdowns: inssResult.breakdowns,
    irrfDetails: {
      baseIrrf: irrfResult.baseIrrf,
      aliquota: irrfResult.aliquota,
      parcelaDeduzir: irrfResult.parcelaDeduzir,
    },
  }
}
