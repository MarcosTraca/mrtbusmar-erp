import pb from '@/lib/pocketbase/client'
import type { RecordModel } from 'pocketbase'

// TABELA DE PREÇOS — coleção tabela_precos.
// NENHUM VALOR PRÉ-CARREGADO: todo registro nasce com números zerados/vazios
// e é preenchido pelo usuário nas telas do sistema.

export interface TabelaPrecoModel extends RecordModel {
  material: string
  espessura: number | null
  msg_usg_poleg_bwg: string
  kg_por_m2: number | null
  peso_especifico: number | null
  preco_venda: number | null
  valor_kg: number | null
  markup: number | null
  ipi_pct: number | null
  icms_pct: number | null
  transporte_v: number | null
  comissao_vendedor_pct: number | null
  custos_fx_vr_pct: number | null
  fornecedor_ultima_compra: string
  data_ultima_compra: string
  localizacao_material: string
  tamanho_chapa_comprada: string
  quantidade_comprada: number | null
  active: boolean
  sort: number
  created: string
  updated: string
}

export interface TabelaPrecoInput {
  material: string
  espessura?: number | null
  msg_usg_poleg_bwg?: string
  kg_por_m2?: number | null
  peso_especifico?: number | null
  preco_venda?: number | null
  valor_kg?: number | null
  markup?: number | null
  ipi_pct?: number | null
  icms_pct?: number | null
  transporte_v?: number | null
  comissao_vendedor_pct?: number | null
  custos_fx_vr_pct?: number | null
  fornecedor_ultima_compra?: string
  data_ultima_compra?: string
  localizacao_material?: string
  tamanho_chapa_comprada?: string
  quantidade_comprada?: number | null
  active?: boolean
  sort?: number
}

const COLLECTION = 'tabela_precos'

function normalize(input: TabelaPrecoInput) {
  return {
    material: (input.material || '').trim().toUpperCase(),
    espessura: Number(input.espessura) || 0,
    msg_usg_poleg_bwg: (input.msg_usg_poleg_bwg || '').trim().toUpperCase(),
    kg_por_m2: Number(input.kg_por_m2) || 0,
    peso_especifico: Number(input.peso_especifico) || 0,
    preco_venda: Number(input.preco_venda) || 0,
    valor_kg: Number(input.valor_kg) || 0,
    markup: Number(input.markup) || 0,
    ipi_pct: Number(input.ipi_pct) || 0,
    icms_pct: Number(input.icms_pct) || 0,
    transporte_v: Number(input.transporte_v) || 0,
    comissao_vendedor_pct: Number(input.comissao_vendedor_pct) || 0,
    custos_fx_vr_pct: Number(input.custos_fx_vr_pct) || 0,
    fornecedor_ultima_compra: (input.fornecedor_ultima_compra || '').trim().toUpperCase(),
    data_ultima_compra: input.data_ultima_compra || '',
    localizacao_material: (input.localizacao_material || '').trim().toUpperCase(),
    tamanho_chapa_comprada: (input.tamanho_chapa_comprada || '').trim().toUpperCase(),
    quantidade_comprada: Number(input.quantidade_comprada) || 0,
    active: input.active ?? true,
    sort: Number(input.sort) || 0,
  }
}

export async function listTabelaPrecos(): Promise<TabelaPrecoModel[]> {
  const records = await pb.collection(COLLECTION).getFullList({
    sort: 'material,espessura',
  })
  return records as unknown as TabelaPrecoModel[]
}

/** Lista apenas registros ativos — usado no seletor do simulador. */
export async function listTabelaPrecosAtivos(): Promise<TabelaPrecoModel[]> {
  const records = await pb.collection(COLLECTION).getFullList({
    filter: 'active = true',
    sort: 'material,espessura',
  })
  return records as unknown as TabelaPrecoModel[]
}

export async function getTabelaPrecoById(id: string): Promise<TabelaPrecoModel> {
  const record = await pb.collection(COLLECTION).getOne(id)
  return record as unknown as TabelaPrecoModel
}

export async function createTabelaPreco(input: TabelaPrecoInput): Promise<TabelaPrecoModel> {
  const record = await pb.collection(COLLECTION).create(normalize(input))
  return record as unknown as TabelaPrecoModel
}

export async function updateTabelaPreco(
  id: string,
  input: TabelaPrecoInput,
): Promise<TabelaPrecoModel> {
  const record = await pb.collection(COLLECTION).update(id, normalize(input))
  return record as unknown as TabelaPrecoModel
}

export async function deleteTabelaPreco(id: string): Promise<void> {
  await pb.collection(COLLECTION).delete(id)
}
