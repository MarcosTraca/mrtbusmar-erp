import pb from '@/lib/pocketbase/client'
import { calcularResumoCustos, getCustosConfig, type CustoFixoModel } from '@/services/custosFixos'

// COMPOSIÇÃO DE CUSTOS — coleção composicao_custos (registro único).
// NENHUM VALOR/PERCENTUAL PRÉ-CARREGADO: todos os campos nascem zerados
// e são preenchidos pelo usuário nesta tela (ou puxados do módulo de custos).

export interface ComposicaoCustosModel {
  id: string
  // CHAPA INTEIRA
  ci_compra_kg: number
  ci_ipi_pct: number
  ci_transporte_pct: number
  ci_custos_fixo_variaveis_pct: number
  ci_valor_boleto: number
  ci_cond_pagamento_pct: number
  ci_pct_venda: number
  ci_pct_nota_fiscal: number
  ci_pct_comissao_vendedor: number
  ci_markup_venda_perfil: number
  // LASER
  ls_custo_hora: number
  ls_ipi_pct: number
  ls_cond_pagamento_pct: number
  ls_pct_venda: number
  ls_pct_nota_fiscal: number
  ls_pct_comissao_vendedor: number
  ls_pct_consumiveis_outros: number
  // SERVIÇO CORTE E DOBRA
  sd_pct_corte: number
  sd_pct_dobra: number
  // MÃO DE OBRA / FUNCIONÁRIOS
  mo_custo_hora_colaboradores: number
  // TABELA/IMPOSTOS GERAIS
  gi_ipi_pct: number
  gi_icms_pct: number
  gi_pct_venda: number
  gi_pct_venda_servico: number
  gi_pct_venda_chapa: number
  gi_custos_fixo_variavel_pct: number
  created: string
  updated: string
}

export type ComposicaoCustosInput = Omit<ComposicaoCustosModel, 'id' | 'created' | 'updated'>

const COLLECTION = 'composicao_custos'

export const COMPOSICAO_EMPTY: ComposicaoCustosInput = {
  ci_compra_kg: 0,
  ci_ipi_pct: 0,
  ci_transporte_pct: 0,
  ci_custos_fixo_variaveis_pct: 0,
  ci_valor_boleto: 0,
  ci_cond_pagamento_pct: 0,
  ci_pct_venda: 0,
  ci_pct_nota_fiscal: 0,
  ci_pct_comissao_vendedor: 0,
  ci_markup_venda_perfil: 0,
  ls_custo_hora: 0,
  ls_ipi_pct: 0,
  ls_cond_pagamento_pct: 0,
  ls_pct_venda: 0,
  ls_pct_nota_fiscal: 0,
  ls_pct_comissao_vendedor: 0,
  ls_pct_consumiveis_outros: 0,
  sd_pct_corte: 0,
  sd_pct_dobra: 0,
  mo_custo_hora_colaboradores: 0,
  gi_ipi_pct: 0,
  gi_icms_pct: 0,
  gi_pct_venda: 0,
  gi_pct_venda_servico: 0,
  gi_pct_venda_chapa: 0,
  gi_custos_fixo_variavel_pct: 0,
}

function num(v: unknown): number {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

function normalize(input: Partial<ComposicaoCustosInput>): ComposicaoCustosInput {
  const out = { ...COMPOSICAO_EMPTY }
  for (const key of Object.keys(out) as (keyof ComposicaoCustosInput)[]) {
    if (input[key] !== undefined && input[key] !== null) out[key] = num(input[key])
  }
  return out
}

export async function getComposicaoCustos(): Promise<ComposicaoCustosModel | null> {
  const res = await pb.collection(COLLECTION).getList(1, 1, { sort: '-created' })
  return (res.items[0] as unknown as ComposicaoCustosModel) ?? null
}

/** Cria o registro de configuração se não existir; caso contrário atualiza o existente. */
export async function upsertComposicaoCustos(
  input: Partial<ComposicaoCustosInput>,
): Promise<ComposicaoCustosModel> {
  const data = normalize(input)
  const existing = await getComposicaoCustos()
  const record = existing
    ? await pb.collection(COLLECTION).update(existing.id, data)
    : await pb.collection(COLLECTION).create(data)
  return record as unknown as ComposicaoCustosModel
}

/**
 * Puxa o percentual calculado do módulo CUSTOS FIXOS E VARIÁVEIS
 * ((custos + colaboradores) ÷ média mensal de vendas × 100).
 * Retorna null quando não há média de vendas informada.
 */
export async function getPctCustosFixosModulo(): Promise<number | null> {
  const [items, config] = await Promise.all([
    pb.collection('custos_fixos_variaveis').getFullList<CustoFixoModel>(),
    getCustosConfig(),
  ])
  const resumo = calcularResumoCustos(items, config)
  return resumo.pctRateio
}
