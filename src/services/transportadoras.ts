import pb from '@/lib/pocketbase/client'

export interface TransportadoraModel {
  id: string
  nome: string
  placa?: string
  cpf?: string
  cnpj?: string
  cep?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cidade?: string
  estado?: string
  numero_coleta?: string
  data_pedido_coleta?: string
  nome_atendente?: string
  telefone?: string
  email?: string
  observacoes?: string
  ativo?: boolean
  created: string
  updated: string
}

export interface TransportadoraInput {
  nome?: string
  placa?: string
  cpf?: string
  cnpj?: string
  cep?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cidade?: string
  estado?: string
  numero_coleta?: string
  data_pedido_coleta?: string
  nome_atendente?: string
  telefone?: string
  email?: string
  observacoes?: string
  ativo?: boolean
}

export async function getTransportadoras(
  search = '',
  onlyActive = false,
): Promise<TransportadoraModel[]> {
  try {
    const filters: string[] = []
    if (onlyActive) {
      filters.push('ativo = true')
    }
    if (search.trim()) {
      const q = search.trim().replace(/['"\\]/g, '')
      filters.push(
        `(nome ~ '${q}' || placa ~ '${q}' || cpf ~ '${q}' || cnpj ~ '${q}' || nome_atendente ~ '${q}' || numero_coleta ~ '${q}')`,
      )
    }

    const filterStr = filters.join(' && ')
    const list = await pb.collection('transportadoras').getFullList<TransportadoraModel>({
      filter: filterStr || undefined,
      sort: 'nome',
    })
    return list
  } catch (err) {
    console.error('Erro ao buscar transportadoras:', err)
    return []
  }
}

export async function getTransportadoraById(id: string): Promise<TransportadoraModel | null> {
  try {
    const record = await pb.collection('transportadoras').getOne<TransportadoraModel>(id)
    return record
  } catch (err) {
    console.error(`Erro ao buscar transportadora ${id}:`, err)
    return null
  }
}

export async function createTransportadora(
  data: TransportadoraInput,
): Promise<TransportadoraModel> {
  const payload: Partial<TransportadoraModel> = {
    nome: (data.nome || '').trim().toUpperCase(),
    placa: (data.placa || '').trim().toUpperCase(),
    cpf: (data.cpf || '').trim(),
    cnpj: (data.cnpj || '').trim(),
    cep: (data.cep || '').trim(),
    logradouro: (data.logradouro || '').trim().toUpperCase(),
    numero: (data.numero || '').trim().toUpperCase(),
    bairro: (data.bairro || '').trim().toUpperCase(),
    cidade: (data.cidade || '').trim().toUpperCase(),
    estado: (data.estado || '').trim().toUpperCase(),
    numero_coleta: (data.numero_coleta || '').trim().toUpperCase(),
    data_pedido_coleta: (data.data_pedido_coleta || '').trim(),
    nome_atendente: (data.nome_atendente || '').trim().toUpperCase(),
    telefone: data.telefone?.trim() || '',
    email: data.email?.trim() || '',
    observacoes: data.observacoes?.trim() || '',
    ativo: data.ativo !== undefined ? data.ativo : true,
  }
  return await pb.collection('transportadoras').create<TransportadoraModel>(payload)
}

export async function updateTransportadora(
  id: string,
  data: Partial<TransportadoraInput>,
): Promise<TransportadoraModel> {
  const payload: Partial<TransportadoraModel> = {}
  if (data.nome !== undefined) payload.nome = data.nome.trim().toUpperCase()
  if (data.placa !== undefined) payload.placa = data.placa.trim().toUpperCase()
  if (data.cpf !== undefined) payload.cpf = data.cpf.trim()
  if (data.cnpj !== undefined) payload.cnpj = data.cnpj.trim()
  if (data.cep !== undefined) payload.cep = data.cep.trim()
  if (data.logradouro !== undefined) payload.logradouro = data.logradouro.trim().toUpperCase()
  if (data.numero !== undefined) payload.numero = data.numero.trim().toUpperCase()
  if (data.bairro !== undefined) payload.bairro = data.bairro.trim().toUpperCase()
  if (data.cidade !== undefined) payload.cidade = data.cidade.trim().toUpperCase()
  if (data.estado !== undefined) payload.estado = data.estado.trim().toUpperCase()
  if (data.numero_coleta !== undefined)
    payload.numero_coleta = data.numero_coleta.trim().toUpperCase()
  if (data.data_pedido_coleta !== undefined)
    payload.data_pedido_coleta = data.data_pedido_coleta.trim()
  if (data.nome_atendente !== undefined)
    payload.nome_atendente = data.nome_atendente.trim().toUpperCase()
  if (data.telefone !== undefined) payload.telefone = data.telefone.trim()
  if (data.email !== undefined) payload.email = data.email.trim()
  if (data.observacoes !== undefined) payload.observacoes = data.observacoes.trim()
  if (data.ativo !== undefined) payload.ativo = data.ativo

  return await pb.collection('transportadoras').update<TransportadoraModel>(id, payload)
}

export async function deleteTransportadora(id: string): Promise<boolean> {
  try {
    await pb.collection('transportadoras').delete(id)
    return true
  } catch (err) {
    console.error(`Erro ao excluir transportadora ${id}:`, err)
    throw err
  }
}
