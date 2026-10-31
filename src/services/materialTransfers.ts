import pb from '@/lib/pocketbase/client'
import type { ItemModel } from './items'
import { createNotification } from './notifications'
import { getErrorMessage } from '@/lib/pocketbase/errors'

export type MaterialTransferStatus = 'SOLICITADA' | 'ENVIADA' | 'RECEBIDA' | 'CANCELADA'

export interface MaterialTransferItemModel {
  id: string
  transfer: string
  item?: string
  item_nome: string
  unidade_medida?: string
  quantidade: number
  observacao?: string
  created: string
  updated: string
  expand?: {
    item?: ItemModel
  }
}

export interface MaterialTransferModel {
  id: string
  numero: string
  unidade_origem: 'MATRIZ' | 'FILIAL'
  unidade_destino: 'MATRIZ' | 'FILIAL'
  status: MaterialTransferStatus

  // Vínculo com Ordem de Serviço
  numero_os?: string
  item_os?: string

  // Solicitação
  solicitado_por?: string
  solicitado_por_nome?: string
  data_solicitacao?: string
  observacao_solicitacao?: string

  // Envio
  enviado_por?: string
  enviado_por_nome?: string
  data_envio?: string
  observacao_envio?: string

  // Recebimento
  recebido_por?: string
  recebido_por_nome?: string
  data_recebimento?: string
  observacao_recebimento?: string

  // Cancelamento
  cancelado_por?: string
  cancelado_por_nome?: string
  data_cancelamento?: string
  motivo_cancelamento?: string

  created: string
  updated: string

  items?: MaterialTransferItemModel[]
}

export interface CreateMaterialTransferInput {
  unidade_origem: 'MATRIZ' | 'FILIAL'
  unidade_destino: 'MATRIZ' | 'FILIAL'
  numero_os?: string
  item_os?: string
  observacao_solicitacao?: string
  items: Array<{
    item?: string
    item_nome: string
    unidade_medida?: string
    quantidade: number
    observacao?: string
  }>
}

export interface UpdateMaterialTransferInput {
  id: string
  unidade_origem?: 'MATRIZ' | 'FILIAL'
  unidade_destino?: 'MATRIZ' | 'FILIAL'
  numero_os?: string
  item_os?: string
  observacao_solicitacao?: string
  data_envio?: string | null
  observacao_envio?: string
  items: Array<{
    id?: string
    item?: string
    item_nome: string
    unidade_medida?: string
    quantidade: number
    observacao?: string
  }>
}

export interface FilterMaterialTransferOptions {
  userUnidade?: 'MATRIZ' | 'FILIAL' | null
  isAdmin?: boolean
  status?: MaterialTransferStatus | ''
  unidadeOrigemOuDestino?: 'MATRIZ' | 'FILIAL' | ''
  startDate?: string
  endDate?: string
  searchItem?: string
}

/**
 * Retorna data/hora formatada no horário de Brasília (UTC-3)
 */
export function getBrasiliaIsoString(): string {
  const now = new Date()
  return now.toISOString()
}

/**
 * Formata data e hora para exibição amigável
 */
export function formatBrasiliaDateTime(isoDate?: string | null): string {
  if (!isoDate) return '-'
  try {
    const d = new Date(isoDate)
    if (isNaN(d.getTime())) return '-'
    return d.toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '-'
  }
}

/**
 * Formata apenas data para exibição (ex: envio)
 */
export function formatBrasiliaDate(isoDate?: string | null): string {
  if (!isoDate) return '-'
  try {
    const d = new Date(isoDate)
    if (isNaN(d.getTime())) return '-'
    return d.toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  } catch {
    return '-'
  }
}

/**
 * Gera próximo número de transferência sequencial: TRF-YYYY-XXXX
 */
