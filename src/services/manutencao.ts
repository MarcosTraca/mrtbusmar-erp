import pb from '@/lib/pocketbase/client'
import type { PatrimonioAsset, PatrimonioTipo, PatrimonioLocalizacao } from '@/services/patrimonio'

export type MaintenanceTipo = 'PREVENTIVA' | 'QUEBRA' | 'CORRETIVA' | 'PREDITIVA'
export type MaintenanceStatus =
  | 'SOLICITADA'
  | 'APROVADA'
  | 'EM EXECUÇÃO'
  | 'CONCLUÍDA'
  | 'CANCELADA'
export type MaintenanceUrgencia = 'BAIXA' | 'MÉDIA' | 'ALTA'
export type MaintenanceLocalExecucao = 'MATRIZ' | 'FILIAL' | 'EXTERNO'

export interface MaintenancePeca {
  id: string
  descricao: string
  quantidade: number
  valor_unitario: number
  valor_total: number
}

export interface MaintenanceSolicitacaoPeca {
  id: string
  descricao: string
  quantidade: number
  observacao?: string
  solicitado_por: string
  data_solicitacao: string
  status?: 'PENDENTE' | 'APROVADA' | 'COMPRADA' | 'RECEBIDA' | 'CANCELADA'
}

export interface MaintenanceRecord {
  id: string
  // Identificação do Equipamento / Máquina (independente de patrimônio)
  equipamento_nome?: string
  equipamento_setor?: string
  numero_serie?: string
  fabricante?: string

  // Ativo legado / opcional
  asset?: string
  asset_nome?: string
  asset_tipo?: PatrimonioTipo
  asset_localizacao?: PatrimonioLocalizacao
  expand?: {
    asset?: PatrimonioAsset
  }

  // Abertura / Solicitação
  data_abertura: string
  descricao_problema: string
  urgencia: MaintenanceUrgencia
  tipo_manutencao: MaintenanceTipo
  status: MaintenanceStatus

  // Solicitante
  solicitante_unidade: PatrimonioLocalizacao
  solicitante_nome: string
  solicitante_usuario?: string

  // Decisão / Aprovação
  aprovado_por_nome?: string
  data_aprovacao?: string
  motivo_decisao?: string

  // Execução
  local_execucao?: MaintenanceLocalExecucao
  fornecedor_prestador?: string
  data_prevista?: string
  data_conclusao?: string

  // Custos e Peças
  custo_estimado?: number
  custo_final?: number
  pecas_aplicadas?: MaintenancePeca[]
  solicitacoes_pecas?: MaintenanceSolicitacaoPeca[]

  // Anexos
  anexos?: string[]

  // Conclusão e Observações
  observacoes?: string
  relatorio_conclusao?: string

  // Metadados
  created?: string
  updated?: string
}

export interface MaintenanceFilterOptions {
  search?: string
  status?: string
  tipo_manutencao?: string
  urgencia?: string
  unidade?: string
  asset_id?: string
  asset_tipo?: string
}

/**
 * Busca listagem de manutenções com filtros flexíveis
 */
export async function getMaintenanceRecords(
  options: MaintenanceFilterOptions = {},
): Promise<MaintenanceRecord[]> {
  try {
    const filters: string[] = []

    if (options.status && options.status !== 'TODOS') {
      filters.push(`status = '${options.status}'`)
    }
    if (options.tipo_manutencao && options.tipo_manutencao !== 'TODOS') {
      if (options.tipo_manutencao === 'QUEBRA') {
        filters.push(`(tipo_manutencao = 'QUEBRA' || tipo_manutencao = 'CORRETIVA')`)
      } else {
        filters.push(`tipo_manutencao = '${options.tipo_manutencao}'`)
      }
    }
    if (options.urgencia && options.urgencia !== 'TODOS') {
      filters.push(`urgencia = '${options.urgencia}'`)
    }
    if (options.unidade && options.unidade !== 'TODOS') {
      filters.push(`solicitante_unidade = '${options.unidade}'`)
    }
    if (options.asset_id && options.asset_id !== 'TODOS') {
      filters.push(`asset = '${options.asset_id}'`)
    }
    if (options.asset_tipo && options.asset_tipo !== 'TODOS') {
      filters.push(`asset_tipo = '${options.asset_tipo}'`)
    }
    if (options.search && options.search.trim()) {
      const q = options.search.trim().replace(/['"]/g, '')
      filters.push(
        `(equipamento_nome ~ '${q}' || asset_nome ~ '${q}' || descricao_problema ~ '${q}' || solicitante_nome ~ '${q}' || fornecedor_prestador ~ '${q}' || observacoes ~ '${q}' || numero_serie ~ '${q}' || fabricante ~ '${q}')`,
      )
    }

    const filterStr = filters.join(' && ')

    const records = await pb.collection('maintenance_records').getFullList<MaintenanceRecord>({
      filter: filterStr || undefined,
      sort: '-created',
      expand: 'asset',
    })

    return records
  } catch (error) {
    console.error('Erro ao buscar registros de manutenção:', error)
    return []
  }
}

/**
 * Carrega uma manutenção pelo ID
 */
export async function getMaintenanceRecordById(id: string): Promise<MaintenanceRecord | null> {
  try {
    return await pb.collection('maintenance_records').getOne<MaintenanceRecord>(id, {
      expand: 'asset',
    })
  } catch (error) {
    console.error('Erro ao carregar registro de manutenção:', error)
    return null
  }
}

/**
 * Cria uma nova solicitação ou registro de manutenção
 */
export async function createMaintenanceRecord(
  data: Partial<MaintenanceRecord>,
  files?: File[],
): Promise<MaintenanceRecord> {
  // Se peças for array, garantir que vai serializado ou como objeto
  const payload: Record<string, any> = { ...data }

  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'anexos' && key !== 'expand') {
        if (typeof val === 'object') {
          formData.append(key, JSON.stringify(val))
        } else {
          formData.append(key, String(val))
        }
      }
    })
    files.forEach((f) => formData.append('anexos', f))
    return await pb.collection('maintenance_records').create<MaintenanceRecord>(formData, {
      expand: 'asset',
    })
  }

  return await pb.collection('maintenance_records').create<MaintenanceRecord>(payload, {
    expand: 'asset',
  })
}

