import pb from '@/lib/pocketbase/client'
import type { PatrimonioAsset } from '@/services/patrimonio'
import type { MaintenanceRecord } from '@/services/manutencao'
import type { SupplierModel } from '@/services/suppliers'

export type CompraUnidadeDestino = 'MATRIZ' | 'FILIAL'
export type CompraPrioridade = 'BAIXA' | 'MÉDIA' | 'ALTA' | 'URGENTE'
export type CompraStatus =
  | 'SOLICITADA'
  | 'APROVADA'
  | 'EM COTAÇÃO'
  | 'COMPRADA'
  | 'RECEBIDA'
  | 'CANCELADA'

export interface CompraItem {
  id: string
  descricao: string
  quantidade: number
  unidade_medida?: string
  valor_unitario: number
  valor_total: number
  /** [0.0.1337] IPI por item: alíquota em % (gravada no JSON do campo `itens`) */
  ipi?: number
  /** [0.0.1337] Valor do IPI em R$ (calculado no handleAddItem sobre valor_total) */
  ipi_valor?: number
  patrimonio_id?: string
  patrimonio_nome?: string
  manutencao_id?: string
  manutencao_desc?: string
}

export interface CompraRecord {
  id: string
  codigo_sequencial?: string
  solicitante_nome: string
  solicitante_usuario?: string

  unidade_destino: CompraUnidadeDestino
  setor_destino?: string

  fornecedor?: string
  fornecedor_nome?: string
  fornecedor_cnpj?: string
  fornecedor_contato?: string

  prioridade: CompraPrioridade
  status: CompraStatus

  data_solicitacao: string
  data_prevista?: string
  data_aprovacao?: string
  data_recebimento?: string

  aprovado_por_nome?: string
  motivo_decisao?: string

  valor_total?: number
  forma_pagamento?: string

  itens?: CompraItem[]

  // Vínculos diretos com setores de destino
  patrimonio_asset?: string
  patrimonio_asset_nome?: string

  maintenance_record?: string
  maintenance_descricao?: string

  observacoes?: string
  /** [0.0.1338] Observações em NEGrito (escolha gravada; impressão em negrito é a parte 2) */
  observacoes_negrito?: boolean
  /** [0.0.1346] Token do LINK PÚBLICO da ficha (página /compra/:token, sem login) */
  share_token?: string
  numero_nf?: string
  anexos?: string[]

  created?: string
  updated?: string

  expand?: {
    fornecedor?: SupplierModel
    patrimonio_asset?: PatrimonioAsset
    maintenance_record?: MaintenanceRecord
  }
}

/**
 * [0.0.1338] PocketBase devolve datas como "2026-12-15 00:00:00.000Z" (espaço, não "T").
 * split('T') não recorta e o input type="date" fica vazio — por isso as datas da
 * solicitação e da previsão de entrega "não ficavam gravadas" no modal.
 */
export function compraDateToInput(value?: string | null): string {
  if (!value) return ''
  const raw = String(value).trim()
  if (!raw) return ''
  const isoLike = raw.includes('T') ? raw : raw.replace(' ', 'T')
  const date = new Date(isoLike)
  if (isNaN(date.getTime())) return raw.slice(0, 10)
  return date.toISOString().slice(0, 10)
}

export interface CompraFilterOptions {
  search?: string
  status?: string
  unidade?: string
  prioridade?: string
  fornecedor?: string
  data_inicio?: string
  data_fim?: string
}

/**
 * Busca listagem de compras
 */
