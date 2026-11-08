import { useEffect, useMemo, useState } from 'react'
import { Calculator, ClipboardCopy, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { formatCurrencyBRL, matchesSearch } from '@/lib/formatters'
import { listTabelaPrecos, type TabelaPrecoModel } from '@/services/tabelaPrecos'
import { getComposicaoCustos, type ComposicaoCustosModel } from '@/services/composicaoCustos'
import { getPaymentMethods, type PaymentMethodModel } from '@/services/paymentMethods'
import {
  calcularSimulador,
  type HoraInputs,
  type ServicoInputs,
  type SimuladorInputs,
} from '@/lib/simuladorPreco'

const inputCls =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#2070A0]'

const labelCls = 'uppercase text-xs font-bold text-[#556350]'

const num = (v: string): number => {
  if (!v) return 0
  const x = Number(v.replace(',', '.'))
  return Number.isFinite(x) ? x : 0
}

const pct = (v: number): string => (v ? `${v.toLocaleString('pt-BR')}%` : '—')
const money = (v: number): string => (v ? formatCurrencyBRL(v) : 'R$ —')

interface ServicosState {
  corteGuilhotina: string
  dobraPrensa: string
  calandra: string
  laserQt: string
  laserValor: string
  hidrojato: string
  plasma: string
  soldaComp: string
  soldaTipo: string
  soldaMaterial: string
  soldaFaces: string
  soldaValorMetro: string
  frete: string
}

interface HorasState {
  desenhoTempo: string
  desenhoValor: string
  colabQt: string
  colabValor: string
  laserHoras: string
  laserValor: string
  laserOperadores: string
  guilhotinaHoras: string
  guilhotinaValor: string
  guilhotinaOperadores: string
  viradeiraHoras: string
  viradeiraValor: string
  viradeiraOperadores: string
}

const EMPTY_SERVICOS: ServicosState = {
  corteGuilhotina: '',
  dobraPrensa: '',
  calandra: '',
  laserQt: '',
  laserValor: '',
  hidrojato: '',
  plasma: '',
  soldaComp: '',
  soldaTipo: '',
  soldaMaterial: '',
  soldaFaces: '',
  soldaValorMetro: '',
  frete: '',
}

const EMPTY_HORAS: HorasState = {
  desenhoTempo: '',
  desenhoValor: '',
  colabQt: '',
  colabValor: '',
  laserHoras: '',
  laserValor: '',
  laserOperadores: '',
  guilhotinaHoras: '',
  guilhotinaValor: '',
  guilhotinaOperadores: '',
  viradeiraHoras: '',
  viradeiraValor: '',
  viradeiraOperadores: '',
}

// Campo numérico definido em NÍVEL DE MÓDULO (fora do render do pai) para não ser
// remontado a cada tecla — remontagem perdia o foco durante a digitação.
function NumField({
  label,
  value,
  onChange,
  step = '0.01',
  suffix,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  step?: string
  suffix?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label className={labelCls}>{label}</Label>
      <Input
        type="number"
        step={step}
        min="0"
        className={inputCls}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {suffix && <p className="text-[10px] uppercase text-[#6E7A68]">{suffix}</p>}
    </div>
  )
}

export default function SimuladorPreco() {
  const { toast } = useToast()
  const [materiais, setMateriais] = useState<TabelaPrecoModel[]>([])
  const [materiaisLoading, setMateriaisLoading] = useState(true)
  const [materialSearch, setMaterialSearch] = useState('')
  const [materialId, setMaterialId] = useState('')
  const [composicao, setComposicao] = useState<ComposicaoCustosModel | null>(null)
  const [condicoes, setCondicoes] = useState<PaymentMethodModel[]>([])
  const [condPagamento, setCondPagamento] = useState('')

  const [qtPecas, setQtPecas] = useState('')
  const [comprimentoMm, setComprimentoMm] = useState('')
  const [larguraMm, setLarguraMm] = useState('')
  const [perdaTipo, setPerdaTipo] = useState<'PCT' | 'KG'>('PCT')
  const [perdaValor, setPerdaValor] = useState('')
  const [margemDesejada, setMargemDesejada] = useState('')

  const [servicos, setServicos] = useState<ServicosState>({ ...EMPTY_SERVICOS })
  const [horas, setHoras] = useState<HorasState>({ ...EMPTY_HORAS })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [mats, comp, pms] = await Promise.all([
          listTabelaPrecos(),
          getComposicaoCustos().catch(() => null),
          getPaymentMethods().catch(() => [] as PaymentMethodModel[]),
        ])
        if (cancelled) return
        setMateriais(mats)
        setComposicao(comp)
        setCondicoes(pms)
      } catch (err) {
        console.error('Erro ao carregar dados do simulador:', err)
      } finally {
        if (!cancelled) setMateriaisLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const materiaisFiltrados = useMemo(() => {
    const ativos = materiais.filter((m) => m.active !== false)
    const term = materialSearch.trim()
    if (!term) return ativos
    return ativos.filter((m) => {
      const espessuraStr = m.espessura
        ? `${m.espessura} ${m.espessura.toString().replace('.', ',')} mm`
        : ''
      const hay = [
        m.material,
        m.msg_usg_poleg_bwg,
        espessuraStr,
        m.fornecedor_ultima_compra,
        m.localizacao_material,
        m.tamanho_chapa_comprada,
      ]
        .filter(Boolean)
        .join(' ')
      return matchesSearch(hay, term)
    })
  }, [materiais, materialSearch])

  const materialSelecionado = useMemo(
    () => materiais.find((m) => m.id === materialId) || null,
    [materiais, materialId],
  )

  const condSelecionada = condicoes.find((c) => c.id === condPagamento)

  const resultado = useMemo(() => {
    const inputs: SimuladorInputs = {
      qtPecas: num(qtPecas),
      comprimentoMm: num(comprimentoMm),
      larguraMm: num(larguraMm),
      perdaTipo,
      perdaValor: num(perdaValor),
      condPagamentoNome: condSelecionada?.name || '',
      condPagamentoPct: condPagamento === '__outro' ? 0 : 0,
      margemDesejada: num(margemDesejada),
    }
    const serv: ServicoInputs = {
      corteGuilhotina: { valorKg: num(servicos.corteGuilhotina) },
      dobraPrensa: { valorKg: num(servicos.dobraPrensa) },
      calandra: { valorKg: num(servicos.calandra) },
      laser: { qtPecas: num(servicos.laserQt), valorUnitario: num(servicos.laserValor) },
      hidrojato: { valorFlowCut: num(servicos.hidrojato) },
      plasma: { valorKilo: num(servicos.plasma) },
      solda: {
        comprimento: num(servicos.soldaComp),
        valorMetro: num(servicos.soldaValorMetro),
      },
      frete: { valor: num(servicos.frete) },
    }
    const hh: HoraInputs = {
      desenho: { tempo: num(horas.desenhoTempo), valorHora: num(horas.desenhoValor) },
      colaborador: { qt: num(horas.colabQt), valorHora: num(horas.colabValor) },
      laser: {
        qtHoras: num(horas.laserHoras),
        valorHora: num(horas.laserValor),
        operadores: 0,
        valorOperador: 0,
      },
      guilhotina: {
        qtHoras: num(horas.guilhotinaHoras),
        valorHora: num(horas.guilhotinaValor),
        operadores: num(horas.guilhotinaOperadores),
        valorOperador: 0,
      },
      viradeira: {
        qtHoras: num(horas.viradeiraHoras),
        valorHora: num(horas.viradeiraValor),
        operadores: num(horas.viradeiraOperadores),
        valorOperador: 0,
      },
    }
    return calcularSimulador(inputs, materialSelecionado, composicao, serv, hh)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    materialSelecionado,
    composicao,
    qtPecas,
    comprimentoMm,
    larguraMm,
    perdaTipo,
    perdaValor,
    servicos,
    horas,
    margemDesejada,
  ])

  const resumoTexto = useMemo(() => {
    const r = resultado
    const linhas: string[] = []
    linhas.push('=== SIMULAÇÃO DE PREÇO — MRT BUSMAR ===')
    if (materialSelecionado) {
      linhas.push(`MATERIAL: ${materialSelecionado.material}`)
      linhas.push(`ESPESSURA: ${materialSelecionado.espessura}`)
    }
    linhas.push(`PEÇAS: ${qtPecas || 0}`)
    linhas.push(
      `DIMENSÕES (MM): ${comprimentoMm || 0} × ${larguraMm || 0} — ÁREA ${r.areaTotalM2.toLocaleString('pt-BR')} M² — PESO ${r.pesoTotalKg.toLocaleString('pt-BR')} KG`,
    )
    linhas.push('')
    linhas.push('--- MATERIAL ---')
    linhas.push(`CUSTO DO MATERIAL: ${formatCurrencyBRL(r.custoMaterial)}`)
    linhas.push(`CUSTO DA PERDA: ${formatCurrencyBRL(r.custoPerda)}`)
    linhas.push(`RATEIO CUSTOS FIXOS & VARIÁVEIS: ${formatCurrencyBRL(r.rateioCustosFixos)}`)
    linhas.push(`BOLETO / CONDIÇÃO DE PAGAMENTO: ${formatCurrencyBRL(r.boletoCondPagamento)}`)
    linhas.push(`IMPOSTO NF: ${formatCurrencyBRL(r.impostoNF)}`)
    linhas.push(`COMISSÃO: ${formatCurrencyBRL(r.comissao)}`)
    linhas.push('')
    linhas.push('--- SERVIÇOS ---')
    linhas.push(formatCurrencyBRL(r.totalServicos))
    linhas.push('')
    linhas.push('--- HH ---')
    linhas.push(formatCurrencyBRL(r.totalHH))
    linhas.push('')
    linhas.push(`SOMA DOS CUSTOS: ${formatCurrencyBRL(r.somaCustos)}`)
    linhas.push(`MARGEM DESEJADA: ${pct(num(margemDesejada))}`)
    linhas.push(`PREÇO DE VENDA SUGERIDO: ${formatCurrencyBRL(r.precoVenda)}`)
    return linhas.join('\n')
  }, [resultado, materialSelecionado, qtPecas, comprimentoMm, larguraMm, margemDesejada])

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(resumoTexto)

      // Salva snapshot em sessionStorage para caso a proposta queira importar diretamente
      try {
        sessionStorage.setItem(
          'mrt_simulacao_aproveitada',
          JSON.stringify({
            material: materialSelecionado?.material || '',
            espessura: materialSelecionado?.espessura || 0,
            comprimento_mm: num(comprimentoMm),
            largura_mm: num(larguraMm),
            quantidade: num(qtPecas) || 1,
            area_m2: resultado.areaTotalM2,
            peso_kg: resultado.pesoTotalKg,
            unitPrice: resultado.precoVenda,
            copiedAt: new Date().toISOString(),
          }),
        )
      } catch {
        /* intentionally ignored */
      }

      toast({
        title: 'COPIADO COM SUCESSO',
        description: 'RESUMO COPIADO COM DIMENSÕES E MEDIDAS DA PEÇA.',
      })
    } catch {
      toast({
        title: 'ERRO AO COPIAR',
        description: 'NÃO FOI POSSÍVEL ACESSAR A ÁREA DE TRANSFERÊNCIA.',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-bold uppercase text-[#2070A0]">SIMULADOR DE PREÇO</h1>
        <p className="text-xs uppercase text-[#6E7A68]">
          CALCULE O PREÇO DE VENDA A PARTIR DA TABELA, SERVIÇOS, HH E MARGEM.
        </p>
      </div>

      {materiaisLoading ? (
        <div className="flex items-center gap-2 text-xs uppercase text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> CARREGANDO...
        </div>
      ) : materiais.filter((m) => m.active !== false).length === 0 ? (
        <Card className="border-[#DCE8D6]">
          <CardContent className="py-8 text-center text-xs uppercase text-[#6E7A68]">
            NENHUM MATERIAL ATIVO NA TABELA DE PREÇOS. CADASTRE EM SISTEMA → TABELA DE PREÇOS.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* COLUNA 1: ENTRADAS */}
          <div className="xl:col-span-2 space-y-6">
            {/* MATERIAL */}
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">
                  1. MATERIAL E DIMENSÕES
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className={labelCls}>BUSCAR MATERIAL (DIGITE PARA FILTRAR)</Label>
                      {materialSearch && (
                        <button
                          type="button"
                          onClick={() => setMaterialSearch('')}
                          className="text-[10px] uppercase text-[#2070A0] hover:underline"
                        >
                          LIMPAR BUSCA
                        </button>
                      )}
                    </div>
                    <Input
                      className={inputCls}
                      value={materialSearch}
                      onChange={(e) => setMaterialSearch(e.target.value.toUpperCase())}
                      placeholder="FILTRAR POR MATERIAL, ESPESSURA, MSG, FORNECEDOR..."
                      autoComplete="off"
                    />
                    <p className="text-[10px] uppercase text-[#6E7A68]">
                      {materiaisFiltrados.length} DE{' '}
                      {materiais.filter((m) => m.active !== false).length} MATERIAL(IS)
                      ENCONTRADO(S)
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className={labelCls}>TIPO DE MATERIAL + ESPESSURA *</Label>
                    <select
                      className={inputCls}
                      value={materialId}
                      onChange={(e) => {
                        const newId = e.target.value
                        setMaterialId(newId)
                        // Se o usuário selecionou um material e estava buscando, podemos manter ou sincronizar
                        const sel = materiais.find((m) => m.id === newId)
                        if (sel && !materialSearch) {
                          // Mantém limpo para continuar vendo todos
                        }
                      }}
                    >
                      <option value="">
                        {materiaisFiltrados.length === 0
                          ? 'NENHUM MATERIAL ENCONTRADO NA BUSCA'
                          : 'SELECIONE O MATERIAL...'}
                      </option>
                      {/* Se o material selecionado não está no filtro atual por causa de nova busca, inclui ele no topo para não sumir o valor */}
                      {materialSelecionado &&
                        !materiaisFiltrados.some((m) => m.id === materialSelecionado.id) && (
                          <option key={materialSelecionado.id} value={materialSelecionado.id}>
                            [SELECIONADO] {materialSelecionado.material} —{' '}
                            {materialSelecionado.espessura
                              ? materialSelecionado.espessura.toLocaleString('pt-BR')
                              : '—'}{' '}
                            MM
                            {materialSelecionado.msg_usg_poleg_bwg
                              ? ` (${materialSelecionado.msg_usg_poleg_bwg})`
                              : ''}
                          </option>
                        )}
                      {materiaisFiltrados.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.material} — {m.espessura ? m.espessura.toLocaleString('pt-BR') : '—'}{' '}
                          MM
                          {m.msg_usg_poleg_bwg ? ` (${m.msg_usg_poleg_bwg})` : ''}
                          {m.valor_kg ? ` | ${formatCurrencyBRL(m.valor_kg)}/KG` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <NumField
                    label="QUANTIDADE DE PEÇAS"
                    value={qtPecas}
                    onChange={setQtPecas}
                    step="1"
                  />
                  <NumField
                    label="COMPRIMENTO (MM)"
                    value={comprimentoMm}
                    onChange={setComprimentoMm}
                  />
                  <NumField label="LARGURA (MM)" value={larguraMm} onChange={setLarguraMm} />
                </div>
                {materialSelecionado && (
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs uppercase text-[#556350]">
                    <span>
                      VALOR KG:{' '}
                      <b className="text-[#2070A0]">
                        {formatCurrencyBRL(materialSelecionado.valor_kg)}
                      </b>
                    </span>
                    <span>
                      KG/M²:{' '}
                      <b className="text-[#2070A0]">
                        {materialSelecionado.kg_por_m2?.toLocaleString('pt-BR') || '—'}
                      </b>
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className={labelCls}>PERDA — TIPO</Label>
                    <select
                      className={inputCls}
                      value={perdaTipo}
                      onChange={(e) => setPerdaTipo(e.target.value as 'PCT' | 'KG')}
                    >
                      <option value="PCT">%</option>
                      <option value="KG">KG</option>
                    </select>
                  </div>
                  <NumField
                    label={perdaTipo === 'PCT' ? 'PERDA (%)' : 'PERDA (KG)'}
                    value={perdaValor}
                    onChange={setPerdaValor}
                  />
                </div>
              </CardContent>
            </Card>

            {/* SERVIÇOS */}
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">
                  2. SERVIÇOS (OPCIONAIS)
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <NumField
                  label="CORTE GUILHOTINA (R$/KG)"
                  value={servicos.corteGuilhotina}
                  onChange={(v) => setServicos((s) => ({ ...s, corteGuilhotina: v }))}
                />
                <NumField
                  label="DOBRA PRENSA / VIRADEIRA (R$/KG)"
                  value={servicos.dobraPrensa}
                  onChange={(v) => setServicos((s) => ({ ...s, dobraPrensa: v }))}
                />
                <NumField
                  label="CALANDRA (R$/KG)"
                  value={servicos.calandra}
                  onChange={(v) => setServicos((s) => ({ ...s, calandra: v }))}
                />
                <NumField
                  label="LASER — QT PEÇAS"
                  value={servicos.laserQt}
                  onChange={(v) => setServicos((s) => ({ ...s, laserQt: v }))}
                  step="1"
                />
                <NumField
                  label="LASER — VALOR UNITÁRIO (R$)"
                  value={servicos.laserValor}
                  onChange={(v) => setServicos((s) => ({ ...s, laserValor: v }))}
                />
                <NumField
                  label="HIDROJATO — FLOW-CUT (R$)"
                  value={servicos.hidrojato}
                  onChange={(v) => setServicos((s) => ({ ...s, hidrojato: v }))}
                />
                <NumField
                  label="PLASMA (R$/KG)"
                  value={servicos.plasma}
                  onChange={(v) => setServicos((s) => ({ ...s, plasma: v }))}
                />
                <NumField
                  label="SOLDA — COMPRIMENTO (MM)"
                  value={servicos.soldaComp}
                  onChange={(v) => setServicos((s) => ({ ...s, soldaComp: v }))}
                />
                <NumField
                  label="SOLDA — VALOR DO METRO (R$)"
                  value={servicos.soldaValorMetro}
                  onChange={(v) => setServicos((s) => ({ ...s, soldaValorMetro: v }))}
                />
                <div className="space-y-1.5">
                  <Label className={labelCls}>SOLDA — TIPO DE SOLDA</Label>
                  <Input
                    className={inputCls}
                    value={servicos.soldaTipo}
                    onChange={(e) =>
                      setServicos((s) => ({ ...s, soldaTipo: e.target.value.toUpperCase() }))
                    }
                    placeholder="LASER / TIG / MIG"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className={labelCls}>SOLDA — TIPO DE MATERIAL</Label>
                  <Input
                    className={inputCls}
                    value={servicos.soldaMaterial}
                    onChange={(e) =>
                      setServicos((s) => ({ ...s, soldaMaterial: e.target.value.toUpperCase() }))
                    }
                  />
                </div>
                <NumField
                  label="SOLDA — Nº DE FACES"
                  value={servicos.soldaFaces}
                  onChange={(v) => setServicos((s) => ({ ...s, soldaFaces: v }))}
                  step="1"
                />
                <NumField
                  label="FRETE / TRANSPORTE (R$)"
                  value={servicos.frete}
                  onChange={(v) => setServicos((s) => ({ ...s, frete: v }))}
                />
              </CardContent>
            </Card>

            {/* HH */}
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">3. HH (HORAS)</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <NumField
                  label="HORA DESENHO — TEMPO"
                  value={horas.desenhoTempo}
                  onChange={(v) => setHoras((h) => ({ ...h, desenhoTempo: v }))}
                />
                <NumField
                  label="HORA DESENHO — VALOR HORA (R$)"
                  value={horas.desenhoValor}
                  onChange={(v) => setHoras((h) => ({ ...h, desenhoValor: v }))}
                />
                <NumField
                  label="HORA COLABORADOR — QT"
                  value={horas.colabQt}
                  onChange={(v) => setHoras((h) => ({ ...h, colabQt: v }))}
                  step="1"
                />
                <NumField
                  label="HORA COLABORADOR — VALOR HORA (R$)"
                  value={horas.colabValor}
                  onChange={(v) => setHoras((h) => ({ ...h, colabValor: v }))}
                />
                <NumField
                  label="MÁQ. LASER — QT HORAS"
                  value={horas.laserHoras}
                  onChange={(v) => setHoras((h) => ({ ...h, laserHoras: v }))}
                />
                <NumField
                  label="MÁQ. LASER — VALOR HORA (R$)"
                  value={horas.laserValor}
                  onChange={(v) => setHoras((h) => ({ ...h, laserValor: v }))}
                />
                <NumField
                  label="GUILHOTINA — QT HORAS"
                  value={horas.guilhotinaHoras}
                  onChange={(v) => setHoras((h) => ({ ...h, guilhotinaHoras: v }))}
                />
                <NumField
                  label="GUILHOTINA — VALOR HORA (R$)"
                  value={horas.guilhotinaValor}
                  onChange={(v) => setHoras((h) => ({ ...h, guilhotinaValor: v }))}
                />
                <NumField
                  label="GUILHOTINA — OPERADORES"
                  value={horas.guilhotinaOperadores}
                  onChange={(v) => setHoras((h) => ({ ...h, guilhotinaOperadores: v }))}
                  step="1"
                />
                <NumField
                  label="VIRADEIRA — QT HORAS"
                  value={horas.viradeiraHoras}
                  onChange={(v) => setHoras((h) => ({ ...h, viradeiraHoras: v }))}
                />
                <NumField
                  label="VIRADEIRA — VALOR HORA (R$)"
                  value={horas.viradeiraValor}
                  onChange={(v) => setHoras((h) => ({ ...h, viradeiraValor: v }))}
                />
                <NumField
                  label="VIRADEIRA — OPERADORES"
                  value={horas.viradeiraOperadores}
                  onChange={(v) => setHoras((h) => ({ ...h, viradeiraOperadores: v }))}
                  step="1"
                />
              </CardContent>
            </Card>

            {/* CONDIÇÃO DE PAGAMENTO + MARGEM */}
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">
                  4. CONDIÇÃO DE PAGAMENTO E MARGEM
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className={labelCls}>CONDIÇÃO DE PAGAMENTO</Label>
                  <select
                    className={inputCls}
                    value={condPagamento}
                    onChange={(e) => setCondPagamento(e.target.value)}
                  >
                    <option value="">SELECIONE...</option>
                    {condicoes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] uppercase text-[#6E7A68]">
                    O % DA CONDIÇÃO É INFORMADO NA COMPOSIÇÃO DE CUSTOS.
                  </p>
                </div>
                <NumField
                  label="MARGEM DESEJADA (%)"
                  value={margemDesejada}
                  onChange={setMargemDesejada}
                />
              </CardContent>
            </Card>
          </div>

          {/* COLUNA 2: RESUMO */}
          <div className="xl:col-span-1">
            <Card className="border-[#2070A0] sticky top-6">
              <CardHeader className="pb-2 bg-[#F0F7FB] rounded-t-xl">
                <CardTitle className="text-sm uppercase text-[#2070A0] flex items-center gap-2">
                  <Calculator className="h-4 w-4" />
                  RESUMO DA COMPOSIÇÃO
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1 text-xs uppercase">
                  {(
                    [
                      ['ÁREA DA PEÇA (M²)', resultado.areaPecaM2],
                      ['ÁREA TOTAL (M²)', resultado.areaTotalM2],
                      ['PESO DA PEÇA (KG)', resultado.pesoPecaKg],
                      ['PESO TOTAL (KG)', resultado.pesoTotalKg],
                      ['PERDA (KG)', resultado.perdaKg],
                    ] as [string, number][]
                  ).map(([l, v]) => (
                    <div key={l} className="flex justify-between">
                      <span className="text-[#556350]">{l}</span>
                      <span className="font-mono">{v.toLocaleString('pt-BR')}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 text-xs uppercase border-t border-[#EEF3EC] pt-3">
                  {(
                    [
                      ['MATERIAL', resultado.custoMaterial],
                      ['PERDA', resultado.custoPerda],
                      ['CUSTOS FIXOS & VARIÁVEIS', resultado.rateioCustosFixos],
                      ['BOLETO / COND. PAGAMENTO', resultado.boletoCondPagamento],
                      ['IMPOSTO NF', resultado.impostoNF],
                      ['COMISSÃO', resultado.comissao],
                      ['SERVIÇOS', resultado.totalServicos],
                      ['HH', resultado.totalHH],
                    ] as [string, number][]
                  ).map(([l, v]) => (
                    <div key={l} className="flex justify-between">
                      <span className="text-[#556350]">{l}</span>
                      <span className="font-mono">{money(v)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#EEF3EC] pt-3 space-y-1 text-xs uppercase">
                  <div className="flex justify-between">
                    <span className="font-bold text-[#556350]">SOMA DOS CUSTOS</span>
                    <span className="font-mono font-bold">{money(resultado.somaCustos)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-bold text-[#556350]">MARGEM</span>
                    <span className="font-mono font-bold">{pct(num(margemDesejada))}</span>
                  </div>
                  <div className="flex justify-between items-center bg-[#F0F7FB] rounded-md px-2 py-2">
                    <span className="font-bold text-[#2070A0]">PREÇO DE VENDA</span>
                    <span className="font-mono font-bold text-base text-[#2070A0]">
                      {formatCurrencyBRL(resultado.precoVenda)}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={handleCopiar}
                  disabled={resultado.precoVenda <= 0}
                  className="w-full uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
                >
                  <ClipboardCopy className="h-4 w-4 mr-2" />
                  APROVEITAR NA PROPOSTA
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