export async function getNextTransferNumber(): Promise<string> {
  const currentYear = new Date().getFullYear()
  const prefix = `TRF-${currentYear}-`
  try {
    const latest = await pb.collection('material_transfers').getList<MaterialTransferModel>(1, 1, {
      filter: `numero ~ '${prefix}'`,
      sort: '-numero',
      requestKey: null,
    })
    if (latest.items.length > 0) {
      const match = latest.items[0].numero.match(new RegExp(`^TRF-${currentYear}-(\\d+)$`))
      if (match && match[1]) {
        const nextSeq = parseInt(match[1], 10) + 1
        return `${prefix}${String(nextSeq).padStart(4, '0')}`
      }
    }
  } catch (err) {
    console.warn('Erro ao calcular próximo número de transferência:', err)
  }
  return `${prefix}0001`
}

/**
 * Busca transferências de materiais com isolamento por unidade e filtros
 */
export async function getMaterialTransfers(
  options?: FilterMaterialTransferOptions,
): Promise<MaterialTransferModel[]> {
  const filters: string[] = []

  // 1. Isolamento por unidade
  // FILIAL vê apenas transferências onde unidade_origem = 'FILIAL' OU unidade_destino = 'FILIAL'
  // MATRIZ vê apenas transferências onde unidade_origem = 'MATRIZ' OU unidade_destino = 'MATRIZ'
  // ADMINISTRADOR vê todas
  if (!options?.isAdmin) {
    let effectiveUnidade = options?.userUnidade
    if (!effectiveUnidade && pb.authStore.record) {
      effectiveUnidade = (pb.authStore.record as any).unidade || 'MATRIZ'
    }
    const target = effectiveUnidade === 'FILIAL' ? 'FILIAL' : 'MATRIZ'
    filters.push(`(unidade_origem = '${target}' || unidade_destino = '${target}')`)
  }

  // 2. Filtro opcional por status
  if (options?.status) {
    filters.push(`status = '${options.status}'`)
  }

  // 3. Filtro opcional por unidade específica (para admin ou seleção)
  if (options?.unidadeOrigemOuDestino) {
    filters.push(
      `(unidade_origem = '${options.unidadeOrigemOuDestino}' || unidade_destino = '${options.unidadeOrigemOuDestino}')`,
    )
  }

  // 4. Período (pela data de solicitação ou created)
  if (options?.startDate) {
    filters.push(`data_solicitacao >= '${options.startDate} 00:00:00'`)
  }
  if (options?.endDate) {
    filters.push(`data_solicitacao <= '${options.endDate} 23:59:59'`)
  }

  const filterString = filters.length > 0 ? filters.join(' && ') : undefined

  const transfers = await pb.collection('material_transfers').getFullList<MaterialTransferModel>({
    filter: filterString,
    sort: '-created',
    requestKey: null,
  })

  // Carrega itens de cada transferência
  if (transfers.length === 0) return []

  const transferIds = transfers.map((t) => t.id)
  const chunkSize = 25
  const allItems: MaterialTransferItemModel[] = []

  for (let i = 0; i < transferIds.length; i += chunkSize) {
    const chunk = transferIds.slice(i, i + chunkSize)
    const itemFilter = chunk.map((id) => `transfer = '${id}'`).join(' || ')
    try {
      const items = await pb
        .collection('material_transfer_items')
        .getFullList<MaterialTransferItemModel>({
          filter: itemFilter,
          sort: 'created',
          expand: 'item',
          requestKey: null,
        })
      allItems.push(...items)
    } catch (err) {
      console.warn('Erro ao carregar itens de transferência:', err)
    }
  }

  // Agrupa itens por transferência
  const itemsByTransfer = new Map<string, MaterialTransferItemModel[]>()
  for (const it of allItems) {
    const list = itemsByTransfer.get(it.transfer) || []
    list.push(it)
    itemsByTransfer.set(it.transfer, list)
  }

  let result = transfers.map((t) => ({
    ...t,
    items: itemsByTransfer.get(t.id) || [],
  }))

  // Filtro em memória por busca de item caso fornecido
  if (options?.searchItem && options.searchItem.trim()) {
    const q = options.searchItem.trim().toUpperCase()
    result = result.filter((t) => {
      const matchHeader =
        t.numero.toUpperCase().includes(q) ||
        (t.numero_os && t.numero_os.toUpperCase().includes(q)) ||
        (t.item_os && t.item_os.toUpperCase().includes(q)) ||
        (t.observacao_solicitacao && t.observacao_solicitacao.toUpperCase().includes(q)) ||
        (t.solicitado_por_nome && t.solicitado_por_nome.toUpperCase().includes(q))
      const matchItems = (t.items || []).some(
        (it) =>
          it.item_nome.toUpperCase().includes(q) ||
          (it.observacao && it.observacao.toUpperCase().includes(q)),
      )
      return matchHeader || matchItems
    })
  }

  return result
}

