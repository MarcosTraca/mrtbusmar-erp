import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'
import type { DepartmentModel } from './departments'

export interface DayScheduleConfig {
  active: boolean // se false, dia é folga
  start?: string // "07:00"
  end?: string // "17:00"
  lunch_start?: string // "12:00"
  lunch_end?: string // "13:00"
}

export type WeekScheduleByDay = Record<string, DayScheduleConfig> // chaves "0" a "6"

export interface SellerModel extends RecordModel {
  name: string
  cpf?: string
  phone?: string
  whatsapp?: string
  birth_date?: string
  commission_rate?: number
  commission_pct?: number
  email?: string
  notes?: string
  department?: string
  role?: string
  user_account?: string
  has_login?: boolean
  is_blocked?: boolean
  blocked_at?: string
  blocked_by_name?: string
  blocked_by_email?: string
  block_reason?: string
  allowed_days?: string // JSON array de dias da semana em texto (ex.: "[1,2,3,4,5]")
  allowed_start?: string // "07:00" (faixa padrão)
  allowed_end?: string // "18:00" (faixa padrão)
  inactivity_timeout_min?: number // Ex.: 30 (minutos de inatividade)

  // Novos campos de RH / DP e Ponto
  address?: string
  ctps_number?: string
  admission_date?: string
  termination_date?: string
  category_name?: string
  weekly_hours?: number
  monthly_hours?: number
  weekly_off_days?: string // JSON array de folgas semanais ex: "[0]"
  agreed_salary?: number
  insalubridade_grau?: 'nenhum' | 'minimo' | 'medio' | 'maximo'
  schedule_by_day?: string // JSON string de WeekScheduleByDay
  lunch_start?: string // ex: "12:00"
  lunch_end?: string // ex: "13:00"
  lunch_extra_minutes?: number // Minutos extras concedidos (default 15)

  // Comissão diferenciada para cliente migrado e controle de férias/adiantamento
  commission_rate_migrated?: number
  vacation_start_date?: string
  vacation_days?: number
  vacation_end_date?: string
  advance_salary?: number
  advance_salary_pct?: number
  advance_salary_fixed?: number
  can_reset_password?: boolean
  pin_ponto?: string
  unidade?: 'MATRIZ' | 'FILIAL'
  ponto_por_pin?: boolean

  /** Ramal telefônico do colaborador (assinatura de e-mail, 0.0.1395) */
  extension?: string
  /** Celular particular/representante (assinatura de e-mail, 0.0.1395) */
  cellphone?: string

  expand?: {
    department?: DepartmentModel
    user_account?: RecordModel
  }
}

export type CollaboratorModel = SellerModel

export type SellerInput = Omit<
  SellerModel,
  'id' | 'created' | 'updated' | 'collectionId' | 'collectionName'
>
export type CollaboratorInput = SellerInput

export async function getSellers(search?: string): Promise<SellerModel[]> {
  const options: { sort: string; filter?: string; expand?: string } = {
    sort: 'name',
    expand: 'department',
  }

  if (search && search.trim()) {
    const q = search.trim().replace(/'/g, "''")
    options.filter = `name ~ '${q}' || cpf ~ '${q}' || phone ~ '${q}' || whatsapp ~ '${q}' || email ~ '${q}' || role ~ '${q}'`
  }

  return await pb.collection('sellers').getFullList<SellerModel>(options)
}

export const getCollaborators = getSellers

/**
 * Retorna se um colaborador/vendedor pertence ao setor/departamento Comercial.
 * Critérios robustos:
 * 1. expand.department.name contendo "comercial" ou "vendas"
 * 2. department (se for string com nome) contendo "comercial" ou "vendas"
 * 3. role/cargo contendo "vendedor", "vendas", "comercial", "atendimento comercial"
 * 4. categoria contendo "comercial" ou "vendas"
 */
export function isCommercialSeller(seller: SellerModel): boolean {
  if (!seller) return false

  // 1. Departamento expandido
  const deptName = (seller.expand?.department?.name || '').trim().toLowerCase()
  if (deptName.includes('comercial') || deptName.includes('vendas')) {
    return true
  }

  // 2. Departamento ID ou string direta
  const rawDept = (seller.department || '').trim().toLowerCase()
  if (rawDept.includes('comercial') || rawDept.includes('vendas')) {
    return true
  }

  // 3. Cargo / Função (role)
  const role = (seller.role || '').trim().toLowerCase()
  if (
    role.includes('vendedor') ||
    role.includes('vendedora') ||
    role.includes('vendas') ||
    role.includes('comercial')
  ) {
    return true
  }

  // 4. Categoria / Outros indicadores
  const category = (seller.category_name || '').trim().toLowerCase()
  if (category.includes('comercial') || category.includes('vendas')) {
    return true
  }

  return false
}

/**
 * Retorna apenas colaboradores/vendedores do departamento/setor Comercial.
 */
export async function getCommercialSellers(search?: string): Promise<SellerModel[]> {
  const allSellers = await getSellers(search)
  return allSellers.filter(isCommercialSeller)
}

export async function getSellerById(id: string): Promise<SellerModel> {
  return await pb.collection('sellers').getOne<SellerModel>(id, {
    expand: 'department',
  })
}

export const getCollaboratorById = getSellerById

export async function createSeller(data: Partial<SellerModel>): Promise<SellerModel> {
  return await pb.collection('sellers').create<SellerModel>(data, {
    expand: 'department',
  })
}

export const createCollaborator = createSeller

export async function updateSeller(id: string, data: Partial<SellerModel>): Promise<SellerModel> {
  return await pb.collection('sellers').update<SellerModel>(id, data, {
    expand: 'department',
  })
}

export const updateCollaborator = updateSeller

export async function deleteSeller(id: string): Promise<boolean> {
  return await pb.collection('sellers').delete(id)
}

export const deleteCollaborator = deleteSeller

// Reexporta função canônica de migração de cliente
export { migrateClientSeller } from './clients'
export {
  canReceiveClientMigration,
  filterMigrationEligibleTargets,
  checkClientMigrationPermission,
  MIGRATION_PERMISSION_DENIED_MESSAGE,
} from './clientMigrationPermissions'
