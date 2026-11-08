import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarIcon, Copy, Edit2, Eye, Loader2, Plus, Save, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Checkbox } from '@/components/ui/checkbox'
import { TablePagination } from '@/components/TablePagination'
import { useToast } from '@/hooks/use-toast'
import { formatCurrencyBRL, matchesSearch } from '@/lib/formatters'
import { getPctCustosFixosModulo } from '@/services/composicaoCustos'
import {
  createTabelaPreco,
  deleteTabelaPreco,
  listTabelaPrecos,
  updateTabelaPreco,
  type TabelaPrecoModel,
} from '@/services/tabelaPrecos'

const PAGE_SIZE = 20

const iconBtn =
  'h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#DCE8D6] hover:bg-[#F0F7FB]'

const inputCls =
  'flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#2070A0]'

const labelCls = 'uppercase text-xs font-bold text-[#556350]'

interface FormState {
  material: string
  espessura: string
  msg_usg_poleg_bwg: string
  kg_por_m2: string
  peso_especifico: string
  preco_venda: string
  valor_kg: string
  markup: string
  ipi_pct: string
  icms_pct: string
  transporte_v: string
  comissao_vendedor_pct: string
  custos_fx_vr_pct: string
  fornecedor_ultima_compra: string
  data_ultima_compra: string
  localizacao_material: string
  tamanho_chapa_comprada: string
  quantidade_comprada: string
  active: boolean
}

const EMPTY_FORM: FormState = {
  material: '',
  espessura: '',
  msg_usg_poleg_bwg: '',
  kg_por_m2: '',
  peso_especifico: '',
  preco_venda: '',
  valor_kg: '',
  markup: '',
  ipi_pct: '',
  icms_pct: '',
  transporte_v: '',
  comissao_vendedor_pct: '',
  custos_fx_vr_pct: '',
  fornecedor_ultima_compra: '',
  data_ultima_compra: '',
  localizacao_material: '',
  tamanho_chapa_comprada: '',
  quantidade_comprada: '',
  active: true,
}

function toForm(m: TabelaPrecoModel): FormState {
  return {
    material: m.material || '',
    espessura: m.espessura ? String(m.espessura) : '',
    msg_usg_poleg_bwg: m.msg_usg_poleg_bwg || '',
    kg_por_m2: m.kg_por_m2 ? String(m.kg_por_m2) : '',
    peso_especifico: m.peso_especifico ? String(m.peso_especifico) : '',
    preco_venda: m.preco_venda ? String(m.preco_venda) : '',
    valor_kg: m.valor_kg ? String(m.valor_kg) : '',
    markup: m.markup ? String(m.markup) : '',
    ipi_pct: m.ipi_pct ? String(m.ipi_pct) : '',
    icms_pct: m.icms_pct ? String(m.icms_pct) : '',
    transporte_v: m.transporte_v ? String(m.transporte_v) : '',
    comissao_vendedor_pct: m.comissao_vendedor_pct ? String(m.comissao_vendedor_pct) : '',
    custos_fx_vr_pct: m.custos_fx_vr_pct ? String(m.custos_fx_vr_pct) : '',
    fornecedor_ultima_compra: m.fornecedor_ultima_compra || '',
    data_ultima_compra: m.data_ultima_compra ? String(m.data_ultima_compra).slice(0, 10) : '',
    localizacao_material: m.localizacao_material || '',
    tamanho_chapa_comprada: m.tamanho_chapa_comprada || '',
    quantidade_comprada: m.quantidade_comprada ? String(m.quantidade_comprada) : '',
    active: m.active ?? true,
  }
}

function numFrom(v: string): number {
  if (!v) return 0
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

function formatNumDisplay(n: number, decimals = 2): string {
  if (!Number.isFinite(n) || n === 0) return ''
  return n.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  })
}

