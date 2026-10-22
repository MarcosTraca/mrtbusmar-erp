import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { InsalubridadeGrau, PayrollCalculationResult } from './payrollCalculations'

export interface PayrollRecordModel extends RecordModel {
  seller: string
  competence: string // "YYYY-MM"
  base_salary?: number
  weekly_hours?: number
  monthly_hours?: number
  worked_days?: number
  absences_days?: number
  delay_hours?: number
  overtime_hours_50?: number
  overtime_hours_100?: number
  insalubridade_grau?: InsalubridadeGrau
  insalubridade_val?: number
  gross_salary?: number
  inss_discount?: number
  inss_effective_rate?: number
  irrf_discount?: number
  fgts_value?: number
  absences_discount?: number
  delay_discount?: number
  advance_salary_discount?: number
  thirteenth_first_half?: number
  thirteenth_advance_pay?: number
  thirteenth_advance_date?: string
  thirteenth_final_pay?: number
  thirteenth_final_date?: string
  vt_discount_val?: number
  vt_discount_pct?: number
  vt_operator?: string
  vt_fixed_val?: number
  vt_included?: boolean
  vacation_days?: number
  vacation_start_date?: string
  vacation_end_date?: string
  vacation_pay?: number
  vacation_one_third?: number
  vacation_is_collective?: boolean
  vacation_acquisitive_period?: string
  vacation_concessive_period?: string
  vacation_abono_pecuniario?: number
  other_earnings?: number
  other_discounts?: number
  net_salary?: number
  notes?: string
  calculation_details?: PayrollCalculationResult
  expand?: {
    seller?: RecordModel
  }
}

export type PayrollRecordInput = Omit<
  PayrollRecordModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'
>

export async function getPayrollRecords(params?: {
  sellerId?: string
  competence?: string
}): Promise<PayrollRecordModel[]> {
  const filters: string[] = []
  if (params?.sellerId) {
    filters.push(`seller = "${params.sellerId}"`)
  }
  if (params?.competence) {
    filters.push(`competence = "${params.competence}"`)
  }

  return await pb.collection('payroll_records').getFullList<PayrollRecordModel>({
    filter: filters.length > 0 ? filters.join(' && ') : undefined,
    sort: '-competence,-created',
    expand: 'seller,seller.department',
  })
}

export async function savePayrollRecord(
  data: Partial<PayrollRecordInput> & { seller: string; competence: string },
): Promise<PayrollRecordModel> {
  // Procura se já existe holerite para esta competência e colaborador
  const existing = await pb.collection('payroll_records').getFullList<PayrollRecordModel>({
    filter: `seller = "${data.seller}" && competence = "${data.competence}"`,
    limit: 1,
  })

  if (existing.length > 0) {
    return await pb.collection('payroll_records').update<PayrollRecordModel>(existing[0].id, data, {
      expand: 'seller,seller.department',
    })
  }

  return await pb.collection('payroll_records').create<PayrollRecordModel>(data, {
    expand: 'seller,seller.department',
  })
}

export async function deletePayrollRecord(id: string): Promise<boolean> {
  return await pb.collection('payroll_records').delete(id)
}