export async function getCompras(options: CompraFilterOptions = {}): Promise<CompraRecord[]> {
  try {
    const filters: string[] = []

    if (options.status && options.status !== 'TODOS') {
      filters.push(`status = '${options.status}'`)
    }
    if (options.unidade && options.unidade !== 'TODOS') {
      filters.push(`unidade_destino = '${options.unidade}'`)
    }
    if (options.prioridade && options.prioridade !== 'TODOS') {
      filters.push(`prioridade = '${options.prioridade}'`)
    }
    if (options.fornecedor && options.fornecedor !== 'TODOS') {
      filters.push(`fornecedor = '${options.fornecedor}'`)
    }
    if (options.data_inicio) {
      filters.push(`data_solicitacao >= '${options.data_inicio}'`)
    }
    if (options.data_fim) {
      filters.push(`data_solicitacao <= '${options.data_fim}'`)
    }
    if (options.search && options.search.trim()) {
      const q = options.search.trim().replace(/['"]/g, '')
      filters.push(
        `(codigo_sequencial ~ '${q}' || solicitante_nome ~ '${q}' || fornecedor_nome ~ '${q}' || setor_destino ~ '${q}' || numero_nf ~ '${q}' || observacoes ~ '${q}')`,
      )
    }

    const filterStr = filters.join(' && ')

    const records = await pb.collection('compras').getFullList<CompraRecord>({
      filter: filterStr || undefined,
      sort: '-created',
      expand: 'fornecedor,patrimonio_asset,maintenance_record',
    })

    return records
  } catch (error) {
    console.error('Erro ao buscar compras:', error)
    return []
  }
}

/**
 * Busca compra por ID
 */
export async function getCompraById(id: string): Promise<CompraRecord | null> {
  try {
    return await pb.collection('compras').getOne<CompraRecord>(id, {
      expand: 'fornecedor,patrimonio_asset,maintenance_record',
    })
  } catch (error) {
    console.error('Erro ao buscar compra por id:', error)
    return null
  }
}

/**
 * Gera código sequencial automático CMP-XXXX
 */
export async function generateCompraCodigo(): Promise<string> {
  try {
    const total = await pb.collection('compras').getList(1, 1, {
      sort: '-created',
    })
    const nextNumber = (total.totalItems || 0) + 1
    return `CMP-${String(nextNumber).padStart(4, '0')}`
  } catch (_) {
    return `CMP-${Date.now().toString().slice(-4)}`
  }
}

/**
 * Cria nova compra / solicitação
 */
export async function createCompra(
  data: Partial<CompraRecord>,
  files?: File[],
): Promise<CompraRecord> {
  const payload: Record<string, any> = { ...data }

  if (!payload.codigo_sequencial) {
    payload.codigo_sequencial = await generateCompraCodigo()
  }

  // Recalcula valor total a partir dos itens se não vier preenchido
  if (Array.isArray(payload.itens) && payload.itens.length > 0) {
    const totalItens = payload.itens.reduce(
      (acc: number, it: CompraItem) => acc + (Number(it.valor_total) || 0),
      0,
    )
    if (!payload.valor_total || payload.valor_total === 0) {
      payload.valor_total = totalItens
    }
  }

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
    return await pb.collection('compras').create<CompraRecord>(formData, {
      expand: 'fornecedor,patrimonio_asset,maintenance_record',
    })
  }

  return await pb.collection('compras').create<CompraRecord>(payload, {
    expand: 'fornecedor,patrimonio_asset,maintenance_record',
  })
}

/**
 * Atualiza registro de compra existente
 */
export async function updateCompra(
  id: string,
  data: Partial<CompraRecord>,
  files?: File[],
): Promise<CompraRecord> {
  const payload: Record<string, any> = { ...data }

  // Recalcula valor total
  if (Array.isArray(payload.itens)) {
    const totalItens = payload.itens.reduce(
      (acc: number, it: CompraItem) => acc + (Number(it.valor_total) || 0),
      0,
    )
    payload.valor_total = totalItens
  }

  let updatedRecord: CompraRecord

  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(payload).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'expand') {
        if (key === 'anexos' && Array.isArray(val)) {
          // Preserva anexos existentes
          val.forEach((item) => formData.append('anexos', item))
        } else if (typeof val === 'object') {
          formData.append(key, JSON.stringify(val))
        } else {
          formData.append(key, String(val))
        }
      }
    })
    files.forEach((f) => formData.append('anexos', f))
    updatedRecord = await pb.collection('compras').update<CompraRecord>(id, formData, {
      expand: 'fornecedor,patrimonio_asset,maintenance_record',
    })
  } else {
    updatedRecord = await pb.collection('compras').update<CompraRecord>(id, payload, {
      expand: 'fornecedor,patrimonio_asset,maintenance_record',
    })
  }

  return updatedRecord
}

/**
 * Aprova compra (apenas Matriz / Administrador)
 */
export async function approveCompra(
  id: string,
  aprovadorNome: string,
  motivo?: string,
): Promise<CompraRecord> {
  const today = new Date().toISOString().split('T')[0]
  return await pb.collection('compras').update<CompraRecord>(
    id,
    {
      status: 'APROVADA',
      aprovado_por_nome: aprovadorNome,
      data_aprovacao: today,
      motivo_decisao: motivo || 'SOLICITAÇÃO APROVADA PELA MATRIZ',
    },
    { expand: 'fornecedor,patrimonio_asset,maintenance_record' },
  )
}

/**
 * Cancela compra (apenas Matriz / Administrador)
 */
export async function cancelCompra(
  id: string,
  responsavelNome: string,
  motivo: string,
): Promise<CompraRecord> {
  return await pb.collection('compras').update<CompraRecord>(
    id,
    {
      status: 'CANCELADA',
      aprovado_por_nome: responsavelNome,
      motivo_decisao: motivo,
    },
    { expand: 'fornecedor,patrimonio_asset,maintenance_record' },
  )
}

/**
 * Marca compra como RECEBIDA e automatiza comunicação com setores de destino (Patrimônio e Manutenção)
 */