// Contexto compartilhado dos campos do formulário — componentes em nível de módulo
// para NÃO serem remontados a cada render (remontagem perdia o foco ao digitar).
interface FieldCtx {
  form: FormState
  errors: Partial<Record<keyof FormState, string>>
  onChange: (key: keyof FormState, value: string | boolean) => void
}

function MoneyField({
  label,
  field,
  placeholder = '0,00',
  ctx,
}: {
  label: string
  field: keyof FormState
  placeholder?: string
  ctx: FieldCtx
}) {
  const { form, errors, onChange } = ctx
  return (
    <div className="space-y-1.5">
      <Label className={labelCls}>{label}</Label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#556350] pointer-events-none">
          R$
        </span>
        <Input
          type="text"
          inputMode="decimal"
          className={'pl-10 ' + (errors[field] ? 'border-[#C62828]' : '')}
          placeholder={placeholder}
          value={String(form[field] ?? '')}
          onChange={(e) => onChange(field, e.target.value)}
        />
      </div>
      {errors[field] && <p className="text-xs text-[#C62828] uppercase">{errors[field]}</p>}
    </div>
  )
}

function PctField({
  label,
  field,
  placeholder = '0,00',
  ctx,
}: {
  label: string
  field: keyof FormState
  placeholder?: string
  ctx: FieldCtx
}) {
  const { form, errors, onChange } = ctx
  return (
    <div className="space-y-1.5">
      <Label className={labelCls}>{label}</Label>
      <div className="relative">
        <Input
          type="text"
          inputMode="decimal"
          className={'pr-8 ' + (errors[field] ? 'border-[#C62828]' : '')}
          placeholder={placeholder}
          value={String(form[field] ?? '')}
          onChange={(e) => onChange(field, e.target.value)}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#556350] pointer-events-none">
          %
        </span>
      </div>
      {errors[field] && <p className="text-xs text-[#C62828] uppercase">{errors[field]}</p>}
    </div>
  )
}

function NumField({
  label,
  field,
  step = '0.0001',
  placeholder = '0',
  ctx,
}: {
  label: string
  field: keyof FormState
  step?: string
  placeholder?: string
  ctx: FieldCtx
}) {
  const { form, errors, onChange } = ctx
  return (
    <div className="space-y-1.5">
      <Label className={labelCls}>{label}</Label>
      <Input
        type="text"
        inputMode="decimal"
        placeholder={placeholder}
        className={errors[field] ? 'border-[#C62828]' : undefined}
        value={String(form[field] ?? '')}
        onChange={(e) => onChange(field, e.target.value)}
      />
      {errors[field] && <p className="text-xs text-[#C62828] uppercase">{errors[field]}</p>}
    </div>
  )
}

function TextField({
  label,
  field,
  type = 'text',
  ctx,
}: {
  label: string
  field: keyof FormState
  type?: string
  ctx: FieldCtx
}) {
  const { form, errors, onChange } = ctx
  return (
    <div className="space-y-1.5">
      <Label className={labelCls}>{label}</Label>
      <Input
        type={type}
        className={inputCls + (errors[field] ? ' border-[#C62828]' : '')}
        value={String(form[field] ?? '')}
        onChange={(e) => onChange(field, e.target.value)}
      />
      {errors[field] && <p className="text-xs text-[#C62828] uppercase">{errors[field]}</p>}
    </div>
  )
}