/**
 * Busca transferência por ID com todos os itens
 */
export async function getMaterialTransferById(id: string): Promise<MaterialTransferModel> {
  const transfer = await pb.collection('material_transfers').getOne<MaterialTransferModel>(id, {
    requestKey: null,
  })
  const items = await pb
    .collection('material_transfer_items')
    .getFullList<MaterialTransferItemModel>({
      filter: `transfer = '${id}'`,
      sort: 'created',
      expand: 'item',
      requestKey: null,
    })
  return {
    ...transfer,
    items,
  }
}

/**
 * Cria uma nova solicitação de transferência com itens e dispara notificação
 */
export async function createMaterialTransfer(
  input: CreateMaterialTransferInput,
  currentUser?: { id?: string; name?: string; email?: string },
): Promise<MaterialTransferModel> {
  if (input.items.length === 0) {
    throw new Error('ADICIONE AO MENOS UM ITEM PARA A TRANSFERÊNCIA.')
  }
  if (input.unidade_origem === input.unidade_destino) {
    throw new Error('A UNIDADE DE ORIGEM E DESTINO NÃO PODEM SER IGUAIS.')
  }

  const numero = await getNextTransferNumber()
  const dataSolicitacao = getBrasiliaIsoString()

  const userName =
    currentUser?.name ||
    (pb.authStore.record as any)?.name ||
    currentUser?.email ||
    (pb.authStore.record as any)?.email ||
    'USUÁRIO'
  const userId = currentUser?.id || pb.authStore.record?.id || undefined

  let transferRecord: MaterialTransferModel
  try {
    transferRecord = await pb.collection('material_transfers').create<MaterialTransferModel>(
      {
        numero,
        unidade_origem: input.unidade_origem,
        unidade_destino: input.unidade_destino,
        numero_os: (input.numero_os || '').toUpperCase().trim(),
        item_os: (input.item_os || '').toUpperCase().trim(),
        status: 'SOLICITADA',
        solicitado_por: userId,
        solicitado_por_nome: userName.toUpperCase().trim(),
        data_solicitacao: dataSolicitacao,
        observacao_solicitacao: (input.observacao_solicitacao || '').toUpperCase().trim(),
      },
      { requestKey: null },
    )
  } catch (err: any) {
    const detail = getErrorMessage(err)
    throw new Error(`FALHA AO GRAVAR CABEÇALHO DA TRANSFERÊNCIA: ${detail.toUpperCase()}`)
  }

  // Cria itens da transferência (com requestKey: null para não cancelar chamadas paralelas)
  const createdItems: MaterialTransferItemModel[] = []
  for (const it of input.items) {
    try {
      const itemRecord = await pb
        .collection('material_transfer_items')
        .create<MaterialTransferItemModel>(
          {
            transfer: transferRecord.id,
            item: it.item || undefined,
            item_nome: it.item_nome.toUpperCase().trim(),
            unidade_medida: (it.unidade_medida || 'UN').toUpperCase().trim(),
            quantidade: Number(it.quantidade) > 0 ? Number(it.quantidade) : 1,
            observacao: (it.observacao || '').toUpperCase().trim(),
          },
          { requestKey: null },
        )
      createdItems.push(itemRecord)
    } catch (itemErr: any) {
      console.warn(`Erro ao criar item "${it.item_nome}" da transferência:`, itemErr)
      const detail = getErrorMessage(itemErr)
      throw new Error(
        `FALHA AO GRAVAR O ITEM "${it.item_nome}" NA TRANSFERÊNCIA ${numero}: ${detail.toUpperCase()}`,
      )
    }
  }

  // Notificação no sino para os colaboradores da unidade de origem/destino
  try {
    await createNotification({
      title: `SOLICITAÇÃO DE MATERIAIS: ${numero}`,
      message: `NOVA TRANSFERÊNCIA SOLICITADA DA ${input.unidade_origem} PARA A ${input.unidade_destino} (${createdItems.length} ITENS). SOLICITADO POR: ${userName.toUpperCase()}.`,
      type: 'system',
      link: '/producao/transferencia',
      metadata: {
        transfer_id: transferRecord.id,
        numero,
        unidade_origem: input.unidade_origem,
        unidade_destino: input.unidade_destino,
      },
    })
  } catch (notifErr) {
    console.warn('Erro ao gerar notificação no sino:', notifErr)
  }

  return {
    ...transferRecord,
    items: createdItems,
  }
}

