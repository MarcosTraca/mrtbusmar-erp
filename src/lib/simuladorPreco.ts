// Cálculos do SIMULADOR DE PREÇO. Sem valores embutidos: tudo vem dos inputs.

export interface SimuladorMaterial {
  id: string
  material: string
  espessura: number
  kg_por_m2: number
  peso_especifico: number
  preco_venda: number
  valor_kg: number
  ipi_pct: number
  icms_pct: number
}

export interface SimuladorComposicao {
  ci_custos_fixo_variaveis_pct: number
  ci_pct_nota_fiscal: number
  ci_pct_comissao_vendedor: number
  gi_icms_pct: number
}

export interface ServicoInputs {
  corteGuilhotina: { valorKg: number }
  dobraPrensa: { valorKg: number }
  calandra: { valorKg: number }
  laser: { qtPecas: number; valorUnitario: number }
  hidrojato: { valorFlowCut: number }
  plasma: { valorKilo: number }
  solda: { comprimento: number; valorMetro: number }
  frete: { valor: number }
}

export interface HoraInputs {
  desenho: { tempo: number; valorHora: number }
  colaborador: { qt: number; valorHora: number }
  laser: { qtHoras: number; valorHora: number; operadores: number; valorOperador: number }
  guilhotina: { qtHoras: number; valorHora: number; operadores: number; valorOperador: number }
  viradeira: { qtHoras: number; valorHora: number; operadores: number; valorOperador: number }
}

export interface SimuladorInputs {
  qtPecas: number
  comprimentoMm: number
  larguraMm: number
  perdaTipo: 'PCT' | 'KG'
  perdaValor: number
  condPagamentoNome: string
  condPagamentoPct: number
  margemDesejada: number
}

export interface SimuladorResultado {
  areaPecaM2: number
  areaTotalM2: number
  pesoPecaKg: number
  pesoTotalKg: number
  perdaKg: number
  perdaM2: number
  custoMaterial: number
  custoPerda: number
  rateioCustosFixos: number
  boletoCondPagamento: number
  impostoNF: number
  comissao: number
  totalServicos: number
  totalHH: number
  somaCustos: number
  precoVenda: number
}

function n(v: number | undefined | null): number {
  const x = Number(v)
  return Number.isFinite(x) && x > 0 ? x : 0
}

export function calcularSimulador(
  inputs: SimuladorInputs,
  material: SimuladorMaterial | null,
  composicao: SimuladorComposicao | null,
  servicos: ServicoInputs,
  horas: HoraInputs,
): SimuladorResultado {
  const empty: SimuladorResultado = {
    areaPecaM2: 0,
    areaTotalM2: 0,
    pesoPecaKg: 0,
    pesoTotalKg: 0,
    perdaKg: 0,
    perdaM2: 0,
    custoMaterial: 0,
    custoPerda: 0,
    rateioCustosFixos: 0,
    boletoCondPagamento: 0,
    impostoNF: 0,
    comissao: 0,
    totalServicos: 0,
    totalHH: 0,
    somaCustos: 0,
    precoVenda: 0,
  }
  if (!material || inputs.qtPecas <= 0 || inputs.comprimentoMm <= 0 || inputs.larguraMm <= 0) {
    return empty
  }

  // Área e peso
  const areaPecaM2 = (inputs.comprimentoMm / 1000) * (inputs.larguraMm / 1000)
  const areaTotalM2 = areaPecaM2 * inputs.qtPecas
  const pesoPecaKg = material.kg_por_m2 > 0 ? areaPecaM2 * material.kg_por_m2 : 0
  const pesoTotalKg = pesoPecaKg * inputs.qtPecas

  // Perda (% sobre o peso ou kg direto)
  const perdaKg =
    inputs.perdaTipo === 'PCT' ? pesoTotalKg * (n(inputs.perdaValor) / 100) : n(inputs.perdaValor)
  const perdaM2 = material.kg_por_m2 > 0 ? perdaKg / material.kg_por_m2 : 0

  // Custo do material (tabela) + custo da perda
  const custoMaterial = material.valor_kg > 0 ? pesoTotalKg * material.valor_kg : 0
  const custoPerda = material.valor_kg > 0 ? perdaKg * material.valor_kg : 0

  // Rateio custos fixos & variáveis (da composição de custos)
  const rateioCustosFixos =
    (custoMaterial + custoPerda) * (n(composicao?.ci_custos_fixo_variaveis_pct) / 100)

  // Boleto / condição de pagamento (% informado sobre material + perda)
  const boletoCondPagamento = (custoMaterial + custoPerda) * (n(inputs.condPagamentoPct) / 100)

  // Imposto NF (% nota fiscal da composição)
  const impostoNF = (custoMaterial + custoPerda) * (n(composicao?.ci_pct_nota_fiscal) / 100)

  // Comissão (%, incide sobre material + serviços + HH)
  const totalServicos = calcularTotalServicos(inputs.qtPecas, pesoTotalKg, servicos)
  const totalHH = calcularTotalHoras(horas)
  const comissao =
    (custoMaterial + custoPerda + totalServicos + totalHH) *
    (n(composicao?.ci_pct_comissao_vendedor) / 100)

  const somaCustos =
    custoMaterial + custoPerda + rateioCustosFixos + boletoCondPagamento + impostoNF + comissao

  const precoVenda = somaCustos * (1 + n(inputs.margemDesejada) / 100)

  return {
    areaPecaM2,
    areaTotalM2,
    pesoPecaKg,
    pesoTotalKg,
    perdaKg,
    perdaM2,
    custoMaterial,
    custoPerda,
    rateioCustosFixos,
    boletoCondPagamento,
    impostoNF,
    comissao,
    totalServicos,
    totalHH,
    somaCustos,
    precoVenda,
  }
}

export function calcularTotalServicos(
  qtPecas: number,
  pesoTotalKg: number,
  s: ServicoInputs,
): number {
  const corte = n(s.corteGuilhotina?.valorKg) * pesoTotalKg
  const dobra = n(s.dobraPrensa?.valorKg) * pesoTotalKg
  const calandra = n(s.calandra?.valorKg) * pesoTotalKg
  const laser = n(s.laser?.qtPecas) * n(s.laser?.valorUnitario)
  const hidrojato = n(s.hidrojato?.valorFlowCut)
  const plasma = n(s.plasma?.valorKilo) * pesoTotalKg
  const solda = n(s.solda?.comprimento) * n(s.solda?.valorMetro)
  const frete = n(s.frete?.valor)
  return corte + dobra + calandra + laser + hidrojato + plasma + solda + frete
}

export function calcularTotalHoras(h: HoraInputs): number {
  const desenho = n(h.desenho?.tempo) * n(h.desenho?.valorHora)
  const colaborador = n(h.colaborador?.qt) * n(h.colaborador?.valorHora)
  const laser =
    n(h.laser?.qtHoras) * n(h.laser?.valorHora) + n(h.laser?.operadores) * n(h.laser?.valorOperador)
  const guilhotina =
    n(h.guilhotina?.qtHoras) * n(h.guilhotina?.valorHora) +
    n(h.guilhotina?.operadores) * n(h.guilhotina?.valorOperador)
  const viradeira =
    n(h.viradeira?.qtHoras) * n(h.viradeira?.valorHora) +
    n(h.viradeira?.operadores) * n(h.viradeira?.valorOperador)
  return desenho + colaborador + laser + guilhotina + viradeira
}