export default function TabelaPrecos() {
  const { toast } = useToast()
  const [items, setItems] = useState<TabelaPrecoModel[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'' | 'ATIVO' | 'INATIVO'>('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>({ ...EMPTY_FORM })
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  const [saving, setSaving] = useState(false)
  const [viewing, setViewing] = useState<TabelaPrecoModel | null>(null)
  const [deleting, setDeleting] = useState<TabelaPrecoModel | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await listTabelaPrecos())
    } catch (err) {
      console.error('Erro ao carregar tabela de preços:', err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR A TABELA DE PREÇOS.',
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

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (statusFilter === 'ATIVO' && !i.active) return false
      if (statusFilter === 'INATIVO' && i.active) return false
      const hay = [
        i.material,
        i.msg_usg_poleg_bwg,
        i.fornecedor_ultima_compra,
        i.localizacao_material,
        i.tamanho_chapa_comprada,
      ].join(' ')
      return matchesSearch(hay, search)
    })
  }, [items, search, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  // Carrega percentual do módulo CUSTOS FIXOS E VARIÁVEIS se existir
  const fillCustosFixosIfAvailable = async (currentVal?: string) => {
    if (currentVal && numFrom(currentVal) > 0) return currentVal
    try {
      const pct = await getPctCustosFixosModulo()
      if (pct !== null && Number.isFinite(pct) && pct > 0) {
        return formatNumDisplay(pct, 2)
      }
    } catch (e) {
      console.warn('Não foi possível obter % de custos fixos do módulo:', e)
    }
    return currentVal || ''
  }

  const openNew = async () => {
    setEditingId(null)
    const initialForm: FormState = { ...EMPTY_FORM }
    setErrors({})
    setForm(initialForm)
    setFormOpen(true)
    // Tenta autopreencher o % de custos fixos do módulo
    const autoPct = await fillCustosFixosIfAvailable('')
    if (autoPct) {
      setForm((prev) => (prev.custos_fx_vr_pct ? prev : { ...prev, custos_fx_vr_pct: autoPct }))
    }
  }

  const openEdit = async (item: TabelaPrecoModel) => {
    setEditingId(item.id)
    const initialForm = toForm(item)
    setErrors({})
    setForm(initialForm)
    setFormOpen(true)
    if (!initialForm.custos_fx_vr_pct) {
      const autoPct = await fillCustosFixosIfAvailable('')
      if (autoPct) {
        setForm((prev) => (prev.custos_fx_vr_pct ? prev : { ...prev, custos_fx_vr_pct: autoPct }))
      }
    }
  }

  const openDuplicate = async (item: TabelaPrecoModel) => {
    setEditingId(null)
    const duplicated = toForm(item)
    setErrors({})
    setForm(duplicated)
    setFormOpen(true)
    if (!duplicated.custos_fx_vr_pct) {
      const autoPct = await fillCustosFixosIfAvailable('')
      if (autoPct) {
        setForm((prev) => (prev.custos_fx_vr_pct ? prev : { ...prev, custos_fx_vr_pct: autoPct }))
      }
    }
  }

  /**
   * Cálculo em tempo real:
   * Base de custo por kg:
   *   custoBase = valor_kg + transporte_v
   * Soma de impostos/encargos (%):
   *   somaImpostosPct = ipi_pct + icms_pct + comissao_vendedor_pct + custos_fx_vr_pct
   *
   * 1. Quando o usuário altera o MARKUP ou componentes de custo:
   *    Se markup > 0:
   *      preco_venda = custoBase * markup * (1 + somaImpostosPct / 100)
   *      ou se somaImpostosPct for divisor (por dentro):
   *      mas com multiplicador de margem: preco_venda = custoBase * markup * (1 + somaImpostosPct / 100)
   * 2. Quando o usuário altera diretamente o PREÇO DE VENDA:
   *    markup = preco_venda / (custoBase * (1 + somaImpostosPct / 100))
   */
  const recalculateFrom = (
    nextForm: FormState,
    trigger: 'preco_venda' | 'markup' | 'costs',
  ): FormState => {
    const custoKg = numFrom(nextForm.valor_kg)
    const transporte = numFrom(nextForm.transporte_v)
    const custoBase = custoKg + transporte

    const ipi = numFrom(nextForm.ipi_pct)
    const icms = numFrom(nextForm.icms_pct)
    const comissao = numFrom(nextForm.comissao_vendedor_pct)
    const custosFx = numFrom(nextForm.custos_fx_vr_pct)
    const somaImpostosPct = ipi + icms + comissao + custosFx
    const encargoFactor = 1 + somaImpostosPct / 100

    if (trigger === 'preco_venda') {
      const pv = numFrom(nextForm.preco_venda)
      if (pv > 0 && custoBase > 0 && encargoFactor > 0) {
        const calculatedMarkup = pv / (custoBase * encargoFactor)
        return {
          ...nextForm,
          markup: formatNumDisplay(calculatedMarkup, 4),
        }
      }
      return nextForm
    }

    // trigger === 'markup' || 'costs'
    const mk = numFrom(nextForm.markup)
    if (mk > 0 && custoBase > 0) {
      const calculatedPv = custoBase * mk * encargoFactor
      return {
        ...nextForm,
        preco_venda: formatNumDisplay(calculatedPv, 4),
      }
    } else if (trigger === 'costs') {
      // Se custos mudaram mas temos preço de venda preenchido e não markup
      const pv = numFrom(nextForm.preco_venda)
      if (pv > 0 && custoBase > 0 && encargoFactor > 0) {
        const calculatedMarkup = pv / (custoBase * encargoFactor)
        return {
          ...nextForm,
          markup: formatNumDisplay(calculatedMarkup, 4),
        }
      }
    }

    return nextForm
  }

  const setField = (key: keyof FormState, value: string | boolean) => {
    setForm((prev) => {
      let next = { ...prev, [key]: value }

      if (key === 'preco_venda') {
        next = recalculateFrom(next, 'preco_venda')
      } else if (key === 'markup') {
        next = recalculateFrom(next, 'markup')
      } else if (
        key === 'valor_kg' ||
        key === 'transporte_v' ||
        key === 'ipi_pct' ||
        key === 'icms_pct' ||
        key === 'comissao_vendedor_pct' ||
        key === 'custos_fx_vr_pct'
      ) {
        next = recalculateFrom(next, 'costs')
      }

      return next
    })
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  const validate = (): boolean => {
    const errs: Partial<Record<keyof FormState, string>> = {}
    if (!form.material.trim()) errs.material = 'INFORME O MATERIAL.'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const input = {
        material: form.material,
        espessura: numFrom(form.espessura),
        msg_usg_poleg_bwg: form.msg_usg_poleg_bwg,
        kg_por_m2: numFrom(form.kg_por_m2),
        peso_especifico: numFrom(form.peso_especifico),
        preco_venda: numFrom(form.preco_venda),
        valor_kg: numFrom(form.valor_kg),
        markup: numFrom(form.markup),
        ipi_pct: numFrom(form.ipi_pct),
        icms_pct: numFrom(form.icms_pct),
        transporte_v: numFrom(form.transporte_v),
        comissao_vendedor_pct: numFrom(form.comissao_vendedor_pct),
        custos_fx_vr_pct: numFrom(form.custos_fx_vr_pct),
        fornecedor_ultima_compra: form.fornecedor_ultima_compra,
        data_ultima_compra: form.data_ultima_compra,
        localizacao_material: form.localizacao_material,
        tamanho_chapa_comprada: form.tamanho_chapa_comprada,
        quantidade_comprada: numFrom(form.quantidade_comprada),
        active: form.active,
      }
      if (editingId) {
        await updateTabelaPreco(editingId, input)
        toast({ title: 'MATERIAL ATUALIZADO', description: 'OS DADOS FORAM SALVOS.' })
      } else {
        await createTabelaPreco(input)
        toast({ title: 'MATERIAL CADASTRADO', description: 'O MATERIAL FOI INCLUÍDO NA TABELA.' })
      }
      setFormOpen(false)
      await load()
    } catch (err) {
      console.error('Erro ao salvar material:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL SALVAR O MATERIAL.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await deleteTabelaPreco(deleting.id)
      toast({ title: 'MATERIAL EXCLUÍDO', description: 'O MATERIAL FOI REMOVIDO DA TABELA.' })
      setDeleting(null)
      await load()
    } catch (err) {
      console.error('Erro ao excluir material:', err)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: 'NÃO FOI POSSÍVEL EXCLUIR O MATERIAL.',
        variant: 'destructive',
      })
    } finally {
      setDeleteBusy(false)
    }
  }

  // Contexto estável passado aos campos — os componentes NumField/TextField são
  // definidos FORA do render (nível de módulo) para nunca serem remontados ao
  // digitar (remontagem a cada tecla derrubava o foco do input).
  const fieldCtx: FieldCtx = { form, errors, onChange: setField }

  return (
    <TooltipProvider>
      <div className="p-4 md:p-6 space-y-6 w-full">
        <div>
          <h1 className="text-2xl font-bold uppercase text-[#2070A0]">TABELA DE PREÇOS</h1>
          <p className="text-xs uppercase text-[#6E7A68]">
            PREÇO DE VENDA POR MATERIAL E ESPESSURA.
          </p>
        </div>

        {/* BARRA: BUSCA À ESQUERDA + FILTRO STATUS + NOVO */}
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value.toUpperCase())
                setPage(1)
              }}
              placeholder="BUSCAR POR MATERIAL, MSG/USG, FORNECEDOR OU LOCALIZAÇÃO..."
              className="pl-10 uppercase"
            />
          </div>
          <select
            className={inputCls + ' md:w-44'}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as '' | 'ATIVO' | 'INATIVO')
              setPage(1)
            }}
          >
            <option value="">TODOS OS STATUS</option>
            <option value="ATIVO">ATIVO</option>
            <option value="INATIVO">INATIVO</option>
          </select>
          <Button
            type="button"
            onClick={openNew}
            className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            NOVO MATERIAL
          </Button>
        </div>

        {/* LISTAGEM */}
        <div className="rounded-xl border border-[#DCE8D6] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAF7] text-xs uppercase text-[#556350]">
                <tr>
                  <th className="px-3 py-2 text-left">MATERIAL</th>
                  <th className="px-3 py-2 text-left">ESPESSURA</th>
                  <th className="px-3 py-2 text-right">VALOR UNITÁRIO</th>
                  <th className="px-3 py-2 text-right">VALOR KG</th>
                  <th className="px-3 py-2 text-right">MARKUP</th>
                  <th className="px-3 py-2 text-left">FORNECEDOR ÚLT. COMPRA</th>
                  <th className="px-3 py-2 text-center">ATIVO</th>
                  <th className="px-3 py-2 text-center">AÇÕES</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-3 py-8 text-center text-xs uppercase text-slate-400"
                    >
                      CARREGANDO...
                    </td>
                  </tr>
                )}
                {!loading && pageItems.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-3 py-8 text-center text-xs uppercase text-slate-400"
                    >
                      NENHUM MATERIAL CADASTRADO.
                    </td>
                  </tr>
                )}
                {!loading &&
                  pageItems.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F0F7FB] border-t border-[#EEF3EC]">
                      <td className="px-3 py-2 uppercase font-bold text-[#2070A0]">
                        {item.material}
                      </td>
                      <td className="px-3 py-2 font-mono">
                        {item.espessura ? item.espessura.toLocaleString('pt-BR') : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {formatCurrencyBRL(item.preco_venda)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {formatCurrencyBRL(item.valor_kg)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {item.markup ? item.markup.toLocaleString('pt-BR') : '—'}
                      </td>
                      <td className="px-3 py-2 uppercase">
                        {item.fornecedor_ultima_compra || '—'}
                      </td>
                      <td className="px-3 py-2 text-center text-xs uppercase">
                        {item.active ? 'ATIVO' : 'INATIVO'}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-center gap-1.5">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className={iconBtn}
                                onClick={() => setViewing(item)}
                                aria-label="VISUALIZAR"
                              >
                                <Eye className="h-4 w-4 text-[#2070A0]" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="uppercase">VISUALIZAR</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className={iconBtn}
                                onClick={() => openEdit(item)}
                                aria-label="EDITAR"
                              >
                                <Edit2 className="h-4 w-4 text-[#2070A0]" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="uppercase">EDITAR</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className={iconBtn}
                                onClick={() => openDuplicate(item)}
                                aria-label="DUPLICAR"
                              >
                                <Copy className="h-4 w-4 text-[#2070A0]" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="uppercase">DUPLICAR</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className={iconBtn}
                                onClick={() => setDeleting(item)}
                                aria-label="EXCLUIR"
                              >
                                <Trash2 className="h-4 w-4 text-[#C62828]" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent className="uppercase">EXCLUIR</TooltipContent>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <TablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      </div>

      {/* FORMULÁRIO (DIALOG) */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="uppercase text-[#2070A0]">
              {editingId ? 'EDITAR MATERIAL' : 'NOVO MATERIAL'}
            </DialogTitle>
            <DialogDescription className="uppercase text-xs">
              TODOS OS VALORES NUMÉRICOS COMEÇAM ZERADOS.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">IDENTIFICAÇÃO</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <TextField label="TIPO DE MATERIAL *" field="material" ctx={fieldCtx} />
                </div>
                <NumField label="ESPESSURA" field="espessura" step="0.0001" ctx={fieldCtx} />
                <TextField
                  label="MSG / USG / POLEG / BWG"
                  field="msg_usg_poleg_bwg"
                  ctx={fieldCtx}
                />
              </CardContent>
            </Card>
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">PESOS E MEDIDAS</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <NumField label="KG POR M²" field="kg_por_m2" step="0.0001" ctx={fieldCtx} />
                <NumField
                  label="PESO ESPECÍFICO"
                  field="peso_especifico"
                  step="0.0001"
                  ctx={fieldCtx}
                />
                <NumField
                  label="QUANTIDADE COMPRADA / ESTOQUE"
                  field="quantidade_comprada"
                  ctx={fieldCtx}
                />
              </CardContent>
            </Card>
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">
                  PREÇOS E IMPOSTOS
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <MoneyField label="VALOR KG (CUSTO)" field="valor_kg" ctx={fieldCtx} />
                <MoneyField label="TRANSPORTE (R$)" field="transporte_v" ctx={fieldCtx} />
                <NumField label="MARKUP" field="markup" step="0.0001" ctx={fieldCtx} />
                <MoneyField
                  label="PREÇO DE VENDA (VALOR UNITÁRIO)"
                  field="preco_venda"
                  ctx={fieldCtx}
                />
                <PctField label="IPI (%)" field="ipi_pct" ctx={fieldCtx} />
                <PctField label="ICMS (%)" field="icms_pct" ctx={fieldCtx} />
                <PctField
                  label="COMISSÃO VENDEDOR (%)"
                  field="comissao_vendedor_pct"
                  ctx={fieldCtx}
                />
                <PctField label="CUSTOS FX & VR (%)" field="custos_fx_vr_pct" ctx={fieldCtx} />
              </CardContent>
            </Card>
            <Card className="border-[#DCE8D6]">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase text-[#2070A0]">
                  ÚLTIMA COMPRA / ESTOQUE
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <TextField
                  label="FORNECEDOR DA ÚLTIMA COMPRA"
                  field="fornecedor_ultima_compra"
                  ctx={fieldCtx}
                />
                <div className="space-y-1.5">
                  <Label className={labelCls}>DATA DA ÚLTIMA COMPRA</Label>
                  <div className="relative">
                    <Input
                      type="date"
                      value={form.data_ultima_compra}
                      onChange={(e) => setField('data_ultima_compra', e.target.value)}
                    />
                    <CalendarIcon className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                  </div>
                </div>
                <TextField
                  label="LOCALIZAÇÃO DO MATERIAL"
                  field="localizacao_material"
                  ctx={fieldCtx}
                />
                <TextField
                  label="TAMANHO DA CHAPA COMPRADA"
                  field="tamanho_chapa_comprada"
                  ctx={fieldCtx}
                />
                <div className="flex items-center gap-2 md:col-span-2 pt-6">
                  <Checkbox
                    id="tp-active"
                    checked={form.active}
                    onCheckedChange={(v) => setField('active', v === true)}
                  />
                  <Label htmlFor="tp-active" className="uppercase text-xs font-bold text-[#556350]">
                    ATIVO
                  </Label>
                </div>
              </CardContent>
            </Card>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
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
              {saving ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              SALVAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* VISUALIZAR */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="uppercase text-[#2070A0]">DETALHES DO MATERIAL</DialogTitle>
            <DialogDescription className="uppercase text-xs">{viewing?.material}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-2 text-sm uppercase">
              {(
                [
                  ['ESPESSURA', viewing.espessura?.toLocaleString('pt-BR')],
                  ['MSG / USG / POLEG / BWG', viewing.msg_usg_poleg_bwg],
                  ['KG POR M²', viewing.kg_por_m2?.toLocaleString('pt-BR')],
                  ['PESO ESPECÍFICO', viewing.peso_especifico?.toLocaleString('pt-BR')],
                  ['PREÇO DE VENDA', formatCurrencyBRL(viewing.preco_venda)],
                  ['VALOR KG', formatCurrencyBRL(viewing.valor_kg)],
                  ['TRANSPORTE', formatCurrencyBRL(viewing.transporte_v)],
                  ['MARKUP', viewing.markup?.toLocaleString('pt-BR')],
                  [
                    'IPI (%)',
                    viewing.ipi_pct ? `${viewing.ipi_pct.toLocaleString('pt-BR')}%` : '—',
                  ],
                  [
                    'ICMS (%)',
                    viewing.icms_pct ? `${viewing.icms_pct.toLocaleString('pt-BR')}%` : '—',
                  ],
                  [
                    'COMISSÃO VENDEDOR (%)',
                    viewing.comissao_vendedor_pct
                      ? `${viewing.comissao_vendedor_pct.toLocaleString('pt-BR')}%`
                      : '—',
                  ],
                  [
                    'CUSTOS FX & VR (%)',
                    viewing.custos_fx_vr_pct
                      ? `${viewing.custos_fx_vr_pct.toLocaleString('pt-BR')}%`
                      : '—',
                  ],
                  ['FORNECEDOR ÚLT. COMPRA', viewing.fornecedor_ultima_compra],
                  [
                    'DATA ÚLT. COMPRA',
                    viewing.data_ultima_compra
                      ? String(viewing.data_ultima_compra)
                          .slice(0, 10)
                          .split('-')
                          .reverse()
                          .join('/')
                      : '',
                  ],
                  ['LOCALIZAÇÃO', viewing.localizacao_material],
                  ['TAMANHO CHAPA COMPRADA', viewing.tamanho_chapa_comprada],
                  [
                    'QUANTIDADE COMPRADA/ESTOQUE',
                    viewing.quantidade_comprada?.toLocaleString('pt-BR'),
                  ],
                  ['STATUS', viewing.active ? 'ATIVO' : 'INATIVO'],
                ] as [string, string | undefined][]
              ).map(([label, value]) => (
                <div key={label}>
                  <span className="font-bold text-[#556350]">{label}: </span>
                  {value || '—'}
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setViewing(null)}
              className="uppercase"
            >
              FECHAR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFIRMAÇÃO DE EXCLUSÃO */}
      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase text-[#C62828]">EXCLUIR MATERIAL</DialogTitle>
            <DialogDescription className="uppercase text-xs">
              TEM CERTEZA QUE DESEJA EXCLUIR "{deleting?.material}"? ESTA AÇÃO NÃO PODE SER
              DESFEITA.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={deleteBusy}
              className="uppercase"
            >
              CANCELAR
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              disabled={deleteBusy}
              className="uppercase bg-[#C62828] hover:bg-[#a31f1f] text-white"
            >
              {deleteBusy && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              EXCLUIR
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  )
}
