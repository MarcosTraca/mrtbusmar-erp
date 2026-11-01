import pb from '@/lib/pocketbase/client'

export type PatrimonioTipo =
  | 'CARRO'
  | 'MAQUINA OPERACIONAL'
  | 'IMÓVEL'
  | 'IMPRESSORA'
  | 'COMPUTADOR'
  | 'FERRAMENTAS'
  | 'OUTROS'
export type PatrimonioStatus = 'ATIVO' | 'INATIVO' | 'VENDIDO' | 'MANUTENÇÃO'
export type PatrimonioLocalizacao = 'MATRIZ' | 'FILIAL'
export type PatrimonioOrigemCompra = 'NACIONAL' | 'IMPORTADO'

export interface PatrimonioAsset {
  id: string
  nome: string
  tipo: PatrimonioTipo
  status: PatrimonioStatus
  localizacao: PatrimonioLocalizacao
  numero_serie?: string
  descricao?: string

  // Específico carro
  placa?: string
  chassi?: string
  carro_modelo?: string
  carro_ano?: string

  // Específico máquina
  maquina_ano_fabricacao?: string
  maquina_modelo?: string
  maquina_fabricante?: string
  maquina_peso?: string

  // Compra e documentos
  origem_compra?: PatrimonioOrigemCompra
  valor_compra?: number
  numero_nf?: string
  nome_fabricante?: string
  nome_importador?: string
  data_aquisicao?: string

  // Anexos
  anexos?: string[]

  // Auditoria
  criado_por?: string
  criado_por_nome?: string
  created?: string
  updated?: string
}

export interface PatrimonioFilterOptions {
  search?: string
  tipo?: string
  status?: string
  localizacao?: string
}

export async function getPatrimonioAssets(
  options: PatrimonioFilterOptions = {},
): Promise<PatrimonioAsset[]> {
  try {
    const filters: string[] = []

    if (options.tipo && options.tipo !== 'TODOS') {
      filters.push(`tipo = '${options.tipo}'`)
    }
    if (options.status && options.status !== 'TODOS') {
      filters.push(`status = '${options.status}'`)
    }
    if (options.localizacao && options.localizacao !== 'TODOS') {
      filters.push(`localizacao = '${options.localizacao}'`)
    }
    if (options.search && options.search.trim()) {
      const q = options.search.trim().replace(/['"]/g, '')
      filters.push(
        `(nome ~ '${q}' || placa ~ '${q}' || carro_modelo ~ '${q}' || maquina_modelo ~ '${q}' || numero_serie ~ '${q}' || numero_nf ~ '${q}' || nome_fabricante ~ '${q}')`,
      )
    }

    const filterStr = filters.join(' && ')

    const records = await pb.collection('patrimonio_assets').getFullList<PatrimonioAsset>({
      filter: filterStr || undefined,
      sort: '-created',
    })

    return records
  } catch (error) {
    console.error('Erro ao buscar ativos de patrimônio:', error)
    return []
  }
}

export async function getPatrimonioAssetById(id: string): Promise<PatrimonioAsset | null> {
  try {
    return await pb.collection('patrimonio_assets').getOne<PatrimonioAsset>(id)
  } catch (error) {
    console.error('Erro ao carregar ativo de patrimônio:', error)
    return null
  }
}

export async function createPatrimonioAsset(
  data: Partial<PatrimonioAsset>,
  files?: File[],
): Promise<PatrimonioAsset> {
  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(data).forEach(([key, val]) => {
      if (val !== undefined && val !== null && key !== 'anexos') {
        formData.append(key, String(val))
      }
    })
    files.forEach((f) => formData.append('anexos', f))
    return await pb.collection('patrimonio_assets').create<PatrimonioAsset>(formData)
  }

  return await pb.collection('patrimonio_assets').create<PatrimonioAsset>(data)
}

export async function updatePatrimonioAsset(
  id: string,
  data: Partial<PatrimonioAsset>,
  files?: File[],
): Promise<PatrimonioAsset> {
  if (files && files.length > 0) {
    const formData = new FormData()
    Object.entries(data).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        if (key === 'anexos' && Array.isArray(val)) {
          // Mantém arquivos existentes
          val.forEach((item) => formData.append('anexos', item))
        } else {
          formData.append(key, String(val))
        }
      }
    })
    files.forEach((f) => formData.append('anexos', f))
    return await pb.collection('patrimonio_assets').update<PatrimonioAsset>(id, formData)
  }

  return await pb.collection('patrimonio_assets').update<PatrimonioAsset>(id, data)
}

export async function deletePatrimonioAsset(id: string): Promise<boolean> {
  try {
    await pb.collection('patrimonio_assets').delete(id)
    return true
  } catch (error) {
    console.error('Erro ao excluir ativo de patrimônio:', error)
    throw error
  }
}

export function getPatrimonioFileUrl(asset: PatrimonioAsset, filename: string): string {
  return pb.files.getURL(asset, filename)
}
