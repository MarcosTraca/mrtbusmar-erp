import { useEffect, useMemo, useState } from 'react'
import { Loader2, ListFilter, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import {
  CUSTO_PERIODICITIES,
  CUSTO_UNITS,
  CUSTOS_GRUPOS_PADRAO,
  createCustoFixo,
  updateCustoFixo,
  type CustoFixoInput,
  type CustoFixoModel,
  type CustoPeriodicity,
  type CustoUnit,
} from '@/services/custosFixos'

interface CustoFixoFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing: CustoFixoModel | null
  groups: string[]
  onSaved: () => void
}

interface FormState {
  group: string
  description: string
  periodicity: CustoPeriodicity
  unit: CustoUnit
  annual_value: string
  monthly_value: string
  active: boolean
  sort: string
}

interface FormErrors {
  description?: string
  annual_value?: string
  monthly_value?: string
}

const EMPTY_FORM: FormState = {
  group: '',
  description: '',
  periodicity: 'MENSAL',
  unit: 'MATRIZ',
  annual_value: '',
  monthly_value: '',
  active: true,
  sort: '',
}

const selectClass =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#2070A0]'

const OUTRO_GRUPO_VALUE = '__OUTRO__'

function toFormState(item: CustoFixoModel | null): FormState {
  if (!item) return EMPTY_FORM
  return {
    group: item.group || '',
    description: item.description || '',
    periodicity: item.periodicity,
    unit: item.unit,
    annual_value: item.annual_value ? String(item.annual_value) : '',
    monthly_value: item.monthly_value ? String(item.monthly_value) : '',
    active: item.active,
    sort: item.sort ? String(item.sort) : '',
  }
}

