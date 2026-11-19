import { useEffect, useState } from 'react'
import { pb } from '@/lib/pocketbase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { Percent, Save } from 'lucide-react'
import ModuleHeader from '@/components/ModuleHeader'

interface FeesSettings {
  multa_percent: number
  juros_percent_month: number
}

const DEFAULTS: FeesSettings = { multa_percent: 2, juros_percent_month: 1 }

/**
 * TELA TAXA E JUROS (submenu Financeiro, abaixo de Bancos) — 0.0.842
 * Percentuais de multa e juros (ao mês) usados no cálculo do contas a receber.
 * Pré-preenchida com os valores legais (multa 2%, juros 1%/mês), editável,
 * com botão SALVAR.
 */
export default function TaxaJuros() {
  const { toast } = useToast()
  const [multa, setMulta] = useState<string>('2')
  const [juros, setJuros] = useState<string>('1')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const s = await pb
          .collection('finance_fees_settings')
          .getFirstListItem<FeesSettings>("setting_key='default'")
        if (!cancelled) {
          setMulta(String(s.multa_percent ?? DEFAULTS.multa_percent))
          setJuros(String(s.juros_percent_month ?? DEFAULTS.juros_percent_month))
        }
      } catch {
        if (!cancelled) {
          setMulta(String(DEFAULTS.multa_percent))
          setJuros(String(DEFAULTS.juros_percent_month))
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleSave = async () => {
    const multaNum = Number(String(multa).replace(',', '.'))
    const jurosNum = Number(String(juros).replace(',', '.'))
    if (Number.isNaN(multaNum) || multaNum < 0 || Number.isNaN(jurosNum) || jurosNum < 0) {
      toast({
        title: 'VALOR INVÁLIDO',
        description: 'Informe percentuais válidos (maiores ou iguais a zero).',
        variant: 'destructive',
      })
      return
    }
    setSaving(true)
    try {
      const existing = await pb
        .collection('finance_fees_settings')
        .getFirstListItem<FeesSettings & { id: string }>("setting_key='default'")
        .catch(() => null)
      if (existing?.id) {
        await pb.collection('finance_fees_settings').update(existing.id, {
          multa_percent: multaNum,
          juros_percent_month: jurosNum,
        })
      } else {
        await pb.collection('finance_fees_settings').create({
          setting_key: 'default',
          multa_percent: multaNum,
          juros_percent_month: jurosNum,
        })
      }
      toast({
        title: 'TAXAS SALVAS',
        description: `Multa ${multaNum}% · Juros ${jurosNum}% ao mês.`,
      })
    } catch (err) {
      console.error('Erro ao salvar taxas:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'Não foi possível salvar as taxas. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F5F0] dark:bg-[#141A14]">
      <ModuleHeader
        badge="FINANCEIRO"
        context="GESTÃO FINANCEIRA · MRT BUSMAR"
        title="TAXA E JUROS"
        description="Percentuais de multa e juros aplicados aos títulos vencidos do contas a receber."
      />
      <div className="p-4 sm:p-6 max-w-2xl mx-auto">
        <Card className="rounded-2xl border-[#DCE8D6] dark:border-[#2A3A2A]">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-[#22301E] dark:text-white uppercase tracking-wide">
              CONFIGURAÇÃO DE MULTA E JUROS
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-[#6E7A68] dark:text-[#9CB09C]">CARREGANDO...</p>
            ) : (
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-[#22301E] dark:text-white">
                    MULTA (%)
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={multa}
                    onChange={(e) => setMulta(e.target.value)}
                    className="rounded-xl border-[#DCE8D6] dark:border-[#2A3A2A]"
                  />
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9CB09C]">
                    Valor legal atual: 2% sobre o valor do título (mora).
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-[#22301E] dark:text-white">
                    JUROS (% AO MÊS)
                  </Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    value={juros}
                    onChange={(e) => setJuros(e.target.value)}
                    className="rounded-xl border-[#DCE8D6] dark:border-[#2A3A2A]"
                  />
                  <p className="text-[11px] text-[#6E7A68] dark:text-[#9CB09C]">
                    Valor legal atual: 1% ao mês (proporcional por dia de atraso).
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-xl bg-[#2070A0] hover:bg-[#185B84] text-white font-bold uppercase"
                >
                  <Save className="h-4 w-4 mr-1" />
                  {saving ? 'SALVANDO...' : 'SALVAR'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