/**
 * Normaliza o tipo de manutenção para exibição: mapeia CORRETIVA legada para QUEBRA
 */
export function normalizeMaintenanceTipo(tipo?: string): 'PREVENTIVA' | 'QUEBRA' {
  if (!tipo) return 'QUEBRA'
  const upper = tipo.toUpperCase()
  if (upper === 'PREVENTIVA') return 'PREVENTIVA'
  return 'QUEBRA'
}

/**
 * Retorna o nome visível do equipamento, combinando equipamento_nome e fallback para asset_nome
 */
export function getEquipmentDisplayName(record?: Partial<MaintenanceRecord> | null): string {
  if (!record) return 'MÁQUINA / EQUIPAMENTO'
  return (
    record.equipamento_nome ||
    record.asset_nome ||
    record.expand?.asset?.nome ||
    'EQUIPAMENTO N/I'
  ).toUpperCase()
}

/**
 * Atualiza um registro de manutenção existente
 */
export async function updateMaintenanceRecord(
  id: string,
  data: Partial<MaintenanceRecord>,
  files?: File[],
): Promise<MaintenanceRecord> {
  const payload: Record<string, any> = { ...data }

  let updatedRecord: MaintenanceRecord

  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'expand') {
        if (key === 'anexos' && Array.isArray(val)) {
          // Mantém arquivos existentes
          val.forEach((item) => formData.append('anexos', item))
        } else if (typeof val === 'object') {
          formData.append(key, JSON.stringify(val))
        } else {
          formData.append(key, String(val))
        }
      }
    })
    files.forEach((f) => formData.append('anexos', f))
    updatedRecord = await pb
      .collection('maintenance_records')
      .update<MaintenanceRecord>(id, formData, {
        expand: 'asset',
      })
  } else {
    updatedRecord = await pb
      .collection('maintenance_records')
      .update<MaintenanceRecord>(id, payload, {
        expand: 'asset',
      })
  }

  // Se concluída, sincroniza data da última manutenção no cadastro do patrimônio
  if (updatedRecord.status === 'CONCLUÍDA' && updatedRecord.asset) {
    try {
      const finishDate = updatedRecord.data_conclusao || new Date().toISOString().split('T')[0]
      await pb.collection('patrimonio_assets').update(updatedRecord.asset, {
        ultima_manutencao_data: finishDate,
        ultima_manutencao_id: updatedRecord.id,
        // Ao concluir manutenção, se o ativo estava no status 'MANUTENÇÃO', retorna para 'ATIVO'
        status: 'ATIVO',
      })
    } catch (e) {
      console.warn('Aviso: erro ao sincronizar última manutenção no ativo do patrimônio:', e)
    }
  }

  return updatedRecord
}

/**
 * Aprova uma solicitação de manutenção (Apenas Matriz / Administrador)
 */
export async function approveMaintenanceRecord(
  id: string,
  aprovadorNome: string,
  motivo?: string,
): Promise<MaintenanceRecord> {
  const today = new Date().toISOString().split('T')[0]
  const record = await pb.collection('maintenance_records').getOne<MaintenanceRecord>(id)

  const updated = await pb.collection('maintenance_records').update<MaintenanceRecord>(id, {
    status: 'APROVADA',
    aprovado_por_nome: aprovadorNome,
    data_aprovacao: today,
    motivo_decisao: motivo || 'SOLICITAÇÃO APROVADA PELA MATRIZ',
  })

  // Atualiza status do ativo para MANUTENÇÃO
  if (record.asset) {
    try {
      await pb.collection('patrimonio_assets').update(record.asset, {
        status: 'MANUTENÇÃO',
      })
    } catch (e) {
      console.warn('Aviso ao atualizar status do ativo para MANUTENÇÃO:', e)
    }
  }

  return updated
}

/**
 * Cancela / Recusa uma solicitação ou manutenção (Apenas Matriz / Administrador)
 */
export async function cancelMaintenanceRecord(
  id: string,
  responsavelNome: string,
  motivo: string,
): Promise<MaintenanceRecord> {
  const record = await pb.collection('maintenance_records').getOne<MaintenanceRecord>(id)

  const updated = await pb.collection('maintenance_records').update<MaintenanceRecord>(id, {
    status: 'CANCELADA',
    aprovado_por_nome: responsavelNome,
    motivo_decisao: motivo,
  })

  // Se ativo estava em manutenção, desmarca para ATIVO se não houver outra em andamento
  if (record.asset) {
    try {
      await pb.collection('patrimonio_assets').update(record.asset, {
        status: 'ATIVO',
      })
    } catch (e) {
      console.warn('Aviso ao redefinir status do ativo:', e)
    }
  }

  return updated
}

/**
 * Exclui registro de manutenção
 */
export async function deleteMaintenanceRecord(id: string): Promise<boolean> {
  try {
    await pb.collection('maintenance_records').delete(id)
    return true
  } catch (error) {
    console.error('Erro ao excluir manutenção:', error)
    throw error
  }
}

/**
 * Retorna URL de download do anexo da manutenção
 */
export function getMaintenanceFileUrl(record: MaintenanceRecord, filename: string): string {
  return pb.files.getURL(record, filename)
}