function parseMoney(value: string): number {
  const n = Number(value.replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

export function CustoFixoFormModal({
  open,
  onOpenChange,
  editing,
  groups,
  onSaved,
}: CustoFixoFormModalProps) {
  const { toast } = useToast()
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)
  const [isCustomGroup, setIsCustomGroup] = useState(false)

  // Opções de grupos: união deduplicada dos padrões MRT e grupos já existentes no banco
  const groupOptions = useMemo(() => {
    const set = new Set<string>()
    CUSTOS_GRUPOS_PADRAO.forEach((g) => set.add(g.toUpperCase()))
    groups.forEach((g) => {
      const trimmed = (g || '').trim().toUpperCase()
      if (trimmed) set.add(trimmed)
    })
    if (editing?.group) {
      const trimmed = editing.group.trim().toUpperCase()
      if (trimmed) set.add(trimmed)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [groups, editing])

  useEffect(() => {
    if (open) {
      const initial = toFormState(editing)
      setForm(initial)
      setErrors({})
      setIsCustomGroup(false)
    }
  }, [open, editing])

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const validateValue = (raw: string): string | undefined => {
    if (raw.trim() === '') return undefined
    const n = parseMoney(raw)
    if (Number.isNaN(n) || n < 0) return 'INFORME UM VALOR ZERO OU MAIOR.'
    return undefined
  }

  const validateAll = (): boolean => {
    const next: FormErrors = {
      description: form.description.trim() ? undefined : 'INFORME A DESCRIÇÃO DO CUSTO.',
      annual_value: validateValue(form.annual_value),
      monthly_value: validateValue(form.monthly_value),
    }
    setErrors(next)
    return !next.description && !next.annual_value && !next.monthly_value
  }

  const handleSave = async () => {
    if (!validateAll()) return
    const annual = form.annual_value.trim() ? parseMoney(form.annual_value) : 0
    let monthly = form.monthly_value.trim() ? parseMoney(form.monthly_value) : 0
    // Sem valor mensal informado, deriva do anual (÷ 12)
    if (!form.monthly_value.trim() && annual > 0) {
      monthly = Math.round((annual / 12) * 100) / 100
    }
    const payload: CustoFixoInput = {
      group: form.group,
      description: form.description,
      periodicity: form.periodicity,
      unit: form.unit,
      annual_value: annual,
      monthly_value: monthly,
      active: form.active,
      sort: form.sort.trim() ? Number(form.sort) : 0,
    }
    setSaving(true)
    try {
      if (editing) {
        await updateCustoFixo(editing.id, payload)
      } else {
        await createCustoFixo(payload)
      }
      toast({ title: 'CUSTO SALVO', description: 'O CUSTO FOI SALVO COM SUCESSO.' })
      onOpenChange(false)
      onSaved()
    } catch (err) {
      console.error('Erro ao salvar custo fixo/variável:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL SALVAR O CUSTO. TENTE NOVAMENTE.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const errorBorder = (msg?: string) => (msg ? 'border-red-500 focus-visible:ring-red-500' : '')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="uppercase text-[#2070A0]">
            {editing ? 'EDITAR CUSTO' : 'NOVO CUSTO FIXO OU VARIÁVEL'}
          </DialogTitle>
          <DialogDescription className="uppercase text-xs">
            LANCE O CUSTO COM SEU GRUPO, PERIODICIDADE, UNIDADE E VALORES.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border border-[#DCE8D6] bg-white p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="uppercase text-xs font-bold text-[#556350]">GRUPO</Label>
                {isCustomGroup ? (
                  <button
                    type="button"
                    onClick={() => setIsCustomGroup(false)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-[#2070A0] hover:underline"
                  >
                    <ListFilter className="h-3 w-3" />
                    SELECIONAR DA LISTA
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCustomGroup(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-[#2070A0] hover:underline"
                  >
                    <PenLine className="h-3 w-3" />
                    DIGITAR OUTRO
                  </button>
                )}
              </div>
              {isCustomGroup ? (
                <Input
                  autoFocus
                  value={form.group}
                  onChange={(e) => setField('group', e.target.value.toUpperCase())}
                  placeholder="EX.: ALUGUEL, TELEFONES, COLABORADORES"
                  className="uppercase border-[#DCE8D6] focus-visible:ring-[#2070A0]"
                />
              ) : (
                <select
                  className={selectClass}
                  value={form.group}
                  onChange={(e) => {
                    const val = e.target.value
                    if (val === OUTRO_GRUPO_VALUE) {
                      setIsCustomGroup(true)
                      setField('group', '')
                    } else {
                      setField('group', val)
                    }
                  }}
                >
                  <option value="">SELECIONE O GRUPO...</option>
                  {groupOptions.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  <option value={OUTRO_GRUPO_VALUE}>+ OUTRO (DIGITAR)...</option>
                </select>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">
                DESCRIÇÃO <span className="text-red-600">*</span>
              </Label>
              <Input
                value={form.description}
                onChange={(e) => setField('description', e.target.value.toUpperCase())}
                onBlur={() =>
                  setErrors((prev) => ({
                    ...prev,
                    description: form.description.trim()
                      ? undefined
                      : 'INFORME A DESCRIÇÃO DO CUSTO.',
                  }))
                }
                className={`uppercase ${errorBorder(errors.description)}`}
                aria-invalid={!!errors.description}
              />
              {errors.description && (
                <p className="text-xs text-red-600 uppercase">{errors.description}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">PERIODICIDADE</Label>
              <select
                className={selectClass}
                value={form.periodicity}
                onChange={(e) => setField('periodicity', e.target.value as CustoPeriodicity)}
              >
                {CUSTO_PERIODICITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">UNIDADE</Label>
              <select
                className={selectClass}
                value={form.unit}
                onChange={(e) => setField('unit', e.target.value as CustoUnit)}
              >
                {CUSTO_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">VALOR ANUAL (R$)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.annual_value}
                onChange={(e) => setField('annual_value', e.target.value)}
                className={errorBorder(errors.annual_value)}
              />
              {errors.annual_value && (
                <p className="text-xs text-red-600 uppercase">{errors.annual_value}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">
                VALOR MENSAL (R$)
              </Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.monthly_value}
                onChange={(e) => setField('monthly_value', e.target.value)}
                placeholder="VAZIO = ANUAL ÷ 12"
                className={errorBorder(errors.monthly_value)}
              />
              {errors.monthly_value && (
                <p className="text-xs text-red-600 uppercase">{errors.monthly_value}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">ORDEM</Label>
              <Input
                type="number"
                min="0"
                value={form.sort}
                onChange={(e) => setField('sort', e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-md border border-[#DCE8D6] px-3 py-2">
              <Label className="uppercase text-xs font-bold text-[#556350]">ATIVO</Label>
              <Switch checked={form.active} onCheckedChange={(v) => setField('active', v)} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="uppercase"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
          >
            {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            SALVAR
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