export async function receiveCompra(
  id: string,
  params: {
    recebidoPorNome: string
    numeroNF?: string
    vincularPatrimonio?: boolean
    patrimonioId?: string
    criarNovoAtivo?: boolean
    novoAtivoNome?: string
    novoAtivoTipo?:
      | 'CARRO'
      | 'MAQUINA OPERACIONAL'
      | 'IMÓVEL'
      | 'IMPRESSORA'
      | 'COMPUTADOR'
      | 'FERRAMENTAS'
      | 'OUTROS'
    manutencaoId?: string
  },
): Promise<CompraRecord> {
  const today = new Date().toISOString().split('T')[0]
  const record = await getCompraById(id)
  if (!record) {
    throw new Error('Compra não encontrada')
  }

  const payload: Partial<CompraRecord> = {
    status: 'RECEBIDA',
    data_recebimento: today,
  }

  if (params.numeroNF) {
    payload.numero_nf = params.numeroNF
  }

  // 1. Comunicação com PATRIMÔNIO
  let linkedAssetId = params.patrimonioId || record.patrimonio_asset

  // Se o usuário optou por criar um novo ativo automaticamente ao receber
  if (params.criarNovoAtivo && params.novoAtivoNome) {
    try {
      const novoAtivo = await pb.collection('patrimonio_assets').create<PatrimonioAsset>({
        nome: params.novoAtivoNome.toUpperCase(),
        tipo: params.novoAtivoTipo || 'MAQUINA OPERACIONAL',
        status: 'ATIVO',
        localizacao: record.unidade_destino,
        valor_compra: record.valor_total || 0,
        numero_nf: params.numeroNF || record.numero_nf || '',
        data_aquisicao: today,
        descricao: `AQUISICÃO GERADA AUTOMATICAMENTE A PARTIR DA COMPRA ${record.codigo_sequencial || record.id}`,
      })
      linkedAssetId = novoAtivo.id
      payload.patrimonio_asset = novoAtivo.id
      payload.patrimonio_asset_nome = novoAtivo.nome
    } catch (e) {
      console.warn('Aviso: erro ao criar ativo automaticamente no patrimônio:', e)
    }
  } else if (linkedAssetId) {
    // Atualiza ativo existente com os dados da compra e NF
    try {
      await pb.collection('patrimonio_assets').update(linkedAssetId, {
        data_aquisicao: today,
        ...(params.numeroNF ? { numero_nf: params.numeroNF } : {}),
        ...(record.valor_total ? { valor_compra: record.valor_total } : {}),
      })
      payload.patrimonio_asset = linkedAssetId
    } catch (e) {
      console.warn('Aviso ao sincronizar ativo existente no patrimônio:', e)
    }
  }

  // 2. Comunicação com CONTROLE DE MANUTENÇÃO
  const linkedMaintenanceId = params.manutencaoId || record.maintenance_record
  if (linkedMaintenanceId) {
    try {
      const maint = await pb
        .collection('maintenance_records')
        .getOne<MaintenanceRecord>(linkedMaintenanceId)
      // Se houver peças aplicadas na manutenção, podemos acrescentar os itens recebidos da compra
      const existingPecas = Array.isArray(maint.pecas_aplicadas) ? [...maint.pecas_aplicadas] : []
      if (Array.isArray(record.itens)) {
        record.itens.forEach((it) => {
          existingPecas.push({
            id: it.id || `peca_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            descricao: `[COMPRA ${record.codigo_sequencial || ''}] ${it.descricao}`,
            quantidade: it.quantidade,
            valor_unitario: it.valor_unitario,
            valor_total: it.valor_total,
          })
        })
      }

      const totalPecas = existingPecas.reduce((acc, p) => acc + (Number(p.valor_total) || 0), 0)

      await pb.collection('maintenance_records').update(linkedMaintenanceId, {
        pecas_aplicadas: existingPecas,
        custo_final: totalPecas,
        observacoes:
          (maint.observacoes || '') +
          `\nPeças recebidas via Compra ${record.codigo_sequencial || ''}.`,
      })
      payload.maintenance_record = linkedMaintenanceId
    } catch (e) {
      console.warn('Aviso: erro ao vincular itens à manutenção:', e)
    }
  }

  return await updateCompra(id, payload)
}

/**
 * Exclui compra
 */
export async function deleteCompra(id: string): Promise<boolean> {
  try {
    await pb.collection('compras').delete(id)
    return true
  } catch (error) {
    console.error('Erro ao excluir compra:', error)
    throw error
  }
}

/**
 * URL do anexo da compra
 */
export function getCompraFileUrl(record: CompraRecord, filename: string): string {
  return pb.files.getURL(record, filename)
}