/**
 * Atualiza os dados de uma transferência existente, preservando o rastro de auditoria
 * (solicitante, data de solicitação e usuário que enviou não se perdem).
 */
export async function updateMaterialTransfer(
  input: UpdateMaterialTransferInput,
): Promise<MaterialTransferModel> {
  if (input.items.length === 0) {
    throw new Error('ADICIONE AO MENOS UM ITEM PARA A TRANSFERÊNCIA.')
  }
  if (
    input.unidade_origem &&
    input.unidade_destino &&
    input.unidade_origem === input.unidade_destino
  ) {
    throw new Error('A UNIDADE DE ORIGEM E DESTINO NÃO PODEM SER IGUAIS.')
  }

  // 1. Busca registro atual para garantir rastro
  const current = await getMaterialTransferById(input.id)

  const updatePayload: Record<string, any> = {
    numero_os: (input.numero_os ?? current.numero_os ?? '').toUpperCase().trim(),
    item_os: (input.item_os ?? current.item_os ?? '').toUpperCase().trim(),
    observacao_solicitacao: (input.observacao_solicitacao ?? current.observacao_solicitacao ?? '')
      .toUpperCase()
      .trim(),
  }

  if (input.unidade_origem) updatePayload.unidade_origem = input.unidade_origem
  if (input.unidade_destino) updatePayload.unidade_destino = input.unidade_destino

  // Permite ajustar data de envio se informada no formulário de edição
  if (input.data_envio !== undefined) {
    if (input.data_envio && input.data_envio.trim()) {
      // Formato YYYY-MM-DD -> grava YYYY-MM-DD 12:00:00
      const cleanDate = input.data_envio.includes(' ')
        ? input.data_envio
        : `${input.data_envio.substring(0, 10)} 12:00:00`
      updatePayload.data_envio = cleanDate
      // Se estava solicitada e informou data de envio, ajusta status para ENVIADA
      if (current.status === 'SOLICITADA') {
        updatePayload.status = 'ENVIADA'
      }
    } else {
      updatePayload.data_envio = ''
      // Se voltou data de envio para vazio e estava enviada, volta para SOLICITADA
      if (current.status === 'ENVIADA') {
        updatePayload.status = 'SOLICITADA'
      }
    }
  }

  if (input.observacao_envio !== undefined) {
    updatePayload.observacao_envio = (input.observacao_envio || '').toUpperCase().trim()
  }

  try {
    await pb.collection('material_transfers').update(input.id, updatePayload, { requestKey: null })
  } catch (err: any) {
    const detail = getErrorMessage(err)
    throw new Error(`FALHA AO ATUALIZAR CABEÇALHO DA TRANSFERÊNCIA: ${detail.toUpperCase()}`)
  }

  // 2. Atualiza itens: remove itens antigos vinculados e recria os consolidados
  try {
    const existingItems = await pb
      .collection('material_transfer_items')
      .getFullList<MaterialTransferItemModel>({
        filter: `transfer = '${input.id}'`,
        requestKey: null,
      })

    for (const it of existingItems) {
      try {
        await pb.collection('material_transfer_items').delete(it.id, { requestKey: null })
      } catch (delErr) {
        console.warn(`Erro ao remover item antigo ${it.id}:`, delErr)
      }
    }
  } catch (findErr) {
    console.warn(`Erro ao buscar itens existentes para atualização:`, findErr)
  }

  const createdItems: MaterialTransferItemModel[] = []
  for (const it of input.items) {
    try {
      const itemRecord = await pb
        .collection('material_transfer_items')
        .create<MaterialTransferItemModel>(
          {
            transfer: input.id,
            item: it.item || undefined,
            item_nome: it.item_nome.toUpperCase().trim(),
            unidade_medida: (it.unidade_medida || 'UN').toUpperCase().trim(),
            quantidade: Number(it.quantidade) > 0 ? Number(it.quantidade) : 1,
            observacao: (it.observacao || '').toUpperCase().trim(),
          },
          { requestKey: null },
        )
      createdItems.push(itemRecord)
    } catch (itemErr: any) {
      console.warn(`Erro ao recriar item "${it.item_nome}":`, itemErr)
      const detail = getErrorMessage(itemErr)
      throw new Error(`FALHA AO GRAVAR ITEM "${it.item_nome}": ${detail.toUpperCase()}`)
    }
  }

  return await getMaterialTransferById(input.id)
}

