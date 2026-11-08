import { useCallback, useEffect, useState } from 'react'
import { Download, Loader2, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import {
  COMPOSICAO_EMPTY,
  getComposicaoCustos,
  getPctCustosFixosModulo,
  upsertComposicaoCustos,
  type ComposicaoCustosInput,
} from '@/services/composicaoCustos'

type FieldKey = keyof ComposicaoCustosInput

interface FieldDef {
  key: FieldKey
  label: string
  kind: 'money' | 'pct' | 'markup' | 'hours'
}

const CHAPA_FIELDS: FieldDef[] = [
  { key: 'ci_compra_kg', label: 'COMPRA KG (CUSTO) (R$)', kind: 'money' },
  { key: 'ci_ipi_pct', label: 'IPI (%)', kind: 'pct' },
  { key: 'ci_transporte_pct', label: 'TRANSPORTE (%)', kind: 'pct' },
  { key: 'ci_custos_fixo_variaveis_pct', label: 'CUSTOS FIXO & VARIÁVEIS (%)', kind: 'pct' },
  { key: 'ci_valor_boleto', label: 'VALOR BOLETO (R$)', kind: 'money' },
  { key: 'ci_cond_pagamento_pct', label: 'CONDIÇÃO DE PAGAMENTO (%)', kind: 'pct' },
  { key: 'ci_pct_venda', label: '% VENDA', kind: 'pct' },
  { key: 'ci_pct_nota_fiscal', label: '% NOTA FISCAL', kind: 'pct' },
  { key: 'ci_pct_comissao_vendedor', label: '% COMISSÃO VENDEDOR', kind: 'pct' },
  { key: 'ci_markup_venda_perfil', label: 'MARKUP VENDA PERFIL', kind: 'markup' },
]

const LASER_FIELDS: FieldDef[] = [
  { key: 'ls_custo_hora', label: 'CUSTO HORA (R$)', kind: 'money' },
  { key: 'ls_ipi_pct', label: 'IPI (%)', kind: 'pct' },
  { key: 'ls_cond_pagamento_pct', label: 'CONDIÇÃO DE PAGAMENTO (%)', kind: 'pct' },
  { key: 'ls_pct_venda', label: '% VENDA', kind: 'pct' },
  { key: 'ls_pct_nota_fiscal', label: '% NOTA FISCAL', kind: 'pct' },
  { key: 'ls_pct_comissao_vendedor', label: '% COMISSÃO VENDEDOR', kind: 'pct' },
  { key: 'ls_pct_consumiveis_outros', label: 'PERCENTUAL CONSUMÍVEIS E OUTROS (%)', kind: 'pct' },
]

const SERVICO_FIELDS: FieldDef[] = [
  { key: 'sd_pct_corte', label: '% PARA O CORTE (SOBRE KG DE SERVIÇO)', kind: 'pct' },
  { key: 'sd_pct_dobra', label: '% PARA DOBRA (SOBRE KG DE SERVIÇO)', kind: 'pct' },
]

const MODOBRA_FIELDS: FieldDef[] = [
  { key: 'mo_custo_hora_colaboradores', label: 'CUSTO HORA COLABORADORES (R$)', kind: 'money' },
]

const GERAIS_FIELDS: FieldDef[] = [
  { key: 'gi_ipi_pct', label: 'IPI (%)', kind: 'pct' },
  { key: 'gi_icms_pct', label: 'ICMS (%)', kind: 'pct' },
  { key: 'gi_pct_venda', label: '% VENDA', kind: 'pct' },
  { key: 'gi_pct_venda_servico', label: '% VENDA SERVIÇO', kind: 'pct' },
  { key: 'gi_pct_venda_chapa', label: '% VENDA CHAPA', kind: 'pct' },
  { key: 'gi_custos_fixo_variavel_pct', label: 'CUSTO FIXO & VARIÁVEL (%)', kind: 'pct' },
]

// Campo de número como TEXTO enquanto digita (converte para número só ao salvar):
// converter a cada tecla normalizava o valor no meio da digitação (ex.: "0." virava "0").
type DraftValues = Record<FieldKey, string>

const EMPTY_DRAFT: DraftValues = Object.fromEntries(
  (Object.keys(COMPOSICAO_EMPTY) as FieldKey[]).map((k) => [k, '']),
) as DraftValues

function Section({
  title,
  fields,
  values,
  onChange,
}: {
  title: string
  fields: FieldDef[]
  values: DraftValues
  onChange: (key: FieldKey, value: string) => void
}) {
  return (
    <Card className="border-[#DCE8D6]">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm uppercase text-[#2070A0]">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label className="uppercase text-xs font-bold text-[#556350]">{f.label}</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={values[f.key]}
              onChange={(e) => onChange(f.key, e.target.value)}
              placeholder="0,00"
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export default function ComposicaoCustos() {
  const { toast } = useToast()
  const [values, setValues] = useState<DraftValues>({ ...EMPTY_DRAFT })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [pullingPct, setPullingPct] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const cfg = await getComposicaoCustos()
      if (cfg) {
        const loaded = { ...EMPTY_DRAFT }
        for (const key of Object.keys(loaded) as FieldKey[]) {
          const v = (cfg as unknown as Record<string, unknown>)[key]
          if (v !== undefined && v !== null && Number(v) !== 0) {
            loaded[key] = String(v).replace('.', ',')
          }
        }
        setValues(loaded)
      } else {
        setValues({ ...EMPTY_DRAFT })
      }
    } catch (err) {
      console.error('Erro ao carregar composição de custos:', err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR A COMPOSIÇÃO DE CUSTOS.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleChange = (key: FieldKey, raw: string) => {
    setValues((prev) => ({ ...prev, [key]: raw }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const input: Partial<ComposicaoCustosInput> = {}
      for (const key of Object.keys(values) as FieldKey[]) {
        const n = Number(values[key].replace(',', '.'))
        input[key] = values[key].trim() === '' || !Number.isFinite(n) ? 0 : n
      }
      await upsertComposicaoCustos(input)
      toast({ title: 'COMPOSIÇÃO SALVA', description: 'OS VALORES FORAM SALVOS.' })
      await load()
    } catch (err) {
      console.error('Erro ao salvar composição de custos:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL SALVAR A COMPOSIÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handlePullPct = async () => {
    setPullingPct(true)
    try {
      const pct = await getPctCustosFixosModulo()
      if (pct === null) {
        toast({
          title: 'SEM DADOS DE RATEIO',
          description:
            'INFORME A MÉDIA MENSAL DE VENDAS NO MÓDULO CUSTOS FIXOS E VARIÁVEIS PARA CALCULAR O %.',
          variant: 'destructive',
        })
      } else {
        setValues((prev) => ({
          ...prev,
          ci_custos_fixo_variaveis_pct: String(pct).replace('.', ','),
        }))
        toast({
          title: 'PERCENTUAL PREENCHIDO',
          description: `CUSTOS FIXO & VARIÁVEIS: ${pct.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}%`,
        })
      }
    } catch (err) {
      console.error('Erro ao puxar % do módulo de custos:', err)
      toast({
        title: 'ERRO',
        description: 'NÃO FOI POSSÍVEL PUXAR O % DO MÓDULO CUSTOS FIXOS E VARIÁVEIS.',
        variant: 'destructive',
      })
    } finally {
      setPullingPct(false)
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-6 w-full">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold uppercase text-[#2070A0]">COMPOSIÇÃO DE CUSTOS</h1>
          <p className="text-xs uppercase text-[#6E7A68]">
            CONFIGURAÇÃO ÚNICA DOS PERCENTUAIS E VALORES USADOS NA TABELA DE PREÇO DE VENDA.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handlePullPct}
            disabled={pullingPct || loading}
            className="uppercase border-[#2070A0] text-[#2070A0] hover:bg-[#F0F7FB]"
          >
            {pullingPct ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            PREENCHER DO MÓDULO CUSTOS FIXOS
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            SALVAR
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs uppercase text-slate-400">CARREGANDO...</div>
      ) : (
        <div className="space-y-4">
          <Section
            title="CHAPA INTEIRA"
            fields={CHAPA_FIELDS}
            values={values}
            onChange={handleChange}
          />
          <Section title="LASER" fields={LASER_FIELDS} values={values} onChange={handleChange} />
          <Section
            title="SERVIÇO CORTE E DOBRA"
            fields={SERVICO_FIELDS}
            values={values}
            onChange={handleChange}
          />
          <Section
            title="MÃO DE OBRA / FUNCIONÁRIOS"
            fields={MODOBRA_FIELDS}
            values={values}
            onChange={handleChange}
          />
          <Section
            title="TABELA / IMPOSTOS GERAIS"
            fields={GERAIS_FIELDS}
            values={values}
            onChange={handleChange}
          />

          <Card className="border-[#DCE8D6] bg-[#F8FAF7]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm uppercase text-[#2070A0]">
                FÓRMULA DA COMPOSIÇÃO
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs uppercase leading-relaxed text-[#22301E]">
                CUSTO DA COMPRA (COMPRA KG + IPI + TRANSPORTE) → + CUSTOS FIXO & VARIÁVEIS → +
                BOLETO → + CONDIÇÃO DE PAGAMENTO → + % VENDA → + % NOTA FISCAL → + % COMISSÃO = SOMA
                → × MARKUP = <span className="font-bold">PREÇO</span>.
              </p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
