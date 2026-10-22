import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import {
  SALARIO_MINIMO_NACIONAL,
  INSS_PROGRESSIVE_TABLE_2025,
  INSS_CEILING_SALARY,
  IRRF_TABLE_2025,
  IRRF_DEPENDENT_DEDUCTION,
  IRRF_SIMPLIFIED_DISCOUNT,
  FGTS_RATE,
  type InssFaixaConfig,
  type IrrfFaixaConfig,
} from './payrollCalculations'

export interface PayrollSalaryParametersModel extends RecordModel {
  year: number
  name: string
  active?: boolean
  min_wage?: number
  inss_ceiling?: number
  inss_table?: InssFaixaConfig[] | string
  irrf_table?: IrrfFaixaConfig[] | string
  irrf_dependent_deduction?: number
  irrf_simplified_discount?: number
  fgts_rate?: number
  notes?: string
}

export const DEFAULT_CURRENT_PARAMETERS: Omit<
  PayrollSalaryParametersModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'
> = {
  year: 2025,
  name: 'Legislação Trabalhista & Previdenciária Vigente 2025',
  active: true,
  min_wage: SALARIO_MINIMO_NACIONAL, // 1518.00
  inss_ceiling: INSS_CEILING_SALARY, // 8157.41
  inss_table: INSS_PROGRESSIVE_TABLE_2025,
  irrf_table: IRRF_TABLE_2025,
  irrf_dependent_deduction: IRRF_DEPENDENT_DEDUCTION, // 189.59
  irrf_simplified_discount: IRRF_SIMPLIFIED_DISCOUNT, // 564.80
  fgts_rate: FGTS_RATE, // 0.08
  notes:
    'Tabela oficial progressiva do INSS 2025 (portaria interministerial) e IRRF com desconto simplificado opcional.',
}

export async function getActivePayrollParameters(): Promise<PayrollSalaryParametersModel> {
  try {
    const list = await pb
      .collection('payroll_salary_parameters')
      .getList<PayrollSalaryParametersModel>(1, 1, {
        filter: 'active = true',
        sort: '-year,-created',
      })
    if (list.items.length > 0) {
      const item = list.items[0]
      if (typeof item.inss_table === 'string') {
        try {
          item.inss_table = JSON.parse(item.inss_table)
        } catch {
          /* intentionally ignored */
        }
      }
      if (typeof item.irrf_table === 'string') {
        try {
          item.irrf_table = JSON.parse(item.irrf_table)
        } catch {
          /* intentionally ignored */
        }
      }
      return item
    }
  } catch (err) {
    console.warn('Usando parâmetros padrão de folha de pagamento.', err)
  }

  return {
    ...DEFAULT_CURRENT_PARAMETERS,
    id: 'default',
    collectionId: '',
    collectionName: 'payroll_salary_parameters',
    created: '',
    updated: '',
  } as unknown as PayrollSalaryParametersModel
}

export async function savePayrollParameters(
  data: Partial<PayrollSalaryParametersModel>,
): Promise<PayrollSalaryParametersModel> {
  const payload: any = { ...data }
  if (payload.inss_table && typeof payload.inss_table !== 'string') {
    payload.inss_table = JSON.stringify(payload.inss_table)
  }
  if (payload.irrf_table && typeof payload.irrf_table !== 'string') {
    payload.irrf_table = JSON.stringify(payload.irrf_table)
  }

  if (payload.id && payload.id !== 'default') {
    return await pb
      .collection('payroll_salary_parameters')
      .update<PayrollSalaryParametersModel>(payload.id, payload)
  }

  // Verifica se já existe um registro ativo
  try {
    const existing = await pb
      .collection('payroll_salary_parameters')
      .getList<PayrollSalaryParametersModel>(1, 1, {
        sort: '-created',
      })
    if (existing.items.length > 0) {
      return await pb
        .collection('payroll_salary_parameters')
        .update<PayrollSalaryParametersModel>(existing.items[0].id, payload)
    }
  } catch {
    /* intentionally ignored */
  }

  return await pb
    .collection('payroll_salary_parameters')
    .create<PayrollSalaryParametersModel>(payload)
}