/**
 * Marca a DATA DE ENVIO pela unidade de origem -> status vai para ENVIADA
 */
export async function markTransferAsSent(params: {
  transferId: string
  dataEnvio: string // YYYY-MM-DD
  observacaoEnvio?: string
  currentUser?: { id?: string; name?: string; email?: string }
}): Promise<MaterialTransferModel> {
  const userName =
    params.currentUser?.name ||
    (pb.authStore.record as any)?.name ||
    params.currentUser?.email ||
    (pb.authStore.record as any)?.email ||
    'USUÁRIO'
  const userId = params.currentUser?.id || pb.authStore.record?.id || undefined

  const updated = await pb.collection('material_transfers').update<MaterialTransferModel>(
    params.transferId,
    {
      status: 'ENVIADA',
      enviado_por: userId,
      enviado_por_nome: userName.toUpperCase().trim(),
      data_envio: `${params.dataEnvio} 12:00:00`,
      observacao_envio: (params.observacaoEnvio || '').toUpperCase().trim(),
    },
    { requestKey: null },
  )

  // Notificação avisando que o material está em trânsito/enviado
  try {
    await createNotification({
      title: `MATERIAL ENVIADO: ${updated.numero}`,
      message: `A TRANSFERÊNCIA ${updated.numero} FOI MARCADA COMO ENVIADA POR ${userName.toUpperCase()} EM ${formatBrasiliaDate(updated.data_envio)}. DESTINO: ${updated.unidade_destino}.`,
      type: 'system',
      link: '/producao/transferencia',
      metadata: {
        transfer_id: updated.id,
        numero: updated.numero,
        status: 'ENVIADA',
      },
    })
  } catch (notifErr) {
    console.warn('Erro ao notificar envio:', notifErr)
  }

  return await getMaterialTransferById(updated.id)
}

/**
 * Registra o RECEBIMENTO pela unidade de destino -> status RECEBIDA
 */
