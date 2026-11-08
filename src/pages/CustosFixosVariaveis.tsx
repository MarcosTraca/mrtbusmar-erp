import { useEffect, useMemo, useState } from 'react'
import { Edit2, Eye, Loader2, Plus, Save, Search, Trash2 } from 'lucide-react'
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
import { TablePagination } from '@/components/TablePagination'
import { CustoFixoFormModal } from '@/components/CustoFixoFormModal'
import { useToast } from '@/hooks/use-toast'
import { matchesSearch, formatCurrencyBRL } from '@/lib/formatters'
import {
  CUSTO_UNITS,
  calcularResumoCustos,
  deleteCustoFixo,
  getCustosConfig,
  listCustosFixos,
  upsertCustosConfig,
  type CustoFixoModel,
  type CustoUnit,
  type CustosConfigModel,
  type CustosResumo,
} from '@/services/custosFixos'

const PAGE_SIZE = 20

const selectClass =
  'flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-[#2070A0]'

const iconBtn =
  'h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#DCE8D6] hover:bg-[#F0F7FB]'

function formatPct(value: number | null): string {
  if (value === null) return '—'
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
}

export default function CustosFixosVariaveis() {
  const { toast } = useToast()
  const [items, setItems] = useState<CustoFixoModel[]>([])
  const [config, setConfig] = useState<CustosConfigModel | null>(null)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('')
  const [unitFilter, setUnitFilter] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CustoFixoModel | null>(null)
  const [viewing, setViewing] = useState<CustoFixoModel | null>(null)
  const [deleting, setDeleting] = useState<CustoFixoModel | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)

  const [mediaInput, setMediaInput] = useState('')
  const [margemInput, setMargemInput] = useState('')
  const [savingConfig, setSavingConfig] = useState(false)

  const loadAll = async () => {
    try {
      const [list, cfg] = await Promise.all([listCustosFixos(), getCustosConfig()])
      setItems(list)
      setConfig(cfg)
      setMediaInput(cfg && cfg.media_vendas_mensal ? String(cfg.media_vendas_mensal) : '')
      setMargemInput(cfg && cfg.margem_seguranca_pct ? String(cfg.margem_seguranca_pct) : '')
    } catch (err) {
      console.error('Erro ao carregar custos fixos e variáveis:', err)
      toast({
        title: 'ERRO AO CARREGAR',
        description: 'NÃO FOI POSSÍVEL CARREGAR OS CUSTOS.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const groups = useMemo(
    () => Array.from(new Set(items.map((i) => i.group).filter(Boolean))).sort(),
    [items],
  )

  const resumo: CustosResumo = useMemo(() => calcularResumoCustos(items, config), [items, config])

  const filtered = useMemo(() => {
    return items
      .filter((i) => {
        if (groupFilter && i.group !== groupFilter) return false
        if (unitFilter && i.unit !== unitFilter) return false
        const haystack = [i.group, i.description, i.periodicity, i.unit].join(' ')
        return matchesSearch(haystack, search)
      })
      .sort((a, b) => {
        const g = (a.group || '').localeCompare(b.group || '')
        if (g !== 0) return g
        return (a.sort || 0) - (b.sort || 0)
      })
  }, [items, search, groupFilter, unitFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const handleSaveConfig = async () => {
    setSavingConfig(true)
    try {
      await upsertCustosConfig({
        media_vendas_mensal: Number(mediaInput.replace(',', '.')) || 0,
        margem_seguranca_pct: Number(margemInput.replace(',', '.')) || 0,
      })
      toast({ title: 'CONFIGURAÇÃO SALVA', description: 'OS DADOS DE RATEIO FORAM SALVOS.' })
      await loadAll()
    } catch (err) {
      console.error('Erro ao salvar configuração de custos:', err)
      toast({
        title: 'ERRO AO SALVAR',
        description: 'NÃO FOI POSSÍVEL SALVAR A CONFIGURAÇÃO.',
        variant: 'destructive',
      })
    } finally {
      setSavingConfig(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting) return
    setDeleteBusy(true)
    try {
      await deleteCustoFixo(deleting.id)
      toast({ title: 'CUSTO EXCLUÍDO', description: 'O CUSTO FOI REMOVIDO.' })
      setDeleting(null)
      await loadAll()
    } catch (err) {
      console.error('Erro ao excluir custo:', err)
      toast({
        title: 'ERRO AO EXCLUIR',
        description: 'NÃO FOI POSSÍVEL EXCLUIR O CUSTO.',
        variant: 'destructive',
      })
    } finally {
      setDeleteBusy(false)
    }
  }

  const openNew = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (item: CustoFixoModel) => {
    setEditing(item)
    setFormOpen(true)
  }

  const renderUnitTotals = (values: Record<CustoUnit, number>) => (
    <div className="mt-2 space-y-1 text-xs uppercase text-[#556350]">
      {CUSTO_UNITS.map((u) => (
        <div key={u} className="flex justify-between">
          <span>{u}</span>
          <span className="font-mono font-bold text-[#22301E]">{formatCurrencyBRL(values[u])}</span>
        </div>
      ))}
    </div>
  )

  return (
    <TooltipProvider>
      <div className="p-4 md:p-6 space-y-6 w-full">
        <div>
          <h1 className="text-2xl font-bold uppercase text-[#2070A0]">CUSTOS FIXOS E VARIÁVEIS</h1>
          <p className="text-xs uppercase text-[#6E7A68]">
            LANÇAMENTO DOS CUSTOS DA EMPRESA E RATEIO SOBRE AS VENDAS.
          </p>
        </div>

        {/* RESUMO */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-[#DCE8D6]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm uppercase text-[#2070A0]">
                TOTAL CUSTOS FX & VAR (MENSAL)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono text-[#22301E]">
                {formatCurrencyBRL(resumo.totalCustos)}
              </div>
              {renderUnitTotals(resumo.custosPorUnidade)}
            </CardContent>
          </Card>
          <Card className="border-[#DCE8D6]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm uppercase text-[#2070A0]">
                TOTAL COLABORADORES (MENSAL)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono text-[#22301E]">
                {formatCurrencyBRL(resumo.totalColaboradores)}
              </div>
              {renderUnitTotals(resumo.colaboradoresPorUnidade)}
            </CardContent>
          </Card>
          <Card className="border-[#DCE8D6]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm uppercase text-[#2070A0]">
                PCT. RATEIO (CUSTOS + COLABORADORES)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold font-mono text-[#22301E]">
                {formatPct(resumo.pctRateio)}
              </div>
              <div className="mt-2 text-xs uppercase text-[#556350] space-y-1">
                <div className="flex justify-between">
                  <span>TOTAL MENSAL</span>
                  <span className="font-mono font-bold">
                    {formatCurrencyBRL(resumo.totalGeral)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>MÉDIA MENSAL DE VENDAS</span>
                  <span className="font-mono font-bold">
                    {formatCurrencyBRL(resumo.mediaVendas)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>COM MARGEM DE SEGURANÇA</span>
                  <span className="font-mono font-bold">
                    {formatPct(resumo.pctRateioComMargem)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* CONFIGURAÇÃO */}
        <Card className="border-[#DCE8D6]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm uppercase text-[#2070A0]">
              CONFIGURAÇÃO DO RATEIO
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">
                MÉDIA MENSAL DE VENDAS (ÚLTIMOS 12 MESES) (R$)
              </Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={mediaInput}
                onChange={(e) => setMediaInput(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="uppercase text-xs font-bold text-[#556350]">
                MARGEM DE SEGURANÇA (%)
              </Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={margemInput}
                onChange={(e) => setMargemInput(e.target.value)}
              />
            </div>
            <div>
              <Button
                type="button"
                onClick={handleSaveConfig}
                disabled={savingConfig}
                className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
              >
                {savingConfig ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                SALVAR CONFIGURAÇÃO
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* BARRA DE FILTROS */}
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value.toUpperCase())
                setPage(1)
              }}
              placeholder="BUSCAR POR GRUPO, DESCRIÇÃO, PERIODICIDADE OU UNIDADE..."
              className="pl-10 uppercase"
            />
          </div>
          <select
            className={selectClass}
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="">TODOS OS GRUPOS</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            className={selectClass}
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="">TODAS AS UNIDADES</option>
            {CUSTO_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <Button
            type="button"
            onClick={openNew}
            className="uppercase bg-[#2070A0] hover:bg-[#185a85] text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            NOVO CUSTO
          </Button>
        </div>

        {/* LISTAGEM */}
        <div className="rounded-xl border border-[#DCE8D6] bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAF7] text-xs uppercase text-[#556350]">
                <tr>
                  <th className="px-3 py-2 text-left">GRUPO</th>
                  <th className="px-3 py-2 text-left">DESCRIÇÃO</th>
                  <th className="px-3 py-2 text-left">PERIODICIDADE</th>
                  <th className="px-3 py-2 text-left">UNIDADE</th>
                  <th className="px-3 py-2 text-right">VALOR ANUAL</th>
                  <th className="px-3 py-2 text-right">VALOR MENSAL</th>
                  <th className="px-3 py-2 text-center">STATUS</th>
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
                      NENHUM CUSTO CADASTRADO.
                    </td>
                  </tr>
                )}
                {!loading &&
                  pageItems.map((item, idx) => {
                    const showGroup = idx === 0 || pageItems[idx - 1].group !== item.group
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#F0F7FB] ${showGroup ? 'border-t-2 border-[#DCE8D6]' : 'border-t border-[#EEF3EC]'}`}
                      >
                        <td className="px-3 py-2 uppercase font-bold text-[#2070A0]">
                          {showGroup ? item.group || '—' : ''}
                        </td>
                        <td className="px-3 py-2 uppercase">{item.description}</td>
                        <td className="px-3 py-2 uppercase">{item.periodicity}</td>
                        <td className="px-3 py-2 uppercase">{item.unit}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatCurrencyBRL(item.annual_value)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatCurrencyBRL(item.monthly_value)}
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
                    )
                  })}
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

      <CustoFixoFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        editing={editing}
        groups={groups}
        onSaved={loadAll}
      />

      {/* VISUALIZAR */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="uppercase text-[#2070A0]">DETALHES DO CUSTO</DialogTitle>
            <DialogDescription className="uppercase text-xs">{viewing?.group}</DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-2 text-sm uppercase">
              <div>
                <span className="font-bold text-[#556350]">DESCRIÇÃO: </span>
                {viewing.description}
              </div>
              <div>
                <span className="font-bold text-[#556350]">PERIODICIDADE: </span>
                {viewing.periodicity}
              </div>
              <div>
                <span className="font-bold text-[#556350]">UNIDADE: </span>
                {viewing.unit}
              </div>
              <div>
                <span className="font-bold text-[#556350]">VALOR ANUAL: </span>
                {formatCurrencyBRL(viewing.annual_value)}
              </div>
              <div>
                <span className="font-bold text-[#556350]">VALOR MENSAL: </span>
                {formatCurrencyBRL(viewing.monthly_value)}
              </div>
              <div>
                <span className="font-bold text-[#556350]">STATUS: </span>
                {viewing.active ? 'ATIVO' : 'INATIVO'}
              </div>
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
            <DialogTitle className="uppercase text-[#C62828]">EXCLUIR CUSTO</DialogTitle>
            <DialogDescription className="uppercase text-xs">
              TEM CERTEZA QUE DESEJA EXCLUIR "{deleting?.description}"? ESTA AÇÃO NÃO PODE SER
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