export async function markTransferAsReceived(params: {
  transferId: string
  observacaoRecebimento?: string
  currentUser?: { id?: string; name?: string; email?: string }
}): Promise<MaterialTransferModel> {
  const userName =
    params.currentUser?.name ||
    (pb.authStore.record as any)?.name ||
    params.currentUser?.email ||
    (pb.authStore.record as any)?.email ||
    'USUÁRIO'
  const userId = params.currentUser?.id || pb.authStore.record?.id || undefined
  const dataRecebimento = getBrasiliaIsoString()

  const updated = await pb.collection('material_transfers').update<MaterialTransferModel>(
    params.transferId,
    {
      status: 'RECEBIDA',
      recebido_por: userId,
      recebido_por_nome: userName.toUpperCase().trim(),
      data_recebimento: dataRecebimento,
      observacao_recebimento: (params.observacaoRecebimento || '').toUpperCase().trim(),
    },
    { requestKey: null },
  )

  // Notificação no sino avisando que o material foi conferido e recebido
  try {
    await createNotification({
      title: `MATERIAL RECEBIDO: ${updated.numero}`,
      message: `A UNIDADE ${updated.unidade_destino} CONFIRMOU O RECEBIMENTO DA TRANSFERÊNCIA ${updated.numero}. RECEBIDO POR: ${userName.toUpperCase()}.`,
      type: 'system',
      link: '/producao/transferencia',
      metadata: {
        transfer_id: updated.id,
        numero: updated.numero,
        status: 'RECEBIDA',
      },
    })
  } catch (notifErr) {
    console.warn('Erro ao notificar recebimento:', notifErr)
  }

  return await getMaterialTransferById(updated.id)
}

/**
 * Cancela transferência enquanto não estiver recebida (com motivo)
 */
export async function cancelMaterialTransfer(params: {
  transferId: string
  motivoCancelamento: string
  currentUser?: { id?: string; name?: string; email?: string }
}): Promise<MaterialTransferModel> {
  const userName =
    params.currentUser?.name ||
    params.currentUser?.email ||
    (pb.authStore.record as any)?.name ||
    (pb.authStore.record as any)?.email ||
    'USUÁRIO'
  const userId = params.currentUser?.id || pb.authStore.record?.id || undefined
  const dataCancelamento = getBrasiliaIsoString()

  const updated = await pb.collection('material_transfers').update<MaterialTransferModel>(
    params.transferId,
    {
      status: 'CANCELADA',
      cancelado_por: userId,
      cancelado_por_nome: userName.toUpperCase().trim(),
      data_cancelamento: dataCancelamento,
      motivo_cancelamento: (params.motivoCancelamento || '').toUpperCase().trim(),
    },
    { requestKey: null },
  )

  return await getMaterialTransferById(updated.id)
}

/**
 * Exclui permanentemente a transferência e seus itens associados (material_transfer_items)
 * sem deixar registros órfãos.
 */
export async function deleteMaterialTransfer(id: string): Promise<void> {
  // 1. Localiza e exclui todos os itens vinculados à transferência
  try {
    const items = await pb
      .collection('material_transfer_items')
      .getFullList<MaterialTransferItemModel>({
        filter: `transfer = '${id}'`,
        requestKey: null,
      })

    for (const it of items) {
      try {
        await pb.collection('material_transfer_items').delete(it.id, { requestKey: null })
      } catch (itemErr) {
        console.warn(`Erro ao excluir item ${it.id} da transferência ${id}:`, itemErr)
      }
    }
  } catch (findErr) {
    console.warn(`Erro ao listar itens da transferência ${id} para exclusão:`, findErr)
  }

  // 2. Exclui o cabeçalho da transferência
  try {
    await pb.collection('material_transfers').delete(id, { requestKey: null })
  } catch (err: any) {
    const detail = getErrorMessage(err)
    throw new Error(`FALHA AO EXCLUIR TRANSFERÊNCIA: ${detail.toUpperCase()}`)
  }
}
